import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

const url='http://localhost:5264/'
const label=process.argv[2]??'current'
const quality=process.argv[3]??'high'
assert.ok(['low','high','auto'].includes(quality))
const output='output/playwright/performance'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(quality=>{
    let seed=1234
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32
    window.clears=[]
    const original=WebGL2RenderingContext.prototype.clear
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.id==='stage')window.clears.push(performance.now())
      return original.apply(this,args)
    }
    localStorage.setItem('ev.rush.1',JSON.stringify({plate:'D12345',quality}))
  },quality)
  const before=Date.now()
  await page.goto(url)
  await page.waitForFunction(()=>document.querySelectorAll('.choice img[src]').length===6)
  console.log('Cold showroom (dev server, ms)',Date.now()-before)
  const info=await page.evaluate(async quality=>{
    const {cars}=await import('/src/cars.ts')
    const {createCar,updateCar,configureCar}=await import('/src/models/index.ts')
    const {release}=await import('/src/studio.ts')
    const {shapes}=await import('/src/models/shapes.ts')
    const gl=document.querySelector('#stage').getContext('webgl2')
    const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)
    const models=[]
    for(const {id,colors} of cars){
      const runs=[]
      let stats
      for(let i=0;i<4;i++){
        const start=performance.now()
        const car=createCar(id,colors[0],'D12345',quality!=='low')
        runs.push(performance.now()-start)
        if(i===0){
          let tris=0,bytes=0,meshes=0
          const unique=new Set()
          car.traverse(obj=>{
            if(!obj.isMesh)return
            const g=obj.geometry
            tris+=g.index.count/3;meshes++
            if(unique.has(g))return
            unique.add(g)
            bytes+=g.index.array.byteLength
            for(const attribute of Object.values(g.attributes)){
              if(!attribute.array.every(Number.isFinite))throw new Error(`${id}: invalid ${attribute.name}`)
              bytes+=attribute.array.byteLength
            }
          })
          const hubs=car.children.filter(c=>c.isGroup&&c.children.some(n=>n.name==='wheel'))
          if(hubs.length!==4||Math.abs(hubs[2].position.z-hubs[0].position.z-shapes[id].wheelbase)>.0001)
            throw new Error(`${id}: axle spacing`)
          const shell=car.getObjectByName('body')
          const boxes=shell.children.filter(m=>m.isMesh).map(m=>{
            m.geometry.computeBoundingBox()
            return m.geometry.boundingBox
          })
          const bounds=boxes.reduce((a,b)=>a.union(b),boxes[0].clone())
          const size=shapes[id]
          if(Math.abs(bounds.max.x-bounds.min.x-size.width)>.001||Math.abs(bounds.max.z-bounds.min.z-size.length)>.001||
             Math.abs(bounds.max.y-size.height)>.001)throw new Error(`${id}: shell dimensions`)
          for(const lost of [true,false]){
            updateCar(car,{steer:1,roll:Math.PI,brake:true,lights:true,reverse:false,lostWheel:lost,pitch:-.018,bank:.019})
            car.updateMatrixWorld(true)
            for(const hub of hubs){
              if(Math.abs(hub.matrixWorld.elements[13]-size.radius)>.001)throw new Error(`${id}: wheel ground contact`)
            }
            if(hubs[0].visible===lost||hubs[1].rotation.y>=0||hubs[2].rotation.y!==0)
              throw new Error(`${id}: animation`)
          }
          const edit=performance.now()
          for(let n=0;n<100;n++)configureCar(car,colors[n%colors.length])
          stats={id,tris,meshes,MiB:+(bytes/1048576).toFixed(2),paintMs:+((performance.now()-edit)/100).toFixed(3)}
        }
        release(car)
      }
      runs.sort((a,b)=>a-b)
      models.push({...stats,buildMs:+((runs[1]+runs[2])/2).toFixed(1)})
    }
    return {gpu,models,quality}
  },quality)
  console.log(info.gpu)
  console.table(info.models)
  assert.ok(info.models.every(row=>row.tris<=1_000_000))
  for(const [i,model] of info.models.entries()){
    await page.locator('.choice').nth(i).click()
    for(const id of ['next','route','drive'])await page.locator('#'+id).click()
    await page.waitForFunction(()=>!!window.testDrive&&document.querySelector('#time')?.textContent!=='00:00.00')
    const stats=await page.evaluate(async()=>{
      const sim=window.testDrive,d=sim.state
      sim.shift('D')
      const gl=document.querySelector('#stage').getContext('webgl2')
      const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const gpu=[],queries=[]
      // Measure a complete rendered frame, not CPU submission time. Retrieve
      // only completed queries on subsequent frames to avoid a forced GPU sync.
      const frame=()=>new Promise(requestAnimationFrame)
      const reset=()=>{
        d.s=185+((performance.now()-start)*.013)%52;d.speed=16;d.x=2
        d.elapsed=13;d.npcs.length=0
        for(let i=0;i<14;i++){
          const dir=i%2?1:-1
          d.npcs.push({id:i+1,x:dir*6,lane:dir*6,s:d.s+12+i*11,dir,kind:i%4?'car':'bus',speed:15,vs:dir*15,
            vx:0,yaw:dir>0?0:Math.PI,parked:0,action:4,cruise:1})
        }
      }
      const start=performance.now()
      while(performance.now()-start<500){reset();await frame()}
      window.clears=[]
      while(performance.now()-start<2500){
        reset()
        const initial=window.clears.length
        const query=timer?gl.createQuery():null
        if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
        await frame()
        if(query){
          gl.endQuery(timer.TIME_ELAPSED_EXT)
          if(window.clears.length>initial)queries.push(query)
          else gl.deleteQuery(query)
          while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
            const ready=queries.shift()
            const ns=gl.getQueryParameter(ready,gl.QUERY_RESULT)
            if(!gl.getParameter(timer.GPU_DISJOINT_EXT)&&ns>0)gpu.push(ns/1e6)
            gl.deleteQuery(ready)
          }
        }
      }
      for(const q of queries)gl.deleteQuery(q)
      gpu.sort((a,b)=>a-b)
      const times=window.clears,ms=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {fps:+(1000*ms.length/(times.at(-1)-times[0])).toFixed(1),p95:+ms[Math.floor(ms.length*.95)].toFixed(2),
        over33:ms.filter(t=>t>33.34).length,width:document.querySelector('#stage').width,
        gpuMedian:gpu.length?+gpu[Math.floor(gpu.length*.5)].toFixed(3):null}
    })
    assert.ok(stats.fps>0)
    Object.assign(model,stats)
    console.log(model.id,stats)
    await page.locator('#pause').click()
    await page.locator('#home').click()
  }
  assert.deepEqual(errors,[])
  await writeFile(`${output}/${label}.json`,JSON.stringify(info,null,2))
}finally{await browser.close()}
