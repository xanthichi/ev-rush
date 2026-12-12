import RAPIER from '@dimforge/rapier2d-compat'
import type { Car, Controls, Drive, Gear, Offence, Simulation, Task } from '../contracts'
import { indicatedSpeed, light, motionScale, segment, stopLine, track } from '../track'
import { shapes } from '../models/shapes'
import { damage, events, type CarEvents } from './events'
import { Traffic, approach, clamp, edge, halfSize, type Actor } from './traffic'

let ready:Promise<void>|undefined
export async function start(car:Car, rand:()=>number=Math.random):Promise<Simulation> {
  await (ready ??= RAPIER.init())
  return new Trip(car,rand)
}

class Trip implements Simulation {
  readonly state:Drive
  private readonly traffic:Traffic
  private readonly events:CarEvents
  private readonly carShape:RAPIER.Cuboid
  private readonly halfLength:number
  private readonly halfWidth:number
  private readonly shapes = new Map<string,RAPIER.Cuboid>()
  private sideways = 0
  private released = true
  private brakeFailed = false
  private grass = false
  private blocked = false
  private peek = 0
  private faultAt = Infinity
  private disabled = 0
  private lastAeb = -1
  private chosenLane = 2
  private nextLaneCheck = 0
  private retired = false

  constructor(car:Car, private rand:()=>number) {
    const model=shapes[car.id]??shapes.mu7
    this.halfLength=model.length/2
    this.halfWidth=model.width/2
    this.carShape=new RAPIER.Cuboid(this.halfWidth+.07,this.halfLength+.045)
    const d:Drive = this.state = {
      car:{...car},s:0,x:2,speed:0,yaw:0,recoil:0,sway:0,gear:'P',elapsed:0,
      distance:0,maxSpeed:0,hp:100,stars:0,violations:0,crashes:0,photo:null,
      npcs:[],task:null,tail:'',stop:null,bubble:'',offer:null,ads:false,blind:false,
      aeb:false,broken:false,lostWheel:false,braking:false,skidding:false,
      failed:false,finished:false,stats:{},cues:[],
    }
    this.traffic = new Traffic(d,rand)
    this.events = events[car.id]?.({d,rand,traffic:this.traffic,interrupt:t=>this.interrupt(t)}) ?? {}
    if (this.events.assist) {
      d.stats['ADS 里程 (km)'] = 0
      d.stats['睡眠时长 (s)'] = 0
      if (rand()<.05) this.faultAt = (.2+.65*rand())*track.length
    }
  }

  shift(gear:Gear) {
    const d = this.state
    if (d.task || d.lostWheel || d.ads || d.gear===gear || Math.abs(d.speed)>1.1) return
    d.gear = gear
    d.speed = d.yaw = this.sideways = 0
    if(gear==='P'){
      this.lastAeb=-1
      d.aeb=d.braking=false
    }
    d.cues.push('gear')
  }

  toggleADS() {
    const d = this.state
    if (!this.events.assist || d.task || d.lostWheel || d.gear!=='D' || d.blind) return
    d.ads = d.blind = !d.ads
    this.chosenLane = d.x>4 && edge(d.s)>4 ? 6 : 2
    this.nextLaneCheck = 0
    this.peek = 0
    d.cues.push('beep')
  }

  openEyes() {
    if (!this.state.blind) return
    this.state.blind = false
    this.peek = 3
  }

  answerRide(accept:boolean){
    const d=this.state
    if(!d.task&&!d.failed&&!d.finished&&d.offer&&d.speed===0)this.events.answerRide?.(accept)
  }

  rescue() {
    const d = this.state
    if (d.task || d.lostWheel || d.finished || d.failed) return
    d.ads = d.blind = d.aeb = false
    d.x = 2
    d.offer=null
    d.recoil=d.sway=0
    d.speed = d.yaw = this.sideways = 0
    d.elapsed += 15
    this.grass = false
    this.blocked = false
    for (const a of this.traffic.actors) {
      if (Math.abs(d.x-a.x)<2.5 && Math.abs(d.s-a.s)<10 && !a.cross) a.s+=12
    }
  }

