import * as T from 'three'
import {City} from './city'
import type {Car,Simulation} from './contracts'
import {createCar,createWheel,updateCar} from './models'
import {shapes} from './models/shapes'
import {Hud} from './hud'
import {Tasks} from './tasks'
import {start} from './sim'
import {Studio,release,shade} from './studio'
import {audio} from './sound'
import {motionScale,track} from './track'
import {app,$,bind,modal,close,icon} from './ui'
import {score,record,time,type load} from './profile'

type Profile=ReturnType<typeof load>
type Action=()=>void
export class Race {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(54,1,.12,500)
  city:City
  car:T.Group
  body=new T.Group()
  wheel:T.Object3D
  hud:Hud
  tasks:Tasks
  private countdown=3
  private count=''
  private paused=false
  private roll=0
  private pitch=0
  private shake=0
  private obstruction=0
  private end=0
  private lost=0
  private tick=0
  private slowFrames=0
  private detailed:boolean
  private quality:Profile['quality']
  private nextScore=0
  private scored=false
  private key=(e:KeyboardEvent)=>{if(!this.paused&&!this.end)this.tasks.digit(e.key)}
  static async create(studio:Studio,p:Profile,car:Car,paint:number,home:Action,restart:Action,settings:(back:Action)=>void){
    return new Race(studio,p,await start(car),paint,home,restart,settings)
  }
  constructor(private studio:Studio,private p:Profile,private sim:Simulation,private paint:number,private home:Action,private restart:Action,private settings:(back:Action)=>void){
    const car=sim.state.car,plate='缅A·'+p.plate
    this.scene.environment=studio.streetEnv()
    this.scene.environmentIntensity=.75
    const sun=new T.DirectionalLight(0xfff5e2,2.2)
    sun.position.set(40,65,25)
    this.scene.add(sun,new T.HemisphereLight(0xf1f8ff,0xb5b7c5,1.6))
    this.city=new City(this.scene,plate,matchMedia('(pointer:coarse)').matches||innerHeight<550)
    this.quality=p.quality
    this.detailed=this.quality!=='low'
    this.car=createCar(car.id,car.colors[paint],plate,this.detailed)
    this.wheel=createWheel(car.id);this.wheel.visible=false
    this.body.add(this.car,shade(car.id));this.scene.add(this.body,this.wheel)
    this.hud=new Hud(sim,()=>this.pause(),()=>this.pause(true))
    this.tasks=new Tasks(sim)
    window.addEventListener('keydown',this.key)
    this.city.update(sim.state,0)
    this.resize(p.quality)
    this.render(0)
    if(import.meta.env.DEV)Object.assign(window,{testDrive:sim})
  }
  private detail(high:boolean){
    if(high===this.detailed)return
    const {car}=this.sim.state
    const replacement=createCar(car.id,car.colors[this.paint],'缅A·'+this.p.plate,high)
    release(this.car)
    this.car=replacement
    this.body.add(replacement)
    this.detailed=high
  }
  resize(quality:Profile['quality']){
    this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix()
    if(this.quality!==quality){
      this.quality=quality
      this.tick=this.slowFrames=0
      this.detail(quality!=='low')
    }
    if(this.paused||this.scored)this.render(0)
  }
  pause(config=false){
    if(this.end||this.paused)return
    this.paused=true;this.hud.locked=true;this.hud.clear();audio.silence()
    const resume=()=>{
      if(innerWidth<innerHeight)return
      close();this.paused=false;this.hud.locked=this.countdown>0
    }
    if(config)return this.settings(resume)
    const menu=()=>{
      modal('暂停',`<div class="menu-buttons">
        <button id="resume">${icon('Play')}继续驾驶</button>
        <button id="rescue" ${this.countdown>0||this.sim.state.task||this.sim.state.lostWheel?'disabled':''}>${icon('Wrench')}救援 +15s</button>
        <button id="retry">${icon('RotateCcw')}重新驾驶</button>
        <button id="preferences">${icon('Settings2')}设置</button>
        <button id="home">${icon('House')}返回展厅</button></div>`,resume)
      bind('#retry',this.restart);bind('#home',this.home);bind('#resume',resume)
      bind('#rescue',()=>{this.sim.rescue();resume()})
      bind('#preferences',()=>this.settings(menu))
    }
    menu()
  }
  private render(dt:number){
    const d=this.sim.state,cam=this.camera,v=Math.abs(d.speed)
    const travel=d.finished?Math.min(24,Math.max(0,(this.end-2)*4)):0
    const s=d.s+travel,x=d.finished?T.MathUtils.lerp(d.x,2,Math.min(1,this.end)):d.x
    const reverse=d.gear==='R'
    this.studio.renderer.domElement.classList.toggle('rear-view',reverse&&!d.finished&&!d.task)
    const model=shapes[d.car.id]??shapes.mu7
    this.roll+=(d.finished&&travel>0?4:d.speed*motionScale+d.recoil)*dt/model.radius
    this.pitch+=((d.braking?-.018:this.hud.controls.gas?.012:0)*Math.min(v/4,1)+d.recoil*.006-this.pitch)*Math.min(1,10*dt)
    this.body.position.set(x,-Math.max(0,travel-7)*.17,-s)
    this.body.rotation.set(-.168*Math.min(1,Math.max(0,travel-6)/2),d.finished?0:d.yaw,0)
    updateCar(this.car,{
      roll:this.roll,steer:this.hud.controls.steer,brake:d.braking,reverse,lostWheel:d.lostWheel,
      pitch:this.pitch,bank:-this.hud.controls.steer*.019*Math.min(1,v/9)-d.sway*.009,
      lights:track.time==='night'||track.weather!=='sunny',
    })
    if(d.lostWheel){
      if(!this.lost){
        this.wheel.position.set(-model.tracks[0]/2,model.radius,model.axleOffset-model.wheelbase/2)
        this.body.localToWorld(this.wheel.position)
        this.wheel.scale.x=-model.tireWidth[0]/(.662*model.radius)
      }
      this.lost+=dt;this.wheel.position.z-=dt*(v*motionScale+4)
      this.wheel.position.x-=dt*1.2;this.wheel.rotation.x-=dt*(v*motionScale+4)/model.radius
    }else this.lost=0
    this.wheel.visible=d.lostWheel&&this.lost<4
    this.shake=Math.max(0,this.shake-3*dt)
    const zoom=Math.min(1,v/70)
    const fov=52+zoom*10
    if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
    if(d.finished){
      cam.position.set(3.2,2.25,-track.length+6)
      cam.lookAt(4.9,1,-track.length-3)
    }else if(d.task==='fire'){
      cam.position.set(x>0?x-5:x+5,3.2,-s-.5);cam.lookAt(x,.85,-s)
    }else{
      const orbit=reverse?Math.PI-this.hud.orbit:this.hud.orbit
      // Clear the roof of a queued truck behind the player.
      let obstruction=0
      for(const a of d.npcs){
        if(!['bus','heavy','truck','van'].includes(a.kind))continue
        const behind=(s-a.s)*Math.cos(orbit)+(a.x-x)*Math.sin(orbit)
        const offset=(a.x-x)*Math.cos(orbit)-(s-a.s)*Math.sin(orbit)
        if(behind<4)continue
        obstruction=Math.max(obstruction,T.MathUtils.clamp((18-behind)/7,0,1)*T.MathUtils.clamp((3-Math.abs(offset))/1.4,0,1))
      }
      this.obstruction=T.MathUtils.damp(this.obstruction,obstruction,12,dt)
      const dist=9.35+zoom*.8+this.pitch*12-3.9*this.obstruction
      cam.position.set(x+Math.sin(orbit)*dist+this.shake*(Math.random()-.5),3.55+zoom*.25+3.5*this.obstruction,-s+Math.cos(orbit)*dist)
      cam.lookAt(x-Math.sin(orbit)*1.7,.25+this.shake*(Math.random()-.5),-s-Math.cos(orbit)*1.7)
    }
    this.city.update(d,this.end)
    this.studio.renderer.render(this.scene,cam)
  }
  private results(){
    const d=this.sim.state
    const rows:Record<string,string|number>={
      '完成时间':time(d.elapsed),'剩余健康度':Math.ceil(d.hp)+'%','最高时速':(d.maxSpeed*3.6).toFixed(1)+' km/h',
      '平均时速':(d.distance*3.6/motionScale/Math.max(.01,d.elapsed)).toFixed(1)+' km/h','行驶里程':(d.distance/1000).toFixed(2)+' km',
      '通缉等级':d.stars,'碰撞次数':d.crashes,'违法次数':d.violations,...d.stats
    }
    app.innerHTML=`<section class="results"><h1>${d.failed?'车辆报废 · ':''}得分</h1><div id="points">0</div>
      ${Object.entries(rows).map(([k,v])=>`<div class="row"><span>${k}</span><b>${typeof v==='number'&&!Number.isInteger(v)?v.toFixed(2):v}</b></div>`).join('')}
      <footer><button id="again">${icon('RotateCcw',17)}重新驾驶</button><button id="backHome">${icon('House',17)}返回展厅</button></footer></section>`
    bind('#again',this.restart);bind('#backHome',this.home)
  }
  private settle(dt:number){
    const d=this.sim.state
    if(!this.end){
      record(this.p,d);audio.silence();this.hud.dispose();app.replaceChildren()
    }
    this.end+=Math.max(.001,dt)
    const t=this.end-(d.failed?.1:2.3)
    if(t>=0&&!this.scored){
      if(!$('#points'))this.results()
      const {parts,total}=score(d)
      const cursor=t*2
      const index=Math.floor(cursor)
      const n=parts.reduce((sum,entry,i)=>sum+entry[1]*T.MathUtils.clamp(cursor-i,0,1),0)
      const points=$('#points')
      points.textContent=Math.round(n).toLocaleString('en-US')
      if(this.nextScore===index){
        const deduct=parts[index]?.[1]<0
        points.style.color=deduct||n<0?'#ce2715':'#101918'
        if(deduct)points.animate([{transform:'translateX(-7px)'},{transform:'translateX(7px)'},{transform:'none'}],170)
        audio.tone(deduct?132:460,deduct?54:820,.5,.25,'triangle');this.nextScore++
      }
      if(cursor>=parts.length){
        points.textContent=total.toLocaleString('en-US');points.style.color=total<0?'#ce2715':'#101918'
        audio.tone(total<0?192:700,total<0?38:1300,.9,.23)
        this.scored=true
      }
    }
    if(this.end<8.2)this.render(dt)
  }
  frame(dt:number){
    if(this.paused||this.end>=8.2)return
    const d=this.sim.state
    if(d.failed||d.finished){this.settle(dt);return}
    if(this.countdown>-.55){
      this.countdown-=dt
      const text=this.countdown>0?String(Math.ceil(this.countdown)):this.countdown>-.55?'开始':''
      if(text!==this.count){
        this.count=$('#count').textContent=text
        if(text)audio.tone(text==='开始'?1020:540,530,.26,.32)
      }
    }
    this.hud.locked=this.countdown>0||!!d.task
    if(this.countdown<=0){
      this.sim.step(dt,this.hud.input(dt))
      if(d.task!==this.tasks.active)this.hud.clear()
      this.tasks.step(dt)
      audio.drive(d)
      for(const cue of d.cues){
        if(cue==='camera')$('#flash').animate([{opacity:.88},{opacity:0}],210)
        if(cue==='crash')this.shake=.75
        audio.play(cue)
      }
      d.cues.length=0
    }
    this.hud.render()
    if(!d.blind)this.render(dt)
    if(this.quality==='auto'&&!d.blind&&!d.task){
      // Ignore isolated stalls (shader compilation, focus changes and map loads).
      if(dt>.032)this.slowFrames++
      if(++this.tick>=45){
        if(this.slowFrames>=25){
          const r=this.studio.renderer
          if(this.detailed)this.detail(false)
          else if(r.getPixelRatio()>.73)r.setPixelRatio(Math.max(.7,r.getPixelRatio()-.15))
        }
        this.tick=this.slowFrames=0
      }
    }
  }
  dispose(){
    this.studio.renderer.domElement.classList.remove('rear-view')
    this.hud.dispose();this.sim.dispose();this.city.dispose();release(this.scene)
    window.removeEventListener('keydown',this.key)
    audio.silence()
  }
}
