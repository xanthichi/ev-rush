import { TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Bodywork, metal, sides, type P } from './geometry'

// Only the parts above the belt line can be seen through the tinted glazing.
export function cabin(bw:Bodywork,id:string,ceiling:number,belt:number,cowl:number,rear:number){
  const tall=ceiling>1.7, luxury=id==='v800'||id==='m10'
  const seat=metal(luxury?0x957a61:id==='tm3'?0xb7b7b4:0x393d43,.03,.74)
  const trim=metal(0x12161c,.08,.66),alloy=metal(0x656970,.4,.35)
  const soft=(material:typeof seat,size:P,p:P,round:number,tilt=0)=>{
    bw.geometry(material,new RoundedBoxGeometry(...size,2,round).rotateX(tilt).translate(...p))
  }
  const screen=metal(0x0c1720,.42,.21)
  const dashZ=cowl+.26
  soft(trim,[1.65,.185,.5],[0,belt-.07,dashZ],.059)
  soft(trim,[1.47,.14,.25],[0,belt-.067,rear-.26],.045)
  soft(screen,[id==='tm3'?.4:.33,.205,.028],[0,belt+.031,dashZ+.22],.014,-.16)
  if(luxury)soft(screen,[.42,.14,.026],[.46,belt+.012,dashZ+.222],.012,-.17)
  for(const k of sides){
    const x=k*.415
    for(let row=0;row<(tall?3:2);row++){
      const z=(tall?-.29:-.106)+row*(tall?.876:1.04)
      if(z>rear-.56)continue
      const top=ceiling-(tall?.22:.135)-(row&&!tall?.113:0)-(id==='mega'&&row===2?.155:0)
      const neck=top-(tall?.197:.163)
      soft(seat,[.486,.46,.165],[x,neck-.246,z],.075,.19)
      for(const side of sides){
        if(row===0)soft(seat,[.099,.33,.14],[x+side*.186,neck-.197,z-.052],.04,.19)
        bw.box(alloy,[.013,.063,.013],[x+side*.065,neck-.007,z+.043])
      }
      soft(seat,[.262,top-neck-.025,.142],[x,(neck+top)/2+.012,z+.045],.046,.1)
    }
  }
  const steering=new TorusGeometry(.167,.018,7,28)
  bw.geometry(trim,steering.rotateX(-.34).translate(-.41,belt-.01,dashZ+.35))
  soft(trim,[.303,.056,.072],[-.41,belt-.02,dashZ+.35],.026)
}
