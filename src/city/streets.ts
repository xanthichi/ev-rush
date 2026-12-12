import { roadEdge, segment, stopLine, taperLength, track } from '../track'
import { seeded } from './atlas'
import { Batch, type Catalog } from './batch'

const pi = Math.PI
const white = 0xe6e8e4, yellow = 0xf5ba37, steel = 0x899ba8, black = 0x243349
const curb = 0xabb5bd
const crossing = (s:number, radius:number) => track.crossings.some(c=>Math.abs(c-s)<radius)
const zone = (s:number) => track.segments.indexOf(segment(s))
const edge = roadEdge
const trees = [0x488250,0x69a245,0x648e38,0x478d63,0x71aa55]
const facades = [0x7d9db0,0x7294a3,0xbdcbca,0x4c6470,0xf2e6d0,0xdde3eb,0xcca98a,0xb2c4c9]

function tree(b:Batch,x:number,s:number,h:number,rand:()=>number,evergreen=false) {
  b.box(0x685742,x,h*.31,s,.26,h*.62,.26)
  b.box(0xd1d1c3,x,.7,s,.286,1.4,.286)
  const k = Math.floor(rand()*trees.length)
  for (let i=0;i<3;i++) {
    const offset = (i-1)*h*.171
    const w = h*(evergreen ? .38 : .517)
    b.shape('ball',trees[(k+i)%trees.length],x+(rand()-.5)*1.6,h*(i===1?.812:.68),s+offset,
      w,h*(evergreen ? .79 : .627),w,.65*rand())
  }
  b.shape('shadow',0xffffff,x-.3,.218,s+.2,1.9,1,2.17)
}

function streetLamp(b:Batch,dir:number,w:number,s:number) {
  const x=dir*(w+2.23)
  b.box(steel,x,4.604,s,.129,9.207,.129)
  b.box(0x627182,x,1.042,s,.251,2.084,.251)
  b.box(steel,x-dir*1.188,9.413,s,2.5,.106,.114,0,0,-dir*.209)
  b.box(steel,x-dir*2.7,9.646,s,1.367,.167,.497)
  b.shape('glow',track.time==='night'?0xffdf9e:0xf4fafb,x-dir*2.7,9.55,s,1.172,.04,.353)
}

function building(b:Batch,dir:number,s:number,depth:number,rand:()=>number) {
  const z=zone(s), office=z<4, elevated=z===3
  const delivery=z===0 && s<35 && dir===1
  const shops=z===2 || z===5 || (z===1 && rand()<.5)
  const w = 14+rand()*9
  const h = delivery ? 9 : z===5 ? 13+rand()*11 :
    z>=6 ? 26+rand()*22 : z===2 ? 24+rand()*26 : 37+rand()*56
  const side = edge(s)+(elevated?15:z===5?5.4:7.9)+rand()*(elevated?26:3)
  const x = (side + w*.5) * dir
  const index = delivery ? 1 : (office?0:4)+Math.floor(rand()*4)
  const skin = facades[index], face = -dir*pi/2
  const y = elevated ? -16 : 0
  b.box(skin,x,y+h/2,s,w,h,depth)
  const stories = Math.max(1,Math.round((h-4.5)/35))
  const floor = (h-4.5) / stories
  for (let i=0; i<stories; i++) {
    const mid = y+4.125+floor*(i+.5)
    for (const end of [-1,1])
      b.sign('wall'+index,x,mid,s+end*(depth*.5+.031),w-.473,floor,end===1?pi:0)
    b.sign('wall'+index,dir*(side-.037),mid,s,depth-.529,floor,face)
  }
  b.box(0xd1dade,x,y+h,s,w+.287,.55,depth+.309)
  b.box(steel,x,y+h+.674,s,w*.413,1.48,depth*.338)
  if (elevated) return
  b.shape('shadow',0xffffff,side*dir,.17,s,6,1,depth*.891)
  b.box(0x2d5168,dir*(side-.087),2.083,s,.286,3.927,depth-.291)
  b.box(0xb6c2c8,dir*(side-.34),4.243,s,1.134,.254,depth+.08)
  for (let i=1.2; i<depth; i+=2.611)
    b.box(0xacc1c7,dir*(side-.238),2.03,s-depth/2+i,.123,3.68,.097)
  if (delivery) {
    b.sign('text0',dir*(side-.398),3.16,s,11,1.984,face)
    b.box(white,dir*(side-1.44),4.479,s,3,.249,14.5)
  }
  if (shops) {
    const splits=Math.max(1,Math.round(depth/8.8)), shop=depth/splits
    for (let i=0;i<splits;i++) {
      const p = s + shop*(i+.5) - depth/2
      b.sign('shop'+Math.floor(rand()*12),dir*(side-.481),3.261,p,shop-.224,1.496,face)
      b.box(steel,dir*(side-.756),2.446,p,1.517,.15,shop-.282)
      b.box(skin,dir*(side-.282),1.214,p-shop/2,.486,2.278,.502)
    }
  }
  if (z===6) {
    b.box(0xb7afa5,dir*(edge(s)+5.343),.568,s,.194,.968,depth)
    b.box(0x426d41,dir*(edge(s)+5.665),.993,s,.435,.558,depth)
    for (let i=1;i<depth;i+=3.2)
      b.box(0x8e8074,dir*(edge(s)+5.343),1,s-depth/2+i,.54,2,.48)
  }
}

