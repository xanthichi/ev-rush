import type { Drive, NPC, NPCType } from '../contracts'
import { light, motionScale, roadEdge, segment, stopLine, taperLength, track } from '../track'
import { shapes } from '../models/shapes'

export const clamp = (x:number, lo:number, hi:number) => Math.max(lo, Math.min(x,hi))
export const approach = (x:number, target:number, amount:number) => x + clamp(target-x,-amount,amount)
export const edge = roadEdge

export interface Actor extends NPC {
  // direction is along the actor's own route; speed is absolute.
  prevX:number
  prevS:number
  dir:number
  cross:boolean
  aggressive:boolean
  lane:number
  cruise:number
  parked:number
  action:number
  hit:boolean
  passed:boolean
  vx:number
  vs:number
  cooldown:number
  shove:number
}

export const halfSize:Record<NPCType,[number,number]> = {
  car:[1.06,2.28], taxi:[1.06,2.28], ride:[1.06,2.28], van:[1,2.4], truck:[1.42,4.6],
  bus:[1.27,5.04], heavy:[1.42,4.6], bike:[.39,.9], person:[.28,.28], passenger:[.28,.28],
}

const kinds:NPCType[] = ['car','car','car','car','van','taxi','ride','bus','bike','bike']
const expressKinds:NPCType[] = ['car','car','car','truck','van','truck','ride']
const express = (s:number) => segment(s).limit >= 80

// Include the outside corner of a turning bus or truck in its swept lane.
function span(a:Actor){
  const [x,s]=halfSize[a.kind],c=Math.abs(Math.cos(a.yaw)),t=Math.abs(Math.sin(a.yaw))
  return {x:c*x+t*s,s:c*s+t*x}
}

export class Traffic {
  readonly actors:Actor[] = []
  private serial = 0
  private nextCrossing = 0
  private nextSpawn = 0
  private nextCar = 0
  private nextOncoming = 0

  constructor(private d:Drive, private rand:()=>number) {
    d.npcs = this.actors
    for (let s=40; s<240; s+=42) {
      this.vehicle(s,1)
      this.vehicle(s+18,-1)
    }
    this.nextSpawn = 240
  }

  private add(kind:NPCType,x:number,s:number,dir:number,cross=false):Actor {
    const limit = segment(s).limit / 3.6
    const cruise = kind === 'person' ? 1.6 : kind === 'bike' ? 7.5 : kind === 'heavy' ? 23
      : cross ? 8 : (kind === 'truck' || kind === 'bus' ? .89 : 1) * (.96+this.rand()*.04)
    const speed = kind === 'passenger' ? 0 : (cross || kind === 'bike' || kind === 'heavy') ? cruise : cruise * limit
    const actor:Actor = {
      id:++this.serial, kind,x,s,prevX:x,prevS:s,dir,cross,cruise,speed,
      yaw:cross ? -dir*Math.PI/2 : dir===1 ? 0 : Math.PI,
      aggressive:this.rand() < (kind==='bike' ? .7 : .1),
      lane:x, parked:0, action:2+this.rand()*6, hit:false, passed:false,cooldown:0,shove:0,
      vx:cross ? dir*speed : 0, vs:cross ? 0 : dir*speed,
    }
    this.actors.push(actor)
    return actor
  }

  passenger(s:number) {
    return this.add('passenger',edge(s)+.85,s,1)
  }

  trucks() {
    const d = this.d
    let s = d.s + clamp((d.speed+23)*motionScale*3.8,100,275)
    if (s >= track.length-40) return
    const wide = edge(s) === 8 && edge(d.s) === 8
    const target = clamp(Math.round((d.x-2)/4)*4+2,wide ? -6 : -2,wide ? 6 : 2)
    const lanes=[target]
    if (wide && this.rand() < .25) {
      for (const lane of [-6,-2,2,6]) {
        if (lane===target || lane===(target===2 ? 6 : 2)) continue
        lanes.push(lane)
      }
    }
    while(s>d.s+70 && this.actors.some(a=>Math.abs(a.s-s)<12&&lanes.some(x=>Math.abs(a.x-x)<3)))s-=12
    if(s<=d.s+70)return
    for(const lane of lanes){
      this.add('heavy',lane,s,-1)
      d.stats['遭遇重卡']++
    }
  }

