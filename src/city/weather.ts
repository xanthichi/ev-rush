import { seeded } from './atlas'

export class Windshield {
  private pane = document.createElement('canvas')
  private ctx = this.pane.getContext('2d')!
  private random = seeded(321)
  private last = -1
  private lastAngle = 0
  private drops: { x:number; y:number; r:number }[] = []
  constructor(private snow: boolean) {
    this.pane.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
    this.pane.setAttribute('aria-hidden','true')
  }

  update(time:number, speed:number) {
    if (!this.pane.isConnected) document.getElementById('hud')?.prepend(this.pane)
    const w=Math.min(innerWidth,1440), h=Math.round(w*innerHeight/innerWidth)
    if (w!==this.pane.width || h!==this.pane.height) {
      this.pane.width=w; this.pane.height=h
      this.drops.length=0
      this.last=-1
    }
    if (time-this.last<1/32) return
    const dt=Math.min(.08,time-this.last)
    this.last=time
    const ctx=this.ctx
    ctx.clearRect(0,0,w,h)
    if (this.drops.length<220) {
      for(let i=0;i<dt*(60+Math.min(60,speed));i++)
        this.drops.push({x:this.random()*w, y:this.random()*h, r:1+this.random()*2.3})
    }
    const angle=.11+1.49*Math.sin(Math.min(Math.PI,(time%2.3)*1.92))**2
    const reach=Math.min(h*.96,w*.586), base=h*1.038
    const axles=[w*.043,w*.49]
    const lo=Math.min(angle,this.lastAngle)-.026, hi=Math.max(angle,this.lastAngle)+.026
    this.lastAngle=angle
    ctx.lineWidth=1
    ctx.strokeStyle='#3946596b'
    ctx.fillStyle=this.snow?'#ffffffc9':'#dbf9ff70'
    for(let i=this.drops.length-1;i>=0;--i) {
      const drop=this.drops[i]
      drop.y+=dt*(this.snow?15+drop.r*9:drop.r**2*6)
      const {x,y,r}=drop
      const swept=axles.some(ax=>{
        const a=Math.atan2(base-y,x-ax)
        return a>=lo && a<=hi && Math.hypot(x-ax,base-y)<reach
      })
      if(y>=h || swept) {this.drops.splice(i,1);continue}
      ctx.beginPath()
      ctx.ellipse(x,y,r,r*(this.snow?1:1.5),0,0,Math.PI*2)
      ctx.fill()
      if (!this.snow) ctx.stroke()
    }
    for(const ax of axles) {
      ctx.save()
      ctx.translate(ax,base);ctx.rotate(-angle)
      ctx.fillStyle='#18212bc4'
      ctx.fillRect(0,-2,reach*.67,4)
      ctx.fillRect(reach*.25,-6,reach*.75,6)
      ctx.fillStyle='#808793'
      ctx.fillRect(reach*.26,-6,reach*.73,1)
      ctx.restore()
    }
  }

  dispose() { this.pane.remove() }
}
