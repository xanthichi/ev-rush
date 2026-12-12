export interface Car {
  id:string; name:string; colors:string[]; slogan:string; description:string
  top:number; zero:number; handling:number; braking:number; batteryLevel:number
}
export type Gear='P'|'R'|'D'
export type NPCType='car'|'taxi'|'ride'|'bus'|'truck'|'van'|'bike'|'person'|'passenger'|'heavy'
export interface NPC {
  id:number; kind:NPCType; x:number; s:number; yaw:number; speed:number
  flight?:{time:number;duration:number;vx:number;vs:number}
  // Y rotation in radians. 0 faces -Z, PI faces +Z.
}
export interface Controls { gas:boolean; brake:boolean; steer:number }
export type Cue='horn'|'crash'|'fire'|'snap'|'wheel'|'camera'|'aeb'|'gear'|'pickup'|'drop'|'skid'|'beep'
export type Task='tire'|'fire'|'code'
export type Offence='闯红灯'|'逆行'|'超速'
export interface Drive {
  car:Car; s:number; x:number; speed:number; yaw:number; gear:Gear; elapsed:number
  recoil:number; sway:number
  // speed is signed m/s. elapsed is in seconds. distance is total meters.
  distance:number; maxSpeed:number; hp:number; stars:number; violations:number; crashes:number
  photo:{at:number;reasons:Offence[];speed:number;limit:number}|null
  npcs:NPC[]; task:Task|null; tail:string; stop:number|null; bubble:string
  offer:{pickup:number;drop:number;express:boolean}|null
  ads:boolean; blind:boolean; aeb:boolean; broken:boolean; lostWheel:boolean
  braking:boolean; skidding:boolean; finished:boolean; failed:boolean
  stats:Record<string,number>; cues:Cue[]
}
export interface Simulation {
  state:Drive
  step(dt:number, controls:Controls):void
  shift(gear:Gear):void
  toggleADS():void
  openEyes():void
  answerRide(accept:boolean):void
  solve():void
  rescue():void
  dispose():void
}
