import type { Drive } from './contracts'
import {cars} from './cars'

export function score(d:Pick<Drive,'elapsed'|'hp'|'stars'|'failed'>){
  const parts=[
    ['基础分',6013789],['用时',(300-d.elapsed)*19873],
    ['车况',d.hp*40139],['通缉',-d.stars*1497262],
    ...(d.failed?[['报废',-10387259]]:[])
  ] as [string,number][]
  return {parts,total:Math.round(parts.reduce((n,p)=>n+p[1],0))}
}
export function time(s:number) {
  const pad=(n:number)=>(''+n).padStart(2,'0')
  const cs=Math.floor(s*100)
  return `${pad(Math.floor(cs/6000))}:${pad(Math.floor(cs/100)%60)}.${pad(cs%100)}`
}
export function randomPlate(){
  const pool='ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'
  return 'D'+Array.from({length:5},()=>pool[Math.floor(Math.random()*pool.length)]).join('')
}
type RecordRow={high:number;low:number;best:number|null;runs:number}
interface Save {
  plate:string; car:string; paint:Record<string,number>; volume:number; quality:'auto'|'low'|'high'
  total:number; wrecks:number; ranks:Record<string,RecordRow>
}
export function load():Save{
  const fresh:Save={plate:randomPlate(),car:'mu7',paint:{},volume:0.55,quality:'auto',total:0,wrecks:0,ranks:{}}
  try{
    const raw=JSON.parse(localStorage.getItem('ev.rush.1')||'{}')
    if(!raw||typeof raw!=='object')return fresh
    if(typeof raw.plate==='string'&&/^[A-Z0-9]{6}$/.test(raw.plate))fresh.plate=raw.plate
    if(['auto','low','high'].includes(raw.quality))fresh.quality=raw.quality
    if(Number.isFinite(raw.volume)&&raw.volume>=0&&raw.volume<=1)fresh.volume=raw.volume
    if(Number.isFinite(raw.total)&&raw.total>=0)fresh.total=raw.total
    if(Number.isSafeInteger(raw.wrecks)&&raw.wrecks>=0)fresh.wrecks=raw.wrecks
    for(const car of cars){
      if(raw.car===car.id)fresh.car=car.id
      const paint=raw.paint?.[car.id],row=raw.ranks?.[car.id]
      if(Number.isInteger(paint)&&paint>=0&&paint<car.colors.length)fresh.paint[car.id]=paint
      if(row&&Number.isFinite(row.low)&&Number.isFinite(row.high)&&Number.isSafeInteger(row.runs)
        &&(row.best===null||Number.isFinite(row.best)))fresh.ranks[car.id]=row
    }
  }catch{ /* Storage may be inaccessible or contain an incomplete write. */ }
  return fresh
}
export function save(p:Save){
  try{localStorage.setItem('ev.rush.1',JSON.stringify(p))}catch{ /* Private tabs can still play. */ }
}
export function record(p:Save,d:Drive) {
  const n=score(d).total, r=p.ranks[d.car.id]??{low:n,high:n,best:null,runs:0}
  p.ranks[d.car.id]=r
  r.high=Math.max(n,r.high); r.low=Math.min(n,r.low); r.runs++
  if(!d.failed) r.best=Math.min(r.best??Infinity,d.elapsed)
  else p.wrecks++
  p.total+=d.distance
  save(p)
}
