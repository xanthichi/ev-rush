import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cars} from '../src/cars'
import {shapes} from '../src/models/shapes'
import {start} from '../src/sim/index'
import {light,motionScale,segment,stopLine,track} from '../src/track'

const coast={gas:false,brake:false,steer:0}
function phaseTime(s:number,phase:number){
  return (42+phase-Math.floor(s/10)%42)%42
}

test('entering on green stays legal when the signal turns red before the cabin clears the line',async()=>{
  for(const car of cars)for(const s of track.crossings){
    const sim=await start(car,()=>.52),d=sim.state
    const entry=s-stopLine-shapes[car.id].length/2
    sim.shift('D')
    // Fast-forward through any mileage-triggered task before measuring the light.
    d.s=entry-.4;d.speed=.65
    sim.step(1,coast)
    if(d.task)sim.solve()
    d.s=entry-.035
    d.elapsed=phaseTime(s,23.8)
    assert.equal(light(s,d.elapsed),'green')
    while(d.s<s-stopLine+.04){
      d.npcs.length=0
      d.speed=.65/motionScale
      sim.step(.01,coast)
      assert.ok(d.elapsed<phaseTime(s,23.8)+6,'vehicle failed to clear line')
    }
    assert.equal(light(s,d.elapsed),'red')
    assert.equal(d.photo,null,`${car.id} at ${s}`)
    assert.equal(d.violations,0)
    assert.equal(d.stars,0)
    sim.dispose()
  }
})

test('a transition within a single physics step uses the signal at entry, not end of step',async()=>{
  const s=track.crossings[0]
  for(const phase of [26.99,27.001,42-.01,0]){
    const sim=await start(cars[0],()=>.5),d=sim.state
    sim.shift('D')
    d.elapsed=phaseTime(s,phase);d.speed=10
    d.s=s-stopLine-shapes.mu7.length/2-.03
    sim.step(1/60,coast)
    assert.deepEqual(d.photo?.reasons??[],phase>=27?['闯红灯']:[])
    sim.dispose()
  }
})

test('green only permits speeding and wrong-way citations, using displayed km/h',async()=>{
  for(const s of [...track.crossings,...track.highwayCameras]){
    const limit=segment(s).limit
    for(const [excess,x,expected] of [[.35,2,[]],[3,2,['超速']],[0,-2,['逆行']],[4,-2,['超速','逆行']]] as const){
      const sim=await start(cars[0],()=>.5),d=sim.state
      sim.shift('D')
      d.s=s-(track.crossings.includes(s)?stopLine+shapes.mu7.length/2:0)-.04
      d.elapsed=phaseTime(s,5);d.speed=(limit+excess)/3.6;d.x=x
      sim.step(.01,coast)
      assert.deepEqual(d.photo?.reasons??[],expected)
      assert.equal(d.stars,.5*expected.length)
      assert.equal(d.cues.filter(c=>c==='camera').length,Number(!!expected.length))
      sim.dispose()
    }
  }
})

test('backing behind a stop line to wait does not count as entering on red again',async()=>{
  const sim=await start(cars[0],()=>.5),d=sim.state,s=track.crossings[0]
  d.s=s-stopLine+.12;d.elapsed=phaseTime(s,30)
  sim.shift('R');d.speed=-4
  sim.step(1,coast)
  assert.ok(d.s<s-stopLine)
  assert.equal(d.photo,null)
  sim.dispose()
})
