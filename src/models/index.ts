import { DoubleSide, FrontSide, Group, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import { Bodywork, fitBody, lin, metal, sides, type P } from './geometry'
import { createWheel, decal, registration, shapes } from './shapes'
import { cabin } from './cabin'
import {bell,canopyRise,formFor,smooth} from './contours'
export { createWheel, logo } from './shapes'

const sat = (t:number) => Math.max(0,Math.min(t,1))
const path = (n:number, fn:(u:number)=>P) => Array.from({length:n+1},(_,i)=>fn(i/n))
const hump = (t:number) => Math.sin(sat(t)*Math.PI)
const ease = (t:number) => 1-(1-sat(t))**2
interface Rig {
  shell:Group
  hubs:Group[]; wheels:Group[]; front:MeshStandardMaterial; stop:MeshStandardMaterial; white:MeshStandardMaterial
  paint:MeshPhysicalMaterial; tag:MeshBasicMaterial; label?:MeshBasicMaterial; signatures:MeshBasicMaterial[]
}
const rigs = new WeakMap<Group,Rig>()

export function configureCar(car:Group,color:string,plate?:string){
  const rig=rigs.get(car)
  if(!rig)return
  rig.paint.color.set(color)
  const {r,g,b}=rig.paint.color
  if(rig.label)rig.label.color.setHex(r+g+b>1?0x262b31:0xe1e7ed)
  for(const mark of rig.signatures)mark.color.copy(rig.paint.color)
  if(plate!==undefined){
    const fresh=registration(plate)
    rig.tag.map?.dispose()
    rig.tag.map=fresh.map
    fresh.dispose()
  }
}

export interface VehiclePose {
  roll:number; steer:number; brake:boolean; reverse:boolean; lostWheel:boolean; lights:boolean
  pitch?:number; bank?:number
}

export function updateCar(car:Group, state:VehiclePose){
  const rig=rigs.get(car)
  if(!rig) return
  const {hubs,wheels,front,stop,white,shell}=rig
  shell.rotation.set((state.pitch??0)-(state.lostWheel?.058:0),0,state.lostWheel?.105:(state.bank??0))
  shell.position.y=state.lostWheel?-.115:0
  hubs[0].visible=!state.lostWheel
  hubs[0].rotation.y=hubs[1].rotation.y=-.41*state.steer
  for(const w of wheels) w.rotation.x=-state.roll
  stop.emissiveIntensity=state.brake?3.6:state.lights?.9:.32
  front.emissiveIntensity=state.lights?3.2:.48
  white.emissiveIntensity=state.reverse?3.6:0
}

export function createCar(id:string,color:string,plate:string,detailed=true){
  if (!shapes[id]) id='mu7'
  const style=shapes[id]
  const {radius:r,height:H,wheelbase,nose,tail,belt,cabin:[start,A,C,end],axleOffset}=style
  const W=style.width/2, L=style.length/2, axle=wheelbase/2
  const mu=id==='mu7', tm=id==='tm3', sui=id==='sui', lux=id==='v800', suv=id==='m10', mega=id==='mega'
  const form=formFor(id)
  const tall=mega||lux||suv, ride=suv?.198:mega||lux?.164:mu?.113:.134
  const arch=r+(suv?.05:tall?.038:sui?.043:.031)
  const paint=new MeshPhysicalMaterial({
    color,metalness:.45,roughness:.29,clearcoat:.98,clearcoatRoughness:.072,side:DoubleSide,
  })
  const glass=metal(0x182732,.23,.079)
  glass.side=FrontSide;glass.transparent=true;glass.opacity=.82
  const privacy=glass.clone();privacy.opacity=.939
  const canopy=metal(0x0d151e,.24,.103)
  const black=metal(0x10151a,.51,.245), rubber=metal(0x0e1116,.055,.69)
  const lens=metal(0x610615,.34,.134), reflector=metal(0x980f19,.3,.22)
  const grille=metal(0x090c10,.06,.59)
  const optic=metal(0x1e2f43,.54,.092)
  const caliperPaint=metal(mu?0xeebf1a:tm?0xc7140c:0x363a40,.26,.35)
  const chrome=metal(0xc8d0d9,.84,.21), satin=metal(0x586372,.7,.28)
  const front=metal(0xc3ecff,.32,.155), stop=metal(0x8e0715,.32,.17), white=metal(0x696469,.2,.19)
  front.emissive.setHex(0xc5f6ff)
  stop.emissive.setHex(0xff0612)
  white.emissive.setHex(0xffffff)
  const band=tall&&!mega?chrome:black
  const upper=lux?metal(0xdbd5c9,.55,.24):suv?metal(0xb0a899,.55,.225):paint
  const signatures:MeshBasicMaterial[]=[]
  let label:MeshBasicMaterial|undefined
  const bw = new Bodywork(detailed),mirrors=new Bodywork(detailed)

  // A longitudinal loft with a raised fender either side and rounded bumper corners.
  const shoulder=(s:number)=>belt+(tail-belt)*smooth(-.35,1,s)
    -(belt-nose)*(1-sat((s+1)/(1+start)))**(mega?1:lux?1.64:2)
    +(mu?.045:tm?.027:0)*smooth(.84,.963,s)
  const width=(s:number)=>W*(form.waist+form.frontHip*bell(s+(axle-axleOffset)/L,.253)+form.rearHip*bell(s-(axle+axleOffset)/L,.279)
    -(s<0?form.noseInset:form.tailInset)*s**12)
  const bow=(x:number,s:number)=>(s<0?(tall?.217:.296):(tall?.175:.224))*(x*x*.47+x**6*.53)*s**3
  const ventDepth=(s:number,x:number)=>{
    const p=(s+.884)/.29
    if(p<=0||p>=1)return 0
    const span=(Math.abs(x)-.277-p*.073)/(.151+.023*p)
    return smooth(0,.31,p)*smooth(1,.37,p)*smooth(1,.65,Math.abs(span))
  }
  const deck=(s:number,x:number,d=0):P=>{
    const flare=form.hood*bell(s+.692,.266)+form.trunk*bell(s-.648,.25)
    const rib=bell(Math.abs(x)-(.7+.215*(s-start)),.065)
    const clamshell=form.brow*rib*hump((s+1)/(1+start))
    const fender=flare*(1.92*x*x-x**4)+clamshell
    const y=shoulder(s)+fender-.038*x*x-.075*x**18-(s<0?(mega?.012:tall?.041:.064):.026)*s**20
    return [x*width(s),y+d-(mu?.052*ventDepth(s,x):0),L*s-bow(x,s)-.051*s**9]
  }
  const sillWidth=tall?.946:.921
  for(const [a,b] of [[-1,start],[end,1]]){
    bw.panel(a===-1&&(lux||suv)?upper:paint,80,Math.max(9,Math.ceil((b-a)*63)),(u,v)=>deck(lin(a,b,v),2*u-1))
  }
  for(const k of sides)bw.panel(paint,9,96,(u,v)=>deck(lin(start,end,v),k*lin(sillWidth,1,u)))
  // The floor is below the window openings so the seats have real parallax.
  bw.grid(rubber,12,12,(u,v)=>{
    const s=lin(start,end,v)
    return [(u*2-1)*width(s)*.969,belt-.20,L*s-bow((u*2-1)*sillWidth,s)-.089*s**7]
  })
  for(const s of [start,end])bw.grid(rubber,32,2,(u,v)=>{
    const [x,y,z]=deck(s,(u*2-1)*sillWidth)
    return [x*(1-.02*v),lin(y,belt-.212,v),z-.042*v*s]
  })
  cabin(bw,id,H,belt,start*L,end*L)
  const sideRoll=(t:number)=>.028*Math.sin(Math.PI*t)-.058*t**5
  const rocker=(s:number,t:number,k:number,d=0):P=>{
    const [x,y,z]=deck(s,k)
    const line=lin(y,ride,t)
    const slope=mu?.14:tm?.095:sui?.19:.033
    const crisp=mega?.003:tm?.006:.011
    const waist=crisp*bell(t-.13+s*slope*.54,.052)
    const sculpt=form.undercut*bell(t-(sui?.63:.705)+s*slope,sui?.12:.176)
    const archDist=Math.hypot(Math.abs(z-axleOffset)-axle,Math.max(0,line-r))-arch
    const ridge=form.archLip*bell(archDist-.021,.043)
    const curve=sideRoll(t)+((waist-sculpt)*hump((s+.59)/1.18)+ridge)*smooth(0,.07,t)*smooth(1,.95,Math.abs(s))
    return [x+k*(curve+d),line,z]
  }
  const sideAt=(s:number,y:number,k:number,d=0)=>rocker(s,(deck(s,k)[1]-y)/(deck(s,k)[1]-ride),k,d)
  // Solve for the body station in world space: the bumper's swept corners
  // otherwise pull the openings inward, clipping the outer side of the tyre.
  const station=(z:number)=>{
    let lo=-1,hi=1
    for(let i=0;i<18;i++){
      const mid=(lo+hi)/2
      if(deck(mid,1)[2]<z)lo=mid
      else hi=mid
    }
    return (lo+hi)/2
  }
  const frontEdge=station(axleOffset-axle-arch),frontDoor=station(axleOffset-axle+arch)
  const rearDoor=station(axleOffset+axle-arch),rearEdge=station(axleOffset+axle+arch)
  const B=form.stem
  for(const k of sides){
    const sections=[
      [-1,frontEdge],[frontDoor,rearDoor],[rearEdge,1],
    ]
    for (const [a,b] of sections) {
      bw.panel(paint,a===frontDoor?46:20,30,(u,v)=>rocker(lin(a,b,u),v,k))
      bw.grid(black,13,2,(u,v)=>sideAt(lin(a,b,u),ride+.05*v,k,.011))
    }
    for(const direction of sides){
      const center=axleOffset+direction*axle
      const arc=(u:number,extra:number):P=>{
        const a=Math.PI*u
        return sideAt(station(center-Math.cos(a)*(arch+extra)),r+Math.sin(a)*(arch+extra),k)
      }
      const segments=detailed?144:48
      const arcStations=Array.from({length:segments+1},(_,i)=>station(center-arch*Math.cos(Math.PI*i/segments)))
      bw.grid(paint,48,19,(u,v)=>{
        const a=u*Math.PI,s=arcStations[Math.round(u*segments)]
        return sideAt(s,lin(r+Math.sin(a)*arch,deck(s,k)[1],v),k)
      })
      bw.trim(suv?black:paint,path(48,u=>arc(u,.006)),suv?.022:.007)
      bw.grid(rubber,48,1,(u,v)=>{
        const [x,y,z]=arc(u,0)
        return [x-.45*k*v,y,z]
      })
      bw.grid(rubber,48,1,(u,v)=>{
        const [x,y,z]=arc(u,0)
        return [x-.45*k,lin(ride,y,v),z]
      })
      for(const edge of sides)bw.grid(rubber,1,4,(u,v)=>{
        const s=station(center+edge*arch)
        const [x,y,z]=sideAt(s,lin(ride,r,v),k)
        return [x-k*u*.36,y,z]
      })
      if(suv&&k===-1&&direction===-1) {
        bw.oval(satin,[.115,.109,.109],[k*(W-.31),r,center])
        bw.oval(rubber,[.115,.066,.066],[k*(W-.265),r,center])
      }
    }
    // Recessed body joints and flush pulls follow the side contour.
    for(const [a,b] of [[frontDoor+.034,B],[B,form.rearDoor]]){
      const rear=a===B
      bw.trim(rubber,path(29,t=>{
        const s=rear?lin(b,rearDoor-.028,ease(t*1.73)):a-.017*hump(t)+t*.008
        return rocker(s,t*.921,k,.004)
      }),.0038)
      const s=(lux||mega)&&rear?B+.047:b-(lux||mega?.047:.125)
      const t=.148-s*(tall?.017:.064)
      const handle=(u:number,v:number,d:number)=>{
        const end=1-.48*(2*u-1)**8
        return rocker(s+(lux?.091:.079)*(u-.5),t+(.5-v)*end*(lux?.069:.046),k,d)
      }
      bw.grid(black,12,4,(u,v)=>handle(u,v,.005))
      bw.grid(lux||suv?chrome:tm?black:paint,12,5,(u,v)=>handle(.045+.91*u,.26+.66*v,.006+.008*hump(v)))
      bw.trim(satin,path(8,t=>handle(.1+t*.78,.8,.012)),.0017)
    }
    bw.trim(rubber,path(26,t=>rocker(B-.013*t,t*.92,k,.004)),.0035)
    bw.trim(rubber,path(28,u=>rocker(lin(frontDoor+.042,rearDoor-.028,u),.92,k,.003)),.0038)
    bw.trim(lux||suv?chrome:black,path(26,t=>rocker(lin(frontDoor+.008,rearDoor-.008,t),lux?.789:.879,k,.005)),.012)
    if(lux||suv) {
      const finish= (u:number)=>lin(start,end,u)
      const gap=(u:number)=>lux?.022:.026+.021*hump(u)
      bw.grid(upper,56,4,(u,v)=>rocker(finish(u),v*gap(u),k,.004))
      bw.trim(chrome,path(50,u=>rocker(finish(u),gap(u),k,.006)),.005)
      if(lux)bw.trim(black,path(25,u=>rocker(lin(.433,.866,u),.075,k,.004)),.005)
      if(lux)bw.trim(chrome,path(8,u=>rocker(lin(-.52,-.419,u),.173,k,.011)),.008)
      bw.trim(chrome,path(8,u=>rocker(lin(.825,1,u),.79,k,.011)),.013)
      if(lux) bw.trim(chrome,path(8,u=>rocker(lin(-1,-.819,u),.79,k,.011)),.013)
    }
    bw.trim(rubber,path(26,u=>deck(lin(-.96,start,u),k*lin(.565,.789,u),.002)),.003)
    // Rear quarter charging flap and side camera.
    if(k===(tm?-1:1)){
      bw.trim(black,path(32,u=>{
        const f=(v:number)=>Math.sign(v)*Math.sqrt(Math.abs(v))
        return rocker(.739+.037*f(Math.cos(2*Math.PI*u)),.155+.065*f(Math.sin(2*Math.PI*u)),k,.004)
      }),.003)
    }
    if(mu||tm||suv||lux||sui){
      const vent=(u:number,v:number)=>rocker(frontDoor-.108+.124*u+.022*v*(1-u),.074+v*.071,k,.013)
      bw.grid(black,12,4,vent)
      bw.trim(lux||suv?chrome:satin,path(9,t=>vent(.045+.91*t,.195)),.005)
      bw.oval(optic,[.018,.013,.013],vent(.874,.67))
    }
    const mirrorZ=(start+(tall?.19:.113))*L
    mirrors.trim(black,[[k*W*.85,belt-.051,mirrorZ],[k*W*1.01,belt+.059,mirrorZ-.018],[k*W*1.085,belt+.099,mirrorZ-.018]],.029)
    const mirror=(u:number,v:number,extra=0):P=>{
      const a=u*Math.PI*2,b=v*Math.PI/2
      const soft=(n:number)=>Math.sign(n)*Math.abs(n)**.74
      const x=soft(Math.cos(a)*Math.cos(b)),y=soft(Math.sin(a)*Math.cos(b))
      return [k*(W*1.074+.126*x),belt+.117+(tall?.074:.058)*y+.012*x+extra,mirrorZ+.043-.107*soft(Math.sin(b))+.039*x]
    }
    mirrors.grid(black,28,9,mirror)
    mirrors.grid(mu?black:lux||suv?upper:paint,18,6,(u,v)=>mirror(u*.5,v,.006))
    mirrors.trim(black,path(28,t=>mirror(t,0)),.009)
    mirrors.grid(satin,24,2,(u,v)=>{
      const p=mirror(u,0),q=mirror(u,1)
      return [lin(q[0],p[0],v*.945),lin(q[1],p[1],v*.945),lin(q[2]+.15,p[2]+.001,v)]
    })
    mirrors.trim(front,path(14,t=>mirror(.019,.135+.529*t,.005)),.004)
  }
  bw.box(rubber,[W*1.47,.105,L*1.78],[0,ride+.019,0])

  const sill=(s:number,k:number)=>deck(s,k*sillWidth)
  const glassEdge=mega?.97:tall?.929:.924
  const rise=(s:number)=>s<A?canopyRise(sat((A-s)/(A-start)),form.rake):
    s>C?canopyRise(sat((s-C)/(end-C)),form.fall):0
  const roof=(s:number,x:number,d=0):P=>{
    const h=rise(s)
    const sw=width(s)*sillWidth
    const sideWidth=lin(W*form.roofWidth,sw,h)+.013*hump((s-start)/(end-start))
    const crown=mega?form.crown*1.47:form.crown
    const y=lin(H-.009-crown,shoulder(s),h)+crown*hump((s-A)/(C-A))**2
    const widthLoss=lin(.037,.062,h)
    return [x*sideWidth,y-widthLoss*x*x-.036*x**12+d,L*s-bow(x*sillWidth,s)-.051*s**9]
  }
  const pane=(s:number,t:number,k:number,d=0):P=>{
    const low=sill(s,k), high=roof(s,k)
    return [lin(low[0],high[0],t)+k*(d+.012*hump(t)),lin(low[1],high[1],t),lin(low[2],high[2],t)]
  }
  for(const [a,b] of [[start,A],[C,end]]) {
    const wind=a===start
    const inner=wind?a+.012:a, outer=wind?b:b-.018
    const window=(u:number,v:number,d=0)=>roof(lin(inner,outer,v),(1-u*2)*glassEdge,d)
    bw.grid(wind?glass:privacy,32,22,window)
    bw.grid(black,34,2,(u,v)=>roof(lin(wind?a:outer,wind?inner:b,v),(u*2-1)*glassEdge))
    for(const k of sides){
      bw.grid(upper,6,22,(u,v)=>roof(lin(a,b,v),k*lin(glassEdge,1,u)))
      bw.trim(black,path(22,t=>roof(lin(a,b,t),k*glassEdge,.002)),.012)
      // Bond the bottom of the windscreen to the curved cowl, even on short MPV bonnets.
      bw.grid(black,28,2,(u,v)=>{
        const x=k*u,s=wind?start:end
        const p=deck(s,x*sillWidth),q=roof(s,x)
        return [lin(p[0],q[0],v),lin(p[1],q[1],v),lin(p[2],q[2],v)]
      })
    }
    if(wind){
      const anchor=window(.5,.8,-.022)
      const mount:P=[0,anchor[1]-.067,anchor[2]+.103]
      bw.box(black,[.214,.064,.046],mount)
      bw.trim(black,[anchor,mount],.012)
      bw.grid(black,14,3,(u,v)=>window(.414+.172*u,.86+.14*v,-.004))
      for(const x of [.08,.53]){
        bw.trim(rubber,path(10,t=>window(x+t*.39,.025+.03*hump(t)+.024*t,.006)),.009)
        bw.trim(black,path(5,t=>window(x+.32-.22*t,.012+.047*t,.011)),.007)
      }
    }else{
      for(let i=1;i<=7;i++)bw.trim(rubber,path(18,t=>window(.04+t*.92,.18+.082*i,-.006)),.0014)
    }
  }
  bw.grid(upper,32,22,(u,v)=>roof(lin(A,C,v),u*2-1))
  bw.grid(black,32,17,(u,v)=>roof(lin(A,C,v),(u*2-1)*glassEdge,.005))
  bw.grid(canopy,32,17,(u,v)=>roof(lin(A+.012,C-.015,v),(u*2-1)*.862,.009))
  if(tall)bw.trim(black,path(18,t=>roof(lin(A,C,.51),(t*2-1)*.879,.012)),.007)
  for(const k of sides){
    const a=start+(mega?.061:lux?.062:.027), b=end-(suv?.092:lux?.128:mega?.11:tm?.182:mu?.226:.163)
    const ends=[start,a,b,end]
    for(const i of [0,2])bw.grid(upper,10,8,(u,v)=>pane(lin(ends[i],ends[i+1],u),v,k))
    const edge=(s:number)=>{
      const f=sat((s-a)*13), e=sat((b-s)*(suv||lux?9:mu?7:12))
      return .063+.867*(f*e)**.48
    }
    const lower=(s:number)=>.049+(mu?.395:tm?.342:sui?.212:suv?.085:.037)*sat((s-.18)/(b-.18))**2
    const win=(u:number,v:number,d=0):P=>{
      const s=lin(a,b,u)
      return pane(s,lin(lower(s),Math.max(lower(s),edge(s)),v),k,d)
    }
    for(const top of [false,true])bw.grid(upper,76,3,(u,v)=>{
      const s=lin(a,b,u)
      return pane(s,top?lin(Math.max(lower(s),edge(s)),1,v):v*lower(s),k)
    })
    for(const [l,r] of [[a,B],[B,b]]){
      bw.grid(l===a?glass:privacy,38,8,(u,v)=>win((lin(l,r,k>0?1-u:u)-a)/(b-a),v))
    }
    for (const v of [0,1]){
      bw.trim(black,path(76,t=>win(t,v,.001)),.016)
      bw.trim(band,path(76,t=>win(t,v,.012)),tall?.009:.006)
    }
    for(const j of [B,tall?.397:.352]){
      const w=j===B?.052:tall?.04:.016
      bw.grid(black,3,7,(u,v)=>win((j-a+w*(u-.5)-.014*v)/(b-a),v,.005))
      bw.trim(rubber,path(7,t=>win((j-a-.014*t)/(b-a),t,.01)),.003)
    }
    if(lux||mega){
      const quarter=(u:number,v:number)=>win((a+.112+.021*u-.009*v-a)/(b-a),v,.01)
      bw.grid(black,3,11,quarter)
      bw.trim(satin,path(10,t=>quarter(.72,t)),.003)
      bw.grid(chrome,10,6,(u,v)=>rocker(B+.013*(u-.5),.132+.052*v,k,.011))
    }
    if(suv||lux) {
      bw.grid(lux?black:chrome,4,10,(u,v)=>win((B-a+(lux?.072:.041)*(u-.5)-.014*v)/(b-a),v,.012))
    }
    if(suv) {
      bw.trim(chrome,path(16,u=>roof(lin(A+.018,C-.026,u),k*.87,.018)),.012)
    }
  }
  if (suv||lux||mu||sui||mega) {
    const p=roof(A+.028,0,.024)
    bw.oval(black,[.168,.046,.086],p)
    bw.oval(canopy,[.129,.028,.034],[0,p[1]+.005,p[2]-.06])
  }
  // Both ends of the vehicle share the same normalized panel coordinates.
  const cap=(k:number,x:number,t:number,d=0):P=>{
    const [xx,y,z]=deck(k,x)
    const recess=(k>0?.05:.009)*bell(t-(k>0?(suv?.497:mega?.332:mu?.744:.535):.47),.168)*(1-smooth(.255,.56,Math.abs(x)))
    const lip=(k>0?.037:.018)*bell(t-.756,.091)
    const flare=k<0&&!tall?.022*bell(Math.abs(x)-.728,.165)*bell(t-.411,.24):0
    const kick=(1-x**4)*(.069*Math.sin(Math.PI*t)+.044*ease(t*7)+(lip-recess+flare)*smooth(0,.12,t))
    // Offset the lenses along the wrap of the bumper, not straight ahead.
    const wrap=x**3*.83
    return [xx+x*sideRoll(t)+d*wrap,lin(y,ride,t),z+k*(kick+d*Math.sqrt(1-wrap*wrap))]
  }
  const head=(x:number,t:number,d=.012)=>cap(-1,x,t,d)
  const back=(x:number,t:number,d=.012)=>cap(1,x,t,d)
  const tag=registration(plate)
  for(const k of sides){
    bw.panel(paint,80,30,(u,v)=>cap(k,u*2-1,v))
    bw.grid(black,46,4,(u,v)=>cap(k,u*2-1,.903+.095*v,.011))
    bw.trim(black,path(32,t=>cap(k,t*2-1,.987,.037)),.018)
    const y=k===-1?(lux?.424:mu?.485:tall?.522:.392):suv?.667:tm?.54:mega?.828:lux?.574:mu?.357:.49
    const t=(deck(k,0)[1]-y)/(deck(k,0)[1]-ride)
    const mount=cap(k,0,t,k<0?.041:mu?.071:.031)[2]
    bw.box(black,[.493,.16,.069],[0,y,mount-k*.035])
    bw.grid(tag,2,1,(u,v)=>[k*(u-.5)*.466,y+(v-.5)*.144,mount+k*.001])
    for(const side of sides){
      bw.oval(satin,[.005,.005,.003],[side*.196,y+.06,mount+k*.003])
      for(const x of [.385,.92])bw.oval(black,[.012,.012,.008],cap(k,x*side,k===1?.644:.38,.006))
    }
    bw.trim(rubber,path(48,t=>cap(k,t*2-1,k===1?.788:.896,.008)),.004)
    if(k===1){
      const cam: P=[0,y+.112,mount-.005]
      bw.box(black,[.091,.026,.024],cam)
      bw.oval(optic,[.016,.016,.013],[0,cam[1],mount+.009])
      for(const side of sides)bw.box(white,[.055,.009,.016],[side*.168,y+.091,mount-.004])
    }
  }

  if(lux) {
    bw.grid(upper,32,4,(u,v)=>head(2*u-1,v*.079))
    bw.grid(grille,40,8,(u,v)=>head((u*2-1)*(.624+.046*v),.654+.259*v))
    bw.trim(chrome,path(27,t=>head((t*2-1)*.97,.844,.021)),.017)
    bw.grid(chrome,42,3,(u,v)=>head((2*u-1)*.976,.063+.073*v,.026))
    for(let i=-5;i<=5;i++){
      bw.trim(black,path(6,t=>head(.119*i,.663+.18*t,.021)),.009)
    }
  } else {
    const a=sui?.545:mega?.707:suv?.623:tm?.665:.525
    const intake=(u:number,v:number,d=.008):P=>{
      const w=sui?.48+.24*v:tm?.721+.098*v:mega?.736-.091*v:
        suv?.758+.148*v+.032*hump(v):lin(.65,.52,v)-.034*hump(v)
      return head(u*w,lin(a,.885,v)+(.043*(1-2*v)-.025)*u**8,d)
    }
    bw.grid(grille,48,14,(u,v)=>intake(u*2-1,v))
    for(const v of [0,1]){
      bw.trim(suv?chrome:black,path(44,t=>intake(t*2-1,v,.021)),.009)
    }
    for(const k of sides)bw.trim(black,path(12,t=>intake(k,t,.016)),.009)
    if(sui){
      for(let i=0;i<4;i++)bw.trim(satin,path(24,t=>intake(t*1.96-.98,.164+i*.222,.018)),.006)
    }else if(mu){
      for(let i=1;i<7;i++)for(let j=-13;j<=13;j++){
        const x=j*.071+(i%2?.033:0)
        const y=i/7
        bw.grid(black,2,1,(u,v)=>intake(x+.071*u,y+.065*Math.abs(2*u-1)+.02*v,.019))
      }
      for(const k of sides)bw.trim(satin,path(10,t=>intake(k*(.59+.133*t),.016+.975*t,.024)),.012)
    }else if(suv){
      for(const k of sides){
        for(let i=-18;i<=18;i++){
          const from=Math.max(0,(-1-i/15)/.205),to=Math.min(1,(1-i/15)/.205)
          if(to<=from)continue
          bw.trim(chrome,path(8,t=>{
            const v=lin(from,to,t)
            return intake(k*(i/15+v*.205),v,.02)
          }),.0038)
        }
        bw.trim(chrome,path(12,t=>intake(k,t,.026)),.017)
      }
    }else for(let i=1;i<4;i++){
      bw.trim(satin,path(38,t=>intake((t*2-1)*.965,i/4,.017)),.0035)
    }
    if(mu||tm){
      bw.grid(black,42,5,(u,v)=>head((u*2-1)*.999,.89+.094*v,(.018+.059*v)*(1-(u*2-1)**8)))
      bw.trim(satin,path(44,t=>head((t*2-1)*.992,.948,.069*(1-(t*2-1)**8))),.007)
    }
  }
  for(const k of sides){
    if(mu||tm){
      const pod=(u:number,v:number,d:number):P=>{
        const q=v*2-1
        const span=tm?.005+.042*hump(u**1.3)**.68:.006+.074*hump(u**1.28)**.62
        const s=-.992+(tm?.087:.072)*u+span*(1-q)*.9
        const x=lin(tm?.497:.43,tm?.949:.955,u)+q*.009
        const [px,py,pz]=deck(s,k*x)
        return [px+k*d*x**4*.54,py+d*.82,pz-d*(1-u)*.52]
      }
      bw.grid(black,32,9,(u,v)=>pod(u,v,.01))
      bw.grid(optic,28,8,(u,v)=>pod(.036+u*.928,.057+v*.886,.014))
      for(const side of [0,1]){
        bw.trim(rubber,path(28,t=>pod(t,side,.012)),.005)
        bw.grid(black,32,2,(u,v)=>pod(u,side,.012*v))
      }
      bw.trim(front,path(32,t=>pod(.045+t*.91,mu?.64-.14*hump(t):.13,.023)),mu?.012:.009)
      if(mu) {
        bw.trim(satin,path(19,t=>pod(.055+t*.821,.836,.021)),.004)
        for(let i=0;i<7;i++)bw.trim(satin,path(5,t=>pod(.51+i*.055,.144+.185*t,.023)),.0025)
      }
      for(const u of (mu?[.24,.524,.704]:[.29,.492,.685])){
        const row=mu?.31:.493
        bw.oval(chrome,[.028,.013,.021],pod(u,row,.018))
        bw.oval(canopy,[.024,.014,.018],pod(u,row,.019))
        bw.oval(optic,[.018,.014,.017],pod(u,row,.021))
      }
    } else if(lux) {
      const upright=(u:number,v:number,d:number)=>head(k*(.754+u*.232-.03*v),.098+v*.473,.011+d)
      bw.grid(black,12,14,(u,v)=>upright(u,v,0))
      bw.grid(black,16,4,(u,v)=>head(k*(.51+.476*u),.065+.087*v+.02*(1-u),.033))
      bw.trim(front,path(14,t=>head(k*(.528+.439*t),.134-.03*t,.045)),.008)
      for(const i of [0,1])bw.trim(chrome,path(14,t=>upright(i,t,.009)),.015)
      for(let i=0;i<4;i++){
        const t=.2+i*.205
        bw.grid(satin,7,3,(u,v)=>upright(.17+u*.63,t+.155*v,.008))
        bw.grid(optic,7,3,(u,v)=>upright(.194+u*.58,t+.13*v,.014))
        bw.trim(satin,path(5,u=>upright(.25+u*.452,t+.097,.019)),.004)
      }
      bw.grid(grille,12,6,(u,v)=>head(k*(.686+u*.288-.056*v),.598+.221*v,.018))
      bw.trim(front,path(12,t=>head(k*(.711+.218*t),.691,.028)),.009)
      bw.trim(chrome,path(9,t=>head(k*(.682-.026*t),.612+.191*t,.027)),.014)
      bw.trim(chrome,path(13,t=>head(k*(.66+.296*t),.81,.034)),.012)
    } else if(suv) {
      const eye=(u:number,v:number,d:number)=>head(k*(.429+.571*u),.167+(v-.5)*(.035+.192*smooth(0,.62,u))-.035*u,d)
      bw.grid(black,32,14,(u,v)=>eye(u,v,.018))
      bw.trim(chrome,path(28,u=>eye(u,.02,.024)),.006)
      bw.trim(satin,path(28,u=>eye(u,.98,.024)),.005)
      for(let j=0;j<3;j++){
        const lamp=(u:number,v:number,d:number)=>eye(.411+.183*j+u*.148,.092+v*.278,d)
        bw.grid(satin,10,6,(u,v)=>lamp(u,v,.024))
        bw.grid(optic,10,6,(u,v)=>lamp(.045+.91*u,.055+.89*v,.028))
        bw.oval(front,[.021,.016,.014],lamp(.5,.5,.033))
      }
      for(let i=0;i<18;i++)for(let j=0;j<3;j++){
        bw.grid(satin,1,1,(u,v)=>eye(.17+.044*i+.029*u,.625+.109*j+.067*v,.025))
      }
      bw.trim(front,path(32,t=>eye(t,.51,.033)),.013)
      const sweep=(u:number,v:number,d:number):P=>{
        const [x,y,z]=eye(1,v,d)
        const side=sideAt(-1+.087*u,y+.061*u,k,d)
        return [lin(x,side[0],ease(u*6)),lin(y,side[1],u),lin(z,side[2],ease(u*6))]
      }
      bw.grid(black,16,6,(u,v)=>sweep(u,.51+(v-.5)*(1-u),.018))
      bw.trim(front,path(16,t=>sweep(t,.51,.033)),.011)
      bw.trim(chrome,path(19,t=>head(k*(.976-.061*t),.206+.33*t,.014)),.005)
    } else {
      const h=mega?.327:.145
      const lightWidth=mega?.214:.551
      const face=(u:number,v:number,d=.015)=>head(k*(.986-lightWidth+lightWidth*u),
        h+(mega?.469:.106+.082*u)*v-(mega?0:.118)*u,d)
      bw.grid(black,21,8,(u,v)=>face(u,v))
      if(mega){
        for(const x of [.27,.71])for(const y of [.32,.67]){
          bw.grid(satin,6,5,(u,v)=>face(x+(u-.5)*.39,y+(v-.5)*.303,.028))
          bw.grid(optic,6,5,(u,v)=>face(x+(u-.5)*.35,y+(v-.5)*.264,.034))
          bw.trim(front,path(6,t=>face(x+(t-.5)*.28,y+.054,.042)),.006)
        }
      }
      bw.trim(front,path(15,t=>face(.015+.966*t,.079,.032)),mega?.012:.006)
      if(!mega)for(let i=0;i<5;i++) {
        bw.grid(optic,4,4,(u,v)=>face(.051+.181*i+.147*u,.213+.61*v,.024))
        bw.trim(front,path(5,t=>face(.075+.174*i+.058*t,.218+.55*t,.034)),i===4?.017:.009)
      }
      if(sui){
        bw.grid(black,9,4,(u,v)=>head(k*(.819+u*(.065+.087*v)-.02*v),.364+.265*v-.052*u,.014))
        bw.trim(satin,path(9,t=>head(k*(.842+.088*t),.602-.066*t,.024)),.007)
      }
    }
    if (mu||tm) {
      const duct=(u:number,v:number,d:number):P=>head(k*(lin(mu?.372:.827,mu?.791:.969,u)+(mu?.151:.016)*v-.015*hump(v)),
        lin((mu?.471:.46)+.064*u,.838-.035*u,v),d)
      bw.grid(grille,13,10,(u,v)=>duct(u,v,.012))
      for(const u of [0,1])bw.trim(black,path(10,t=>duct(u,t,.021)),.012)
      bw.trim(black,path(12,u=>duct(u,0,.019)),.011)
      if(mu){
        bw.grid(black,16,6,(u,v)=>duct(.056+.88*u,.061+.447*v,.036))
        bw.trim(satin,path(16,u=>duct(u,.869,.045)),.007)
        bw.trim(black,path(15,t=>head(k*(.385+.355*t),.525-.072*hump(t),.039)),.012)
      }
    }
    if(mu) {
      const duct=(u:number,v:number)=>{
        const q=2*u-1
        const s=-.851+.056*v+.014*q*q+.004*q
        return deck(s,k*(.28+.123*q*(.84+.16*hump(v))+.027*v),detailed?.005:.01)
      }
      bw.grid(grille,23,10,duct)
      for(const v of [0,1])bw.trim(black,path(24,u=>duct(u,v)),.004)
      for(const u of [0,1])bw.trim(black,path(12,v=>duct(u,v)),.004)
      if(detailed)for(let i=1;i<=6;i++){
        bw.trim(black,path(12,u=>duct(.03+.94*u,i/7)),.002)
      }
      const stripe=(u:number,v:number)=>deck(lin(-1,start,v),k*(.006+u*.083),.003)
      bw.grid(satin,5,42,stripe)
      bw.grid(satin,6,12,(u,v)=>head(k*(.006+u*.083),v*.374,.005))
      bw.trim(rubber,path(24,u=>deck(-.942+.076*u**4,k*.587*u,.003)),.0025)
      const flank=(u:number,v:number)=>rocker(lin(frontDoor+.033,rearDoor-.074,u)-.029*v,.66+.084*v-.048*u,k,.004)
      bw.grid(satin,48,6,flank)
      const fin=(u:number,v:number):P=>head(k*(.39+.599*u),.951-v*(.237*(1-u)**7+.096+.428*u**10),.066-.014*v)
      bw.grid(paint,16,8,fin)
      bw.trim(black,path(14,u=>fin(u,0)),.014)
      for(const u of [0,1])bw.grid(paint,4,8,(v,t)=>{
        const [x,y,z]=fin(u,t)
        return [x-k*.012*v,y,z+.097*v]
      })
      const signature=decal(256,64,c=>{
        c.font='italic 900 59px Arial';c.fillStyle='#fff';c.fillText('Low',14,55)
      })
      signatures.push(signature)
      bw.grid(signature,8,3,(u,v)=>{
        const [x,y,z]=flank(.02+(k===1?1-u:u)*.181,1-v)
        return [x+k*.004,y,z]
      })
      bw.trim(black,path(16,t=>head(k*(.677+.286*t),.925-.105*t,.052-.028*t)),.013)
      bw.trim(black,path(12,t=>sideAt(-.426+t*.826,ride+.022+.039*t**7,k,.044)),.025)
    }
  }
  if (mega||suv||sui) {
    const line=mega?.032:suv?.167:.189,span=suv?.43:sui?.473:.934
    bw.trim(black,path(34,t=>head((2*t-1)*span,line,.024)),.032)
    bw.trim(mega||suv?front:chrome,path(34,t=>head((2*t-1)*span,line,suv?.033:.045)),sui?.009:suv?.013:.017)
  }
  const emblem=decal(160,160,c=>{
    c.scale(1.6,1.6)
    c.fillStyle='#20262c'
    if(mu) {
      c.beginPath()
      c.roundRect(4,4,92,92,22)
      c.fill()
      c.lineWidth=3
      c.strokeStyle='#d9dce1'
      c.stroke()
    }
    if(lux||mega||suv||mu) c.fillStyle='#f2f4f5'
    c.fill(new Path2D(style.mark),'evenodd')
  })
  if(lux) bw.grid(emblem,5,8,(u,v)=>head((.5-u)*.154,.465-.244*v,.015))
  else bw.grid(emblem,4,4,(u,v)=>deck(-.963+.049*(1-v),(.5-u)*.133,.011))

  const tailHeight=mega?.055:suv?.126:lux?.098:mu?.157:.147
  if(lux){
    bw.grid(chrome,44,6,(u,v)=>back((2*u-1)*.991,.074+v*.076,.016))
    bw.trim(satin,path(36,t=>back(2*t-1,.154,.018)),.006)
    bw.trim(chrome,path(38,t=>back(2*t-1,.789,.027)),.015)
    bw.grid(upper,44,5,(u,v)=>back(2*u-1,v*.077,.009))
  }else if(!tm){
    const ribbon=(x:number,v:number,d:number)=>{
      const sag=mu?.094:mega?.025:suv?.062:.043
      const thickness=mega?.055:mu?.056+.084*bell(Math.abs(x)-.705,.197):suv?.091:.082
      const fall=mu?sag*(1-x**6):sag*(1-x*x)
      return back(x,tailHeight+fall+(v-.33)*thickness,d)
    }
    bw.grid(black,64,4,(u,v)=>ribbon(2*u-1,v,.009))
    bw.grid(lens,64,3,(u,v)=>ribbon(2*u-1,.12+.713*v,.016))
    bw.trim(stop,path(60,t=>ribbon(2*t-1,.292,.021)),mega?.011:mu?.012:.013)
    if(mu){
      for(const k of sides){
        bw.grid(black,29,6,(u,v)=>ribbon(k*(.419+.569*u),.51-1.01*v*hump(u)**.47,.019))
        bw.trim(stop,path(23,t=>ribbon(k*(.42+.56*t),.48-.801*hump(t)**.46,.024)),.007)
        const badge=decal(256,64,c=>{
          c.fillStyle='#17191e';c.font='italic 900 48px "Microsoft YaHei", sans-serif'
          c.fillText(k<0?'大麦':'MU7 Low',6,51)
        })
        bw.grid(badge,12,3,(u,v)=>back(k*.47+(u-.5)*.229,.389-.055*v,.011))
      }
      for(let i=-37;i<=37;i++){
        bw.grid(reflector,1,2,(u,v)=>ribbon((i+.58*u)/38,.397+v*.201,.023))
      }
    }
    if(suv)bw.trim(chrome,path(48,t=>ribbon(2*t-1,.966,.021)),.005)
    for(const k of sides){
      const run=mega?.058:sui?.145:suv?.143:.127
      const strip=(t:number,v:number,d:number):P=>{
        const s=1-t*run
        const [x,base,z]=ribbon(k,v,d)
        const y=lin(base,back(k,tailHeight)[1]+(sui?.085:suv?.046:mu?.055:.024),t**1.23)
        const [xx,,zz]=sideAt(s,y,k,d)
        return [lin(x,xx,ease(t*9)),y,lin(z,zz,ease(t*9))]
      }
      bw.grid(lens,24,5,(u,v)=>strip(u,v,.016))
      bw.trim(stop,path(23,t=>strip(t,.292,.021)),mega?.009:.011)
      if(mu||sui||suv)bw.trim(stop,path(23,t=>strip(t,.695,.022)),.006)
    }
  }
  for(const k of sides){
    if(tm){
      const corner=(x:number,v:number,d:number)=>back(k*(.455+.545*x),
        .151-.066*x+(.035+.173*smooth(0,.81,x))*v,d)
      bw.grid(black,24,7,(u,v)=>corner(u,v,.014))
      bw.grid(lens,24,4,(u,v)=>corner(u,.06+v*.265,.025))
      bw.trim(stop,path(24,t=>corner(t,.16,.036)),.013)
      bw.trim(stop,path(17,t=>corner(.365+.588*t,.88-.048*hump(t),.03)),.012)
      bw.trim(stop,path(12,t=>corner(.951+.016*hump(t),.17+.73*t,.033)),.013)
      const wing=(u:number,v:number,d:number):P=>{
        const p=corner(1,v,d),q=rocker(1-u*.115,.085+.208*v*(1-u*.89)-u*.039,k,d*.7)
        const f=ease(u*7)
        return [lin(p[0],q[0],f),lin(p[1],q[1],f),lin(p[2],q[2],f)]
      }
      bw.grid(black,24,6,(u,v)=>wing(u,v,.014))
      bw.grid(lens,24,4,(u,v)=>wing(u,.06+v*.265,.025))
      bw.trim(stop,path(24,t=>wing(t,.16,.036)),.012)
    } else if(lux) {
      const pillar=(u:number,v:number,d=.012)=>back(k*(.804+u*.185-.03*v),.157+.492*v,d)
      bw.grid(black,10,16,(u,v)=>pillar(u,v))
      bw.grid(lens,10,16,(u,v)=>pillar(.058+.877*u,.014+.966*v,.018))
      for(const u of [.12,.865])bw.trim(stop,path(14,t=>pillar(u,.024+.946*t,.031)),.009)
      for(let i=0;i<6;i++) {
        bw.trim(stop,path(5,t=>pillar(.279+.42*t,.132+.151*i-.036*t,.03)),.008)
      }
      bw.grid(lens,12,7,(u,v)=>rocker(1-.064*u,.158+(.48-.412*u)*v,k,.014))
      bw.trim(chrome,path(12,t=>rocker(.819+.18*t,.117,k,.012)),.012)
    } else if(suv||sui) {
      const bank=(u:number,v:number,d=.019)=>back(k*(.53+.45*u),tailHeight+.051+(.087+.106*u)*v-.031*u,d)
      bw.grid(black,22,7,(u,v)=>bank(u,v))
      if(suv){
        for(let i=0;i<18;i++)for(let j=0;j<4;j++){
          const x=.034+i*.052,y=.06+j*.23
          bw.grid(j===0?stop:reflector,2,2,(u,v)=>bank(x+.031*u,y+.162*v,.024))
        }
        bw.trim(chrome,path(16,t=>bank(t,1,.021)),.004)
      }else for(let i=0;i<6;i++){
        bw.trim(stop,path(5,t=>bank(.052+i*.15+.076*t,.07+.714*t,.026)),.008)
      }
    }
    if(mu){
      const vent=(u:number,v:number,d:number)=>back(k*(.851+.092*v+(u-.5)*.099*hump(v)**.54),.315+v*.365,d)
      bw.grid(black,9,16,(u,v)=>vent(u,v,.012))
      bw.grid(satin,6,14,(u,v)=>vent(.293+u*.481,.305+v*.612,.018))
      bw.oval(optic,[.018,.018,.018],vent(.5,.228,.018))
      bw.trim(white,path(8,t=>vent(.652,.384+.343*t,.021)),.005)
    }else{
      const fogY=tm?.735:.747
      bw.grid(black,14,3,(u,v)=>back(k*(.69+u*.294),fogY-.063*u+v*.076,.012))
      bw.trim(reflector,path(8,t=>back(k*(.707+t*.248),fogY+.021-.054*t,.024)),.012)
      bw.trim(white,path(10,t=>back(k*(.727+t*.153),fogY+.054-.032*t,.021)),.007)
    }
    const gap=lux?.747:mega?.793:tm?.664:suv?.673:.686
    bw.trim(rubber,path(26,t=>back(k*(gap-.032*hump(t)),.287+t*(mu?.147:.439),.005)),.0038)
    bw.trim(rubber,path(21,t=>back(k*gap*t,mu?.434:.726,.006)),.0038)
  }
  const apron=(u:number,v:number,d:number)=>back(u,lin(mu?.573+.233*u**4:(tm?.779:.834)+.079*u**4,.997,v),d)
  bw.grid(black,48,9,(u,v)=>apron(u*2-1,v,.02))
  bw.trim(lux||suv?chrome:satin,path(44,t=>apron(t*2-1,.05,.03)),.006)
  if(!tall)bw.trim(stop,path(16,t=>roof(end-.118,(t-.5)*.495,.013)),.008)
  if (mu||tm){
    for(const i of [-3,-2,-1,1,2,3]){
      const fin=(u:number,v:number,x:number):P=>{
        const [a,b,c]=apron(i*.096,(mu?.746:.147)+v*(mu?.25:.846),.022)
        return [a+x+Math.sign(i)*u*.014,b-v*.016,c+u*(.004+.064*v)]
      }
      for(const side of sides)bw.grid(black,2,7,(u,v)=>fin(u,v,side*.007))
      bw.grid(satin,1,7,(u,v)=>fin(1,v,(u-.5)*.014))
    }
    if(mu){
      for(const k of sides){
        const inset=(u:number,v:number,d:number)=>apron(k*(.342+u*.528-.038*v),.18+.484*v+.193*u,d)
        bw.grid(grille,18,6,(u,v)=>inset(u,v,.027))
        bw.grid(paint,18,5,(u,v)=>inset(.088+u*.868,lin(.123+.524*smooth(.085,.337,u),.801,v),.035))
        bw.trim(reflector,path(16,t=>inset(.183+t*.678,.898,.034)),.01)
        bw.trim(satin,path(16,t=>inset(.025,t,.03)),.009)
        bw.grid(satin,5,9,(u,v)=>deck(lin(end,1,v),k*(.006+u*.105),.003))
      }
      const foil=(x:number,v:number,d=0):P=>[x*.78,tail+.158+.035*x*x-.015*hump(v)+.019*v+d,
        L-.188+.222*v-.119*x*x]
      for(const k of sides) {
        const base:P=[.5*k,tail+.014,L-.229]
        bw.box(black,[.075,.023,.15],base,[-.055,0,0])
        for(const t of [.22,.83])bw.trim(black,[[base[0],base[1],base[2]+.026],foil(.642*k,t)],.016)
        bw.trim(stop,path(12,t=>foil(k*t,.972,.011)),.004)
        bw.grid(black,12,4,(u,v)=>{
          const [x,y,z]=foil(k,u)
          return [x,y-.022+v*(.032+.049*hump(u)**.54),z]
        })
      }
      for(const side of sides)bw.grid(black,32,10,(u,v)=>foil(2*u-1,v,side*(.003+.009*hump(v))))
      for(const v of [0,1])bw.trim(black,path(32,u=>foil(2*u-1,v)),.006)
    }else{
      const spoiler=(u:number,v:number):P=>{
        const x=(2*u-1)*.915
        const low=deck(.937,x),high=deck(.997,x)
        return [lin(low[0],high[0],v),lin(low[1],high[1],v)+.005+.061*v**1.52*(1-x**8),lin(low[2],high[2],v)+.033*v]
      }
      bw.grid(black,48,8,spoiler)
      bw.grid(black,48,4,(u,v)=>{
        const [x,y,z]=spoiler(u,1)
        return [x,y-.08*v,z-.031*v]
      })
      for(const side of [0,1])bw.grid(black,8,3,(u,v)=>{
        const [x,y,z]=spoiler(side,u)
        return [x,y-.062*v,z]
      })
    }
  } else if(tall) {
    const visor=(u:number,v:number,d:number):P=>{
      const [x,y,z]=roof(C-.01,(2*u-1)*.987)
      return [x,y+d-.021*v,z+.195*v]
    }
    for(const offset of [0,-.035])bw.grid(upper,36,4,(u,v)=>visor(u,v,offset))
    bw.grid(black,36,2,(u,v)=>visor(u,1,-.035*v))
    for(const u of [0,1])bw.grid(upper,4,2,(v,t)=>visor(u,v,-.035*t))
    bw.trim(stop,path(12,t=>visor(.347+.306*t,1.005,-.016)),.01)
  }
  if(mega){
    const seal=decal(320,320,(c,w,h)=>{
      c.fillStyle='#fafafa'
      c.font='900 284px KaiTi, STKaiti, serif'
      c.textAlign='center'
      c.fillText('尊',w/2,h-63)
    })
    bw.grid(seal,14,24,(u,v)=>roof(lin(end-.029,C+.039,v),(u-.5)*.578,.018))
  } else {
    label=decal(512,64,(c,w)=>{
      c.fillStyle='#ffffff'
      c.shadowColor='#15181e'
      c.shadowBlur=7
      c.font='bold italic 46px sans-serif'
      c.textAlign='center'
      c.fillText(style.badge,w/2,48)
    })
    bw.grid(label,16,3,(u,v)=>back((u-.5)*(lux?.944:mu?.498:.675),lux?.145-.068*v:suv?.115-.071*v:mu?.174-.063*v:tailHeight+.211-.078*v,lux?.03:.021))
  }
  const car=new Group(),shell=bw.finish()
  shell.name='body'
  fitBody(shell,style.length,style.width,H,axleOffset-axle-arch,axleOffset+axle+arch)
  const pair=mirrors.finish()
  pair.name='mirrors'
  shell.add(pair)
  car.add(shell)
  car.name=id
  const wheel=createWheel(id,detailed)
  const hubs:Group[]=[], wheels:Group[]=[]
  for(const endSign of sides) for(const side of sides){
    const pivot=new Group()
    const rotor=wheel.clone()
    const caliper=new Bodywork()
    caliper.box(caliperPaint,[.044,.149,.063],[side*.067,.008,.153])
    for(const sign of sides)caliper.oval(caliperPaint,[.022,.035,.029],[side*.067,sign*.061,.152])
    caliper.box(black,[.003,.081,.009],[side*.09,.009,.155])
    const blocks=caliper.finish()
    pivot.add(blocks,rotor)
    const axis=endSign<0?0:1
    rotor.scale.x=side*style.tireWidth[axis]/(.662*r)
    pivot.position.set(side*style.tracks[axis]/2,r,axleOffset+endSign*axle)
    car.add(pivot)
    hubs.push(pivot)
    wheels.push(rotor)
  }
  rigs.set(car,{shell,hubs,wheels,front,stop,white,paint,tag,label,signatures})
  configureCar(car,color)
  updateCar(car,{roll:0,steer:0,brake:false,reverse:false,lostWheel:false,lights:false})
  return car
}
