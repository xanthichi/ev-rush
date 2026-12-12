import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import type { Car, Controls, Drive } from '../src/contracts'
import { start } from '../src/sim/index'
import { light, track } from '../src/track'

const idle: Controls = { gas:false, brake:false, steer:0 }
const gas = { ...idle, gas:true }
const brake = { ...idle, brake:true }
function car(id:string):Car {
  return {
    id, top:240, zero:5, handling:80, braking:90, batteryLevel:100,
    name:id, slogan:'', description:'', colors:[],
  }
}

test('new trips start parked and require a manual shift even with throttle held', async () => {
  const sim = await start(car('mu7'))
  const d = sim.state
  sim.step(3, gas)
  assert.deepEqual([d.gear,d.speed,d.s,d.x], ['P',0,0,2])
  assert.ok(Math.abs(d.elapsed - 3) < 1e-6)
  sim.shift('D')
  sim.step(1, gas)
  sim.shift('R')
  assert.equal(d.gear, 'D')
  assert.ok(d.s > 0 && d.speed > 0)
  sim.step(1, brake)
  assert.equal(d.speed, 0)
  const s = d.s
  sim.shift('R')
  sim.step(.5, gas)
  assert.ok(d.s < s)
  sim.dispose()
})

test('steering is continuous, recenters without snapping to a lane, and does nothing at rest', async () => {
  const sim = await start(car('mu7'))
  const d = sim.state
  sim.shift('D')
  sim.step(.5, {...idle,steer:1})
  assert.equal(d.x, 2)
  sim.step(1, {...gas,steer:.5})
  sim.step(1,gas)
  assert.ok(d.x > 2 && d.x < 6)
  assert.ok(Math.abs(d.yaw) < .01)
})

test('automatic braking and ads survive a snapped pedal; only open eyes allow disengagement', async () => {
  const sim = await start(car('v800'), () => .01)
  const d = sim.state
  sim.shift('D')
  sim.step(.1, brake)
  assert.ok(d.broken)
  assert.equal(d.hp,97.5)
  sim.toggleADS()
  assert.ok(d.blind && d.ads)
  sim.toggleADS()
  assert.ok(d.ads)
  sim.openEyes()
  sim.step(2.9,idle)
  assert.equal(d.blind,false)
  sim.step(.2,idle)
  assert.equal(d.blind,true)
  sim.openEyes()
  sim.toggleADS()
  assert.ok(!d.blind && !d.ads)
  sim.rescue()
  assert.ok(d.broken && d.hp === 97.5)
  assert.ok(d.elapsed >= 18.19)
})

test('brake failure is determined per press, not per frame', async () => {
  let result = .5
  const sim = await start(car('tm3'), () => result)
  const d = sim.state
  sim.shift('D')
  sim.step(1,gas)
  result = .01
  sim.step(.01,brake)
  result = .9
  sim.step(.3,brake)
  assert.equal(d.braking,false)
  assert.ok(d.speed > 0)
  sim.step(.1,idle)
  sim.step(.1,brake)
  assert.equal(d.braking,true)
})

test('one photo can record different violations but never duplicates the same violation', async () => {
  const sim = await start(car('mu7'), () => .55)
  const d = sim.state
  const intersection = track.crossings[0]
  sim.shift('D')
  d.s = intersection - 15
  d.x = -2
  d.speed = 40
  while (light(intersection,d.elapsed) !== 'red' || light(intersection,d.elapsed + 1) !== 'red') d.elapsed++
  sim.step(.5, gas)
  assert.equal(d.stars,1.5)
  assert.equal(d.violations,3)
  assert.equal(d.cues.filter(c => c === 'camera').length,1)
})

function noCars(d:Drive) {
  for (let i=d.npcs.length-1;i>=0;--i) if (d.npcs[i].kind!=='passenger') d.npcs.splice(i,1)
}

test('a wheel detaches in the current lane, coasts and stops; the repair still costs time', async () => {
  const sim = await start(car('m10'),()=>.5)
  const d = sim.state
  sim.shift('D')
  d.s = track.length*.18
  d.speed = 19
  sim.toggleADS()
  const x = d.x, s = d.s
  sim.step(.1,idle)
  assert.ok(d.lostWheel && !d.ads && !d.blind)
  assert.ok(d.speed>0 && d.s>s && d.x===x)
  const elapsed=d.elapsed
  sim.rescue()
  assert.equal(d.elapsed,elapsed,'unavailable rescue should not charge 15 seconds during wheel loss')
  sim.step(2,gas)
  assert.equal(d.task,'tire')
  assert.equal(d.speed,0)
  const stopped = d.s
  sim.step(4,gas)
  assert.equal(d.s,stopped)
  assert.ok(d.elapsed>6)
  sim.solve()
  assert.equal(d.task,null)
  assert.equal(d.hp,96.25)
  assert.equal(d.lostWheel,false)
  assert.equal(d.stats['更换轮胎'],1)
})

