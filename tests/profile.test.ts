import {test} from 'node:test'
import assert from 'node:assert/strict'
import {score,record,load,time} from '../src/profile'
import {start} from '../src/sim/index'
import {cars} from '../src/cars'

test('score uses subsecond times, counts halves and does not floor negative totals',()=>{
  assert.equal(score({elapsed:270.25,hp:80,stars:1.5,failed:false}).total,7570238)
  assert.equal(score({elapsed:450.72,hp:20,stars:4,failed:false}).total,-2167738)
  assert.equal(time(451.5),'07:31.50')
})
test('fast failures are not fastest finishes',async()=>{
  const p=load(),sim=await start(cars[0]),d=sim.state
  Object.assign(d,{elapsed:310,distance:6800})
  record(p,d)
  Object.assign(d,{elapsed:120,distance:3100,failed:true,hp:0})
  record(p,d)
  const r=p.ranks[d.car.id]
  assert.equal(p.wrecks,1);assert.equal(p.total,9900)
  assert.equal(r.best,310);assert.ok(r.low<0&&r.high>0)
  sim.dispose()
})

test('damaged fields and removed swatches do not wipe valid driving history',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'localStorage',previous)
    else Reflect.deleteProperty(globalThis,'localStorage')
  })
  const row={runs:2,high:2,low:-8,best:326}
  let json=JSON.stringify({paint:null,ranks:{tm3:row,mu7:{low:'oops'}},plate:'bad',volume:9,total:1324})
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>json}})
  const p=load()
  assert.match(p.plate,/^D[A-Z0-9]{5}$/)
  assert.deepEqual(p.ranks,{tm3:row})
  assert.deepEqual(p.paint,{})
  assert.equal(p.total,1324)
  assert.equal(p.volume,.55)
  json=JSON.stringify({paint:{mu7:99,m10:1},car:'removed',ranks:null})
  assert.deepEqual(load().paint,{m10:1})
  assert.equal(load().car,'mu7')
  json='{"car":'
  assert.deepEqual(load().ranks,{})
})