function arrows(b:Batch,x:number,s:number,dir=1) {
  b.box(white,x,.013,s,.143,.015,3.9)
  for (const a of [-1,1])
    b.box(white,x+a*.292,.013,s+dir*1.367,.184,.015,1.393,a*dir*.462)
}

function crossingKit(b:Batch,s:number) {
  const w=edge(s)
  for (const dir of [-1,1]) {
    b.road((w+1.58+20)*dir,0,s,40,11.5)
    const z = s+dir*8
    for (let x=-w+.443;x<w;x+=.881) b.box(white,x,.011,z,.456,.011,3.322)
    b.box(white,-dir*w/2,.012,s+dir*stopLine,w,.014,.354)
    b.box(yellow,dir*(w+21),.012,s,37,.013,.149)
    b.box(white,dir*(w+1.118),.012,s,.289,.014,11.03)
    const pole = dir*(w+1.194)
    b.box(steel,pole,2.923,s+dir*10,.237,5.849,.237)
    b.box(steel,dir*(w*.713+.24),5.632,s+dir*10,w*.653+1.998,.183,.167)
    for (let lane=2; lane<w; lane+=4) arrows(b,lane*dir,s-dir*21,dir)
  }
}

function cameraPole(b:Batch,s:number) {
  const w=edge(s)
  b.box(steel,w+1.38,3.386,s,.25,6.77,.25)
  b.box(steel,.1,6.581,s,w*2+2.775,.248,.245)
  for (let x=-w+2; x<w; x+=4) {
    b.box(steel,x,6.203,s,.075,.66,.076)
    b.box(0xf1f3f2,x,5.98,s,.398,.359,.817,0,.223)
    b.box(black,x,5.897,s-.4,.274,.221,.049,0,.223)
    b.box(0x364e59,x+.538,6.316,s,.582,.365,.184)
    b.box(0xc5d1cb,x+.538,6.307,s-.095,.406,.248,.024)
  }
}

function cantilever(b:Batch,s:number,sign:number) {
  const w = edge(s), x = w+1.9
  const length = w*.5+4.487
  b.box(steel,x,4.119,s,.305,8.235,.305)
  b.box(steel,x-length/2,7.76,s,length,.19,.22)
  b.box(steel,x-length/2,6.622,s,length,.19,.22)
  b.box(0xe8efec,w/2,7.181,s-.166,6.731,1.927,.081)
  b.sign('text'+sign,w/2,7.181,s-.222,6.594,1.801)
}

function shelter(b:Batch,x:number,s:number) {
  b.box(steel,x,2.862,s,2.652,.16,7.414)
  b.box(0x5f889a,x+1.036,1.393,s,.098,2.491,6.65)
  b.sign('text12',x-.9,2.573,s,6.042,.63,-pi/2)
  for (const side of [-1,1]) b.box(black,x,.454,s+side*1.59,.456,.233,2.686)
  b.box(0xf0f3ee,x-.42,1.545,s-2.855,1.008,2.383,.14)
  b.box(0x186f6b,x-.42,2.415,s-2.938,.913,.446,.052)
}

