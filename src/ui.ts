import {createElement, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Rotate3d, Trophy, Settings2, Maximize, Minimize, Check, Dices, X, Pause, Play, Gauge, Timer, Waypoints, Sun, MapPin, Eye, RotateCcw, Wrench, House, Smartphone, Volume2, VolumeX, ShieldPlus, Star, Camera, Navigation, Flame, FireExtinguisher, CircleDot, Phone, Delete, Zap, Flag, AlertTriangle, SlidersHorizontal, MoveDiagonal, CircleParking, CarFront} from 'lucide'

const icons={ArrowLeft,ArrowRight,ChevronLeft,ChevronRight,Rotate3d,Trophy,Settings2,Maximize,Minimize,Check,Dices,X,Pause,Play,Gauge,Timer,Waypoints,Sun,MapPin,Eye,RotateCcw,Wrench,House,Smartphone,Volume2,VolumeX,ShieldPlus,Star,Camera,Navigation,Flame,FireExtinguisher,CircleDot,Phone,Delete,Zap,Flag,AlertTriangle,SlidersHorizontal,MoveDiagonal,CircleParking,CarFront}
export function icon(name:keyof typeof icons,size=22){
  const e=createElement(icons[name])
  e.setAttribute('width',`${size}`);e.setAttribute('height',`${size}`)
  return e.outerHTML
}
export function tool(id:string,label:string,name:keyof typeof icons){
  return `<button class="tool" id="${id}" title="${label}" aria-label="${label}">${icon(name)}</button>`
}
export const $=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
export const app=$('#app'),overlay=$('#overlay')
export function bind(selector:string,fn:()=>void){
  $(selector).onclick=fn
}
export function close(){overlay.replaceChildren()}
export function modal(title:string,body:string,back=close){
  overlay.innerHTML=`<section role="dialog" aria-modal="true" class="modal"><header><h2>${title}</h2>${tool('close','关闭','X')}</header>${body}</section>`
  bind('#close',back)
}
export function hold(el:HTMLElement,on:(e:PointerEvent)=>void,move:(e:PointerEvent)=>void,end:()=>void){
  let pointer=-1
  el.onpointerdown=e=>{
    if(pointer!==-1||e.button!==0)return
    e.preventDefault()
    pointer=e.pointerId;el.setPointerCapture(pointer);on(e)
  }
  el.onpointermove=e=>{if(pointer===e.pointerId)move(e)}
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{
    if(e.pointerId===pointer){pointer=-1;end()}
  }
}
