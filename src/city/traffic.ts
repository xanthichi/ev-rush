import type { Drive, NPC } from '../contracts'
import { light, segment, track } from '../track'
import type { Batch } from './batch'

const colors = [0xc23b3b,0xb3c7ce,0x385475,0xcdcbd0,0xd9dde0,0x445555,0xececec,0x373945,0x7da4b3]
const shirts = [0xffb04f,0xeb7463,0x3d759e,0x56a992,0xe9eef3,0xf290c1]
const truckPaint=[0xbd2925,0xff9d25,0x238574,0x2a5892,0xe5e7e9,0x6c4959]
const black = 0x212531, steel = 0x989fa8
const halfTurn = Math.PI / 2

// A limb is anchored by its upper joint, with +s pointing forward in the
// pedestrian's local frame. Positive pitch swings its lower end forward.
function limb(b:Batch,color:number,x:number,y:number,s:number,length:number,angle:number,size:number){
  const dy=length*Math.cos(angle),ds=length*Math.sin(angle)
  b.box(color,x,y-dy/2,s+ds/2,size,length+.012,size,0,angle)
  return {y:y-dy,s:s+ds}
}

function pedestrian(b:Batch, n:NPC, time:number) {
  const riding = n.kind === 'bike', waving = n.kind === 'passenger'
  const shirt = shirts[Math.abs(n.id) % shirts.length]
  const walking=!riding&&!waving&&n.speed>.01
  const phase=time*8+n.id
  const h = riding ? .09 : walking ? .024*Math.sin(phase)**2 : 0
  if(!n.flight)b.shape('shadow',0xffffff,0,.018,0, .85,1,riding ? 2 : 1)
  if (riding) {
    for (const d of [-.59,.59]) {
      b.shape('wheel',black,0,.23,d,.15,.46,.46)
      b.shape('wheel',steel,0,.23,d,.16,.25,.25)
    }
    b.box(shirt,0,.48,-.08,.42,.23,1.16)
    b.box(black,0,.69,-.25,.4,.15,.7)
    b.box(shirt,0,.72,.49,.38,.54,.27,0,.15)
    b.box(black,0,1,.39,.76,.07,.08)
    b.shape('glow',0xfff2c0,0,.87,.636,.28,.13,.04)
    b.shape('glow',0xff2b23,0,.55,-.68,.26,.12,.05)
    b.box(0xfdbd26,0,1,-.6,.55,.48,.4)
    b.box(black,0,1.19,-.6,.57,.04,.42)
  }
  b.box(shirt,0,1.105-h,0,.45,.57,.29)
  b.box(0xe4b08b,0,1.56-h,0,.297,.355,.28)
  b.box(riding ? 0xf6c53c : black,0,1.72-h,-.02,.34,.154,.34)
  for (const side of [-1,1]) {
    const lift = waving && side === 1
    if (riding) {
      b.box(black,.13 * side,.58,.16,.145,.41,.17)
      b.box(shirt,.28 * side,1.072,.18,.13,.153,.54,0,.45)
    } else {
      const x=.115*side
      const swing=walking?side*Math.sin(phase):0
      const bend=walking?Math.max(0,side*Math.cos(phase)):0
      const hip=.857-h
      const knee=limb(b,black,x,hip,0,.393,swing*.305+bend*.36,.156)
      const ankle=limb(b,black,x,knee.y,knee.s,.389,swing*.305-bend*.51,.142)
      b.box(0x1c2026,x,ankle.y-.032,ankle.s+.04,.16,.084,.244)
      if(lift)b.box(shirt,.3,1.496,.15,.143,.58,.17,0,.42,-.5)
      else limb(b,shirt,.295*side,1.332-h,0,.56,-swing*.33,.138)
    }
  }
  if (waving) {
    b.box(black,.461,1.84,.18,.12,.23,.04)
    b.shape('glow',0xe4f3ff,.461,1.84,.15,.09,.202,.023)
    const h = 2.57 + .08 * Math.sin(time * 5)
    for (const sign of [-1,1]) b.shape('glow',0xffcd16,.14*sign,h,0,.4,.14,.1,0,0,.75*sign)
  }
}