function roadside(b:Batch,dir:number,s:number,rand:()=>number) {
  const z=zone(s), overpass=z===3, highway=z===4, w=edge(s)
  if (crossing(s,8)) return
  const x=dir*(w+1.624)
  if (overpass || highway) {
    const shift=edge(s-5)-edge(s+5),angle=dir*Math.atan2(shift,10),length=Math.hypot(10,shift)
    b.box(overpass?0xa7b1b9:0xb1b89b,dir*(w+1.6),.33,s,.494,.67,length,angle)
    b.box(0xd5dce0,dir*(w+1.568),.799,s,.304,.231,length,angle)
    b.box(white,dir*(w+1.285),.453,s,.06,.18,.807)
    b.box(yellow,dir*(w+1.25),.453,s,.029,.119,.634)
    if (overpass) {
      b.box(0x81a9b7,x,1.925,s,.14,2.087,10)
      for (let i=0; i<4; i++) b.box(0x4d6977,x-dir*.067,1.29+i*.549,s,.108,.059,10)
      for (let i=0; i<3; i++) b.box(steel,x-dir*.07,1.951,s-4.96+i*3.333,.189,2.35,.147)
    }
  } else {
    b.box(curb,x,.105,s,.33,.209,10)
    b.box(0x8f9a9c,dir*(w+5.759),.078,s,8.046,.152,10)
    b.box(0xc7cbcc,dir*(w+4.933),.151,s,5.714,.021,9.952)
    b.box(0xcabb83,dir*(w+3.331),.168,s,.399,.027,10)
    if (s<track.length-18 && !crossing(s,16)) {
      b.box(0x64934c,dir*(w+2.145),.226,s,1.236,.132,9.68)
      if (rand()<.684) b.box(0x4c793d,dir*(w+2.217),.419,s,.809,.438,7.985)
    }
  }
  if (s<track.length-20 && !crossing(s,15)) {
    if (s%40===5) streetLamp(b,dir,w,s)
    else if (!overpass && (z!==5 || rand()>.373)) {
      const pos=dir*(w+(highway ? 4.652+rand()*7 : 2.489))
      tree(b,pos,s,4.576+rand()*3.092,rand,highway)
      if (!highway && dir===1) {
        b.shape('shadow',0xffffff,pos-2.962,.012,s+1.62,4.394,1,3.743)
        b.shape('shadow',0xffffff,pos-1.226,.016,s+.879,3.13,1,.217,.546)
      }
    }
  }
}

function tenMeters(b:Batch,s:number,rand:()=>number) {
  const w=edge(s), z=zone(s)
  b.road(0,0,s,2*(Math.max(edge(s-5),w)+1.58),10)
  if (z!==3) b.box(z===4?0x6e9d50:0x9aa1a0,0,-.234,s,220,.163,10)
  for (const dir of [-1,1]) {
    if (!crossing(s,9)) {
      b.box(yellow,.135*dir,.008,s,.109,.008,10)
      const shift=edge(s-5)-edge(s+5)
      b.box(white,dir*w,.007,s,.149,.008,Math.hypot(10,shift),dir*Math.atan2(shift,10))
      if (w===8) b.box(white,dir*4,.009,s,.179,.011,4)
    }
    roadside(b,dir,s,rand)
  }
}

function garage(b:Batch) {
  const s = track.length
  b.road(0,0,s+3.499,15,7)
  b.box(0xa6b2ae,0,-.272,s+3.5,180,.437,7)
  b.road(2,0-21*.17,s+28,6.8,42*Math.hypot(1,.17),-pi/2-Math.atan(.17))
  b.box(0x303843,2,1.097,s+34,7.092,18,.491)
  b.box(0x555f66,2,4.633,s+21,7.111,1.25,27)
  for (const side of [-1,1]) {
    b.box(0xacaeab,2+side*51.7,-.269,s+27,96,.425,40)
    b.box(0xe9e5dd,2+side*17.354,3.11,s+11,3,7.56,5.07)
    b.box(0x4a7f46,2+side*16,1.375,s+6.65,22.782,2.75,.791)
    b.box(0x838c83,2+side*16,.494,s+6.443,22.922,.979,1.144)
    b.box(0x38474b,2+side*4.553,1.903,s+7.384,2.183,3.805,.226)
    for (let i=0;i<8;i++) b.box(0x7d9196,2+side*(3.64+.258*i),1.899,s+7.22,.084,3.789,.101)
    b.box(0xcdd7d7,2+side*3.6,-1.864,s+21,.686,14.748,27)
    b.box(0xe0e4df,2+side*9.95,2.361,s+12,13.151,5.28,9)
    b.box(0x313f42,2+side*9.95,1.181,s+7.431,13.15,.487,.221)
    for (let i=0;i<10;i++) {
      const z=s+7.5+i*2.7
      b.box(0xe9ab28,2+side*3.188,1.4-i*.459,z,.165,.195,2.746,0,-.168)
      b.box(black,2+side*3.09,.749-i*.459,z,.218,1.32,.22)
      b.box(yellow,2+side*3.09,.825-i*.459,z,.225,.289,.225)
    }
  }
  for (let z=s+9;z<s+32;z+=3) b.shape('glow',0xe9ffff,2,3.976,z,4.46,.109,.287)
  b.box(0x304449,2,4.847,s+7.658,9.442,1.991,.69)
  b.sign('text1',2.667,4.811,s+7.29,7.455,1.583)
  b.sign('parking',-1.819,4.811,s+7.29,1.184,1.184)
  b.box(yellow,2,3.636,s+7.36,6.689,.135,.185)
  for(let i=-1;i<5.2;i+=.601)b.box(black,i,3.636,s+7.357,.277,.138,.189)
  b.box(0xe59420,-.267,.677,s+4,.48,1.354,.465)
  b.box(black,-.267,1.778,s+4,.28,1.179,.293)
  b.box(black,-.267,1.929,s+3.843,1.611,.558,.249)
  b.sign('text7',-.267,1.929,s+3.7,1.514,.454)
  b.box(0xfdfefa,-.267,2.349,s+3.781,.386,.249,.551)
  b.box(black,-.267,2.321,s+3.508,.182,.151,.031)
  b.box(0xc4d4db,0,13.533,s+15,36,17.33,12)
  b.sign('wall6',0,13.834,s+8.865,35.571,15.789)
}

