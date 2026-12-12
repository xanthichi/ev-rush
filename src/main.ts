import './style.css'
import {Studio} from './studio'
import {cars} from './cars'
import {track,setTrack,type Track} from './track'
import {load,save,time,randomPlate} from './profile'
import {app,overlay,modal,close,$,bind,hold,tool,icon} from './ui'
import {audio} from './sound'
import type {Race} from './race'

const p=load()
const maps=Object.values(import.meta.glob<Track>('./maps/*.ts',{eager:true,import:'default'}))
let car=cars.find(c=>c.id===p.car)??cars[0],paint=p.paint[car.id]??0
let race:Race|undefined, preparing=false, thumbnails=false
const canvas=$<HTMLCanvasElement>('#stage')
$('#turn').innerHTML=`${icon('Smartphone',50)}请横屏驾驶`
document.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('pointerdown',()=>audio.init(p.volume),{once:true})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();race?.pause()})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
function makeStudio(){
  try{return new Studio(canvas)}catch(e){
    app.innerHTML='<div class="error">无法启动 3D 展厅，请在浏览器中开启图形加速后重新加载。</div>';throw e
  }
}
const studio=makeStudio()
function preview(){
  studio.select(car,paint,'缅A·'+p.plate,p.quality!=='low')
}
function resize(){
  const mobile=innerHeight<550 || matchMedia('(pointer:coarse)').matches
  const q=p.quality==='low'?.72:p.quality==='high'?1.75:race?(mobile?.95:1.15):1.6
  studio.resize(Math.min(devicePixelRatio,q))
  race?.resize(p.quality)
  if(innerWidth<innerHeight)race?.pause()
}
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{if(document.hidden)race?.pause()})
window.addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!e.repeat){
    if($('#close'))$('#close').click()
    else race?.pause()
  }
})
function settings(back=close){
  modal('设置',`<label class="setting">音量<input id="vol" type="range" min="0" max="1" step=".01" value="${p.volume}"></label>
    <label class="setting">画质<select id="quality">${['自动','流畅','高清'].map((n,i)=>`<option value="${['auto','low','high'][i]}">${n}</option>`).join('')}</select></label>
    <p class="legal">本作为虚构驾驶游戏。车型、品牌、车辆事件及驾驶辅助表现均为戏仿，与现实车辆性能及安全性无关。</p>`,back)
  const vol=$<HTMLInputElement>('#vol'),quality=$<HTMLSelectElement>('#quality')
  vol.oninput=()=>{audio.volume(p.volume=+vol.value);save(p)}
  vol.onchange=()=>audio.play('beep')
  quality.value=p.quality
  quality.onchange=()=>{p.quality=quality.value as typeof p.quality;save(p);resize();if(!race)preview()}
}
function history(){
  modal('驾驶记录',`<div class="summary">累计行驶 <b>${(p.total/1000).toFixed(2)} km</b>　报废 <b>${p.wrecks}</b></div>
    <table><thead><tr><th>车型</th><th>最高分</th><th>最低分</th><th>最快用时</th></tr></thead><tbody>${cars.map(c=>{
      const r=p.ranks[c.id]
      return `<tr><td>${c.name}</td><td>${r?.high.toLocaleString()??'—'}</td><td>${r?.low.toLocaleString()??'—'}</td><td>${r?.best?time(r.best):'—'}</td></tr>`
    }).join('')}</tbody></table>`)
}
function info(){
  const index=cars.indexOf(car)
  $('#info').innerHTML=`<div class="number"><i></i>车型 ${String(index+1).padStart(2,'0')} <span>/ 0${cars.length}</span></div>
    <h1 class="${car.name.length>12?'long':''}">${car.name}</h1>
    <strong>${car.slogan}</strong><p>${car.description}</p>
    <div class="specs"><div>${icon('Gauge',20)}最高时速<b>${car.top} <small>km/h</small></b></div><div>${icon('Timer',20)}零百加速<b>${car.zero.toFixed(1)} <small>s</small></b></div></div>`
  document.querySelectorAll<HTMLButtonElement>('.choice').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
}
function select(i:number){
  car=cars[i];paint=p.paint[car.id]??0
  p.car=car.id;save(p)
  preview();info()
}
function home(){
  race?.dispose();race=undefined
  audio.silence();resize();close()
  app.className='home'
  app.innerHTML=`<header class="bar"><div class="brand"><img src="./mark.svg" alt="">新能源大乱斗</div>
    <nav>${tool('history','驾驶记录','Trophy')}${tool('setting','设置','Settings2')}${tool('full','全屏','Maximize')}</nav></header>
    <div id="rotate"></div><section id="info"></section>
    <div id="spin">${icon('Rotate3d',21)} 360°</div>
    <footer id="dock"></footer>`
  bind('#history',history);bind('#setting',()=>settings())
  bind('#full',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{modal('全屏','当前浏览器不支持全屏。')}
  })
  const sync=()=>{if($('#full'))$('#full').innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize')}
  sync();document.onfullscreenchange=sync
  let last=0
  hold($('#rotate'),e=>last=e.clientX,e=>{
    studio.spin+=(e.clientX-last)*.012;last=e.clientX;studio.dirty=true
  },()=>{})
  bind('#spin',()=>{studio.spin=0;studio.dirty=true})
  garage()
  select(cars.indexOf(car))
  if(!thumbnails){thumbnails=true;requestAnimationFrame(()=>requestAnimationFrame(()=>thumb(0)))}
}
function thumb(i:number){
  if(i>=cars.length){
    if(import.meta.env.PROD)void import('./race').catch(()=>{})
    return
  }
  if(race||preparing){thumbnails=false;return}
  const src=studio.thumbnail(cars[i])
  const img=$<HTMLImageElement>(`#thumb${i}`)
  if(img)img.src=src
  requestAnimationFrame(()=>thumb(i+1))
}
function garage(){
  $('#dock').innerHTML=`<div class="choices">${cars.map((c,i)=>`<button aria-label="${c.name}" class="choice">
    <img alt="" id="thumb${i}" ${studio.thumbs.get(c.id)?`src="${studio.thumbs.get(c.id)}"`:''}>
    <span>${c.name}</span></button>`).join('')}</div>
    <button class="primary" id="next">选定车辆 ${icon('ArrowRight',27)}</button>`
  document.querySelectorAll<HTMLButtonElement>('.choice').forEach((b,i)=>b.onclick=()=>{select(i);audio.play('beep')})
  bind('#next',custom);info()
}
function custom(){
  $('#dock').innerHTML=`${tool('back','返回选车','ArrowLeft')}
    <div class="paint">${car.colors.map((color,i)=>`<button style="--paint:${color}" aria-label="配色 ${i+1}">${icon('Check',20)}</button>`).join('')}</div>
    <div class="plate"><label>缅A·<input id="plate" maxlength="6" aria-label="车牌后六位" value="${p.plate}" spellcheck="false"></label>${tool('random','随机车牌','Dices')}</div>
    <button class="primary" id="route">选择地图 ${icon('ArrowRight')}</button>`
  const field=$<HTMLInputElement>('#plate'),swatches=document.querySelectorAll<HTMLButtonElement>('.paint button')
  const sync=()=>swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(paint===i)))
  sync()
  function update(){
    const val=field.value.toUpperCase().replace(/[^A-Z0-9]/g,'')
    field.value=val
    $('#route').toggleAttribute('disabled',val.length!==6)
    if(val.length===6){p.plate=val;save(p);preview()}
  }
  field.oninput=update
  swatches.forEach((b,i)=>b.onclick=()=>{p.paint[car.id]=paint=i;save(p);sync();preview()})
  bind('#random',()=>{field.value=randomPlate();update()})
  bind('#back',garage);bind('#route',route)
}
function route(){
  const weather={sunny:'晴天',snow:'雪天',rain:'雨天',fog:'雾天'}[track.weather]
  const period={morning:'早上',noon:'中午',night:'晚上'}[track.time]
  const list=maps.length>1?`<label class="setting">路线<select id="maps">${maps.map((m,i)=>`<option value="${i}" ${m===track?'selected':''}>${m.name}</option>`).join('')}</select></label>`:''
  modal('选择地图',`${list}<div class="route"><strong>${track.name}</strong><div>${icon('Sun')}${weather} · ${period}　${track.length/1000} km</div>
    <div>${icon('MapPin',18)}交付中心 ${icon('ArrowRight',16)} 小区地库</div></div>
    <button id="drive" class="primary">开始驾驶 ${icon('Flag')}</button>`)
  bind('#drive',start)
  const select=$<HTMLSelectElement>('#maps')
  if(select)select.onchange=()=>{setTrack(maps[+select.value]);route()}
  void import('./race').catch(()=>{})
}
async function start(){
  if(preparing)return
  preparing=true
  race?.dispose();race=undefined
  overlay.innerHTML=`<div class="loading"><span></span>正在加载${track.name}</div>`
  try{
    const {Race}=await import('./race')
    race=await Race.create(studio,p,car,paint,home,start,settings)
    close();resize()
  }catch(e){
    console.error(e)
    home();modal('加载失败','请检查网络和图形加速后重试。')
  }finally{preparing=false}
}
let prev=performance.now()
function frame(now:number){
  const dt=Math.min(.25,(now-prev)/1000)
  if(dt<1/125){requestAnimationFrame(frame);return}
  prev=now
  if(race)race.frame(dt)
  else studio.draw()
  requestAnimationFrame(frame)
}
home();requestAnimationFrame(frame)