function car(b:Batch,n:NPC,close:boolean) {
  const cab = n.kind === 'taxi', ride = n.kind === 'ride', van = n.kind === 'van'
  const paint = ride ? 0xf3f3f3 : cab ? 0xf5ba38 : colors[Math.abs(n.id) % colors.length]
  if (van) {
    b.box(paint,0,1.053,0,1.85,1.64,4.47)
    b.box(0x335062,0,1.41,0,1.865,.667,4.51)
    for (let i = -2; i <= 2; ++i) b.box(paint,0,1.41,i*1.035,1.87,.69,.083)
  } else {
    b.shape('body',paint,0,.578,0,1.85,.86,4.5)
    b.shape('glass',0x203849,0,1.16,-.15,1.755,.56,3.04)
    b.box(paint,0,1.44,-.2,1.334,.041,1.287)
    if (close) {
      for (const side of [-1,1]) {
        b.box(black,.791*side,1.137,-.115,.043,.498,.102,0,0,side*.187)
        b.box(paint,.963*side,1.024,.767,.194,.102,.208)
        for (const s of [-.765,.4]) b.box(steel,.921 * side,.832,s,.026,.037,.155)
      }
    }
  }
  if (cab) {
    b.box(0x158f81,0,.617,0,1.873,.274,3.77)
    b.box(0x168b7d,0,1.56,-.08,.72,.222,.29)
    b.sign('text6',0,1.56,-.227,.71,.205)
    b.sign('text6',0,1.56,.07,.71,.205,Math.PI)
  }
  if (ride) {
    for (const side of [-1,1]) b.sign('text2',.94*side,.633,0,1.79,.41,side*halfTurn)
    b.sign('text2',0,1.106,-1.38,1.259,.26,0,-.55)
  }
  b.box(black,0,.445,2.17,1.262,.193,.157)
  if (close) {
    b.box(black,0,.317,-2.148,1.705,.103,.148)
    b.box(black,0,.764,-2.24,1.486,.066,.043)
    b.box(steel,0,.792,-2.267,.164,.066,.018)
    b.box(0x708086,0,.362,2.25,.927,.036,.014)
    if (!van) b.box(paint,0,.889,-2.09,1.606,.055,.141)
  }
  for (const side of [-1,1]) {
    b.shape('glow',n.speed<1 ? 0xff3831 : 0xdd2526,.603*side,.774,-2.173,.482,.102,.18,side*.202)
    if (close) {
      b.shape('glow',0xce2424,.694*side,.702,-2.162,.237,.048,.157,side*.202)
      b.box(steel,.808*side,.343,-2.141,.088,.044,.152)
    }
    b.shape('glow',0xffffd6,.626*side,.727,2.13,.447,.134,.24)
    b.box((ride || n.id%3 === 0) ? 0x6fd590 : 0x1261ad,0,.587,side * 2.26,.43,.154,.031)
  }
}

function hauler(b:Batch,n:NPC,close:boolean) {
  const bus = n.kind === 'bus', heavy = n.kind === 'heavy'
  const paint = heavy ? truckPaint[n.id%truckPaint.length] : 0x298dc0
  if (bus) {
    b.box(0xeeeedd,0,1.738,0,2.439,2.923,9.96)
    b.box(0x283c49,0,2.15,0,2.457,1.582,9.991)
    for (let i=-3; i<=3; i++) b.box(black,0,2.2,i*1.37,2.48,1.66,.081)
    b.box(0x129885,0,.856,0,2.488,.599,10.01)
    b.box(0xc6cacc,0,3.25,0,1.686,.18,6.7)
    for (const side of [-1,1]) b.sign('text3',0,2.768,side*5.016,1.864,.431,side > 0 ? Math.PI : 0)
  } else {
    b.box(black,0,.706,0,2.317,.6,8.98)
    b.box(paint,0,1.81,3.104,2.454,2.53,2.766)
    b.box(0x1f3543,0,2.405,3.23,2.5,1.039,2.583)
    b.box(paint,0,3.229,2.85,2.306,.58,1.94)
    b.box(black,0,1.045,4.5,1.596,1.061,.104)
    for (let i=0; i<4; i++) b.box(steel,0,.784+i*.146,4.561,1.555,.04,.05)
    b.sign('text15',0,1.619,4.582,1.48,.38,Math.PI)
    b.box(0xd9ddde,0,2.295,-1.475,2.5,2.827,6.03)
    b.box(0x5e6770,0,2.296,-4.494,.062,2.706,.029)
    for (const side of [-1,1]) {
      b.sign('text4',1.257*side,2.529,-1.457,4.602,1.084,side*halfTurn)
      if (close) b.box(black,1.295*side,2.33,4.277,.24,.477,.166)
    }
  }
  for (const side of [-1,1]) {
    b.shape('glow',0xff2d26,.99*side,.68,bus?-5:-4.512,.339,.244,.1)
    b.shape('glow',0xfff8d8,.99*side,.68,bus?5:4.519,.348,.244,.1)
  }
}

