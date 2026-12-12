import {audio} from './sound'
import type {Simulation,Task} from './contracts'
import {$,hold,icon} from './ui'
import './tasks.css'

export class Tasks{
  active:Task|null=null
  private root=$('#task')
  private age=0
  private next=0
  private spraying=false
  private aim=[0,0]
  private fires:{el:HTMLElement,x:number,y:number,hp:number}[]=[]
  private code=''
  private caught=false
  constructor(private sim:Simulation){}
  clear(){
    this.root.replaceChildren()
    this.active=null;this.spraying=false;this.caught=false;this.fires=[]
  }
  private done(){
    this.sim.solve();audio.play('drop');this.clear()
  }
  private codePad(){
    this.code=''
    this.root.innerHTML=`<div id="keypad"><b>核对手机尾号</b><output>_ _ _ _</output><div>${'123456789C0B'.split('').map(x=>`<button data-key="${x}">${x==='B'?icon('Delete',18):x}</button>`).join('')}</div></div>`
    this.root.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(el=>el.onclick=()=>this.digit(el.dataset.key!))
  }
  digit(x:string){
    if(this.active!=='code')return
    if(x==='C')this.code=''
    else if(x==='B'||x==='Backspace')this.code=this.code.slice(0,-1)
    else if(/^\d$/.test(x))this.code+=x
    else return
    audio.play('beep')
    if(this.code===this.sim.state.tail)return this.done()
    const out=$('#keypad output')
    if(this.code.length===4){
      this.code=''
      out.animate([{color:'red',transform:'translateX(7px)'},{transform:'translateX(-7px)'},{transform:'none'}],280)
    }
    out.textContent=this.code.padEnd(4,'_').split('').join(' ')
  }
  private bolts(){
    if(this.caught)return
    this.caught=true;this.root.innerHTML=`<div id="fit"><strong>安装车轮</strong><div class="hub"></div><div class="tray"></div></div>`
    let installed=0
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4-Math.PI*.5
      const hole=document.createElement('i')
      hole.style.left=50+Math.cos(a)*26+'%';hole.style.top=50+Math.sin(a)*26+'%'
      $('.hub').append(hole)
      const bolt=document.createElement('button')
      bolt.className='bolt';bolt.ariaLabel=`螺丝 ${i+1}`
      $('.tray').append(bolt)
      let start=[0,0]
      hold(bolt,e=>{start=[e.clientX,e.clientY]},e=>{
        bolt.style.transform=`translate(${e.clientX-start[0]}px,${e.clientY-start[1]}px)`
      },()=>{
        const r=bolt.getBoundingClientRect(),open=[...this.root.querySelectorAll<HTMLElement>('.hub i:not(.set)')]
        const dist=(h:HTMLElement)=>{
          const s=h.getBoundingClientRect()
          return Math.hypot(r.x+r.width/2-s.x-s.width/2,r.y+r.height/2-s.y-s.height/2)
        }
        const match=open.sort((a,b)=>dist(a)-dist(b))[0]
        bolt.style.transform=''
        if(match&&dist(match)<Math.max(32,r.width*1.4)){
          match.classList.add('set');bolt.style.visibility='hidden';audio.play('gear')
          if(++installed===5)this.done()
        }
      })
    }
  }
  private tire(){
    this.root.innerHTML=`<button id="catch" title="抓住轮胎">${icon('CircleDot',52)}</button><b class="hint">抓住轮胎</b>`
    $('#catch').onpointerdown=()=>this.bolts()
  }
  private fire(){
    this.root.innerHTML=`<div id="mist"></div><div id="spray">${icon('FireExtinguisher',46)}</div>`
    const n=3+Math.floor(Math.random()*3)
    for(let i=0;i<n;i++){
      const x=.29+.42*i/(n-1),y=.48+Math.random()*.1
      const el=document.createElement('div')
      el.className='flame';el.innerHTML=icon('Flame',80)
      el.style.left=x*100+'%';el.style.top=y*100+'%';this.root.append(el)
      this.fires.push({x,y,el,hp:1})
    }
    const move=(e:PointerEvent)=>{
      this.aim=[e.clientX,e.clientY]
      $('#mist').style.left=e.clientX+'px';$('#mist').style.top=e.clientY+'px'
      $('#spray').style.left=e.clientX+22+'px';$('#spray').style.top=e.clientY+22+'px'
    }
    hold(this.root,e=>{this.spraying=true;move(e)},move,()=>this.spraying=false)
  }
  step(dt:number){
    const task=this.sim.state.task
    if(task!==this.active){
      this.clear()
      this.root.onpointerdown=this.root.onpointerup=this.root.onpointermove=null
      this.active=task;this.age=this.next=0
      if(task==='fire')this.fire()
      if(task==='code')this.codePad()
      if(task==='tire')this.tire()
    }
    this.age+=dt
    if(task==='tire'&&!this.caught){
      if(this.age>5.5)this.bolts()
      else if(this.age>3.6){$('#catch').hidden=true;$('.hint').textContent='正在领取备胎'}
      else{
        const el=$('#catch')
        el.style.left=(64-this.age*18)+'%'
        el.style.transform=`rotate(${-this.age*220}deg)`
      }
    }
    if(task==='fire'){
      $('#mist').hidden=!this.spraying
      if(!this.spraying)return
      if(this.age>this.next){this.next=this.age+.13;audio.tone(3100,1600,.48,.38,'noise')}
      for(const f of this.fires){
        if(Math.hypot(this.aim[0]-f.x*innerWidth,this.aim[1]-f.y*innerHeight)<Math.max(48,innerHeight*.12)){
          f.hp=Math.max(0,f.hp-1.8*dt)
          f.el.style.transform=`translate(-50%,-75%) scale(${f.hp})`
        }
      }
      if(this.fires.every(f=>f.hp===0)){
        this.root.onpointerdown=this.root.onpointerup=this.root.onpointermove=null
        this.done()
      }
    }
  }
}