  private interrupt(task:Task) {
    const d = this.state
    d.task = task
    d.offer=null
    d.ads = d.blind = d.aeb = d.braking = d.skidding = false
    d.speed = this.sideways = 0
    if (task==='fire') {
      if ('自燃次数' in d.stats) d.stats['自燃次数']++
      d.cues.push('fire')
    }
  }

  solve() {
    const d = this.state
    if (!d.task || d.failed) return
    this.events.onSolve?.(d.task)
    d.task = null
  }

  private penalize(stars:number) {
    const d = this.state
    d.stars = Math.min(5,d.stars+stars)
    d.violations++
  }

  private cameras(prev:number,oldX:number,dt:number) {
    const d = this.state
    if(d.s===prev)return
    const dir=Math.sign(d.s-prev)
    const check = (s:number,junction:boolean) => {
      // Judge entry once, at the leading bumper, not the later passage of the center.
      const pos = junction ? s-dir*(stopLine+this.halfLength) : s
      if ((prev-pos)*dir>=0 || (d.s-pos)*dir<0) return
      const u=(pos-prev)/(d.s-prev)
      const at=d.elapsed-dt*(1-u)
      const speed=indicatedSpeed(d.speed),limit=segment(s).limit
      const reasons:Offence[]=[]
      if (junction && light(s,at)==='red') reasons.push('闯红灯')
      if (speed>limit) reasons.push('超速')
      if (dir*(oldX+(d.x-oldX)*u)<0) reasons.push('逆行')
      if(!reasons.length)return
      for(const _ of reasons)this.penalize(.5)
      d.photo={at,reasons,speed,limit}
      d.cues.push('camera')
    }
    for (const s of track.crossings) check(s,true)
    for (const s of track.highwayCameras) check(s,false)
  }

  private crash(amount:number) {
    const d = this.state
    damage(d,amount)
    d.crashes++
    d.cues.push('crash')
    if (this.rand()<.05 && d.hp>0) this.interrupt('fire')
  }

  private bump(a:Actor,n:{x:number;y:number}) {
    const d = this.state
    if (a.hit) return
    a.hit = true
    const impact = Math.hypot(d.speed-a.vs,this.sideways-a.vx)
    if (a.kind==='bike') this.penalize(.5)
    if (a.kind==='person') this.penalize(1)
    const heavy = a.kind==='heavy' || a.kind==='truck'
    const graze = Math.abs(d.x-a.x)>1.45 || impact<5
    const force = clamp(impact/45,0,1)
    if(a.kind==='person'||a.kind==='bike'){
      const side=Math.sign(a.x-d.x||a.vx||1)
      a.flight={time:0,duration:.72+.7*force,vx:side*(2.4+force*3),
        vs:Math.sign(d.speed||1)*(3+force*15)}
      d.speed*=.91
    }else{
      const impulse=clamp(impact*(heavy?.46:.22),.5,heavy?14:7)
      d.recoil=-n.y*impulse
      d.sway=-n.x*impulse*.7
      a.shove=n.y*impulse*(heavy?.25:1.3)
    }
    const damage = heavy ? 17.5+12.5*force : graze ? 1+1.5*force : 5+10*force
    if(graze)d.speed*=.74
    this.crash(damage)
  }

