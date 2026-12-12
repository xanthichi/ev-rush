import home from './maps/home'
export interface Track {
  name:string; length:number; weather:'sunny'|'rain'|'snow'|'fog'; time:'morning'|'noon'|'night'
  segments:{s:number;name:string;limit:number;lanes:1|2}[]
  crossings:number[]; highwayCameras:number[]
}
export let track:Track=home
export const stopLine=11
export const indicatedSpeed=(speed:number)=>Math.round(Math.abs(speed)*3.6)
export function setTrack(value:Track){track=value}
export const segment = (s:number) => track.segments.reduce((a,b)=>s>=b.s?b:a)
export function light(s:number,elapsed:number):'green'|'yellow'|'red' {
  const t=(Math.floor(s/10)+elapsed)%42
  return t<24?'green':t<27?'yellow':'red'
}
