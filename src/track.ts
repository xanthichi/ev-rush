import home from './maps/home'
export interface Track {
  name:string; length:number; weather:'sunny'|'rain'|'snow'|'fog'; time:'morning'|'noon'|'night'
  segments:{s:number;name:string;limit:number;lanes:1|2}[]
  crossings:number[]; highwayCameras:number[]
}
export let track:Track=home
export const stopLine=11
// Longitudinal world metres per indicated metre, for vehicles and their swept contacts.
export const motionScale=1.5
export const taperLength=40
export function roadEdge(s:number){
  const width=segment(s).lanes*4
  if(width===4)return width
  const next=track.segments.find(section=>section.s>s)
  return next?.lanes===1 && next.s-s<taperLength ? 4+4*(next.s-s)/taperLength : width
}
export const indicatedSpeed=(speed:number)=>Math.round(Math.abs(speed)*3.6)
export function setTrack(value:Track){track=value}
export const segment = (s:number) => track.segments.reduce((a,b)=>s>=b.s?b:a)
export function light(s:number,elapsed:number):'green'|'yellow'|'red' {
  const t=(Math.floor(s/10)+elapsed)%42
  return t<24?'green':t<27?'yellow':'red'
}