function vehicle(b:Batch,n:NPC,close:boolean) {
  const big = n.kind === 'heavy' || n.kind === 'truck' || n.kind === 'bus'
  const length = big ? 9.6 : 4.5, width = big ? 2.44 : 1.85
  b.shape('shadow',0xffffff,-.23,.023,.23,width*1.5,1,length*1.174)
  if (big) hauler(b,n,close)
  else car(b,n,close)
  const d = big ? .94 : .679
  const axles = big ? [-3.121,-1.994,3.089] : [-1.377,1.338]
  for (const s of axles) {
    b.shape('wheel',0x171c21,0,d*.5,s,width*1.024,d,d)
    if (close) b.shape('wheel',steel,0,d*.5,s,width*1.036,d*.597,d*.597)
  }
}

function signals(b:Batch,s:number,time:number) {
  const color = light(s,time), half = segment(s).lanes * 2
  for (const dir of [-1,1]) {
    const x = half*dir, z = s+dir*10
    b.box(0x1a2428,x,5.258,z,2.19,.891,.354)
    for (let i=-1; i<=1; ++i) {
      const paint = i===-1 ? color==='red' ? 0xff2020 : 0x692e32 :
        i===0 ? color==='yellow' ? 0xffc208 : 0x564c2b :
          color==='green' ? 0x3bfa7c : 0x1e523f
      b.shape('light',paint,x+i*.637*dir,5.248,z-.21*dir,.564,.564,.085)
    }
  }
}

function parking(b:Batch, s:number, elapsed:number) {
  const x = segment(s).lanes*4-1.1
  for (const side of [-1,1]) {
    b.shape('glow',0x32f6a0,x,.04,s+8*side,3.7,.018,.122)
    b.shape('glow',0x32f6a0,x+side*1.8,.04,s,.122,.018,16)
  }
  b.sign('parking',x,.055,s,2.4,3.4,0,-halfTurn)
  b.sign('parking',x,3.4+Math.sin(elapsed*5)*.13,s+7,1.4,1.4)
}

export function traffic(b:Batch,state:Drive,finishSeconds:number,range:number) {
  b.begin()
  for (const n of state.npcs) {
    const distance = Math.abs(n.s-state.s)
    if (distance>range) continue
    if(n.flight){
      const {time,duration,vx}=n.flight
      const t=time/duration, tilt=Math.sin(Math.PI*t)
      b.reset()
      b.shape('shadow',0xffffff,n.x,.018,n.s,1,1,1.5)
      b.anchor(n.x,7*time*(duration-time),n.s,n.yaw,tilt*1.1,Math.sign(vx)*tilt*.8)
    }else b.anchor(n.x,0,n.s,n.yaw)
    switch(n.kind) {
      case 'person': case 'passenger': case 'bike':
        pedestrian(b,n,state.elapsed)
        break
      default:
        vehicle(b,n,distance<57)
    }
  }
  b.reset()
  for (const s of track.crossings) if (Math.abs(s-state.s)<range) signals(b,s,state.elapsed)
  if (state.stop!==null && Math.abs(state.stop-state.s)<range) parking(b,state.stop,state.elapsed)
  if (state.s>track.length-range) {
    const angle = Math.max(0,Math.min(1,finishSeconds-1))*1.54
    const c = Math.cos(angle), h = Math.sin(angle)
    b.box(0xf2f4f4,-.267+2.19*c,.984+2.19*h,track.length+4,4.38,.141,.105,0,0,angle)
    for (let i=.25; i<4.37; i+=.528)
      b.box(0xd93432,-.267+i*c,.984+i*h,track.length+4,.257,.149,.109,0,0,angle)
    if (finishSeconds>0) b.sign('text5',-.267,1.929,track.length+3.656,1.514,.454)
  }
  b.commit()
}