  private contacts(oldX:number,prev:number,boundary:number,protectedStop=false) {
    const d = this.state
    this.blocked=false
    const guard=this.events.assist && this.disabled<=0
    // Work in a frame relative to the player. The sweep includes both
    // displacements, even if the player is stationary or in reverse.
    const origin={x:0,y:0}
    let collided=false
    for (const a of this.traffic.actors) {
      if (a.flight || a.kind==='passenger' || Math.abs(d.s-a.s)>11 || Math.abs(d.x-a.x)>8) continue
      let shape = this.shapes.get(a.kind)
      if (!shape) {
        shape = new RAPIER.Cuboid(...halfSize[a.kind])
        this.shapes.set(a.kind,shape)
      }
      const from={x:a.prevX-oldX,y:a.prevS-prev}
      const to={x:a.x-d.x,y:a.s-d.s}
      const delta={x:to.x-from.x,y:to.y-from.y}
      const hit=this.carShape.castShape(origin,d.yaw,origin,shape,from,a.yaw,delta,0,1,false)
      const contact=this.carShape.contactShape(origin,d.yaw,shape,to,a.yaw,0)
      if(!hit&&!contact)continue
      const c=Math.cos(d.yaw),s=Math.sin(d.yaw)
      // A shape cast's normals are local, while contact normals are already world-space.
      const n=hit&&hit.time_of_impact>0 ? {
        x:hit.normal1.x*c-hit.normal1.y*s, y:hit.normal1.x*s+hit.normal1.y*c
      } : contact?.normal1
      if(!n)continue
      const closing=-(n.x*delta.x+n.y*delta.y)
      const depth=Math.max(0,-(contact?.distance??0),hit?(1-hit.time_of_impact)*closing:0)
      if(depth<.00001)continue
      collided=true
      // The damage latch must not turn the other vehicle into a ghost.
      if (!protectedStop&&!d.task&&!a.hit) {
        if(guard)this.aeb(true)
        else this.bump(a,n)
      }
      if(a.flight)continue
      const player=Math.max(0,n.x*(d.x-oldX)+n.y*(d.s-prev))
      const other=Math.max(0,n.x*(a.prevX-a.x)+n.y*(a.prevS-a.s))
      const share=player>0?player/(player+other):0
      const correction=depth+.003
      d.x-=n.x*correction*share
      d.s-=n.y*correction*share
      a.x+=n.x*correction*(1-share)
      a.s+=n.y*correction*(1-share)
      if(Math.abs(n.y)>.65){
        if(d.speed*n.y>0){
          d.speed=Math.sign(d.speed)*clamp(a.vs*Math.sign(d.speed),0,Math.abs(d.speed))
          this.blocked=true
        }
        if(!a.cross&&a.vs*n.y<0)a.speed=a.vs=0
      }else{
        if(this.sideways*n.x>0)this.sideways=0
        if(a.vx*n.x<0)a.vx=0
      }
    }
    if(!collided)return
    // A second contact or the curb may consume part of the displacement.
    // Keep the player in bounds, then give any remaining separation to traffic.
    d.s=clamp(d.s,0,track.length)
    // Do not let a merging vehicle push an ADS car into opposing traffic.
    const left=d.ads?Math.min(oldX,this.halfWidth+.12):-boundary
    d.x=clamp(d.x,left,boundary)
    for(let i=0;i<4;i++){
      this.traffic.separate()
      let moved=false
      for(const a of this.traffic.actors){
        if(a.flight||a.kind==='passenger'||Math.abs(d.s-a.s)>11||Math.abs(d.x-a.x)>8)continue
        const shape=this.shapes.get(a.kind)
        if(!shape)continue
        const c=this.carShape.contactShape(origin,d.yaw,shape,{x:a.x-d.x,y:a.s-d.s},a.yaw,0)
        if(c&&c.distance<0){
          a.x+=c.normal1.x*(.003-c.distance)
          a.s+=c.normal1.y*(.003-c.distance)
          moved=true
        }
      }
      if(!moved)break
    }
  }

  private aeb(active:boolean) {
    const d = this.state
    if (active && d.elapsed-this.lastAeb>.65) {
      d.cues.push('aeb')
      if ('自动刹车' in d.stats) d.stats['自动刹车']++
    }
    if (active) this.lastAeb = d.elapsed
    d.aeb = d.elapsed-this.lastAeb<.25
    if (active) d.braking = true
  }

  private assist(dt:number) {
    const d = this.state
    const v = Math.abs(d.speed)
    const dir = d.gear==='R' ? -1 : 1
    let safeSpeed = Infinity
    if (d.ads && d.s>=this.faultAt) {
      this.faultAt = Infinity
      this.disabled = 2
      d.blind = d.ads = false
      this.crash(8)
      d.speed = 0
      return
    }
    if (this.disabled>0) {
      this.disabled -= dt
      this.aeb(false)
      return
    }
    for (const a of this.traffic.actors) {
      if (a.kind==='passenger') continue
      const ds = (a.s-d.s)*dir
      if (ds<0 || ds>165 || a.hit) continue
      const [rx,rs] = halfSize[a.kind]
      const gap = ds-this.halfLength-.15-(a.cross ? rx : rs)
      const t = clamp(gap/Math.max((v-a.vs*dir)*motionScale,1),0,1.2)
      const dx = d.x-a.x
      const width = 1.2+(a.cross ? rs : rx)
      if (Math.abs(dx)>width && Math.abs(dx+(this.sideways-a.vx)*t)>width) continue
      const leader = Math.max(0,a.vs*dir)
      const margin = Math.max(0,gap-2-leader*.42)
      safeSpeed = Math.min(safeSpeed,Math.sqrt(leader*leader+21*margin/motionScale))
    }
    const hard = edge(d.s)-.75
    if (Math.abs(d.x)>=hard && this.sideways*d.x>0) {
      this.sideways = 0
      safeSpeed = 0
    }
    if (v>safeSpeed) {
      d.speed = dir*Math.max(safeSpeed,v-14*dt)
      this.aeb(true)
    } else this.aeb(false)
  }

