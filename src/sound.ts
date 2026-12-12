import type {Drive, Cue} from './contracts'
import {track} from './track'
class Sound {
  private ctx?:AudioContext
  private output!:GainNode
  private noise!:AudioBuffer
  private motor!:OscillatorNode
  private engine!:GainNode
  private road!:GainNode
  private horn!:GainNode
  private next=0
  private nextTraffic=0
  init(volume:number){
    if(!window.AudioContext)return
    const c=this.ctx=new AudioContext()
    void c.resume()
    this.output=c.createGain();this.output.connect(c.destination);this.volume(volume)
    this.noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    this.motor=c.createOscillator();this.engine=c.createGain();this.engine.gain.value=0
    this.motor.connect(this.engine).connect(this.output);this.motor.start()
    const wind=c.createBufferSource(),filter=c.createBiquadFilter()
    filter.frequency.value=650;wind.loop=true;wind.buffer=this.noise
    this.road=c.createGain();this.road.gain.value=0
    wind.connect(filter).connect(this.road).connect(this.output);wind.start()
    this.horn=c.createGain();this.horn.gain.value=0;this.horn.connect(this.output)
    for(const hz of [360,452]){
      const h=c.createOscillator();h.type='triangle';h.frequency.value=hz;h.connect(this.horn);h.start()
    }
  }
  volume(v:number){if(this.ctx)this.output.gain.value=v}
  honk(on:boolean){if(this.ctx)this.horn.gain.setTargetAtTime(on?.26:0,this.ctx.currentTime,.01)}
  silence(){
    if(!this.ctx)return
    this.next=0;this.nextTraffic=0;this.honk(false)
    for(const g of [this.engine,this.road])g.gain.setTargetAtTime(0,this.ctx.currentTime,.04)
  }
  tone(hz:number,to:number,duration:number,level:number,type:OscillatorType|'noise'='sine',delay=0){
    const c=this.ctx
    if(!c)return
    const t=c.currentTime+delay,g=c.createGain()
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.013)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);g.connect(this.output)
    if(type==='noise'){
      const src=c.createBufferSource(),f=c.createBiquadFilter()
      src.buffer=this.noise;f.type='bandpass';f.frequency.value=hz;f.frequency.exponentialRampToValueAtTime(to,t+duration)
      src.connect(f).connect(g);src.start(t);src.stop(t+duration)
    }else{
      const src=c.createOscillator();src.type=type;src.frequency.value=hz;src.frequency.exponentialRampToValueAtTime(to,t+duration)
      src.connect(g);src.start(t);src.stop(t+duration)
    }
  }
  play(id:Cue){
    switch(id){
      case 'crash':this.tone(120,30,.72,.64,'triangle');this.tone(550,180,.6,1,'noise');this.tone(5300,2000,.68,.45,'noise');break
      case 'fire':this.tone(260,550,1,.6,'noise');break
      case 'wheel':for(let i=0;i<7;i++)this.tone(120,40,.4,.34,'triangle',i*.2);break
      case 'skid':this.tone(1700,800,.5,.1,'sawtooth');break
      case 'camera':case 'snap':this.tone(5100,100,.22,.72,'noise');this.tone(2000,450,.16,.52,'noise',.085);break
      case 'horn':this.tone(331,326,.52,.17,'square');break
      case 'aeb':for(let i=0;i<3;i++)this.tone(880,880,.18,.25,'sine',i*.14);break
      case 'gear':this.tone(670,160,.18,.52,'noise');this.tone(215,94,.13,.3);break
      case 'pickup':case 'drop':this.tone(500,500,.4,.25);this.tone(750,740,.4,.25,'sine',.12);break
      default:this.tone(840,590,.13,.15)
    }
  }
  drive(d:Drive){
    const c=this.ctx
    if(!c)return
    const v=Math.abs(d.speed),rate=({mu7:17,tm3:19,m10:11,sui:15,mega:9,v800:10} as Record<string,number>)[d.car.id]??12
    this.motor.frequency.setTargetAtTime(90+rate*v,c.currentTime,.08)
    this.engine.gain.setTargetAtTime(Math.min(.054,v*.006),c.currentTime,.08)
    this.road.gain.setTargetAtTime(Math.min(.55,v*.009)+(track.weather==='rain'?.17:0),c.currentTime,.08)
    if(d.blind&&d.elapsed>this.next){
      this.next=d.elapsed+2.4
      this.tone(68,131,1.12,.16,'sawtooth');this.tone(150,550,1.5,.72,'noise')
      this.tone(240,65,1.25,.23,'triangle',1.12)
    }
    if(d.elapsed>this.nextTraffic&&d.npcs.some(n=>Math.abs(n.s-d.s)<8&&n.kind==='taxi')){
      this.play('horn');this.nextTraffic=d.elapsed+9
    }
  }
}
export const audio=new Sound()
