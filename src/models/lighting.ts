import {
  BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, WebGLRenderer
} from 'three'

// Capture the light cards once. Their reflections follow the surface normals and
// camera rather than being painted onto the car or baked into each paint color.
export function reflectionMap(renderer:WebGLRenderer, street=false){
  const room=new Scene(),box=new BoxGeometry()
  const materials=new Map<string,MeshBasicMaterial>()
  function panel(x:number,y:number,z:number,w:number,h:number,l:number,tint:number,power=1){
    const key=tint+':'+power
    let material=materials.get(key)
    if(!material){
      material=new MeshBasicMaterial({color:new Color(tint).multiplyScalar(power)})
      materials.set(key,material)
    }
    const mesh=new Mesh(box,material)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,l);room.add(mesh)
  }
  room.background=new Color(street?0xb6d5fa:0x303640)
  panel(0,-3,0,120,.1,120,street?0x626368:0x8a9099)
  for(const k of [-1,1]){
    if(street){
      panel(0,14,0,68,.1,68,0xd7e7ff,1.7)
      for(let i=-8;i<=8;i++){
        const a=i*3.4,h=2+(i*i+7*i+20)%7
        panel(k*12,h/2-2,a,1,h+2,3.3,i%2?0x464e57:0x8d9ca7)
        for(let j=0;j<h;j+=1.24)panel(k*11.4,j-.15,a,.1,.75,3,0x233345)
      }
      panel(0,1.9,k*29,34,1.6,.1,0xd6ecff,2)
    }else{
      panel(0,10,0,34,.1,34,0x595c64)
      panel(k*10,1,0,.1,15,28,0x1a1e22)
      panel(k*9.85,-.55,0,.1,.54,28,0xe1e3eb,.72)
      panel(k*9.85,3.9,0,.1,4.2,28,0xeff6ff,k>0?2.1:3)
      for(let i=-4;i<=4;i++)panel(k*9.7,4,i*3.2,.16,5,.19,0x10151c)
      panel(k*9.5,4.35,0,.12,.105,28,0x374554)
      panel(0,3,k*12,24,16,.1,0x212631)
      panel(0,3.5,k*11.8,21,2.2,.1,0xf7faff,k>0?1.6:2)
      panel(0,7.4,k*11.5,20,.36,.1,0xf8faff,5)
      for(let i=-3;i<=3;i++)panel(i*3,3.3,k*11.6,.23,3,.1,0x2b3338)
      panel(0,8,k*3.7,15, .1,1.6,0xffffff,3.4)
      panel(k*6.8,7,0,.32,.1,20,0xe3f0ff,5.7)
      panel(k*7.45,7,0,.15,.1,20,0xecf4ff,5.7)
    }
  }
  const pm=new PMREMGenerator(renderer)
  const texture=pm.fromScene(room,0,.1,120,{size:256}).texture
  for(const m of materials.values())m.dispose()
  pm.dispose();box.dispose()
  return texture
}