  private vehicle(s:number,dir:number) {
    if (s<15 || s>track.length-65 || track.crossings.some(c=>Math.abs(c-s)<15)) return
    let count = 0
    for (const n of this.actors) if (!n.cross && n.dir===dir && n.kind!=='passenger') count++
    if (count>=(edge(s)===8 ? 9 : 5)) return
    const list = express(s) ? expressKinds : kinds
    const kind = list[Math.floor(this.rand()*list.length)]
    const width=Math.min(edge(s),edge(s+dir*100))
    const lane = dir*(kind==='bike' ? width-.6 : width===8 && this.rand()<.5 ? 6 : 2)
    if (this.actors.some(n=>Math.abs(n.x-lane)<3 && Math.abs(n.s-s)<18)) return
    this.add(kind,lane,s,dir)
  }

  private crossings() {
    const d = this.d
    for (const c of track.crossings) {
      if (c-d.s < -25 || c-d.s>170) continue
      const red = light(c,d.elapsed)==='red'
      const dir = this.rand()<.5 ? -1 : 1
      const open=(s:number)=>Math.abs(d.s-s)>4 && !this.actors.some(a=>!a.flight &&
        Math.abs(a.s-s)<(a.cross?5:halfSize[a.kind][1]+1.3))
      if (red && light(c,d.elapsed+3)==='red' && open(c+2*dir))
        this.add('car',-(edge(c)+4)*dir,c+2*dir,dir,true)
      if (red || this.rand()<.3) {
        const kind = this.rand()<.45 ? 'bike' : 'person'
        const s = c + (this.rand()<.5 ? -8 : 8)
        if(open(s))this.add(kind,-(edge(c)+1)*dir,s,dir,true)
      }
    }
  }

  private clear(a:Actor,lane:number) {
    const [rx,rs]=halfSize[a.kind], d=this.d
    if(Math.abs(lane-d.x)<rx+1.5 && Math.abs(d.s-a.s)<rs+12)return false
    return !this.actors.some(b=>{
      if(a===b || b.flight || b.kind==='passenger')return false
      const size=span(b)
      if(Math.min(Math.abs(b.x-lane),Math.abs(b.lane-lane))>rx+size.x+.55)return false
      const delta=b.s-a.s, closing=(a.vs-b.vs)*Math.sign(delta)
      return Math.abs(delta)<rs+size.s+(a.aggressive?3:6)+Math.max(0,closing)*motionScale
    })
  }

