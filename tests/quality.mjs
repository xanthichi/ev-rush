import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const out='output/playwright/quality'
await mkdir(out,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:852,height:393},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript(()=>{
    if(!localStorage.getItem('ev.rush.1'))localStorage.setItem('ev.rush.1',JSON.stringify({
      paint:null,ranks:null,plate:'ABC',car:'tm3'
    }))
    const gl=WebGL2RenderingContext.prototype
    const clear=gl.clear,draw=gl.drawElements
    window.frameTris=0
    gl.clear=function(...args){
      if(this.canvas.id==='stage')window.frameTris=0
      return clear.apply(this,args)
    }
    gl.drawElements=function(mode,count,...args){
      if(this.canvas.id==='stage'&&mode===this.TRIANGLES)window.frameTris+=count/3
      return draw.call(this,mode,count,...args)
    }
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=callback=>window.slow?
      setTimeout(()=>raf(callback),38):raf(callback)
  })
  await page.goto(process.argv[2]??'http://localhost:5264/')
  const click=id=>page.locator('#'+id).click()
  const shot=name=>page.screenshot({path:`${out}/${name}.png`})
  await page.waitForFunction(()=>document.querySelectorAll('.choice img[src]').length===6)
  await click('next')
  await page.locator('.paint button').nth(1).click()
  await page.fill('#plate','d23567')
  await page.reload()
  await click('next')
  assert.equal(await page.inputValue('#plate'),'D23567')
  assert.equal(await page.locator('.paint button').nth(1).getAttribute('aria-pressed'),'true')
  await click('route');await click('drive')
  await page.waitForFunction(()=>document.querySelector('#time')?.textContent?.startsWith('00:01'))
  const count=()=>page.evaluate(()=>Math.round(window.frameTris))
  const high=await count()
  assert.ok(high>600000,`expected detailed car, drew ${high}`)
  await page.evaluate(()=>{window.slow=true})
  await page.waitForFunction(()=>window.frameTris<200000&&window.frameTris>50000,null,{timeout:7000})
  await page.evaluate(()=>{window.slow=false})
  const low=await count()
  await shot('auto-low')
  await click('pause')
  const elapsed=await page.locator('#time').innerText()
  await click('preferences')
  await page.selectOption('#quality','high')
  await click('close')
  assert.equal(await page.locator('#time').innerText(),elapsed)
  assert.ok(await count()>600000)
  await click('resume')
  await shot('restored')
  const session=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
  const gear=await page.locator('#shifter').boundingBox()
  const point={id:1,x:gear.x+gear.width/2,y:gear.y+gear.height/2}
  await touch('touchStart',point)
  await touch('touchMove',{...point,y:point.y+30})
  await touch('touchEnd')
  await page.waitForFunction(()=>document.querySelector('#gears .active')?.textContent==='D')
  const pedal=await page.locator('#gas').boundingBox(),rim=await page.locator('#wheel').boundingBox()
  const gas={id:1,x:pedal.x+pedal.width/2,y:pedal.y+pedal.height/2}
  const wheel={id:2,x:rim.x+rim.width/2,y:rim.y+8}
  await touch('touchStart',gas)
  await touch('touchStart',gas,wheel)
  await touch('touchMove',gas,{...wheel,x:rim.x+rim.width-8,y:rim.y+rim.height/2})
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>12)
  const rotation=()=>page.evaluate(()=>parseFloat(document.querySelector('#wheel').style.transform.slice(7)))
  assert.ok(await rotation()>60)
  await shot('two-fingers')
  await touch('touchEnd')
  await page.waitForSelector('#gas.pressed',{state:'detached'})
  await page.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('#wheel').style.transform.slice(7)))<1)
  await page.setViewportSize({width:393,height:852})
  await page.waitForSelector('#turn');await shot('portrait')
  await page.setViewportSize({width:852,height:393})
  await click('resume')
  await click('pause');await click('home')
  await click('history');await click('close')
  assert.deepEqual(errors,[])
  console.log({high,low,qualityRestored:true,multiTouch:true,profileRecovered:true,orientationResume:true})
}finally{await browser.close()}
