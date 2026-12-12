import type { Controls, Drive, Task } from '../contracts'
import { motionScale, track } from '../track'
import { approach, edge, type Actor, type Traffic } from './traffic'

export function damage(d:Drive,amount:number){
  d.hp-=amount*.5
}

export interface EventContext {
  d:Drive
  traffic:Traffic
  rand:()=>number
  interrupt:(task:Task)=>void
}
export interface CarEvents {
  assist?:boolean
  onBrake?:()=>boolean
  onSolve?:(task:Task)=>void
  answerRide?:(accept:boolean)=>void
  onGrass?:()=>void
  update?:(dt:number, input:Controls)=>void
  takeover?:(dt:number)=>boolean
  drift?:()=>number
}

function mu7({d,rand}:EventContext):CarEvents {
  d.stats = { '失控次数':0, '绿化带接触次数':0 }
  let next = 20, slipTime = 0, push = 0, mode = 0
  return {
    update(dt,input) {
      slipTime = Math.max(0,slipTime-dt)
      if (d.elapsed+1e-8 < next) return
      next = d.elapsed+20
      if (Math.abs(d.speed)<1 || rand() >= (input.gas ? .5 : .2)) return
      d.stats['失控次数']++
      mode = Math.floor(rand()*3)
      slipTime = [1.1,2.7,2][mode]
      push = (rand()<.5 ? -1 : 1)*(2.8+Math.min(5,Math.abs(d.speed)*.1))
      if (mode===2) push = Math.sign(d.x || 1)*Math.abs(push)
      d.cues.push('skid')
    },
    drift() {
      if (!slipTime || Math.abs(d.speed)<1) return 0
      if (mode===0) return push*(1.05+slipTime*.35)
      if (mode===1) return push*(1-slipTime/2.7)
      return push*.85
    },
    onGrass() { d.stats['绿化带接触次数']++ },
  }
}

function m10({d,rand,interrupt}:EventContext):CarEvents {
  d.stats = {'更换轮胎':0}
  const count = rand()<.5 ? 2 : 3
  const wheelAt = Array.from({length:count},(_,i)=>track.length*(i+.25+rand()*.53)/count)
  return {
    assist:true,
    update() {
      if (d.s>=wheelAt[0] && d.speed>1 && !d.lostWheel) {
        wheelAt.shift()
        d.lostWheel = true
        damage(d,7.5)
        d.blind = d.ads = false
        d.cues.push('wheel')
      }
    },
    takeover(dt) {
      if (!d.lostWheel) return false
      d.braking = true
      d.speed = approach(d.speed,0,(11+Math.abs(d.speed)*2.5)*dt)
      if (!d.speed) interrupt('tire')
      return true
    },
    onSolve(task) {
      if (task==='tire') {
        d.lostWheel = false
        d.stats['更换轮胎']++
      }
    },
  }
}

function v800({d,rand}:EventContext):CarEvents {
  d.stats = {'刹车踏板断裂':0,'自动刹车':0}
  return {
    assist:true,
    onBrake() {
      if (!d.broken && rand()<.05) {
        damage(d,5)
        d.broken = true
        d.stats['刹车踏板断裂']++
        d.cues.push('snap')
      }
      return d.broken
    },
  }
}

function tm3({d,rand,interrupt}:EventContext):CarEvents {
  d.stats = { '刹车失灵':0,'自燃次数':0 }
  const fireAt = (.15+rand()*.7)*track.length
  let guaranteed = true, chance = .005, interval = 10
  return {
    onBrake() {
      const fail = rand()<.12
      if (fail) d.stats['刹车失灵']++
      return fail
    },
    update(dt) {
      if (Math.abs(d.speed)<.1) return
      if (guaranteed) {
        if (d.s < fireAt) return
        guaranteed = false
      } else {
        interval -= dt
        if (interval>0) return
        interval = 10
        if (rand()>=chance) return
        chance /= 2
      }
      interrupt('fire')
    },
  }
}

const chats = [
  '师傅，能不能快一点，我赶高铁。',
  '师傅，前面左转。',
  '师傅，你是不是绕路了？',
  '师傅，空调能不能开一下？',
  '师傅，你怎么在跟别人赛车啊？',
]