  private cruise() {
    const d = this.state
    let target = segment(d.s).limit/3.6
    for (const s of track.segments) {
      const ahead = s.s-d.s
      if (ahead>0 && ahead<135*motionScale) target = Math.min(target,Math.sqrt((s.limit/3.6)**2+9*ahead/motionScale))
    }
    for (const c of track.crossings) {
      const ahead = c-stopLine-this.halfLength-d.s
      if (ahead>0 && ahead<80 && light(c,d.elapsed)!=='green') target=Math.min(target,Math.sqrt(10*Math.max(0,ahead-.55)/motionScale))
    }
    return target
  }

  private lane() {
    const d = this.state
    if (edge(d.s)<8 || edge(d.s+90)<8) this.chosenLane = 2
    else if (this.nextLaneCheck<=d.elapsed) {
      const current = this.chosenLane
      const other = 8-current
      let blocked = false, clear = true
      for (const a of this.traffic.actors) {
        const ahead = a.s-d.s
        if (a.cross || a.kind==='passenger' || ahead>65 || ahead<-16) continue
        if (Math.abs(a.x-other)<2.2 && ahead<48) clear=false
        if (Math.abs(a.x-current)<2.1 && ahead>0 && a.vs<segment(d.s).limit/3.6-1) blocked=true
      }
      if (clear && blocked) this.chosenLane=other
      this.nextLaneCheck=d.elapsed+(this.chosenLane===current ? .3 : 3)
    }
    return this.chosenLane
  }

  private move(dt:number,input:Controls) {
    const d = this.state
    const grip = track.weather==='snow' ? .6 : track.weather==='rain' ? .8 : 1
    const reverse = d.gear==='R'
    const sign = reverse ? -1 : 1
    const speed = Math.abs(d.speed)
    const braking = input.brake && !d.broken && !this.brakeFailed
    d.braking = false
    if (d.gear==='P') d.speed = 0
    else if (d.ads) {
      const target = this.cruise()
      d.braking = speed>target
      d.speed = approach(d.speed,target,(d.braking ? 7 : 5.8)*dt)
    } else if (braking) {
      d.braking = true
      d.speed = approach(d.speed,0,.135*d.car.braking*grip*dt)
    } else if (input.gas) {
      const cap = reverse ? 9 : d.car.top/3.6
      const accel = (reverse ? 4 : (100/3.6)/d.car.zero) *
        clamp(1-(speed-27.78)/cap,.36,1)
      d.speed = sign*Math.min(cap,speed+accel*dt)
    } else d.speed = approach(d.speed,0,(1.65+.04*speed)*dt)

    const steer = d.ads ? clamp((this.lane()-d.x)*.48,-1,1) : input.steer
    const drift = this.events.drift?.() ?? 0
    const creep=this.blocked&&input.gas&&!braking&&d.gear!=='P'?5:0
    const maxLateral = Math.min(1,Math.max(creep,Math.abs(d.speed))/9) * (.1*d.car.handling)/(1+speed*.004)
    const desired = maxLateral*clamp(steer,-1,1)+drift
    this.sideways += (desired-this.sideways)*(1-Math.exp(-9*grip*dt))
    if (Math.abs(d.speed)<.05) this.sideways = 0
    d.skidding = Boolean(drift) || (Math.abs(steer)>.78*grip && speed>23*grip)
    if (this.events.assist) this.assist(dt)
  }