export const chunkLength = 120
export function street(catalog:Catalog,start:number,mobile:boolean) {
  const b = new Batch(catalog)
  const end = Math.min(start+chunkLength,track.length)
  const rand=seeded(941+start)
  const contains = (s:number) => start<=s && s<end
  for (let s=start+5;s<end;s+=10) tenMeters(b,s,rand)
  for (let p=start; p<end; p+=40) {
    for (const dir of [-1,1]) {
      const s=p+20, z=zone(s)
      if (z===4) {
        b.shape('ball',rand()>.5?0x6c9b68:0x558c6a,dir*(54+rand()*25),-1,s,67,19+rand()*44,56)
        for (let i=0;i<(mobile?3:6);i++) b.shape('ball',trees[Math.floor(rand()*5)],
          dir*(17+rand()*16),.8,p+rand()*40,11,6+rand()*11,9)
      } else {
        const plots = z===5 || z===2 ? 2 : 1
        const spacing=40/plots
        for (let i=0; i<plots;i++) {
          const location=p+(i+.5)*spacing
          if (!crossing(location,spacing/2+5) && location<track.length-21)
            building(b,dir,location,spacing-1.3-rand()*3.837,rand)
        }
        if (z<5 || rand()>.5) {
          const x=dir*(41+rand()*45), h=(z===3?12:25)+rand()*68
          b.box(0x81919a,x,h/2-1,s,26,h,28)
          if (!mobile) b.sign('wall'+Math.floor(rand()*4),x,h/2-1,s-14.07,25,h*.957)
        }
      }
    }
  }
  for (const s of track.crossings) {
    if (contains(s)) crossingKit(b,s)
    if (contains(s-16)) cameraPole(b,s-16)
  }
  for (const s of track.highwayCameras) if (contains(s)) cameraPole(b,s)
  for (const [i,item] of track.segments.entries()) {
    const p=item.s+12
    if (!contains(p)) continue
    const x=item.lanes*4+1.467
    b.box(steel,x,1.764,p,.114,3.53,.114)
    b.sign('speed'+item.limit,x,3.327,p-.124,1.373,1.373)
    if (i===1 || i===3 || i===4 || i===5 || i===6) cantilever(b,p+49,
      i===1 ? 8 : i===3 ? 9 : i===4 ? 10 : i===5 ? 11 : 14)
    if (i && item.lanes<track.segments[i-1].lanes) {
      const s=item.s
      for (const dir of [-1,1]) {
        for(let j=0;j<8;j++){
          const at=s-(j+.5)*taperLength/8
          b.box(yellow,dir*(edge(at)+1.26),.55,at,.068,.18,1.3,dir*Math.atan(4/taperLength))
        }
      }
    }
  }
  for (const s of [162,593,1014,1289,5688,6282]) if (contains(s) && s<track.length)
    shelter(b,edge(s)+4.428,s)
  if (start<=track.length && end===track.length && start!==end) garage(b)
  b.commit()
  return b
}