test('collision distance follows the selected player body length', async ()=>{
  for(const [id,hits] of [['mega',1],['tm3',0]] as const){
    const sim=await start(car(id),()=>.5),d=sim.state
    sim.shift('D')
    const front=d.npcs[0]
    d.npcs.splice(1)
    Object.assign(front,{kind:'car',s:4.98,x:d.x,lane:d.x,parked:5,speed:0})
    d.speed=4
    sim.step(.045,idle)
    assert.equal(d.crashes,hits,id)
    sim.dispose()
  }
})

test('parking clears the emergency brake warning immediately',async()=>{
  const sim=await start(car('v800'),()=>.5),d=sim.state
  sim.shift('D')
  Object.assign(d.npcs[0],{kind:'car',s:6,x:d.x,lane:d.x,parked:5,speed:0})
  sim.step(.05,gas)
  assert.equal(d.aeb,true)
  sim.shift('P')
  assert.equal(d.aeb,false)
  assert.equal(d.braking,false)
  sim.dispose()
})

test('collision fires are separate from the guaranteed Tm3 fire and fire damage reaches zero', async () => {
  let chance = .5
  const sim = await start(car('tm3'),()=>chance)
  const d = sim.state
  sim.shift('D')
  d.speed=20
  d.s=36
  const npc = d.npcs[0]
  npc.x=d.x
  npc.s=d.s+4.7
  chance=.01
  sim.step(.1,gas)
  assert.equal(d.crashes,1)
  assert.equal(d.task,'fire')
  const hp = d.hp
  sim.step(2,idle)
  assert.ok(Math.abs(d.hp-hp+2.5)<.001)
  sim.solve()
  chance=.5
  d.speed=10
  d.s=track.length*.5
  sim.step(.1,gas)
  assert.equal(d.task,'fire')
  assert.equal(d.stats['自燃次数'],2)
  sim.step(85,idle)
  assert.equal(d.failed,true)
  assert.equal(d.hp,0)
})

test('a zero steering command never counters a MU7 grip event automatically', async () => {
  const sim = await start(car('mu7'),()=>.2)
  const d = sim.state
  sim.shift('D')
  d.elapsed=19.95
  d.speed=20
  const input=Object.freeze({...gas})
  sim.step(.25,input)
  assert.equal(d.stats['失控次数'],1)
  assert.ok(d.x<2 && d.skidding)
  assert.equal(input.steer,0)
})

test('MU7 checks for a slide every 20 seconds at 20% coasting or 50% on throttle',async()=>{
  for(const input of [idle,gas]){
    const rate=input.gas?.5:.2
    for(const roll of [rate-.001,rate]){
      const sim=await start(car('mu7'),()=>roll),d=sim.state
      sim.shift('D')
      d.elapsed=19.95;d.speed=15
      sim.step(.15,input)
      assert.equal(d.stats['失控次数'],Number(roll<rate))
      sim.dispose()
    }
  }
})

test('MU7 rolls repeatedly without releasing the accelerator',async()=>{
  const sim=await start(car('mu7'),()=>.4),d=sim.state
  sim.shift('D')
  for(let i=0;i<240;i++){
    noCars(d)
    d.s=1800;d.x=2;d.speed=10
    sim.step(.25,gas)
  }
  assert.equal(d.stats['失控次数'],3)
  sim.dispose()
})

test('Mega trucks arrive at 30% frequency and keep at least one escape lane', async () => {
  const sim = await start(car('mega'),()=>.15)
  const d = sim.state
  sim.shift('D')
  d.speed=8
  for(let i=0;i<50;i++){
    noCars(d)
    assert.equal(d.stats['遭遇重卡'],0)
    sim.step(.25,gas)
  }
  sim.step(.05,gas)
  const lanes = d.npcs.filter(a=>a.kind==='heavy').map(a=>a.x)
  assert.ok(lanes.includes(2) && !lanes.includes(6))
  assert.equal(lanes.length,3)
  sim.step(.2,{...gas,steer:1})
  assert.deepEqual(d.npcs.filter(a=>a.kind==='heavy').map(a=>a.x),lanes)
})