  private tick(dt:number,input:Controls) {
    const d = this.state
    d.elapsed += dt
    this.traffic.step(dt)
    if (d.task) {
      this.contacts(d.x,d.s,Infinity,true)
      if (d.task==='fire') damage(d,2.5*dt)
      return
    }
    if (d.ads) {
      if (this.peek>0 && (this.peek-=dt)<=0) d.blind = true
      if (d.blind) d.stats['睡眠时长 (s)'] += dt
    }
    if (!d.ads && !d.lostWheel && input.brake && this.released) {
      this.brakeFailed = this.events.onBrake?.() ?? false
    }
    this.released = !input.brake
    this.events.update?.(dt,input)
    if (d.task || d.hp<=0) return
    const prev = d.s, oldX = d.x
    const takeover=this.events.takeover?.(dt)??false
    if (takeover) {
      this.sideways = 0
      d.skidding = false
      d.aeb = false
    } else {
      this.move(dt,input)
    }
    if (d.task) return
    const heading=(d.gear==='R'?1:-1)*Math.atan2(this.sideways,Math.max(14,Math.abs(d.speed)*motionScale))
    d.yaw = approach(d.yaw,this.blocked?0:heading,2*dt)
    d.maxSpeed = Math.max(d.maxSpeed,Math.abs(d.speed))
    d.s = clamp(d.s+(d.speed*motionScale+d.recoil)*dt,0,track.length)
    if (d.s===0 && d.speed<0) d.speed = 0
    const limit = Math.min(edge(d.s-this.halfLength),edge(d.s+this.halfLength))
    const guard = this.events.assist && this.disabled<=0
    const highway=segment(d.s).limit>=80
    // The outside corner sweeps farther than the centerline during a turn.
    const extent=this.halfWidth*Math.abs(Math.cos(d.yaw))+this.halfLength*Math.abs(Math.sin(d.yaw))
    const margin=highway?1.2:track.crossings.some(c=>Math.abs(c-d.s)<16)?1.04:1.4
    const boundary = limit+margin-Math.max(extent+.05,this.halfWidth*1.23)
    const proposed=d.x+(this.sideways+d.sway)*dt
    d.recoil=approach(d.recoil,0,15*dt)
    d.sway=approach(d.sway,0,11*dt)
    const touched=Math.abs(proposed)>boundary
    const cap=guard?Math.min(boundary,limit-.55):boundary
    d.x = clamp(proposed,-cap,cap)
    if(touched&&this.sideways*d.x>0)this.sideways=0
    if(touched && !this.grass && !guard)d.sway=-Math.sign(d.x)*Math.min(4,Math.abs(d.speed)*.16)
    this.contacts(oldX,prev,cap,takeover)
    const travelled = Math.hypot(d.s-prev,d.x-oldX)
    d.distance += travelled
    if (d.ads) d.stats['ADS 里程 (km)'] += travelled/1000
    if((d.s-prev)*d.speed>0)this.cameras(prev,oldX,dt)
    if ((touched||Math.abs(d.x)>limit) && !guard) {
      if (!this.grass) {
        this.grass = true
        const strength = clamp(Math.abs(d.speed)/45,0,1)
        if (!highway) this.events.onGrass?.()
        d.speed *= .55
        this.crash(highway ? 2.5+7.5*strength : 4+3.5*strength)
      }
      // Rolling drag fades at walking pace, so even reverse can pull off a verge.
      d.speed = approach(d.speed,0,Math.min(7,Math.abs(d.speed)*.58)*dt)
    } else if (Math.abs(d.x)<limit-.32 && Math.abs(d.x)<boundary-.25) this.grass = false
    if (d.s>=track.length && d.stop!==null) d.speed=0
    else if (d.s>=track.length && !d.lostWheel && !d.task && d.hp>0) {
      d.finished = true
      d.ads = d.blind = false
      d.speed = 0
    }
  }

  step(dt:number,input:Controls) {
    const d = this.state
    if (!Number.isFinite(dt)) return
    while (dt>1e-9 && !d.failed && !d.finished && !this.retired) {
      const step = Math.min(1/60,dt)
      this.tick(step,input)
      dt -= step
      if (d.hp<=0) {
        d.failed = true
        d.hp = d.speed = 0
        d.ads = d.blind = false
        d.task = null
      }
    }
  }

  dispose() {
    this.retired = true
    this.traffic.actors.length = 0
    this.shapes.clear()
  }
}
