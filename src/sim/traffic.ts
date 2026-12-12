import type { Drive, NPC, NPCType } from '../contracts'
import { light, segment, stopLine, track } from '../track'

export const clamp = (x:number, lo:number, hi:number) => Math.max(lo, Math.min(x,hi))
export const approach = (x:number, target:number, amount:number) => x + clamp(target-x,-amount,amount)
export const edge = (s:number) => segment(s).lanes * 4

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
}

export const halfSize:Record<NPCType,[number,number]> = {
  car:[1.06,2.28], taxi:[1.06,2.28], ride:[1.06,2.28], van:[1,2.4], truck:[1.42,4.6],
  bus:[1.27,5.04], heavy:[1.42,4.6], bike:[.39,.9], person:[.28,.28], passenger:[.28,.28],
}

const kinds:NPCType[] = ['car','car','car','car','van','taxi','ride','bus','bike','bike']
const expressKinds:NPCType[] = ['car','car','car','truck','van','truck','ride']
const express = (s:number) => segment(s).limit >= 80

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
      lane:x, parked:0, action:2+this.rand()*6, hit:false, passed:false,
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
    const s = d.s + clamp((d.speed+23)*3.8,100,230)
    if (s >= track.length-40) return
    const wide = edge(s) > 4 && edge(d.s) > 4
    const target = clamp(Math.round((d.x-2)/4)*4+2,wide ? -6 : -2,wide ? 6 : 2)
    this.add('heavy',target,s,-1)
    d.stats['遭遇重卡']++
    if (wide && this.rand() < .25) {
      for (const lane of [-6,-2,2,6]) {
        if (lane===target || lane===(target===2 ? 6 : 2)) continue
        this.add('heavy',lane,s,-1)
        d.stats['遭遇重卡']++
      }
    }
  }

  private vehicle(s:number,dir:number) {
    if (s<15 || s>track.length-65 || track.crossings.some(c=>Math.abs(c-s)<15)) return
    let count = 0
    for (const n of this.actors) if (!n.cross && n.dir===dir && n.kind!=='passenger') count++
    if (count>=(edge(s)>4 ? 9 : 5)) return
    const list = express(s) ? expressKinds : kinds
    const kind = list[Math.floor(this.rand()*list.length)]
    const lane = dir*(kind==='bike' ? edge(s)-.6 : edge(s)>4 && this.rand()<.5 ? 6 : 2)
    if (this.actors.some(n=>Math.abs(n.x-lane)<2.2 && Math.abs(n.s-s)<18)) return
    this.add(kind,lane,s,dir)
  }

  private crossings() {
    const d = this.d
    for (const c of track.crossings) {
      if (c-d.s < -25 || c-d.s>170) continue
      const red = light(c,d.elapsed)==='red'
      const dir = this.rand()<.5 ? -1 : 1
      if (red && light(c,d.elapsed+3)==='red') this.add('car',-(edge(c)+4)*dir,c+2*dir,dir,true)
      if (red || this.rand()<.3) {
        const kind = this.rand()<.45 ? 'bike' : 'person'
        const s = c + (this.rand()<.5 ? -8 : 8)
        this.add(kind,-(edge(c)+1)*dir,s,dir,true)
      }
    }
  }

  private clear(a:Actor,lane:number) {
    return !this.actors.some(b=>a!==b && Math.abs(b.x-lane)<2.4 && Math.abs(b.s-a.s)<(a.aggressive?7:14))
  }

  private move(a:Actor,dt:number) {
    const d = this.d
    if (a.kind==='passenger') return
    if (a.cross) {
      const near = Math.abs(d.s-a.s)<3.8 && (d.x-a.x)*a.dir>0 && Math.abs(d.x-a.x)<3.8
      if (near && Math.abs(d.speed)<.5) {
        a.s = approach(a.s,d.s+(d.s>a.s ? -4 : 4),a.speed*dt)
      }
      a.vx = a.dir*a.speed
      a.x += a.vx*dt
      return
    }
    if (a.kind==='heavy') {
      const ds = a.s-d.s
      // An approaching truck stays committed to its lane until it makes
      // contact. It yields earlier if a repair has already stopped the player.
      if ((d.task || a.hit) && ds>0 && ds<60 && Math.abs(d.x-a.lane)<2.9) {
        const lanes=edge(a.s)>4?[-6,-2,2,6]:[-2,2]
        const free=lanes.filter(x=>Math.abs(x-d.x)>2.9&&this.clear(a,x))
        a.lane=free.sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x))[0]??a.lane
      }
      const wait=(a.hit||d.task) && ds>0 && ds<12 && Math.abs(a.x-d.x)<2.9
      a.speed = wait ? 0 : approach(a.speed,a.cruise,6*dt)
      a.vs = -a.speed
      a.vx = clamp((a.lane-a.x)*3,-6,6)
      a.x += a.vx*dt
      a.s -= a.speed*dt
      if (!a.passed && a.s<d.s-8) {
        a.passed = true
        if (!a.hit) d.stats['躲避重卡']++
      }
      return
    }

    const bike = a.kind==='bike'
    const width = Math.min(edge(a.s),edge(a.s+a.dir*55))
    const bypass = (8-Math.abs(a.lane))*a.dir
    const ahead = (d.s-a.s)*a.dir
    const stopped = d.task !== null || Math.abs(d.speed)<.1 || d.lostWheel
    const [rx,rs] = halfSize[a.kind]
    a.action -= dt
    a.parked = Math.max(0,a.parked-dt)
    if (a.action<=0) {
      a.action = (bike ? 1 : 3)+this.rand()*(bike ? 2 : 6)
      if (bike && a.aggressive) a.lane = (.8+this.rand()*(width-1.25))*a.dir
      else if (!express(a.s) && ['taxi','ride','bus'].includes(a.kind) && this.rand()<.16) {
        a.lane = (width-.95)*a.dir
        a.parked = 3+this.rand()*2
        a.action = 18
      } else if (width>4 && a.aggressive && this.clear(a,bypass)) {
        a.lane = bypass
      } else if (!bike && (a.lane*a.dir>6 || a.lane*a.dir<0)) {
        a.lane = (width-2)*a.dir
      }
    }
    if (width===4 && a.lane*a.dir>5) a.lane = (bike ? 3.4 : 2)*a.dir
    if ((a.lane*a.dir<0 || a.lane*a.dir>width) && ahead<-12 && this.clear(a,2*a.dir)) a.lane = 2*a.dir
    const limit = Math.min(segment(a.s).limit,segment(a.s+a.dir*30).limit)/3.6
    let goal = bike ? a.cruise : limit*a.cruise
    if (a.parked>0 && Math.abs(a.x-a.lane)<1) goal = 0
    if (!bike || !a.aggressive) {
      for (const c of track.crossings) {
        const gap = (c-a.s)*a.dir-stopLine-rs
        if (gap>-.2 && gap<60 && light(c,d.elapsed)!=='green') goal = Math.min(goal,Math.sqrt(Math.max(0,10*gap)))
      }
    }
    let forwardRoom = Infinity
    if (ahead>0 && ahead<65 && Math.abs(a.x-d.x)<rx+1.25) {
      const facing = (d.gear==='R' ? -1 : 1)!==a.dir
      const blocking = stopped || facing || a.speed>Math.abs(d.speed)+1
      if (blocking && ahead<38 && !a.parked && Math.abs(a.lane-d.x)<rx+1.5) {
        const alternate = width>4 ? bypass : -2*a.dir
        if (this.clear(a,alternate) && (width>4 || d.task || d.gear==='P' || facing)) {
          a.lane = alternate
          a.parked = 0
          a.action = 5
        } else if (facing && stopped && ahead<10) {
          a.lane = Math.sign(a.x)* (width+.65)
        }
      }
      if (blocking) goal = Math.min(goal,Math.max(0,ahead-4-rs)+(facing ? 0 : Math.abs(d.speed)))
      forwardRoom = ahead-2.5-rs
    }
    for (const b of this.actors) {
      const ds = (b.s-a.s)*a.dir
      if (ds<=0 || ds>45 || b.cross || b.dir!==a.dir || b.kind==='heavy') continue
      if (Math.abs(a.x-b.x)>rx+halfSize[b.kind][0]+.15 || b.kind==='passenger') continue
      const gap = ds-rs-halfSize[b.kind][1]-1.4
      forwardRoom = Math.min(forwardRoom,gap+1.1)
      if (gap<20 && goal>b.speed && width>4 && !bike && a.parked<=0 && Math.abs(a.lane-a.x)<.25 && this.clear(a,bypass)) {
        a.lane = bypass
        a.action = 5
      }
      goal = Math.min(goal, Math.max(0,gap*.7+b.speed))
    }
    a.speed = Math.min(approach(a.speed,goal,(goal>a.speed ? 3.5 : 8)*dt),Math.max(0,forwardRoom/dt))
    a.vx = clamp(3*(a.lane-a.x),-3.6,3.6)
    a.vs = a.speed*a.dir
    a.x += a.vx*dt
    a.s += a.vs*dt
    a.yaw = (a.dir===1 ? 0 : Math.PI) - Math.atan2(a.dir*a.vx,Math.max(9,a.speed))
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
      if (a.kind!=='passenger' && (a.s<d.s-105 || a.s>d.s+380 || a.s>track.length-14 || (a.cross && a.x*a.dir>edge(a.s)+5))) {
        this.actors.splice(i,1)
      } else {
        a.prevX=a.x;a.prevS=a.s
        this.move(a,dt)
      }
    }
  }
}
