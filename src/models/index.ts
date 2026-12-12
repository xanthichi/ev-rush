import { DoubleSide, Group, MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import { Bodywork, lin, metal, sides, type P } from './geometry'
import { createWheel, decal, registration, shapes } from './shapes'
export { createWheel, logo } from './shapes'

const sat = (t:number) => Math.max(0,Math.min(t,1))
const path = (n:number, fn:(u:number)=>P) => Array.from({length:n+1},(_,i)=>fn(i/n))
const hump = (t:number) => Math.sin(sat(t)*Math.PI)
const ease = (t:number) => 1-(1-sat(t))**2
interface Rig {
  hubs:Group[]; wheels:Group[]; front:MeshStandardMaterial; stop:MeshStandardMaterial; white:MeshStandardMaterial
}
const rigs = new WeakMap<Group,Rig>()

export interface VehiclePose {
  roll:number; steer:number; brake:boolean; reverse:boolean; lostWheel:boolean; lights:boolean
}

export function updateCar(car:Group, state:VehiclePose){
  const rig=rigs.get(car)
  if(!rig) return
  const {hubs,wheels,front,stop,white}=rig
  hubs[0].visible=!state.lostWheel
  hubs[0].rotation.y=hubs[1].rotation.y=-.41*state.steer
  for(const w of wheels) w.rotation.x=-state.roll
  stop.emissiveIntensity=state.brake?4.4:state.lights?.97:.44
  front.emissiveIntensity=state.lights?3.2:.48
  white.emissiveIntensity=state.reverse?3.6:0
}

export function createCar(id:string,color:string,plate:string){
  if (!shapes[id]) id='mu7'
  const style=shapes[id]
  const {radius:r,height:H,wheelbase,nose,tail,belt,cabin:[start,A,C,end]}=style
  const W=style.width/2, L=style.length/2, axle=wheelbase/2
  const mu=id==='mu7', tm=id==='tm3', sui=id==='sui', lux=id==='v800', suv=id==='m10', mega=id==='mega'
  const tall=mega||lux||suv, ride=tall?.185:.133
  const paint=new MeshPhysicalMaterial({
    color,metalness:.32,roughness:.285,clearcoat:.74,clearcoatRoughness:.17,side:DoubleSide,
  })
  const glass=metal(0x122337,.6,.18)
  const black=metal(0x131820,.51,.245), rubber=metal(0x0e1116,.055,.69)
  const chrome=metal(0xc8d0d9,.84,.21), satin=metal(0x586372,.7,.28)
  const front=metal(0xe1fbff,.2,.18), stop=metal(0xb60a20,.2,.19), white=metal(0x696469,.2,.19)
  front.emissive.setHex(0xc5f6ff)
  stop.emissive.setHex(0xff0612)
  white.emissive.setHex(0xffffff)
  const band=tall&&!mega?chrome:black
  const upper=lux?metal(0xded9d1,.55,.256):suv?metal(0x27313e,.42,.221):paint
  const bw = new Bodywork()

  // A longitudinal loft with a raised fender either side and rounded bumper corners.
  const shoulder=(s:number)=>belt+(tail-belt)*sat((s+.24)/1.24)-(belt-nose)*(1-sat((s+1)/(1+start)))**(mega?1.14:2)
  const width=(s:number)=>W*(.961+.038*Math.cos((Math.abs(s)-.61)*Math.PI*1.42)-(tall?.063:.084)*Math.abs(s)**12)
  const bow=(x:number,s:number)=>(tall?.197:.25)*(x*x*.48+x**6*.52)*s**9
  const deck=(s:number,x:number,d=0):P=>{
    const flare=(mu?.105:tm?.086:.048)*Math.exp(-(((s+.723)/.27)**2))+.036*Math.exp(-(((s-.64)/.24)**2))
    const clamshell=(mu?.019:.007)*Math.exp(-(((Math.abs(x)-.61)/.076)**2))*hump((s+1)/(1+start))
    const y=shoulder(s)+flare*(2.1*x*x-x**4)+clamshell-.032*x*x-.082*x**12-(s<0?.057:.018)*s**22
    return [x*width(s),y+d,L*s-bow(x,s)-.047*s**17]
  }
  bw.grid(paint,44,52,(u,v)=>deck(2*v-1,2*u-1))
  const rocker=(s:number,t:number,k:number,d=0):P=>{
    const [x,y,z]=deck(s,k)
    const curve=.023*Math.sin(3.1*t)-.078*t**5-.042*Math.exp(-(((t-.69)/.18)**2))*hump((s+.55)/1.1)
    return [x+k*(curve+d),lin(y,ride,t),z]
  }
  const sideAt=(s:number,y:number,k:number,d=0)=>rocker(s,(deck(s,k)[1]-y)/(deck(s,k)[1]-ride),k,d)
  const arch=r+.036
  for(const k of sides){
    const sections=[
      [-1,(-axle-arch)/L],[(-axle+arch)/L,(axle-arch)/L],[(axle+arch)/L,1],
    ]
    for (const [a,b] of sections) {
      bw.grid(paint,14,10,(u,v)=>rocker(lin(a,b,u),v,k))
      bw.grid(black,13,2,(u,v)=>sideAt(lin(a,b,u),ride+.05*v,k,.011))
    }
    for(const direction of sides){
      const arc=(u:number,extra:number):P=>{
        const a=Math.PI*u
        return sideAt((direction*axle-Math.cos(a)*(arch+extra))/L,r+Math.sin(a)*(arch+extra),k)
      }
      bw.grid(paint,24,9,(u,v)=>{
        const a=Math.PI*u
        const s=(direction*axle-arch*Math.cos(a))/L
        return sideAt(s,lin(r+Math.sin(a)*arch,deck(s,k)[1],v),k)
      })
      bw.trim(suv?black:paint,path(24,u=>arc(u,.006)),suv?.025:.008)
      bw.grid(rubber,24,3,(u,v)=>{
        const [x,y,z]=arc(u,0)
        return [x-.45*k*v,y,z]
      })
      bw.grid(rubber,24,1,(u,v)=>{
        const [x,y,z]=arc(u,0)
        return [x-.45*k,lin(ride,y,v),z]
      })
      if(suv&&k===-1&&direction===-1) {
        bw.oval(satin,[.115,.109,.109],[k*(W-.31),r,direction*axle])
        bw.oval(rubber,[.115,.066,.066],[k*(W-.265),r,direction*axle])
      }
    }
    // Recessed body joints and flush pulls follow the side contour.
    const B=tall?-.023:.025
    for(const [a,b] of [[Math.max(start+.015,-.427),B],[B, .494]]){
      const rear=a===B
      bw.trim(rubber,path(14,t=>{
        const s=rear?b-.123*ease(t*1.75):a-.026*hump(t)+t*.011
        return rocker(s,t*.921,k,.002)
      }),.0034)
      const s=lux&&rear?B+.047:b-(lux?.047:.09)
      bw.oval(lux||suv?chrome:black,[.014,.018,.082],rocker(s,.158,k,.005))
      bw.oval(lux||suv?chrome:paint,[.015,.012,.076],rocker(s,.151,k,.006))
    }
    bw.trim(rubber,path(12,t=>rocker(B-.013*t,t*.92,k,.003)),.0035)
    bw.trim(rubber,path(16,u=>rocker(lin(-.418,.37,u),.92,k,.003)),.0038)
    bw.trim(lux||suv?chrome:black,path(14,t=>rocker(lin(-.4,.39,t),lux?.789:.879,k,.005)),.012)
    if(lux||suv) {
      bw.trim(chrome,path(8,u=>rocker(lin(-.52,-.419,u),.173,k,.011)),.012)
      bw.trim(chrome,path(8,u=>rocker(lin(.825,1,u),.79,k,.011)),.013)
      if(lux) bw.trim(chrome,path(8,u=>rocker(lin(-1,-.819,u),.79,k,.011)),.013)
    }
    bw.trim(rubber,path(18,u=>deck(lin(-.96,start,u),k*lin(.565,.789,u),.002)),.003)
    const mirrorZ=(start+(tall?.146:.092))*L
    bw.trim(black,[[k*W*.878,belt-.051,mirrorZ],[k*W*1.01,belt+.059,mirrorZ-.018],[k*W*1.085,belt+.099,mirrorZ-.018]],.029)
    bw.oval(black,[.133,.057,.08],[k*W*1.088,belt+.104,mirrorZ])
    bw.oval(mu?black:paint,[.134,.05,.076],[k*W*1.088,belt+.121,mirrorZ-.014])
    bw.oval(satin,[.104,.042,.016],[k*W*1.088,belt+.106,mirrorZ+.066])
    bw.trim(front,[[k*W*1.137,belt+.107,mirrorZ-.071],[k*W*1.197,belt+.107,mirrorZ-.052],[k*W*1.22,belt+.107,mirrorZ-.021]],.004)
  }
  bw.box(rubber,[W*1.47,.129,L*1.87],[0,ride+.019,0])

  const sill=(s:number,k:number)=>deck(s,k*(tall?.946:.921),-.004)
  const glassEdge=tall?.922:.893
  const rise=(s:number)=>{
    if(s<A) {
      const t=sat((s-start)/(A-start))
      return (1-t)*(1-(mega?.52:.28)*t)
    }
    if(s>C) {
      const t=sat((s-C)/(end-C))
      return t*(t+(tall?.74:.54)*(1-t))
    }
    return 0
  }
  const roof=(s:number,x:number,d=0):P=>{
    const h=rise(s)
    const sw=width(s)*(tall?.946:.921)
    const sideWidth=lin(W*(tall?.867:.792),sw,h)
    const y=lin(H-.031,shoulder(s),h)+.031*hump((s-A)/(C-A))
    const widthLoss=lin(.037,.062,h)
    return [x*sideWidth,y-widthLoss*x*x-.036*x**12+d,L*s-bow(x*(tall?.946:.921),s)]
  }
  const pane=(s:number,t:number,k:number,d=0):P=>{
    const low=sill(s,k), high=roof(s,k)
    return [lin(low[0],high[0],t)+k*(d+.012*hump(t)),lin(low[1],high[1],t),lin(low[2],high[2],t)]
  }
  if(lux) bw.grid(upper,24,18,(u,v)=>deck(lin(-1,start,v),2*u-1,.008))
  bw.grid(upper,28,54,(u,v)=>roof(lin(start,end,v),u*2-1))
  for(const [a,b] of [[start+.006,A],[C,end-.016]]) {
    bw.grid(glass,22,22,(u,v)=>roof(lin(a,b,v),(u*2-1)*glassEdge,.008))
    for(const k of sides) bw.trim(black,path(17,t=>roof(lin(a,b,t),k*glassEdge,.008)),.009)
  }
  bw.grid(black,24,15,(u,v)=>roof(lin(A,C,v),(u*2-1)*glassEdge,.009))
  bw.grid(glass,16,12,(u,v)=>roof(lin(A+.012,C-.015,v),(u*2-1)*.862,.013))
  for(const k of sides){
    const a=start+.046, b=end-(suv?.191:lux?.139:mega?.046:.143), B=tall?-.023:.025
    bw.grid(upper,55,7,(u,v)=>pane(lin(start,end,u),v,k))
    const win=(u:number,v:number,d=.009):P=>{
      const s=lin(a,b,u)
      const f=sat((s-a)*12)
      const e=sat((b-s)*14)
      const sweep=(suv||lux)?sat((b-s)*8):e
      const cutoff=(tall?.949:.938)*f**.43*sweep**.43
      return pane(s,.049+v*(cutoff-.049),k,d)
    }
    bw.grid(glass,48,6,(u,v)=>win(u,v))
    for (const v of [0,1]) bw.trim(band,path(36,t=>win(t,v,.013)),tall?.012:.008)
    for(const j of tall?[B,.426]:[B,.355]){
      bw.grid(black,3,5,(u,v)=>win((j-a+.035*(u-.5)-.014*v)/(b-a),v,.014))
    }
    if(suv) {
      bw.trim(chrome,path(16,u=>roof(lin(A+.018,C-.026,u),k*.87,.018)),.012)
    }
  }
  if (suv||lux||mu) {
    const p=roof(A+.028,0,.024)
    bw.oval(black,[.168,.046,.086],p)
  }
  // Both ends of the vehicle share the same normalized panel coordinates.
  const cap=(k:number,x:number,t:number,d=0):P=>{
    const [xx,y,z]=deck(k,x)
    const kick=(1-x*x)*(.094*Math.sin(Math.PI*t)+.042*ease(t*6))
    return [xx+x*(.023*Math.sin(3.1*t)-.078*t**5),lin(y,ride,t),z+k*(kick+d)]
  }
  const head=(x:number,t:number,d=.012)=>cap(-1,x,t,d)
  const back=(x:number,t:number,d=.012)=>cap(1,x,t,d)
  const tag=registration(plate)
  for(const k of sides){
    bw.grid(paint,48,16,(u,v)=>cap(k,u*2-1,v))
    bw.grid(black,34,4,(u,v)=>cap(k,u*2-1,.904+.099*v,.017))
    bw.trim(black,path(32,t=>cap(k,t*2-1,.987,.037)),.018)
    const y=k===-1?(lux?.424:tall?.522:.392):suv?.667:tm?.54:.483
    bw.box(black,[.493,.161,.045],[0,y,k*(L+.104)])
    bw.grid(tag,2,1,(u,v)=>[k*(u-.5)*.466,y+(v-.5)*.144,k*(L+.128)])
  }

  if(lux) {
    bw.grid(upper,32,4,(u,v)=>head(2*u-1,v*.079))
    bw.grid(black,28,5,(u,v)=>head((u*2-1)*.617,.764+.193*v))
    for(let j=-9;j<=9;j++) bw.trim(satin,path(4,t=>head(j/15,.769+.176*t,.019)),.006)
    bw.trim(chrome,path(27,t=>head((t*2-1)*.97,.844,.021)),.017)
  } else {
    const a=sui?.228:mega?.698:suv?.62:tm?.708:.49
    const span=sui?.735:mega?.532:suv?.828:tm?.74:.687
    bw.grid(black,27,8,(u,v)=>head((u*2-1)*(span+(sui?.135*Math.min(1,v*1.5,2-v*1.87):-.074*v)),a+(.889-a)*v))
    for(let i=1;i<6;i++) {
      if(sui){
        for(let j=-8;j<=8;j++) bw.grid(chrome,1,1,(u,v)=>head(j*.092+(i%2)*.038+u*.048-v*.013,.281+i*.088+v*.017,.023))
      } else bw.trim(satin,path(16,t=>head((t*2-1)*span*.867,a+(.889-a)*i/6,.021)),.005)
    }
    if(suv) bw.trim(chrome,path(18,t=>head((t*2-1)*.831,.623,.024)),.016)
  }
  for(const k of sides){
    if(mu||tm){
      const pod=(u:number,v:number,d:number):P=>{
        const q=(v*2-1)
        const tip=(tm?.007:.025)+(tm?.056:.123)*Math.sin(Math.PI*u)**.59
        return deck(-.991+(tm?.124:.166)*u,k*((tm?.501:.587)+(tm?.398:.254)*u+tip*q),d)
      }
      bw.grid(black,24,5,(u,v)=>pod(u,v,.012))
      bw.trim(front,path(16,t=>pod(.09+t*.846,.105,.02)),.012)
      if(mu) {
        bw.trim(front,path(11,t=>pod(.121+t*.645,.877,.02)),.009)
        bw.trim(front,path(11,t=>pod(.35+.309*t,.19+.751*t,.021)),.009)
      }
      for(const u of [.405,.62]) bw.oval(satin,[.042,.024,.033],pod(u,.486,.018))
    } else if(lux) {
      bw.grid(black,8,11,(u,v)=>head(k*(.765+u*.216),.099+v*.483,.014))
      bw.trim(front,path(9,t=>head(k*(.674+.307*t),.115-.02*t,.029)),.013)
      bw.trim(chrome,path(8,t=>head(k*.935,.103+.462*t,.026)),.009)
      for(let i=0;i<4;i++) bw.oval(front,[.032,.026,.02],head(k*.858,.197+i*.102,.026))
      bw.grid(black,8,4,(u,v)=>head(k*(.673+u*.307),.64+.139*v,.016))
      bw.trim(front,path(7,t=>head(k*(.707+.214*t),.717,.029)),.009)
    } else {
      const h=mega?.43:lux?.101:.137
      bw.grid(black,14,4,(u,v)=>head(k*(.557+.415*u),h+(lux?.234:.184)*v-.063*u,.028))
      bw.trim(front,path(15,t=>head(k*(.568+.391*t),h+.021-.057*t,.04)),.014)
      for(let i=0;i<5;i++) {
        bw.trim(satin,path(4,t=>head(k*(.642+i*.061),h+.053+.079*t,.039)),.013)
      }
    }
    if (mu||tm) {
      bw.grid(black,9,9,(u,v)=>head(k*(.688+u*.25-.021*v),.274+.12*(1-u)+v*.505,.022))
      for(let i=0;i<3;i++) {
        bw.trim(satin,path(8,t=>head(k*(.72+t*.183),.611+i*.059-.04*t,.035)),.008)
      }
    }
    if(mu) {
      bw.grid(black,8,13,(u,v)=>deck(-.851+v*.248,k*(.085+u*.167+.054*v),.007))
      for(let i=0;i<4;i++) bw.trim(satin,path(6,t=>deck(-.819+.047*i,k*(.109+.14*t+.012*i),.012)),.007)
      bw.grid(black,5,9,(u,v)=>sideAt(-.405+.035*u-.017*v,.375+.321*v+.047*u,k,.009))
      bw.trim(satin,path(10,t=>sideAt(-.396-.01*t,.427+.243*t,k,.014)),.005)
      bw.trim(black,path(16,t=>head(k*(.677+.286*t),.925-.105*t,.062)),.016)
      bw.grid(black,21,6,(u,v)=>back(k*u*.819,.735+.229*v+.049*u,.019))
      bw.trim(black,path(12,t=>sideAt(-.426+t*.826,ride+.022+.039*t**7,k,.044)),.025)
    }
  }
  if (mega||suv||sui) {
    const line=mega?.032:.144
    bw.trim(black,path(34,t=>head(t*1.865-.932,line,.024)),.036)
    bw.trim(mega||suv||lux?front:chrome,path(34,t=>head(t*1.868-.934,line,.045)),.021)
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
  if(lux) bw.grid(emblem,5,8,(u,v)=>head((.5-u)*.113,.462-.211*v,.015))
  else bw.grid(emblem,4,4,(u,v)=>deck(-.963+.049*(1-v),(.5-u)*.133,.011))

  const tailHeight=mega?.043:suv?.129:lux?.109:.147
  if (mu||mega||lux||sui||suv) {
    const line=(t:number)=>tailHeight+(mu?.084:.033)*hump(t)
    bw.grid(black,44,5,(u,v)=>back((u*2-1)*.986,line(u)+(mega?.049:.112)*v-.038))
    bw.trim(stop,path(36,t=>back((t*2-1)*.979,line(t),.023)),mega?.014:.017)
    if(mu) bw.trim(stop,path(34,t=>back((t*2-1)*.965,line(t)+.052,.022)),.008)
    if(lux||suv) bw.trim(chrome,path(34,t=>back((t*2-1)*.969,line(t)+.069,.021)),.006)
  }
  for(const k of sides){
    if(tm){
      bw.grid(black,15,5,(u,v)=>back(k*(.503+u*.477),tailHeight-.019+(.127+.045*u)*v-.062*u,.023))
      bw.trim(stop,path(14,t=>back(k*(.528+.429*t),tailHeight+.025-.047*t,.041)),.017)
      bw.trim(stop,path(14,t=>back(k*(.734+.212*t),tailHeight+.097-.122*t*t,.038)),.012)
    } else if(lux) {
      bw.grid(black,5,13,(u,v)=>back(k*(.845+.14*u),tailHeight+.047+.347*v))
      bw.trim(stop,path(6,t=>back(k*.953,tailHeight+.358*t,.027)),.012)
      for(let i=0;i<5;i++) {
        bw.trim(stop,path(3,t=>back(k*(.858+.053*t),tailHeight+.088+.058*i-.027*t,.026)),.009)
      }
    } else if(suv||sui) {
      bw.grid(black,17,3,(u,v)=>back(k*(.544+.431*u),tailHeight+.038+(.033+.098*u)*v,.019))
      for(let i=0;i<(sui?5:10);i++) {
        bw.trim(stop,path(3,t=>back(k*(.618+(sui?.066:.032)*i+.028*t),tailHeight+.047+t*(.031+.006*i),.026)),sui?.009:.005)
      }
    }
    bw.trim(white,path(7,t=>back(k*(.644+t*.126),tailHeight+(suv||sui?.131:.063),.023)),.012)
    bw.trim(stop,path(8,t=>back(k*(.772+t*.146),.763-.054*t,.022)),.012)
    bw.trim(rubber,path(12,t=>back(k*(.749-.021*hump(t)),.326+t*.457,.005)),.0035)
    bw.trim(rubber,path(9,t=>back(k*t*.749,.783,.005)),.0035)
  }
  bw.grid(black,24,4,(u,v)=>back((u*2-1)*.77,.811+.182*v))
  if (mu||tm){
    for (let i=-3;i<=3;i++) bw.box(black,[.025,.12,.213],[i*.129,.182,L-.028])
    const height=tail+(mu?.177:-.009)
    for(const k of sides) {
      if(mu) {
        bw.box(black,[.033,.236,.107],[.517*k,tail+.066,L-.226],[-.18,0,0])
        bw.box(black,[.035,.073,.219],[.91*k,height-.011,L-.165])
      }
    }
    bw.grid(black,24,5,(u,v)=>[lin(-1,1,u)*(mu?.925:.82),height+(mu?.048:-.038)*(u*2-1)**2-.017*Math.sin(Math.PI*v),L-(mu?.275:.141)+v*(mu?.216:.131)-.128*(u*2-1)**2])
    bw.trim(black,path(20,t=>[lin(-1,1,t)*(mu?.925:.82),height+(mu?.048:-.038)*(t*2-1)**2,L-(mu?.06:.014)-.128*(t*2-1)**2]),.012)
  } else if(tall) {
    bw.box(black,[W*1.614,.034,.17],[0,H-.05,C*L+.079])
    bw.trim(stop,[[-.233,H-.054,C*L+.16],[.233,H-.054,C*L+.16]],.011)
  }
  if(mega){
    const seal=decal(320,320,(c,w,h)=>{
      c.fillStyle='#fafafa'
      c.font='900 284px KaiTi, STKaiti, serif'
      c.textAlign='center'
      c.fillText('尊',w/2,h-63)
    })
    bw.grid(seal,8,18,(u,v)=>roof(lin(end-.037,C+.031,v),(u-.5)*.722,.023))
  } else {
    const label=decal(512,64,(c,w)=>{
      c.fillStyle=(paint.color.r+paint.color.g+paint.color.b)>1?'#262b31':'#e1e7ed'
      c.shadowColor='#15181e'
      c.shadowBlur=7
      c.font='bold italic 46px sans-serif'
      c.textAlign='center'
      c.fillText(style.badge,w/2,48)
    })
    bw.grid(label,16,3,(u,v)=>back((u-.5)*.651,tailHeight+(mu?.251:.211)-.078*v,.023))
  }
  const car=bw.finish()
  car.name=id
  const wheel=createWheel(id)
  const hubs:Group[]=[], wheels:Group[]=[]
  for(const endSign of sides) for(const side of sides){
    const pivot=new Group()
    const rotor=wheel.clone()
    const caliper=new Bodywork()
    caliper.box(mu?paint:stop,[.043,.145,.068],[side*.07,.018,.163])
    const blocks=caliper.finish()
    pivot.add(blocks,rotor)
    rotor.scale.x=side
    pivot.position.set(side*(W-r*.313),r,endSign*axle)
    car.add(pivot)
    hubs.push(pivot)
    wheels.push(rotor)
  }
  rigs.set(car,{hubs,wheels,front,stop,white})
  updateCar(car,{roll:0,steer:0,brake:false,reverse:false,lostWheel:false,lights:false})
  return car
}