  private move(a:Actor,dt:number) {
    const d = this.d
    const step=dt*motionScale
    if(a.flight){
      const f=a.flight
      f.time+=dt
      a.x+=f.vx*dt
      a.s+=f.vs*dt
      a.yaw+=dt*4*Math.sign(f.vx)
      return
    }
    if (a.kind==='passenger') return
    if (a.cross) {
      a.vx = a.dir*a.speed
      a.x += a.vx*dt
      return
    }
    if (a.kind==='heavy') {
      const ds = a.s-d.s
      // An approaching truck stays committed to its lane until it makes
      // contact. It yields earlier if a repair has already stopped the player.
      if ((d.task || a.hit) && ds>0 && ds<60 && Math.abs(d.x-a.lane)<2.9) {
        const lanes=edge(a.s)===8&&edge(d.s)===8?[-6,-2]:[-2]
        const free=lanes.filter(x=>Math.abs(x-d.x)>2.9&&this.clear(a,x))
        a.lane=free.sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x))[0]??a.lane
      }
      const wait=(a.hit||d.task) && ds>0 && ds<12 && Math.abs(a.x-d.x)<2.9
      a.speed = wait ? 0 : approach(a.speed,a.cruise,6*dt)
      a.vs = -a.speed
      a.vx = clamp((a.lane-a.x)*3,-6,6)
      a.x += a.vx*dt
      a.s -= a.speed*step
      if (!a.passed && a.s<d.s-8) {
        a.passed = true
        if (!a.hit) d.stats['躲避重卡']++
      }
      return
    }

    const bike = a.kind==='bike'
    const width = Math.min(edge(a.s),edge(a.s+a.dir*100))===8 ? 8 : 4
    const bypass = (Math.abs(a.x)>4 ? 2 : 6)*a.dir
    const ahead = (d.s-a.s)*a.dir
    const stopped = d.task !== null || Math.abs(d.speed)<.1 || d.lostWheel
    const {x:rx,s:rs}=span(a)
    a.action -= dt
    a.cooldown = Math.max(0,a.cooldown-dt)
    a.parked = Math.max(0,a.parked-dt)
    const settled=Math.abs(a.x-a.lane)<.08 && a.cooldown===0
    const change=(target:number)=>{
      if(!settled || a.cooldown || target*a.dir<=0 || Math.abs(target)>=width || !this.clear(a,target))return false
      a.lane=target
      a.cooldown=bike?1.25:4
      return true
    }
    // A closed lane takes priority over discretionary changes. Never offer
    // the other half of a two-way road, even during repairs or in park.
    if(a.lane*a.dir<0 || a.lane*a.dir>=width || (!bike && width===4 && !a.parked)){
      a.lane=(bike?width-.6:2)*a.dir
    }
    if (a.action<=0 && settled) {
      a.action = (bike ? 1 : 3)+this.rand()*(bike ? 2 : 6)
      if (bike && a.aggressive) change((.8+this.rand()*(width-1.25))*a.dir)
      else if (!express(a.s) && ['taxi','ride','bus'].includes(a.kind) && this.rand()<.16 && change((width-rx)*a.dir)) {
        a.parked = 3+this.rand()*2
        a.action = 18
      } else if (width>4 && a.aggressive) change(bypass)
      else if (!bike && a.lane*a.dir>6) change((width-2)*a.dir)
    }
    const limit = Math.min(segment(a.s).limit,segment(a.s+a.dir*30).limit)/3.6
    let goal = bike ? a.cruise : limit*a.cruise
    let forwardRoom = Infinity
    if (a.parked>0 && Math.abs(a.x-a.lane)<1) goal = 0
    if (!bike || !a.aggressive) {
      for (const c of track.crossings) {
        const gap = (c-a.s)*a.dir-stopLine-rs
        if (gap>-.2 && gap<60 && light(c,d.elapsed)!=='green'){
          goal = Math.min(goal,Math.sqrt(Math.max(0,10*gap/motionScale)))
          forwardRoom=Math.min(forwardRoom,gap)
        }
      }
    }
    const follow=(gap:number,speed:number)=>{
      forwardRoom=Math.min(forwardRoom,gap-.45)
      const safe=Math.max(0,gap-1.7)
      const target=Math.min(speed+safe*.74,Math.sqrt(speed*speed+12*safe/motionScale))
      goal=Math.min(goal,target<.08?0:target)
    }
    const model=shapes[d.car.id]??shapes.mu7
    const playerX=model.width/2+.27+model.length/2*Math.abs(Math.sin(d.yaw))
    if (ahead>0 && ahead<130 && Math.abs(a.x-d.x)<rx+playerX) {
      const leader=stopped?0:Math.max(0,d.speed*a.dir)
      if(width===8 && ahead<46 && !a.parked && a.speed>leader+.5 && Math.abs(bypass-d.x)>rx+playerX)change(bypass)
      follow(ahead-rs-model.length/2-.25,leader)
    }
    for (const b of this.actors) {
      const ds = (b.s-a.s)*a.dir
      if (ds<=0 || ds>130 || b.flight || b.kind==='passenger') continue
      const size=span(b)
      const gap=ds-rs-size.s
      // Reserve the crossing until its occupant has passed our lane. A car
      // already straddling the crossing must be allowed to clear it.
      if(b.cross){
        if(gap<.1 || (b.x-a.x)*b.dir>rx+size.x+.15)continue
      }else if(Math.abs(a.x-b.x)>rx+size.x+.2)continue
      const leader=Math.max(0,b.vs*a.dir)
      if (gap<26 && goal>leader+1 && width===8 && !bike && !a.parked && !b.cross)change(bypass)
      follow(gap,leader)
    }
    // Stop at the taper if traffic prevents a merge.
    if(width===4 && a.dir>0 && Math.abs(a.x)+rx>5){
      const close=track.segments.find(sec=>sec.s>a.s && sec.lanes===1)
      if(close)follow(close.s-a.s-rs-taperLength,0)
    }
    a.speed = Math.min(approach(a.speed,goal,(goal>a.speed ? 3.5 : 8)*dt),Math.max(0,forwardRoom/step))
    const dx=a.lane-a.x
    const lateral=clamp(dx*2.5,-3.3,3.3)
    a.vx=approach(a.vx,lateral,8*dt)
    if(Math.abs(a.vx*dt)>Math.abs(dx))a.vx=dx/dt
    a.vs = a.speed*a.dir
    a.x += a.vx*dt
    a.s += a.vs*step
    const straight=a.dir===1?0:Math.PI
    const turn=Math.atan2(a.dir*a.vx,Math.max(rs*6,a.speed*motionScale))
    a.yaw = approach(a.yaw,straight-turn,.58*dt)
    const side=span(a).x+.21
    a.x=clamp(a.x*a.dir,side,edge(a.s)+1.15-side)*a.dir
  }

  // Traffic needs its own contact pass: player shape casts alone cannot keep
  // two NPCs apart. Resolve the axis that was still clear before this tick.
  separate(){
    const all=this.actors
    for(let pass=0;pass<6;pass++){
      let moved=false
      for(let i=0;i<all.length;i++){
        const a=all[i]
        if(a.flight||a.kind==='passenger')continue
        for(let j=0;j<i;j++){
          const b=all[j]
          const ds=a.s-b.s,dx=a.x-b.x
          if(b.flight||b.kind==='passenger'||Math.abs(ds)>11||Math.abs(dx)>6)continue
          const A=span(a),B=span(b)
          const w=A.x+B.x+.06,l=A.s+B.s+.06
          const xGap=w-Math.abs(dx),sGap=l-Math.abs(ds)
          if(xGap<=.00001||sGap<=.00001)continue
          moved=true
          const oldX=a.prevX-b.prevX,oldS=a.prevS-b.prevS
          if(Math.abs(oldX)>=w-.02 || (Math.abs(oldS)<l-.02 && xGap<sGap)){
            const side=Math.sign(oldX||dx||1)
            const da=Math.max(0,side*(a.prevX-a.x)),db=Math.max(0,side*(b.x-b.prevX))
            const share=da+db>0?da/(da+db):.5
            const gap=(w-side*dx)*side
            a.x+=share*gap
            b.x-=(1-share)*gap
            if(a.vx*side<0)a.vx=0
            if(b.vx*side>0)b.vx=0
          }else{
            const side=Math.sign(oldS||ds||1)
            const da=Math.max(0,side*(a.prevS-a.s)),db=Math.max(0,side*(b.s-b.prevS))
            const share=da+db>0?da/(da+db):a.cross?0:b.cross?1:a.dir===side?0:1
            const gap=(l-side*ds)*side
            a.s+=share*gap
            b.s-=(1-share)*gap
            for(const [rear,lead,sign] of [[a,b,-side],[b,a,side]] as const){
              if(rear.cross||rear.dir!==sign)continue
              rear.speed=Math.min(rear.speed,Math.max(0,lead.vs*sign))
              rear.vs=rear.speed*sign
              rear.shove=0
              if(rear.kind==='heavy' && lead.dir!==sign && !lead.cross){
                const lanes=edge(rear.s)===8?[-2,-6]:[-2]
                rear.lane=lanes.find(x=>Math.abs(lead.x-x)>3&&this.clear(rear,x))??rear.lane
              }
            }
          }
        }
      }
      if(!moved)break
    }
  }

  step(dt:number) {
    const d = this.d
    const density = track.time==='noon' ? 1 : 1.5
    if (d.s+245>=this.nextSpawn) {
      this.nextSpawn = d.s+245+ (35+this.rand()*80)/density
      this.vehicle(this.nextSpawn,1)
    }
    if ((this.nextOncoming-=dt)<=0) {
      this.nextOncoming = (1.5+this.rand()*2.8)/density
      this.vehicle(d.s+180,-1)
    }
    if ((this.nextCar-=dt)<=0) {
      this.nextCar = (7+this.rand()*7)/density
      this.vehicle(d.s-85,1)
    }
    if ((this.nextCrossing-=dt)<=0 && this.actors.length<42) {
      this.nextCrossing = 2+this.rand()*2
      this.crossings()
    }
    for (let i=this.actors.length-1;i>=0;--i) {
      const a = this.actors[i]
      if (a.hit && !a.cross && a.kind!=='heavy' && (Math.abs(d.s-a.s)>14 || Math.abs(d.x-a.x)>4)) a.hit=false
      if (a.flight ? a.flight.time>=a.flight.duration :
        a.kind!=='passenger' && (a.s<d.s-105 || a.s>d.s+380 || a.s>track.length-14 || (a.cross && a.x*a.dir>edge(a.s)+5))) {
        this.actors.splice(i,1)
      } else {
        a.prevX=a.x;a.prevS=a.s
        this.move(a,dt)
        if(a.shove){
          a.s+=a.shove*dt
          a.shove=approach(a.shove,0,13*dt)
        }
      }
    }
    this.separate()
  }
}
