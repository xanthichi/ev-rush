import { Bodywork, lin, metal, tau, type P } from './geometry'
import { CanvasTexture, DoubleSide, MeshBasicMaterial, SRGBColorSpace } from 'three'

interface Silhouette {
  length:number; width:number; height:number; radius:number; wheelbase:number; belt:number;
  nose:number; tail:number; cabin:[number,number,number,number]; blades:number; mark:string; badge:string
}

// Cabin knots are normalized longitudinal positions: cowl, A pillar, C pillar, rear deck.
export const shapes: Record<string, Silhouette> = {
  mu7: {length:5.07,width:1.98,height:1.44,radius:.365,wheelbase:3,belt:.96,nose:.625,tail:1.02,cabin:[-.514,-.106,.232,.82],blades:10,mark:'M17 76V24H30L50 49L70 24H83V76H69V46L50 70L31 46V76ZM42 78H58V89H42Z',badge:'D A M A I'},
  m10: {length:5.31,width:2.02,height:1.82,radius:.402,wheelbase:3.19,belt:1.181,nose:1.033,tail:1.196,cabin:[-.507,-.199,.724,.967],blades:18,mark:'M8 78L39 20H54L24 78ZM41 78L63 31L92 78H75L65 59L57 78Z',badge:'J I A N G   J I E'},
  v800:{length:5.38,width:2.01,height:1.893,radius:.378,wheelbase:3.265,belt:1.16,nose:.98,tail:1.204,cabin:[-.677,-.235,.84,.998],blades:16,mark:'M50 5L87 22L78 64L50 91L22 64L13 22ZM50 18L26 30L32 58L50 75L68 58L74 30ZM32 36H66L45 56H62L50 67L34 54L53 42H32Z',badge:'Z U N   V 8 0 0'},
  tm3:{length:4.72,width:1.865,height:1.431,radius:.343,wheelbase:2.875,belt:.929,nose:.627,tail:.953,cabin:[-.561,-.091,.223,.82],blades:5,mark:'M6 25Q18 10 44 11L50 22L57 11Q82 10 94 25L74 42L64 31L59 73L50 91L41 73L36 31L26 42Z',badge:'T  M  3'},
  sui:{length:4.805,width:1.869,height:1.487,radius:.338,wheelbase:2.718,belt:.952,nose:.784,tail:.988,cabin:[-.54,-.14,.278,.772],blades:10,mark:'M5 50C5 12 95 12 95 50C95 88 5 88 5 50ZM13 50C13 79 87 79 87 50C87 21 13 21 13 50ZM30 34H72V42H40V47H72V66H30V58H62V54H30Z',badge:'S U I'},
  mega:{length:5.352,width:1.965,height:1.858,radius:.371,wheelbase:3.29,belt:1.036,nose:.842,tail:1.179,cabin:[-.802,-.16,.587,.983],blades:8,mark:'M12 23H48L59 36H12ZM12 44H56L64 57H33V67H70V79H12ZM60 23H86V79H77Z',badge:'M E G A'},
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

// Tyre profile is spun around the X axle; paired spokes and hub have separate finishes.
export function createWheel(id:string) {
  const {radius:r,blades} = shapes[id] || shapes.mu7
  const bw = new Bodywork()
  const sport=id==='mu7'||id==='tm3', disc=id==='v800',chamfer=id==='m10'||id==='sui'
  const rubber=metal(0x161719,.01,.75), rim=metal(sport?0x171a20:0x2a3036,.67,.26)
  const accent=metal(id==='mu7'?0x8d9296:0xc3cbd3,.75,.21), rotor=metal(0x787c81,.49,.39)
  const point=(x:number,radius:number,angle:number):P=>[x*r,Math.sin(angle)*radius*r,Math.cos(angle)*radius*r]
  const profile=(m:typeof rim,path:number[][])=>{
    bw.grid(m,56,path.length-1,(u,v)=>{
      const [x,y]=path[Math.round(v*(path.length-1))]
      return point(x,y,u*tau)
    })
  }
  profile(rubber,[[-.29,.72],[-.325,.93],[-.27,.99],[-.20,1],[-.12,.983],[-.105,1],[.1,1],[.12,.982],[.15,1],[.22,1],[.28,.99],[.32,.95],[.331,.89],[.316,.728]])
  profile(rubber,[[.33,.922],[.335,.929],[.33,.935]])
  profile(rubber,[[.325,.813],[.335,.823],[.328,.831]])
  // Small sidewall ribs wrap around to the tread, without a separate texture.
  for(let i=0;i<48;i++){
    const a=i*tau/48
    bw.grid(rubber,1,2,(u,v)=>point(.33-.105*v*v,.938+.063*v,a+.018*u-.06*v))
  }
  profile(rim,[[-.28,.73],[.329,.73],[.335,.69],[.299,.662],[-.28,.662]])
  profile(accent,[[.333,.735],[.337,.72],[.337,.705]])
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
    bw.oval(accent,[.009,.009,.009],point(.338,.147,a))
  }
  if(disc) {
    profile(accent,[[.34,.109],[.316,.28],[.343,.49],[.334,.52],[.339,.547],[.337,.582]])
    profile(rim,[[.336,.513],[.338,.531]])
    profile(accent,[[.335,.693],[.35,.685],[.348,.649]])
  }
  for(let i=0;i<blades;i++){
    const a=i*tau/blades
    const blade=(u:number,v:number,d:number)=> {
      const sweep=disc?0:id==='tm3'?.26:id==='mega'?.36:.092
      const span=id==='tm3'?.51:id==='mega'?.7:chamfer?.49:.32
      const angle = a+v**1.8*sweep+(u-.5)*tau/blades*lin(.84,span,v)
      return point(.299+d+.025*Math.cos(v*tau),lin(.165,.7,v),angle)
    }
    bw.grid(rim,2,6,(u,v)=>blade(u,v,0))
    for(const side of [0,1])bw.grid(rim,1,6,(u,v)=>blade(side,v,-u*.064))
    bw.grid(accent,1,6,(u,v)=>blade(u*(chamfer?.48:.21),v,.01))
    if (id==='mu7'||id==='sui')bw.grid(accent,2,5,(u,v)=>blade(.8+v*.77+u*.24,v,.008))
    if(id==='tm3')bw.grid(rim,2,6,(u,v)=>blade(1.14+u*.36,v,.011))
    if(disc)bw.grid(accent,2,3,(u,v)=>blade(u*.65,.73+.27*v,.018))
  }
  const wheel=bw.finish()
  wheel.name='wheel'
  return wheel
}
