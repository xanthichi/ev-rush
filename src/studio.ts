import * as T from 'three'
import {configureCar,createCar} from './models'
import {reflectionMap} from './models/lighting'
import {shapes} from './models/shapes'
import type {Car} from './contracts'

export function release(group:T.Object3D){
  const materials=new Set<T.Material>()
  const geometries=new Set<T.BufferGeometry>()
  group.traverse(obj=>{
    if(!(obj instanceof T.Mesh || obj instanceof T.Line || obj instanceof T.Sprite))return
    if(!(obj instanceof T.Sprite))geometries.add(obj.geometry)
    for(const m of [obj.material].flat())materials.add(m)
  })
  for(const g of geometries)g.dispose()
  for(const m of materials){if('map' in m && m.map instanceof T.Texture)m.map.dispose();m.dispose()}
  group.removeFromParent()
}
export function shade(id:string){
  const {width,length,wheelbase,axleOffset,tracks}=shapes[id]??shapes.mu7
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=512
  const c=canvas.getContext('2d')!
  const w=width+1.1,l=length+1.4
  for(const [blur,alpha,margin] of [[18,.47,.02],[9,.78,.105],[4,.96,.22]]){
    c.filter=`blur(${blur}px)`
    c.fillStyle=`rgba(6,9,14,${alpha})`
    const a=256*(width/2-margin)/w,b=512*(length/2-margin)/l
    c.beginPath();c.roundRect(128-a,256-b,a*2,b*2,25);c.fill()
  }
  for(const x of [-1,1])for(const z of [-1,1]){
    c.filter='blur(2px)'
    c.beginPath();c.ellipse(128+x*tracks[z<0?0:1]*128/w,256+(axleOffset+z*wheelbase/2)*512/l,15,17,0,0,Math.PI*2);c.fill()
  }
  const plane=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  }))
  plane.rotation.x=-Math.PI/2;plane.position.y=.012;plane.renderOrder=2
  return plane
}
function panorama(){
  const a=document.createElement('canvas')
  a.width=2048;a.height=768
  const c=a.getContext('2d')!
  const sky=c.createLinearGradient(0,0,0,650)
  sky.addColorStop(0,'#91bed8');sky.addColorStop(.63,'#dae9f2');sky.addColorStop(1,'#f6f9fc')
  c.fillStyle=sky;c.fillRect(0,0,2048,768)
  let seed=71
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<3;i++){
    let x=-10
    while(x<2048){
      const w=22+random()*71,y=475+i*54-random()*205
      c.fillStyle=['#d0e0e9','#b9cfdb','#a9becb'][i]
      c.fillRect(x,y,w,768)
      c.fillStyle='#ffffff57';c.fillRect(x,y,w*.22,768)
      for(let j=y+3;j<765;j+=7)c.fillRect(x,j,w,2)
      if(random()>.58)for(let j=x+1;j<x+w;j+=6)c.fillRect(j,y,2,768)
      x+=w+random()*25
    }
  }
  c.fillStyle='#eff6ff40';c.fillRect(0,0,2048,768)
  const map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace
  return map
}
function showroom(){
  const g=new T.Group()
  const slab=(w:number,h:number,d:number,x:number,y:number,z:number,color:string)=>{
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
    b.position.set(x,y,z);g.add(b);return b
  }
  const window=new T.Mesh(new T.PlaneGeometry(52,19.5),new T.MeshBasicMaterial({map:panorama()}))
  window.position.set(0,5,-15);g.add(window)
  slab(52,.08,30,0,5.7,-2,'#e1e6e8')
  for(let i=-9;i<11;i++){
    slab(.095,6,.15,i*2,2.75,-8.8,'#b0bec5')
    slab(.041,6,.1,i*2-.05,2.75,-8.7,'#faffff')
  }
  slab(44,.18,.5,0,.1,-8.6,'#ffffff')
  slab(44,.025,.08,0,1.35,-8.62,'#f7fbfc')
  for(const x of [-9,6.8]){
    slab(.64,6,1,x,2.9,-7.4,'#fbfcfd')
    slab(.08,6,.9,x+.35,2.9,-7.45,'#b3c0cb')
  }
  const wing=slab(16,6,.22,-10.45,2.9,-5.8,'#e6ebee')
  wing.rotation.y=.28
  for(let i=0;i<7;i++)slab(.038,6,.12,-3.05+i*.09,2.9,-7.67,'#c1cbd1')
  for(const [r,w,y,color] of [[6.5,.35,5.54,'#ffffff'],[6.96,.03,5.56,'#bfc7cc'],[4.8,.05,5.58,'#ffffff'],
    [3.35,.012,.006,'#ffffff'],[3.44,.012,.006,'#a7b0b5']] as const){
    const ring=new T.Mesh(new T.RingGeometry(r,r+w,160),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    ring.rotation.x=-Math.PI/2;ring.position.y=y;g.add(ring)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(70,40),new T.MeshBasicMaterial({
    color:'#c3cdd2',transparent:true,opacity:.88,depthWrite:false
  }))
  floor.rotation.x=-Math.PI/2;floor.renderOrder=-2;g.add(floor)
  for(let j=-8;j<9;j++){
    slab(.007,.002,27,j*2.5,.001,0,'#96a3ac')
    slab(45,.002,.008,0,.001,j*2.5,'#96a3ac')
  }
  return g
}
export class Studio{
  renderer:T.WebGLRenderer
  env:T.Texture
  private exterior?:T.Texture
  streetEnv(){return this.exterior??=reflectionMap(this.renderer,true)}
  scene=new T.Scene()
  cam=new T.PerspectiveCamera(29,1,.1,100)
  body=new T.Group()
  spin=0
  dirty=true
  private detailAt=Infinity
  private baseScale=1
  private stillScale=1
  thumbs=new Map<string,string>()
  constructor(canvas:HTMLCanvasElement){
    const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
    this.env=reflectionMap(r)
    this.scene.background=new T.Color('#e8ecee')
    this.scene.environment=this.env
    this.scene.environmentIntensity=.95
    this.scene.add(showroom(),this.body,...this.lights())
    this.resize()
  }
  lights(){
    const sun=new T.DirectionalLight('#fffaf1',1.16)
    sun.position.set(-5,7,4)
    const rim=new T.DirectionalLight('#d2ecff',.95)
    rim.position.set(4,3,-4)
    return [sun,rim,new T.HemisphereLight(0xffffff,0x5e6270,.48)]
  }
  resize(scale=Math.min(devicePixelRatio,1.65)){
    const w=innerWidth,h=innerHeight,a=w/h
    this.baseScale=Math.min(scale,2100/w)
    this.stillScale=scale<.9?this.baseScale:Math.max(this.baseScale,Math.min(1.85,2560/w,Math.sqrt(4200000/(w*h))))
    this.renderer.setPixelRatio(this.baseScale)
    this.renderer.setSize(w,h,false)
    this.cam.aspect=a
    this.cam.setViewOffset(w,h,-w*.133,h*.061,w,h)
    const z=Math.max(9.6,18.3/a)
    this.cam.position.set(0,.84+.152*z,z)
    this.cam.lookAt(0,.77,0)
    this.cam.updateProjectionMatrix()
    this.dirty=true
  }
  select(car:Car,paint:number,plate:string,detailed=true){
    const same=this.body.name===car.id,color=car.colors[paint],data=this.body.userData
    if(same&&data.detailed===detailed){
      if(data.color===color&&data.plate===plate)return
      configureCar(this.body.children[0] as T.Group,color,data.plate===plate?undefined:plate)
      Object.assign(data,{color,plate})
      this.dirty=true
      return
    }
    release(this.body)
    this.body=new T.Group()
    this.body.name=car.id
    this.body.userData={color,plate,detailed}
    const model=createCar(car.id,color,plate,detailed)
    const mirror=model.clone();mirror.scale.y=-1
    mirror.renderOrder=-4
    mirror.position.y=-.025
    this.body.add(model,mirror,shade(car.id))
    this.scene.add(this.body)
    if(!same)this.spin=0
    this.dirty=true
  }
  draw(){
    const now=performance.now()
    if(!this.dirty&&now<this.detailAt)return
    const scale=this.dirty?this.baseScale:this.stillScale
    if(this.renderer.getPixelRatio()!==scale)this.renderer.setPixelRatio(scale)
    this.detailAt=this.dirty&&this.stillScale>this.baseScale?now+115:Infinity
    this.body.rotation.y=2.28+this.spin
    this.renderer.render(this.scene,this.cam)
    this.dirty=false
  }
  thumbnail(car:Car){
    const cached=this.thumbs.get(car.id)
    if(cached)return cached
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(22,2.4,.1,50)
    scene.environment=this.env
    const model=createCar(car.id,car.colors[0],'缅A·D88888',false)
    model.rotation.y=1.99
    const shadow=shade(car.id);shadow.rotation.z=1.99
    scene.add(model,shadow,...this.lights())
    camera.position.set(0,2,6.7);camera.lookAt(0,.82,0)
    const r=this.renderer, old=r.getRenderTarget(),target=new T.WebGLRenderTarget(336,140)
    target.texture.colorSpace=T.SRGBColorSpace
    r.setRenderTarget(target);r.render(scene,camera)
    const data=new Uint8Array(336*140*4)
    r.readRenderTargetPixels(target,0,0,336,140,data);r.setRenderTarget(old);target.dispose()
    const c=document.createElement('canvas')
    c.width=336;c.height=140
    const ctx=c.getContext('2d')!,im=ctx.createImageData(336,140)
    for(let i=0;i<140;i++)im.data.set(data.subarray(i*1344,i*1344+1344),(139-i)*1344)
    ctx.putImageData(im,0,0)
    release(scene)
    const url=c.toDataURL()
    this.thumbs.set(car.id,url)
    return url
  }
}
