import type {Controls, Simulation, Gear} from './contracts'
import {logo} from './models'
import {audio} from './sound'
import {time} from './profile'
import {app,$,bind,hold,icon,tool} from './ui'
import {track,segment,light,indicatedSpeed} from './track'
import './hud.css'

function steering(id:string){
  const yoke=id==='mega'||id==='m10'||id==='v800', y=id==='mu7'?88:96
  return `<svg viewBox="0 0 200 200" class="rim">
    <defs><linearGradient id="leather" x2="0.3" y2="1"><stop stop-color="#717778"/><stop offset=".1" stop-color="#222527"/><stop offset=".52" stop-color="#131618"/><stop offset=".93" stop-color="#393a3d"/><stop offset="1" stop-color="#151719"/></linearGradient>
    <linearGradient id="chrome"><stop stop-color="#72777a"/><stop offset=".4" stop-color="#e5eaf0"/><stop offset=".8" stop-color="#535b63"/><stop offset="1" stop-color="#f0f1f2"/></linearGradient></defs>
    <path d="M13 83L85 92H115L187 83V109L123 132H77L13 109Z" fill="url(#chrome)" stroke="#0c1014" stroke-width="4"/>
    ${!yoke?'<path d="M75 115H125L110 189H90Z" fill="url(#chrome)" stroke="#171b1f" stroke-width="5"/><path d="M88 119L100 179L112 119Z" fill="#14171a"/>':''}
    <path d="M15 85H185V105L115 123H85L15 105Z" fill="#202429"/>
    <path d="M12 100C12 -16 188 -16 188 100 Q187 ${100+y} 100 ${100+y-5} Q13 ${100+y} 12 100Z" fill="none" stroke="#111" stroke-width="22"/>
    <path d="M12 100C12 -16 188 -16 188 100 Q187 ${100+y} 100 ${100+y-5} Q13 ${100+y} 12 100Z" fill="none" stroke="url(#leather)" stroke-width="19"/>
    <path d="M22 100C22 -2 178 -2 178 100 Q178 ${90+y} 100 ${90+y-5} Q22 ${90+y} 22 100Z" fill="none" stroke="${id==='mu7'?'#ddbb67':'#95989b'}" stroke-width="1" stroke-dasharray="3 2"/>
    ${id==='mu7'?'<path d="M100 4V23" stroke="#ffdc14" stroke-width="8"/>':''}
    ${[0,1].map(i=>`<g transform="translate(${i?140:28} 89)"><rect width="32" height="16" rx="5" fill="#0e1013"/><path stroke="#979fa5" stroke-width="1.5" d="M3 5h6m-3-3v6m-3 4h6m13-7h7m-7 5h7"/><rect x="13" y="2" width="6" height="12" rx="2" fill="url(#chrome)"/></g>`).join('')}
    <rect x="61" y="73" width="78" height="61" rx="${yoke?14:28}" fill="${id==='v800'?'#9e8579':'url(#leather)'}" stroke="#141719" stroke-width="2"/>
    </svg>`
}
export class Hud{
  controls:Controls={gas:false,brake:false,steer:0}
  locked=true
  orbit=0
  private turn=false
  private orbiting=false
  private keys=new Set<string>()
  private press={gas:false,brake:false}
  private abort=new AbortController()
  private eyeAt=0
  private wasBlind=false
  private lastStars=-1
  private lastMap=-10
  private mapAt=0
  private signals=''
  private lastTime=-1
  private lastGear=''
  private gears:Gear[]
  constructor(private sim:Simulation,pause:()=>void,settings:()=>void){
    const id=sim.state.car.id,tm=id==='tm3'
    const gears:Gear[]=tm?['D','P','R']:['R','P','D']
    this.gears=gears
    const speed='<div id="readout"><b id="speed">0</b><small>km/h</small></div>'
    const shifter=`<div id="shifter" title="上下拖动换挡" role="slider" aria-label="换挡杆" aria-valuemin="0" aria-valuemax="2"><div id="stalk"></div><div id="gears">${gears.map(g=>`<span>${g}</span>`).join('')}</div></div>`
    app.className=`race ${id}`
    app.innerHTML=`<section id="hud">
      <div id="health">${icon('ShieldPlus')}<div><div></div></div><b>100</b></div>
      <div id="time">00:00.00</div><div id="stars">${Array(5).fill(icon('Star')).join('')}<div>${Array(5).fill(icon('Star')).join('')}</div></div>
      <div id="left">${tm?'':speed+shifter}<div id="wheel">${steering(id)}<button id="horn" title="鸣笛">${logo(id)}</button></div></div>
      <div id="pad">${tm?`<div id="screenGear">${speed+shifter}</div>`:''}
        <div id="map"><canvas width="520" height="280"></canvas><div id="nav"></div><b id="limit"></b><span id="remain"></span>
        ${['m10','v800'].includes(id)?'<button id="ads">开启 ADS</button>':''}</div></div>
      <div id="feet">${['gas','brake'].map((key,i)=>`<button id="${key}" class="pedal"><i></i><span>${i?'刹车':'油门'}</span></button>`).join('')}</div>
      <div id="speech" hidden></div><b id="aeb" hidden>请抬脚</b><b id="count"></b><div id="flash"></div>
      ${id==='sui'?`<section id="rideOffer" hidden>
        <div>${icon('MapPin',18)}<strong></strong><span></span></div>
        <button id="declineRide">不接</button><button id="acceptRide">接单</button>
      </section>`:''}
      <div id="citation" role="status" hidden>${icon('Camera',18)}<span></span></div>
    </section><section id="task"></section><div id="sleep">
      <div class="snore" aria-hidden="true"><i>Z</i><i>Z</i><i>Z</i></div>
      <button id="eye">${icon('Eye')}睁眼</button></div>
    <nav id="tools">${tool('settings','设置','Settings2')}${tool('pause','暂停','Pause')}</nav>`
    bind('#pause',pause);bind('#settings',settings)
    const stop=()=>this.clear()
    const signal=this.abort.signal
    window.addEventListener('blur',stop,{signal})
    for(const kind of ['keydown','keyup'] as const)window.addEventListener(kind,e=>{
      if(!['ArrowDown','ArrowUp','KeyW','KeyS'].includes(e.code))return
      e.preventDefault()
      if(this.locked||e.repeat)return
      if(kind==='keydown')this.keys.add(e.code);else this.keys.delete(e.code)
    },{signal})
    for(const key of ['gas','brake'] as const)hold($('#'+key),()=>{if(!this.locked)this.press[key]=true},()=>{},()=>this.press[key]=false)
    let rect:DOMRect,angle=0
    const pointer=(e:PointerEvent)=>Math.atan2(e.clientY-rect.y-rect.height/2,e.clientX-rect.x-rect.width/2)
    hold($('#wheel'),e=>{
      if(this.locked)return
      rect=$('#left').getBoundingClientRect()
      this.turn=true;angle=pointer(e)
    },e=>{
      if(!this.turn)return
      const next=pointer(e),diff=next-angle
      this.controls.steer=Math.max(-1,Math.min(1,this.controls.steer+Math.atan2(Math.sin(diff),Math.cos(diff))/Math.PI))
      angle=next
    },()=>this.turn=false)
    $('#horn').addEventListener('pointerdown',e=>e.stopPropagation())
    hold($('#horn'),()=>{if(!this.locked)audio.honk(true)},()=>{},()=>audio.honk(false))
    let y=0,base=1,step=0
    const lever=$('#shifter')
    const drag=(e:PointerEvent)=>{
      if(this.locked)return
      const shift=Math.max(-2,Math.min(2,(e.clientY-y)/step))
      const pos=Math.max(0,Math.min(2,base+shift))
      lever.style.setProperty('--drag',String(pos-1))
      return gears[Math.round(pos)]
    }
    let aim:Gear|undefined
    hold(lever,e=>{
      y=e.clientY;base=gears.indexOf(sim.state.gear);step=Math.max(22,lever.offsetHeight*.32)
      aim=undefined
    },e=>aim=drag(e),()=>{
      if(aim&&!this.locked)sim.shift(aim)
      lever.style.removeProperty('--drag')
    })
    bind('#eye',()=>{if(!this.locked)sim.openEyes()})
    if(id==='sui'){
      bind('#acceptRide',()=>{if(!this.locked)sim.answerRide(true)})
      bind('#declineRide',()=>{if(!this.locked)sim.answerRide(false)})
    }
    if($('#ads'))bind('#ads',()=>{if(!this.locked)sim.toggleADS()})
    bind('#map',()=>{if(!this.locked&&!sim.state.ads)$('#pad').classList.toggle('wide')})
    $('#ads')?.addEventListener('click',e=>{e.stopPropagation();$('#pad').classList.remove('wide')})
    let ox=0
    app.onpointerdown=e=>{if(e.button===2){this.orbiting=true;ox=e.clientX;app.setPointerCapture(e.pointerId)}}
    app.onpointermove=e=>{if(this.orbiting){this.orbit+=(e.clientX-ox)*.01;ox=e.clientX}}
    app.onpointerup=app.onpointercancel=()=>this.orbiting=false
  }
  clear(){
    this.keys.clear();this.turn=this.press.gas=this.press.brake=false
    this.controls.gas=this.controls.brake=false;this.controls.steer=0
    this.orbiting=false;audio.honk(false)
  }
  input(dt:number){
    if(!this.orbiting)this.orbit*=Math.exp(-10*dt)
    if(!this.turn)this.controls.steer*=Math.exp(-8*dt)
    this.controls.gas=this.press.gas||this.keys.has('KeyW')||this.keys.has('ArrowUp')
    this.controls.brake=this.press.brake||this.keys.has('KeyS')||this.keys.has('ArrowDown')
    return this.controls
  }
  render(){
    const d=this.sim.state
    if(d.blind!==this.wasBlind){
      this.wasBlind=d.blind;$('#sleep').classList.toggle('closed',d.blind);this.eyeAt=0
      this.clear()
    }
    if(d.blind){
      if(d.elapsed>this.eyeAt){
        const eye=$('#eye')
        eye.style.left=`${15+70*Math.random()}%`;eye.style.top=`${23+64*Math.random()}%`
        eye.animate([{opacity:.15},{opacity:1}],180)
        this.eyeAt=d.elapsed+.8+.7*Math.random()
      }
      return
    }
    $('#wheel').style.transform=`rotate(${this.controls.steer*180}deg)`
    $('#gas').classList.toggle('pressed',this.controls.gas)
    $('#brake').classList.toggle('pressed',this.controls.brake&&!d.broken)
    $('#brake').classList.toggle('broken',d.broken)
    if(this.lastGear!==d.gear){
      const gear=this.gears.indexOf(d.gear)
      this.lastGear=d.gear
      $('#shifter').style.setProperty('--pos',String(gear-1))
      $('#shifter').setAttribute('aria-valuenow',String(gear))
      $('#shifter').setAttribute('aria-valuetext',d.gear)
      Array.from($('#gears').children).forEach((el,i)=>el.classList.toggle('active',i===gear))
    }
    $('#aeb').hidden=!d.aeb
    $('#speech').hidden=!d.bubble
    if(d.car.id==='sui'){
      const panel=$('#rideOffer')
      panel.hidden=!d.offer||!!d.task
      if(d.offer && panel.dataset.pickup!==String(d.offer.pickup)){
        const {pickup,drop,express}=d.offer
        panel.dataset.pickup=String(pickup)
        $('#pad').classList.remove('wide')
        $('#rideOffer strong').textContent=(express?'高速大单 · ':'去 ')+segment(drop).name
        $('#rideOffer span').textContent=drop-pickup>=1000?((drop-pickup)/1000).toFixed(2)+' km':`${drop-pickup} m`
      }
    }
    if(d.bubble&&$('#speech').textContent!==d.bubble)$('#speech').textContent=d.bubble
    const ads=$('#ads'),label=d.ads?'退出 ADS':'开启 ADS'
    if(ads&&ads.textContent!==label)ads.textContent=label
    if(d.stars!==this.lastStars){
      $('#stars div').style.width=`${d.stars*20}%`;this.lastStars=d.stars
    }
    if(d.elapsed-this.lastTime>.03){
      this.lastTime=d.elapsed
      $('#time').textContent=time(d.elapsed)
      $('#speed').textContent=String(indicatedSpeed(d.speed))
      $('#health b').textContent=String(Math.ceil(d.hp))
      $('#health div div').style.width=d.hp+'%'
    }
    const photo=d.photo
    const notice=$('#citation')
    notice.hidden=!photo||d.elapsed-photo.at>=2.6
    if(photo&&!notice.hidden&&notice.dataset.at!==String(photo.at)){
      notice.dataset.at=String(photo.at)
      $('#citation span').textContent=photo.reasons.map(r=>r==='超速'?`超速 ${photo.speed}/${photo.limit} km/h`:r).join(' · ')
    }
    const phases=track.crossings.map(s=>light(s,d.elapsed)[0]).join('')
    if(Math.abs(d.s-this.lastMap)>1||d.elapsed>this.mapAt||this.signals!==phases){
      this.signals=phases;this.lastMap=d.s;this.mapAt=d.elapsed+.4;this.map()
    }
  }
  map(){
    const d=this.sim.state,m=$<HTMLCanvasElement>('#map canvas'),c=m.getContext('2d')!
    const sec=segment(d.s),target=d.stop??track.length
    $('#nav').textContent=d.stop!==null?'乘客下车点':sec.name
    $('#limit').textContent=String(sec.limit)
    $('#remain').textContent=Math.abs(target-d.s)>1000?((target-d.s)/1000).toFixed(2)+' km':Math.round(target-d.s)+' m'
    c.fillStyle='#dce4ea';c.fillRect(0,0,520,280)
    for(let i=-1;i<6;i++){
      const y=(d.s*.68)%65+i*65
      c.fillStyle='#eef2f2'
      for(const x of [0,105,325,458])c.fillRect(x,y, x===325?120:94,54)
    }
    for(const s of track.crossings){c.fillStyle='#fff';c.fillRect(0,203-(s-d.s)*.68,520,22)}
    c.fillStyle='white';c.fillRect(224,0,76,280)
    c.fillStyle='#8299a9';c.fillRect(235,0,9,280)
    c.fillStyle='#0874ff';c.fillRect(264,0,18,280)
    for(const s of [...track.crossings,...track.highwayCameras]){
      const y=214-(s-d.s)*.68
      if(y<0||y>310)continue
      c.fillStyle='#202d44';c.fillRect(297,y-10,30,23)
      c.fillStyle='white';c.fillRect(303,y-14,17,4);c.beginPath();c.arc(312,y,6,0,7);c.fill()
      if(track.crossings.includes(s)){c.fillStyle=light(s,d.elapsed);c.fillRect(209,y-12,14,24)}
    }
    c.fillStyle='#0968d5';c.strokeStyle='white';c.lineWidth=5
    const x=260+Math.max(-30,Math.min(30,d.x*4))
    c.beginPath();c.moveTo(x,181);c.lineTo(x+22,230);c.lineTo(x,222);c.lineTo(x-22,230);c.closePath();c.fill();c.stroke()
  }
  dispose(){
    this.clear();this.abort.abort()
    app.onpointerdown=app.onpointerup=app.onpointercancel=app.onpointermove=null
  }
}
