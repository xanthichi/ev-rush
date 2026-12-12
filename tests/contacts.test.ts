import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cars} from '../src/cars'
import {shapes} from '../src/models/shapes'
import {start} from '../src/sim'
import {halfSize,type Actor} from '../src/sim/traffic'
import type {Controls,NPCType} from '../src/contracts'
import RAPIER from '@dimforge/rapier2d-compat'

const idle:Controls={gas:false,brake:false,steer:0}
const gas={...idle,gas:true}

async function setup(id='mega'){
  const sim=await start(cars.find(c=>c.id===id)!,()=>.5)
  const d=sim.state
  sim.shift('D')
  d.s=750
  const template=d.npcs[0] as Actor
  d.npcs.length=0
  function add(kind:NPCType,s:number,dir:number,speed:number){
    const actor={...template,kind,s,x:d.x,dir,lane:d.x,yaw:dir===1?0:Math.PI,
      cruise:kind==='heavy'?23:1,speed,vs:speed*dir,parked:speed?0:10,action:10}
    d.npcs.push(actor)
    return actor
  }
  return {sim,d,add}
}

test('the black MPV can pull off either shoulder in D or R at the second intersection',async()=>{
  for(const gear of ['D','R'] as const)for(const side of [-1,1]){
    const {sim,d}=await setup()
    const dir=gear==='D'?1:-1
    sim.shift(gear)
    d.x=8.4*side
    sim.step(1,gas)
    assert.ok(d.speed*dir>1,`cannot start in ${gear}`)
    sim.step(1.3,{...gas,steer:-dir*side*.5})
    assert.ok((d.s-750)*dir>3 && Math.abs(d.x)<7.6,`${gear} x=${d.x} s=${d.s}`)
    assert.equal(d.crashes,1)
    sim.dispose()
  }
})

test('the whole rotated body stays inside the highway rail, not just its center',async()=>{
  const {sim,d}=await setup('mu7')
  d.speed=45;d.s=3040;d.x=6
  const car=shapes.mu7
  for(let i=0;i<120;i++){
    sim.step(1/60,{...gas,steer:1})
    const extent=car.width/2*Math.abs(Math.cos(d.yaw))+car.length/2*Math.abs(Math.sin(d.yaw))
    assert.ok(d.x+extent<9.24,`outer body at ${d.x+extent}`)
  }
  assert.equal(d.crashes,1)
  sim.dispose()
})

test('oncoming heavy truck hits a stationary car once and never passes through it',async()=>{
  for(const gear of ['P','D'] as const){
    const {sim,d,add}=await setup()
    sim.shift(gear)
    const truck=add('heavy',765,-1,23)
    for(let i=0;i<240;i++){
      sim.step(1/60,idle)
      if(Math.abs(d.x-truck.x)<shapes.mega.width/2+1.25){
        assert.ok(truck.s-d.s>=shapes.mega.length/2+4.5-.002,`truck crossed in ${gear}: ${truck.s-d.s}`)
      }
    }
    assert.equal(d.s,750)
    assert.equal(d.crashes,1)
    assert.ok(d.hp>=70&&d.hp<=82.5)
    assert.equal(d.cues.filter(c=>c==='crash').length,1)
    assert.ok(truck.s<d.s-8,'truck should leave the lane after the impact')
    assert.equal(d.stats['躲避重卡'],0)
    sim.dispose()
  }
})

test('high relative speed and long frames do not let a truck tunnel through a moving car',async()=>{
  const {sim,d,add}=await setup()
  const truck=add('heavy',770,-1,23)
  d.speed=55
  sim.step(.25,gas)
  assert.equal(d.crashes,1)
  assert.ok(truck.s-d.s>7.17)
  assert.ok(d.hp<=72)
  sim.dispose()
})

test('a truck collision with fire applies impact only once, then burns at 2.5 HP/s',async()=>{
  const sim=await start(cars[5],()=>.01)
  const d=sim.state,a=d.npcs[0] as Actor
  d.npcs.splice(1)
  Object.assign(a,{kind:'heavy',x:2,lane:2,s:12,speed:23,vs:-23,cruise:23,dir:-1,yaw:Math.PI})
  for(let i=0;i<60&&!d.task;i++)sim.step(1/60,idle)
  assert.equal(d.task,'fire')
  assert.ok(Math.abs(d.hp-(100-17.5-12.5*23/45))<.001)
  const hp=d.hp
  sim.step(2,idle)
  assert.equal(d.crashes,1)
  assert.ok(Math.abs(d.hp-hp+5)<.001)
  sim.solve()
  sim.step(1,idle)
  assert.ok(Math.abs(d.hp-hp+5)<.001)
  sim.dispose()
})

test('a stopped lead vehicle stays solid with the throttle held, and steering still allows escape',async()=>{
  for(const kind of ['car','bus','truck'] as const){
    const {sim,d,add}=await setup('mu7')
    const front=add(kind,766,1,0)
    d.speed=38
    sim.step(2,gas)
    assert.equal(d.crashes,1)
    assert.ok(front.s-d.s>=shapes.mu7.length/2+halfSize[kind][1]-.002,kind)
    sim.step(1.7,{...gas,steer:.7})
    assert.ok(d.x>4.4,`unable to steer out of contact with ${kind}: ${d.x}`)
    sim.step(1.6,gas)
    assert.ok(d.s>front.s+halfSize[kind][1],`still blocked by ${kind}`)
    sim.dispose()
  }
})

test('reversing into traffic does not move a stationary obstacle through the car',async()=>{
  const {sim,d,add}=await setup('mu7')
  sim.shift('R')
  const rear=add('car',741,1,0)
  d.speed=-8
  sim.step(1.5,gas)
  assert.ok(d.s-rear.s>=shapes.mu7.length/2+halfSize.car[1]-.002)
  assert.equal(d.crashes,1)
  sim.dispose()
})

test('a moving vehicle cannot squeeze the player through the curb or overlap at the edge',async()=>{
  const {sim,d,add}=await setup('mu7')
  d.x=8.05
  const npc=add('ride',d.s+1,1,0)
  Object.assign(npc,{x:5.95,lane:7,parked:0})
  const car=new RAPIER.Cuboid(shapes.mu7.width/2,shapes.mu7.length/2)
  const other=new RAPIER.Cuboid(...halfSize.ride)
  for(let i=0;i<60;i++){
    sim.step(1/60,gas)
    assert.ok(d.x<8.21)
    const contact=car.contactShape({x:0,y:0},d.yaw,other,{x:npc.x-d.x,y:npc.s-d.s},npc.yaw,0)
    assert.ok(!contact||contact.distance>=-.002)
  }
  sim.dispose()
})

test('ADS stays on the correct side when another vehicle merges into its flank',async()=>{
  const {sim,d,add}=await setup('v800')
  d.x=1.25;d.speed=11
  const npc=add('ride',d.s+2.1,1,13)
  Object.assign(npc,{x:3.54,lane:2,parked:0,aggressive:true})
  sim.toggleADS()
  for(let i=0;i<85;i++){
    sim.step(1/60,idle)
    assert.ok(d.x>=shapes.v800.width/2,'ADS crossed the center line')
  }
  assert.equal(d.crashes,0)
  sim.dispose()
})