function sui({d,traffic,rand,interrupt}:EventContext):CarEvents {
  d.stats = {'完成订单':0, '累计乘客':0, '主动接单':0, '高速大单':0}
  const roll = rand()
  const orders = roll<.3 ? 2 : roll<.8 ? 3 : 4
  // Reserve spaced pickup windows on both sides of the expressway.
  const slots = [1+Math.floor(rand()*3),5+Math.floor(rand()*3)]
  if(orders>=3)slots.push(9+Math.floor(rand()*2))
  if(orders===4)slots.push(12+Math.floor(rand()*2))
  const urban = track.segments.filter(section=>section.limit>=30 && section.limit<=60)
  const stops = urban.flatMap(section=>{
    const next = track.segments[track.segments.indexOf(section)+1]?.s ?? track.length
    const candidates:number[] = []
    for (let s=section.s+60; s<next-45; s+=45) {
      if (!track.crossings.some(c=>Math.abs(c-s)<25)) candidates.push(s)
    }
    return candidates
  })
  const pickups=Array.from({length:15},(_,i)=>stops[Math.floor(i*stops.length/15)]??(i+1)*track.length/17)
  const freeway=track.segments.find(t=>t.limit>=80)
  const exit=freeway&&track.segments.find(t=>t.s>freeway.s&&t.limit<80)
  const passengers = pickups.map((s,i)=>{
    const express=!!(freeway&&exit&&s<freeway.s&&s>=freeway.s-500)
    const next=slots.find(slot=>slot>i && (!express||pickups[slot]>exit!.s))
    const end=next===undefined?track.length-60:pickups[next]-100
    const candidates=stops.filter(at=>at>=s+180 && at<=end &&
      (express ? at>=exit!.s && at<exit!.s+460 : at<=s+680 && (!freeway||s>freeway.s||at<freeway.s)))
    const long=candidates.filter(at=>at>=s+340)
    const choices=long.length?long:candidates
    const drop=choices[Math.floor(rand()*choices.length)]??Math.min(track.length-60,s+210)
    return {s,order:slots.includes(i),drop,express,actor:null as Actor|null,served:false,declined:false}
  })
  let selected:typeof passengers[number]|null = null
  let chat = 0, boarding = 0, manual=false
  const beside=(s:number)=>Math.abs(d.s-s)<=8 && d.x>=edge(s)-3 && d.speed===0
  function take(p:typeof passengers[number],voluntary:boolean){
    selected=p
    if(voluntary&&!p.order){
      const replacement=passengers.find(other=>other.order && !other.served && other.s>=p.s)
      if(replacement)replacement.order=false
    }
    p.served=true
    p.order=false
    d.offer=null
    boarding=0
    manual=voluntary
  }
  return {
    answerRide(accept){
      const p=passengers.find(p=>p.s===d.offer?.pickup)
      if(!p || selected || p.served || !beside(p.s))return
      d.offer=null
      if(accept)take(p,true)
      else p.declined=true
    },
    update(dt) {
      if(d.offer && !beside(d.offer.pickup))d.offer=null
      for (const p of passengers) {
        if(p.served)continue
        if (!p.actor && d.s>p.s-185) p.actor = traffic.passenger(p.s)
        if(!p.actor || selected)continue
        if(Math.abs(d.s-p.s)>12)p.declined=false
        if(p.declined)continue
        if(beside(p.s)){
          d.offer??={pickup:p.s,drop:p.drop,express:p.express}
        }else if(p.order && d.s>p.s-68 && d.s<p.s && d.speed>0 && d.stats['完成订单']<orders)take(p,false)
      }
      if (d.stop===null) return
      const delta = d.stop-d.s
      if (Math.abs(delta)<=7 && Math.abs(d.x-(edge(d.stop)-1.1))<=1.5 && d.speed===0) {
        d.stats['完成订单']++
        if(selected?.express)d.stats['高速大单']++
        if(manual)d.stats['主动接单']++
        const rider = traffic.passenger(d.s)
        rider.x = d.x+1.25
        rider.kind = 'person'
        rider.cross = true
        rider.speed = 1.5
        rider.hit = true
        d.stop = selected = null
        d.tail = d.bubble = ''
        d.cues.push('drop')
      } else if (delta < -7) d.bubble='师傅，开过了！'
      else if (delta<65) d.bubble='师傅，前面靠右停一下！'
      else if ((chat-=dt)<=0) {
        d.bubble=chats[Math.floor(rand()*chats.length)]
        chat=5
      }
    },
    takeover(dt) {
      if (!selected || d.stop!==null) return false
      const remaining = selected.s-d.s
      d.braking = true
      if(!manual){
        d.gear='D'
        d.x=approach(d.x,edge(selected.s)-1.1,6*dt)
        d.speed = remaining>.08 ? Math.min(remaining/(dt*motionScale),Math.sqrt(remaining*16/motionScale),d.speed+5*dt) : 0
      }else d.speed=0
      if (!d.speed && selected.actor) {
        boarding += dt
        selected.actor.s=approach(selected.actor.s,d.s,dt*5)
        selected.actor.x=approach(selected.actor.x,d.x+1,dt*1.6)
        if (boarding>=.75 && Math.abs(selected.actor.s-d.s)<.2 && selected.actor.x<=d.x+1.1) {
          const riderIndex = traffic.actors.indexOf(selected.actor)
          if (riderIndex>=0) traffic.actors.splice(riderIndex,1)
          d.tail=String(Math.floor(rand()*10000)).padStart(4,'0')
          d.bubble=`师傅，尾号 ${d.tail}。`
          d.cues.push('pickup')
          interrupt('code')
        }
      }
      return true
    },
    onSolve(task) {
      if (task!=='code' || !selected) return
      d.stats['累计乘客']++
      d.stop = selected.drop
      d.bubble=selected.express?'师傅，走高速，到老城区。':chats[Math.floor(rand()*chats.length)]
      chat=5
    },
  }
}

function mega({d,traffic,rand}:EventContext):CarEvents {
  d.stats = {'遭遇重卡':0, '躲避重卡':0}
  const interval=()=>(3+rand()*5)/.3
  let wait = interval()
  return {
    update(dt) {
      if (d.speed>1 && (wait-=dt)<=0) {
        wait = interval()
        traffic.trucks()
      }
    },
  }
}

export const events:Record<string, (ctx:EventContext)=>CarEvents> = { mu7,m10,v800,tm3,sui,mega }
