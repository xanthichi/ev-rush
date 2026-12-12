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
    sim.step(1.3,{...gas,steer:-side*.5})
    assert.ok((d.s-750)*dir>3 && Math.abs(d.x)<7.6,`${gear} x=${d.x} s=${d.s}`)
    assert.equal(d.crashes,1)
    sim.dispose()
  }
})

test('the tail follows the steering wheel when reversing either way',async()=>{
  for(const steer of [-.5,.5]){
    const {sim,d}=await setup('tm3')
    sim.shift('R')
    d.s=3050
    const x=d.x
    sim.step(1.2,{...gas,steer})
    assert.ok(d.s<3050 && d.speed<0)
    assert.ok((d.x-x)*steer>0)
    assert.ok(d.yaw*steer>0)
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
    assert.ok(d.s<748 && d.s>741,`unexpected recoil in ${gear}: ${d.s}`)
    assert.equal(d.recoil,0)
    assert.equal(d.gear,gear)
    assert.equal(d.crashes,1)
    assert.ok(d.hp>=85&&d.hp<=91.25)
    assert.equal(d.cues.filter(c=>c==='crash').length,1)
    assert.ok(truck.s<d.s-8,'truck should leave the lane after the impact')
    assert.equal(d.stats['躲避重卡'],0)
    sim.dispose()
  }
})

test('two-way single lanes queue on their own side even for a player stopped on the yellow lines',async()=>{
  for(const mode of ['P','D','R','repair'] as const){
    const {sim,d,add}=await setup('v800')
    d.s=5670
    if(mode==='repair')d.task='tire'
    else sim.shift(mode)
    const queue=[]
    for(const dir of [-1,1]){
      d.x=2*dir
      queue.push(add('truck',d.s-dir*24,dir,13),add('bus',d.s-dir*42,dir,13),add('ride',d.s-dir*58,dir,13))
    }
    d.x=0
    for(let i=0;i<600;i++){
      sim.step(1/60,idle)
      for(const a of queue){
        assert.ok(a.lane*a.dir>0 && a.x*a.dir>halfSize[a.kind][0],`${mode}: ${a.kind} crossed center`)
        assert.ok((d.s-a.s)*a.dir>halfSize[a.kind][1]+shapes.v800.length/2)
        for(const b of queue)if(a!==b&&a.dir===b.dir)
          assert.ok(Math.abs(a.s-b.s)>=halfSize[a.kind][1]+halfSize[b.kind][1])
      }
    }
    assert.ok(queue.every(a=>a.speed===0),mode)
    assert.equal(d.crashes,0)
    d.x=2
    sim.step(2,idle)
    assert.ok(queue[0].speed>1,'cleared lane should restart')
    assert.equal(queue[3].speed,0)
    sim.dispose()
  }
})

test('a lane change is one continuous movement and cannot enter an occupied lane',async()=>{
  for(const blocked of [true,false]){
    const {sim,d,add}=await setup('mu7')
    d.s=3120
    const a=add('truck',3090,1,18)
    const bus=blocked?add('bus',3090,1,18):null
    if(bus)Object.assign(bus,{lane:6,x:6})
    for(let i=0;i<180;i++){
      const x=a.x,yaw=a.yaw
      sim.step(1/60,idle)
      assert.ok(Math.abs(a.yaw-yaw)<.011)
      assert.ok(a.x>=x-.00001)
      if(bus&&Math.abs(bus.s-a.s)<10)assert.ok(bus.x-a.x>=halfSize.bus[0]+halfSize.truck[0])
    }
    if(!blocked)assert.ok(a.x>5.9)
    sim.dispose()
  }
})

test('a turning bus and a merging truck cannot phase through one another',async()=>{
  const {sim,d,add}=await setup('mu7')
  d.s=3020
  const a=add('truck',3040,1,15),b=add('bus',3041,1,15)
  Object.assign(a,{lane:6,cooldown:5})
  Object.assign(b,{x:6,lane:2,cooldown:5})
  const truck=new RAPIER.Cuboid(...halfSize.truck),bus=new RAPIER.Cuboid(...halfSize.bus)
  for(let i=0;i<180;i++){
    sim.step(1/60,idle)
    const contact=truck.contactShape({x:0,y:0},a.yaw,bus,{x:b.x-a.x,y:b.s-a.s},b.yaw,0)
    assert.ok(!contact || contact.distance>=-.001)
    if(Math.abs(a.s-b.s)<9.64)assert.ok(a.x<b.x)
  }
  sim.dispose()
})

test('the narrowing rail deflects the car gradually without a one-frame lane jump',async()=>{
  for(const dir of [-1,1]){
    const {sim,d}=await setup('mu7')
    d.s=5225;d.x=7.4*dir;d.speed=32
    for(let i=0;i<140;i++){
      const x=d.x
      sim.step(1/60,gas)
      assert.ok(Math.abs(x-d.x)<.19,`jump at ${d.s}: ${x} -> ${d.x}`)
    }
    assert.ok(d.s>5270 && Math.abs(d.x)<4.4)
    assert.equal(d.crashes,1)
    sim.dispose()
  }
})

test('30 indicated km/h advances through the world at the old 45 km/h rate',async()=>{
  const {sim,d}=await setup('mu7')
  d.speed=30/3.6
  sim.step(1/60,idle)
  assert.equal(Math.round(d.speed*3.6),30)
  assert.equal(Math.round((d.s-750)*60*3.6),45)
  sim.dispose()
})

test('an airborne pedestrian or rider is hit once, clears the car and leaves the scene',async()=>{
  for(const kind of ['person','bike'] as const){
    const {sim,d,add}=await setup('mu7')
    d.s=3020
    const n=add(kind,d.s+6,1,1)
    Object.assign(n,{cross:true,yaw:-Math.PI/2})
    d.speed=21
    sim.step(.25,idle)
    assert.ok(n.flight && n.flight.time>0 && n.s>3026)
    sim.step(2,idle)
    assert.equal(d.crashes,1)
    assert.equal(d.stars,kind==='person'?1:.5)
    assert.ok(!d.npcs.includes(n))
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
  assert.equal(d.hp,85)
  sim.dispose()
})

test('a truck collision with fire applies impact only once, then burns at 1.25 HP/s',async()=>{
  const sim=await start(cars[5],()=>.01)
  const d=sim.state,a=d.npcs[0] as Actor
  d.npcs.splice(1)
  Object.assign(a,{kind:'heavy',x:2,lane:2,s:12,speed:23,vs:-23,cruise:23,dir:-1,yaw:Math.PI})
  for(let i=0;i<60&&!d.task;i++)sim.step(1/60,idle)
  assert.equal(d.task,'fire')
  assert.ok(Math.abs(d.hp-(100-(17.5+12.5*23/45)/2))<.001)
  const hp=d.hp
  sim.step(2,idle)
  assert.equal(d.crashes,1)
  assert.ok(Math.abs(d.hp-hp+2.5)<.001)
  sim.solve()
  sim.step(1,idle)
  assert.ok(Math.abs(d.hp-hp+2.5)<.001)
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
