import type { Drive } from './contracts'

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
  try {return {...fresh,...JSON.parse(localStorage.getItem('ev.rush.1') || '{}')}}catch{return fresh}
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
