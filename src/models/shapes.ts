import { Bodywork, lin, metal, tau, type P } from './geometry'
import { CanvasTexture, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three'

interface Silhouette {
  length:number; width:number; height:number; radius:number; wheelbase:number; belt:number;
  nose:number; tail:number; cabin:[number,number,number,number]; blades:number; mark:string; badge:string
  axleOffset:number; tracks:[number,number]; tireWidth:[number,number]
}

// Cabin knots are normalized longitudinal positions: cowl, A pillar, C pillar, rear deck.
export const shapes: Record<string, Silhouette> = {
  mu7: {length:5.115,width:1.97,height:1.465,radius:.359,wheelbase:3,belt:1.004,nose:.767,tail:1.025,cabin:[-.437,-.042,.245,.883],
    axleOffset:-.0505,tracks:[1.672,1.649],tireWidth:[.265,.305],blades:5,mark:'M17 76V24H30L50 49L70 24H83V76H69V46L50 70L31 46V76ZM42 78H58V89H42Z',badge:'D A M A I'},
  m10: {length:5.402,width:2.026,height:1.845,radius:.41,wheelbase:3.236,belt:1.213,nose:1.035,tail:1.258,cabin:[-.49,-.172,.779,.974],
    axleOffset:-.104,tracks:[1.739,1.718],tireWidth:[.265,.285],blades:10,mark:'M8 78L39 20H54L24 78ZM41 78L63 31L92 78H75L65 59L57 78Z',badge:'J I A N G   J I E'},
  v800:{length:5.495,width:2.006,height:1.85,radius:.384,wheelbase:3.43,belt:1.19,nose:1.024,tail:1.227,cabin:[-.647,-.233,.828,.989],
    axleOffset:-.0925,tracks:[1.728,1.734],tireWidth:[.255,.255],blades:26,mark:'M50 5L87 22L78 64L50 91L22 64L13 22ZM50 18L26 30L32 58L50 75L68 58L74 30ZM32 36H66L45 56H62L50 67L34 54L53 42H32Z',badge:'Z U N   V 8 0 0'},
  tm3:{length:4.724,width:1.85,height:1.431,radius:.335,wheelbase:2.875,belt:.973,nose:.707,tail:1.052,cabin:[-.503,-.063,.286,.892],
    axleOffset:-.0525,tracks:[1.582,1.56],tireWidth:[.235,.265],blades:5,mark:'M6 25Q18 10 44 11L50 22L57 11Q82 10 94 25L74 42L64 31L59 73L50 91L41 73L36 31L26 42Z',badge:'T  M  3'},
  sui:{length:4.84,width:1.9,height:1.498,radius:.332,wheelbase:2.8,belt:1.01,nose:.818,tail:1.085,cabin:[-.514,-.095,.281,.815],
    axleOffset:-.042,tracks:[1.62,1.62],tireWidth:[.225,.225],blades:10,mark:'M5 50C5 12 95 12 95 50C95 88 5 88 5 50ZM13 50C13 79 87 79 87 50C87 21 13 21 13 50ZM30 34H72V42H40V47H72V66H30V58H62V54H30Z',badge:'S U I'},
  mega:{length:5.355,width:1.965,height:1.85,radius:.363,wheelbase:3.3,belt:1.109,nose:.829,tail:1.214,cabin:[-.824,-.105,.818,.99],
    axleOffset:-.089,tracks:[1.689,1.689],tireWidth:[.245,.245],blades:5,mark:'M12 23H48L59 36H12ZM12 44H56L64 57H33V67H70V79H12ZM60 23H86V79H77Z',badge:'M E G A'},
}

export function logo(id:string) {
  const shape = shapes[id] || shapes.mu7
  const field = id === 'mu7' ? '<rect x="4" y="4" width="92" height="92" rx="22" fill="#242832" stroke="#cdd1d9" stroke-width="4"/>' : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${field}<path fill-rule="evenodd" fill="#eef2f7" d="${shape.mark}"/></svg>`
}

type Painter = (c:CanvasRenderingContext2D, w:number, h:number)=>void
export function decal(w:number,h:number,paint:Painter) {
  const canvas = document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  paint(canvas.getContext('2d')!, w, h)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return new MeshBasicMaterial({map,side:DoubleSide,alphaTest:.27})
}

export function registration(value:string) {
  return decal(512,144,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#e9ffe2')
    grad.addColorStop(1,'#38df66')
    c.fillStyle=grad
    c.fillRect(0,0,w,h)
    c.fillStyle=c.strokeStyle='#13241a'
    c.lineWidth=5
    c.strokeRect(7,7,w-14,h-14)
    c.textAlign='center'
    c.font='bold 96px "Microsoft YaHei", sans-serif'
    const chars = '缅A' + value.replace(/^缅A/,'').replace(/[^A-Za-z0-9]/g,'').slice(-6)
    ;[...chars].forEach((char,i) => c.fillText(char,49+i*57+(i>1?15:0),106,54))
    c.beginPath()
    c.arc(143,76,7,0,tau)
    c.fill()
  })
}

// One atlas for the sidewall and spinner, shared by all four wheels.
function sidewall(id:string,r:number,body:Bodywork){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')!
  c.translate(256,256)
  const dial=c.createRadialGradient(0,0,202,0,0,255)
  dial.addColorStop(0,'#101113');dial.addColorStop(.34,'#1a1c1f')
  dial.addColorStop(.8,'#161719');dial.addColorStop(1,'#0f1011')
  c.fillStyle=dial;c.fillRect(-256,-256,512,512)
  c.strokeStyle='#393939'
  for(const radius of [208,213,246,250]){
    c.beginPath();c.arc(0,0,radius,0,tau);c.stroke()
  }
  c.font='bold italic 17px Arial';c.textAlign='center';c.fillStyle='#454648'
  for(const [i,word] of [id==='mu7'?'SPORT R':id==='tm3'?'VECTOR S':'TOURING', 'RADIAL', 'EV MOTION', 'XL'].entries()){
    c.save();c.rotate(i*tau/4-(word.length-1)*.032)
    for(const letter of word){c.fillText(letter,0,-223);c.rotate(.064)}
    c.restore()
  }
  c.save();c.scale(.35,.35);c.translate(-50,-50)
  c.fillStyle='#dbdfe3';c.fill(new Path2D((shapes[id]??shapes.mu7).mark),'evenodd');c.restore()
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace;map.anisotropy=4
  const tire=new MeshStandardMaterial({map,roughness:.62,side:DoubleSide})
  const annulus=(inner:number,outer:number,offset:number)=>{
    const scale=outer<.1?.5/r:.537/r
    body.grid(tire,64,2,(u,v)=>{
      const dist=lin(inner,outer,v)
      return [r*(offset+.003*Math.sin(Math.PI*v)),r*dist*Math.sin(u*tau),r*dist*Math.cos(u*tau)]
    },([,y,z])=>[.5-z*scale,.5+y*scale])
  }
  annulus(.753,.927,.336);annulus(0,.071,.355)
}

// Tyre profile is spun around the X axle; paired spokes and hub have separate finishes.
export function createWheel(id:string,detailed=false) {
  const {radius:r,blades} = shapes[id] || shapes.mu7
  const bw = new Bodywork(detailed)
  const sport=id==='mu7'||id==='tm3', disc=id==='v800',chamfer=id==='m10'||id==='sui'
  const rubber=metal(0x101113,.01,.73), rim=metal(sport?0x1e2024:0x2a3036,.73,.223)
  const accent=metal(id==='mu7'?0x43484b:0xc3cbd3,.75,.21), rotor=metal(0x787c81,.49,.39)
  const point=(x:number,radius:number,angle:number):P=>[x*r,Math.sin(angle)*radius*r,Math.cos(angle)*radius*r]
  const profile=(m:typeof rim,path:number[][])=>{
    bw.grid(m,56,path.length-1,(u,v)=>{
      const segment=v*(path.length-1),i=Math.min(path.length-2,Math.floor(segment))
      const x=lin(path[i][0],path[i+1][0],segment-i),y=lin(path[i][1],path[i+1][1],segment-i)
      return point(x,y,u*tau)
    })
  }
  profile(rubber,[[-.29,.72],[-.325,.93],[-.27,.99],[-.20,1],[-.12,.983],[-.105,1],[.1,1],[.12,.982],[.15,1],[.22,1],[.28,.99],[.32,.95],[.331,.89],[.316,.728]])
  sidewall(id,r,bw)
  profile(rubber,[[.333,.921],[.34,.931],[.327,.94]])
  profile(rubber,[[.327,.758],[.34,.766],[.333,.772]])
  // Small sidewall ribs wrap around to the tread, without a separate texture.
  for(let i=0;i<48;i++){
    const a=i*tau/48
    bw.grid(rubber,1,2,(u,v)=>point(.33-.105*v*v,.938+.063*v,a+.018*u-.06*v))
  }
  profile(rim,[[-.28,.73],[.329,.73],[.335,.69],[.299,.662],[-.28,.662]])
  profile(accent,[[.333,.743],[.342,.735],[.342,.724],[.337,.715]])
  if(id==='mu7')profile(metal(0xffc123,.31,.28),[[.341,.73],[.347,.722],[.345,.715]])
  profile(rim,[[.337,.712],[.317,.686],[.281,.655]])
  profile(rotor,[[.112,0],[.112,.587],[.126,.59],[.149,.577],[.149,.08],[.156,0]])
  if(sport)for(let i=0;i<18;i++){
    for(const offset of [0,1]){
      const angle=tau*(i+offset*.38)/18
      const [x,y,z]=point(.15,.47+.071*offset,angle)
      bw.grid(rubber,1,1,(u,v)=>[x,y+(u-.5)*.012,z+(v-.5)*.012])
    }
  }
  profile(rim,[[.16,0],[.19,.306],[.23,.289],[.24,.211],[.316,.175],[.321,0]])
  profile(accent,[[.321,.11],[.346,.095],[.348,.072],[.342,0]])
  profile(rim,[[.349,.071],[.351,.064],[.352,0]])
  for(let i=0;i<5;i++){
    const a=i*tau/5
    bw.oval(rubber,[.013,.015,.015],point(.332,.157,a))
    bw.oval(accent,[.011,.01,.01],point(.341,.157,a))
  }
  if(id==='mega'){
    profile(rim,[[.332,.109],[.349,.285],[.34,.551],[.335,.625],[.341,.704]])
    profile(accent,[[.342,.694],[.345,.688],[.345,.68]])
    for(let i=0;i<30;i++)bw.grid(rubber,3,3,(u,v)=>point(.346,.586+.083*v,(i+.67*u-.16*v)*tau/30))
  }else if(disc) {
    profile(accent,[[.34,.109],[.316,.22],[.313,.265]])
    profile(rim,[[.248,.246],[.237,.531],[.301,.675]])
    profile(accent,[[.335,.693],[.35,.685],[.348,.649]])
  }
  if(id!=='mega')for(let i=0;i<blades;i++){
    const a=i*tau/blades
    if(disc||id==='m10'){
      const spoke=(u:number,v:number,d:number)=>{
        const spread=disc?.18:.32
        const angle=a+(u-.5)*tau/blades*lin(disc?.57:.82,spread,v)
        return point(.326-.023*Math.sin(Math.PI*v)+d,lin(.168,.722,v),angle)
      }
      bw.grid(accent,4,10,(u,v)=>spoke(u,v,.009*Math.sin(Math.PI*u)))
      for(const side of [0,1])bw.grid(rim,3,10,(u,v)=>spoke(side,v,-u*.054))
      if(!disc)bw.grid(rim,3,10,(u,v)=>spoke(.155+u*.69,v,.013))
      continue
    }
    const blade=(u:number,v:number,d:number)=> {
      const sweep=id==='tm3'?.28:id==='mu7'?-.126:.092
      const span=id==='tm3'?.62:chamfer?.46:id==='mu7'?.181:.305
      const angle = a+v**1.8*sweep+(u-.5)*tau/blades*lin(.81,span,v)
      return point(.267+d+.047*Math.cos((v+.07)*tau)+.044*v,lin(.17,.708,v),angle)
    }
    bw.grid(rim,3,7,(u,v)=>blade(u,v,.014*Math.sin(u*Math.PI)))
    for(const side of [0,1])bw.grid(rim,1,7,(u,v)=>blade(side,v,-u*.044))
    bw.grid(accent,1,7,(u,v)=>blade(u*(chamfer?.47:.153),v,.005+.013*u))
    if (id==='mu7'||id==='sui'){
      const fork=(u:number,v:number,d=0)=>blade(.53+v*(id==='mu7'?1.94:.92)+u*.584,v,d)
      bw.grid(rim,2,7,(u,v)=>fork(u,v,.011))
      bw.grid(accent,1,7,(u,v)=>fork(u*.31,v,.021))
      bw.grid(rim,1,7,(u,v)=>fork(1,v,.012-u*.062))
    }
    if(id==='tm3'){
      bw.grid(rim,2,6,(u,v)=>blade(1.11+u*.282,v,.011))
      bw.grid(accent,1,6,(u,v)=>blade(1.11+u*.066,v,.014))
    }
  }
  const wheel=bw.finish()
  wheel.name='wheel'
  return wheel
}
