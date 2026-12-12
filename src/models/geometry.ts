import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide,
  Group, Material, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export type P = [number, number, number]
export type Surface = (u: number, v: number) => P
export const lin = (a: number, b: number, t: number) => a + (b - a) * t
export const sides = [-1, 1]
export const tau = 2 * Math.PI
export const metal = (color: number | string, metalness = .6, roughness = .31) =>
  new MeshStandardMaterial({ color, metalness, roughness, side: DoubleSide })

// Body stations describe a styling surface. Splitters, lights and bumpers extend
// beyond it. Fit the complete shell, leaving axle stations and wheel wells fixed.
export function fitBody(group:Group,length:number,width:number,height:number,front:number,rear:number){
  let lo=Infinity,hi=-Infinity,roof=0,span=0
  const panels=group.children.filter((m):m is Mesh=>m instanceof Mesh)
  for(const {geometry:g} of panels){
    g.computeBoundingBox()
    lo=Math.min(lo,g.boundingBox!.min.z)
    hi=Math.max(hi,g.boundingBox!.max.z)
    roof=Math.max(roof,g.boundingBox!.max.y)
    span=Math.max(span,Math.abs(g.boundingBox!.min.x),g.boundingBox!.max.x)
  }
  const side=width/(2*span)
  const fore=(-length/2-lo)/(front-lo),aft=(length/2-hi)/(hi-rear)
  const belt=height*.68,top=(height-belt)/(roof-belt)
  for(const {geometry:g} of panels){
    const {position:p,normal:n}=g.attributes
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),y=p.getY(i)
      const u=z<front?(front-z)/(front-lo):z>rear?(z-rear)/(hi-rear):0
      const dz=z<front?-fore:aft
      p.setX(i,p.getX(i)*side)
      if(u)p.setZ(i,z+dz*u*(z<front?z-front:z-rear))
      if(y>belt)p.setY(i,belt+(y-belt)*top)
      const nx=n.getX(i)/side,ny=n.getY(i)/(y>belt?top:1),nz=n.getZ(i)/(1+2*dz*u)
      const scale=1/(Math.hypot(nx,ny,nz)||1)
      n.setXYZ(i,nx*scale,ny*scale,nz*scale)
    }
    g.boundingBox=null
  }
}

// Combine the static panels by material. Wheel/steering assemblies have separate batches.
export class Bodywork {
  constructor(readonly detailed=false){}
  private parts = new Map<Material,BufferGeometry[]>()
  private edges = new Map<string,{normal:BufferAttribute;index:number}[]>()

  // Only painted body panels share their boundary normals. Lamps, shut
  // lines and trim retain their own hard edges, even at identical positions.
  panel(mat:Material,w:number,h:number,surface:Surface){
    const {mesh,cols,rows}=this.grid(mat,w,h,surface)
    const p=mesh.getAttribute('position'),normal=mesh.getAttribute('normal') as BufferAttribute
    const add=(index:number)=>{
      const key=[p.getX(index),p.getY(index),p.getZ(index)].map(x=>Math.round(x*1e5)).join(',')
      let samples=this.edges.get(key)
      if(!samples)this.edges.set(key,samples=[])
      samples.push({normal,index})
    }
    for(let x=0;x<=cols;x++){
      add(x)
      add(rows*(cols+1)+x)
    }
    for(let y=1;y<rows;y++){
      add(y*(cols+1))
      add(y*(cols+1)+cols)
    }
  }

  private smoothEdges(){
    const sum=new Vector3(),v=new Vector3()
    for(const samples of this.edges.values()){
      if(samples.length<2)continue
      sum.set(0,0,0)
      for(const {normal,index} of samples){
        v.fromBufferAttribute(normal,index)
        sum.addScaledVector(v,sum.dot(v)<0?-1:1)
      }
      sum.normalize()
      for(const {normal,index} of samples){
        const sign=v.fromBufferAttribute(normal,index).dot(sum)<0?-1:1
        normal.setXYZ(index,sign*sum.x,sign*sum.y,sign*sum.z)
      }
    }
    this.edges.clear()
  }

  geometry(mat: Material, mesh: BufferGeometry) {
    if(!mesh.index){
      const count=mesh.getAttribute('position').count
      mesh.setIndex(new BufferAttribute(Uint32Array.from({length:count},(_,i)=>i),1))
    }
    const parts=this.parts.get(mat)
    if(parts)parts.push(mesh)
    else this.parts.set(mat,[mesh])
  }

  grid(mat: Material, w: number, h: number, surface: Surface, project?: (p:P)=>[number,number]) {
    // Preserve exact breakpoints on profiles and flat panels. Densify the
    // curved axes, including the narrow channels that catch the clearcoat.
    if(this.detailed){
      w*=w>=20?3:w>=4?2:1
      h*=h>=14?3:h>=4?2:1
    }
    const count=(w+1)*(h+1)
    const points=new Float32Array(count*3),uvs=new Float32Array(count*2)
    const indices=new (count>65535?Uint32Array:Uint16Array)(w*h*6)
    for (let j = 0; j <= h; j++) {
      for (let i = 0; i <= w; i++) {
        const u = i / w, v = j / h
        const p=surface(u,v)
        const n=j*(w+1)+i
        points.set(p,n*3)
        if(project)uvs.set(project(p),n*2)
        else {uvs[n*2]=u;uvs[n*2+1]=v}
        if (j < h && i < w) {
          const a = j * (w + 1) + i, b = a + w + 1
          const offset=(j*w+i)*6
          indices[offset]=a;indices[offset+1]=a+1;indices[offset+2]=b
          indices[offset+3]=a+1;indices[offset+4]=b+1;indices[offset+5]=b
        }
      }
    }
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new BufferAttribute(points, 3))
    mesh.setAttribute('uv', new BufferAttribute(uvs, 2))
    mesh.setIndex(new BufferAttribute(indices,1))
    mesh.computeVertexNormals()
    this.geometry(mat, mesh)
    return {mesh,cols:w,rows:h}
  }

  box(mat: Material, size: P, pos: P, rot?: P) {
    const g = new BoxGeometry(...size)
    if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
    this.geometry(mat, g.translate(...pos))
  }

  oval(mat: Material, radii: P, pos: P) {
    const small=Math.max(...radii)<.019
    const detail=this.detailed?2:1
    this.geometry(mat, new SphereGeometry(1, (small?6:12)*detail,(small?4:7)*detail).scale(...radii).translate(...pos))
  }

  trim(mat: Material, path: P[], radius = .005) {
    const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)))
    this.geometry(mat, new TubeGeometry(curve, Math.max(3, path.length)*(this.detailed?2:1), radius, this.detailed?10:5))
  }

  finish() {
    this.smoothEdges()
    const group = new Group()
    for (const [mat, parts] of this.parts) {
      const g=mergeGeometries(parts)
      if(!g)throw new Error('Mismatched panel attributes')
      for(const part of parts)part.dispose()
      const mesh = new Mesh(g, mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
    this.parts.clear()
    return group
  }
}