test('fifteen riders include two to four orders, each requiring a complete stop in the bay', async () => {
  for (const [roll,expected] of [[.08,2],[.5,3],[.91,4]]) {
    const sim = await start(car('sui'),()=>roll)
    const d = sim.state
    sim.shift('D')
    const seen = new Set<number>()
    for (let i=0;i<1200 && !d.finished;i++) {
      noCars(d)
      sim.step(.25,gas)
      for (const n of d.npcs) if (n.kind==='passenger') seen.add(n.id)
      if (d.task==='code') {
        assert.equal(d.speed,0)
        assert.match(d.tail,/^\d{4}$/)
        sim.solve()
        assert.notEqual(d.stop,null)
        d.s=d.stop!
        d.speed=2
        sim.step(.1,idle)
        assert.notEqual(d.stop,null)
        sim.step(.3,brake)
        assert.equal(d.stop,null)
        assert.equal(d.gear,'D')
        d.x=2
      }
    }
    assert.equal(d.finished,true)
    assert.equal(seen.size,15)
    assert.equal(d.stats['完成订单'],expected)
    assert.equal(d.stats['累计乘客'],expected)
  }
})

test('a voluntary ride replaces an assigned pickup and counts only once at delivery',async()=>{
  const sim=await start(car('sui'),()=>.5),d=sim.state
  d.x=6.8;d.s=60
  sim.step(.1,idle)
  assert.ok(d.offer && d.offer.drop-d.s>=180)
  sim.answerRide(false)
  sim.step(.5,idle)
  assert.equal(d.offer,null)
  assert.equal(d.task,null)
  d.s=260
  sim.step(.1,idle)
  sim.answerRide(true)
  sim.answerRide(true)
  sim.step(1,idle)
  assert.equal(d.task,'code')
  assert.equal(d.gear,'P')
  sim.solve()
  assert.equal(d.stats['完成订单'],0)
  d.s=d.stop!
  sim.step(.1,idle)
  assert.equal(d.stats['主动接单'],1)
  assert.equal(d.stats['完成订单'],1)
  sim.shift('D')
  for(let i=0;i<1200&&!d.finished;i++){
    noCars(d)
    sim.step(.25,gas)
    if(d.task==='code'){
      sim.solve()
      d.s=d.stop!;d.speed=0
      d.x=d.s>5270?2.9:6.9
      sim.step(.1,idle)
    }
  }
  assert.equal(d.stats['完成订单'],3)
  assert.equal(d.stats['高速大单'],1)
  assert.ok(d.finished)
  sim.dispose()
})

test('cross-city bookings span the freeway and cannot be delivered on it',async()=>{
  const sim=await start(car('sui'),()=>.5),d=sim.state
  d.s=1070;d.x=6.5
  sim.step(.1,idle)
  assert.ok(d.offer?.express && d.offer.drop>=5270 && d.offer.drop-d.s>4000)
  sim.answerRide(true)
  sim.step(1,idle)
  sim.solve()
  assert.ok(d.stop!>5270)
  d.s=4200
  sim.step(.1,idle)
  assert.equal(d.stats['完成订单'],0)
  d.s=d.stop!;d.x=2.9
  sim.step(.1,idle)
  assert.equal(d.stats['完成订单'],1)
  assert.equal(d.stats['高速大单'],1)
  sim.dispose()
})

test('ADS traverses traffic and every intersection in a full trip with a fixed seed', async () => {
  let rng=14301
  const sim=await start(car('v800'),()=>((rng=Math.imul(rng,1664525)+1013904223)>>>0)/2**32)
  const d=sim.state
  sim.shift('D')
  sim.toggleADS()
  sim.step(720,idle)
  assert.equal(d.finished,true)
  assert.equal(d.s,track.length)
  assert.equal(d.crashes,0)
  assert.equal(d.violations,0)
  assert.ok(d.stats['自动刹车']>0)
  assert.ok(d.stats['ADS 里程 (km)']>=track.length/1000)
  assert.ok(d.elapsed<720)
})

test('roadside contact is counted once until the car moves clear', async () => {
  const sim = await start(car('mu7'),()=>.5)
  const d = sim.state
  sim.shift('D')
  d.x=8.3
  d.speed=16
  sim.step(.8,gas)
  assert.equal(d.crashes,1)
  assert.equal(d.stats['绿化带接触次数'],1)
  const hp = d.hp
  sim.step(.3,gas)
  assert.equal(d.hp,hp)
  d.x=6
  sim.step(.1,gas)
  d.x=8.3
  sim.step(.1,gas)
  assert.equal(d.crashes,2)
  assert.ok(d.hp<hp)
})

test('a crossing person adds one star; a bike adds a half regardless of camera coverage', async () => {
  for (const kind of ['person','bike'] as const) {
    const sim = await start(car('mu7'),()=>.5)
    const d = sim.state
    sim.shift('D')
    const actor = d.npcs[0]
    Object.assign(actor,{kind,cross:true,yaw:-Math.PI/2,speed:1,x:2,s:3})
    d.speed=22
    sim.step(.15,gas)
    assert.equal(d.crashes,1)
    assert.equal(d.stars,kind==='person' ? 1 : .5)
    assert.equal(d.violations,1)
  }
})
