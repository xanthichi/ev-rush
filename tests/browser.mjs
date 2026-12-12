import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const url=process.argv[2]??'http://localhost:5264/'
const output='output/playwright/'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true})
const names=['mu7','m10','v800','tm3','sui','mega']
const errors=[]
async function check(mobile){
  const mode=mobile?'mobile':'desktop'
  const page=await browser.newPage({viewport:mobile?{width:852,height:393}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile})
  await page.addInitScript(()=>{
    let seed=9876
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32
    const render=WebGL2RenderingContext.prototype.clear
    window.draws=0
    WebGL2RenderingContext.prototype.clear=function(...args){
      if(this.canvas.id==='stage')window.draws++
      return render.apply(this,args)
    }
  })
  page.on('pageerror',e=>{errors.push(`${mode}: ${e.message}`);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  page.on('response',res=>{if(res.status()>=400)errors.push(`${res.status()}: ${res.url()}`)})
  page.setDefaultTimeout(45000)
  const get=id=>page.locator('#'+id)
  const click=id=>get(id).click()
  async function shot(name) {
    const buf=await page.screenshot({path:output+mode+'-'+name+'.png'})
    const png=PNG.sync.read(buf),colors=new Set()
    for(let i=0;i<png.data.length;i+=160)colors.add(png.data.readUInt32BE(i))
    assert.ok(colors.size>(name==='sleep'?8:75),`${name} has ${colors.size} colors`)
    return png.data
  }
  async function choose(id){
    await page.locator('.choice').nth(names.indexOf(id)).click()
    await click('next')
    await get('plate').fill('D12345')
    await click('route');await click('drive')
    await page.waitForSelector('#gears')
    await page.waitForFunction(()=>document.querySelector('#time')?.textContent!=='00:00.00')
    assert.equal(await page.locator('#gears .active').innerText(),'P')
  }
  async function drag(id,dx,dy,fx=.5,fy=.5){
    const r=await get(id).boundingBox(),x=r.x+fx*r.width,y=r.y+fy*r.height
    await page.mouse.move(x,y);await page.mouse.down()
    await page.mouse.move(x+dx,y+dy,{steps:6});await page.mouse.up()
  }
  const start=Date.now()
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForFunction(()=>document.querySelectorAll('.choice img[src]').length===6)
  console.log(mode,'showroom ready ms',Date.now()-start)
  const a=await shot('home')
  await drag('rotate',120,0,.59,.4)
  const b=await shot('spin')
  assert.notDeepEqual(Buffer.compare(a,b),0)
  await page.locator('.choice').nth(2).click()
  await shot('long')
  await page.locator('.choice').nth(5).click()
  await click('next')
  assert.equal(await page.locator('.paint button').count(),6)
  await shot('custom');await click('back')
  await choose(mobile?'tm3':'mu7')
  await page.keyboard.down('w')
  await page.waitForSelector('#gas.pressed')
  assert.equal(await get('speed').innerText(),'0')
  await page.keyboard.up('w')
  const still=await shot('parked')
  assert.deepEqual(await page.locator('#gears span').allTextContents(),mobile?['D','P','R']:['R','P','D'])
  if(mobile){
    await drag('shifter',0,25)
    await page.waitForFunction(()=>document.querySelector('#gears .active')?.textContent==='R')
    await page.waitForSelector('#stage.rear-view')
    await shot('reverse')
    await drag('shifter',0,-25)
    await page.waitForFunction(()=>document.querySelector('#gears .active')?.textContent==='P')
    assert.equal(await page.locator('#stage.rear-view').count(),0)
  }
  await drag('shifter',0,mobile?-25:45)
  await page.waitForFunction(()=>document.querySelector('#gears .active')?.textContent==='D')
  if(mobile){
    const pedal=await get('gas').boundingBox()
    const session=await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pedal.x+12,y:pedal.y+23}]})
    await page.waitForFunction(()=>Number(document.querySelector('#speed')?.textContent)>16)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }else{
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction(()=>Number(document.querySelector('#speed')?.textContent)>26)
    await page.keyboard.up('ArrowUp')
  }
  await drag('wheel',60,40,.5,.04)
  const moving=await shot('moving')
  let delta=0
  const {width,height}=page.viewportSize()
  for(let y=Math.round(height*.22);y<height*.62;y+=3)
    for(let x=0;x<width;x+=3){
      const off=(y*width+x)*4
      if(Math.abs(still[off]-moving[off])>8)delta++
    }
  assert.ok(delta>500,`scene changed only ${delta} samples`)
  const perf=await page.evaluate(async()=>{
    const start=performance.now(),initial=window.draws
    while(performance.now()-start<1800)await new Promise(requestAnimationFrame)
    const count=window.draws-initial
    const gl=document.querySelector('#stage').getContext('webgl2')
    return {fps:Math.round(count*1000/(performance.now()-start)),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),transfer:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0)}
  })
  console.log(mode,'moving pixels',delta,perf)
  assert.ok(perf.fps>0)
  if(await page.evaluate(()=>!!window.testDrive)){
    for(const [t,v,expected] of [[15,12,''],[15,20,'超速'],[36,12,'闯红灯']]){
      await page.evaluate(([elapsed,speed])=>{
        const d=window.testDrive.state
        d.npcs.length=0
        Object.assign(d,{s:325,x:2,elapsed,speed,gear:'D',photo:null,stars:0,violations:0})
      },[t,v])
      await page.waitForFunction(()=>window.testDrive.state.s>329.15)
      assert.equal(await page.evaluate(()=>window.testDrive.state.violations),expected?1:0)
      const reason=await get('citation').isVisible()?await get('citation').innerText():''
      if(!expected)assert.equal(reason,'')
      else assert.ok(reason.startsWith(expected),reason)
      if(expected==='超速')assert.ok(!reason.includes('闯红灯'))
      await shot(expected==='超速'?'speeding':expected?'red':'green')
    }
    await page.evaluate(()=>{window.testDrive.state.elapsed=0})
  }
  await click('pause');await click('rescue');await click('pause');await click('home')
  assert.equal(await page.locator('.choice').count(),6)
  if(!mobile&&await page.evaluate(()=>!!window.testDrive)){
    const inject=patch=>page.evaluate(patch=>Object.assign(window.testDrive.state,patch)&&true,patch)
    const leave=async()=>{await click('pause');await click('home')}
    await choose('m10');await drag('shifter',0,45);await click('ads')
    await page.waitForSelector('#sleep.closed')
    await page.waitForTimeout(205);await shot('closing')
    await page.waitForTimeout(1650)
    const sleep=await shot('sleep')
    assert.equal(sleep.readUInt32BE(0),255,'eyelids did not close')
    assert.equal(await page.locator('.snore i:visible').count(),3)
    await click('eye');await click('ads')
    await inject({task:'tire',lostWheel:true,speed:0})
    await get('catch').click({force:true})
    await page.waitForSelector('.bolt')
    await shot('bolts')
    for(let i=0;i<5;i++)await page.locator('.bolt').nth(i).dragTo(page.locator('.hub i').nth(i))
    await page.waitForSelector('.bolt',{state:'detached'})
    await leave()
    await choose('tm3')
    await inject({task:'fire'})
    await page.waitForSelector('.flame');await shot('fire')
    for (const f of await page.locator('.flame').all()){
      if(!await f.isVisible())continue
      const box=await f.boundingBox()
      await page.mouse.move(box.x+box.width/2,box.y+box.height*.75)
      await page.mouse.down();await f.waitFor({state:'hidden'});await page.mouse.up()
    }
    await page.waitForSelector('.flame',{state:'detached'})
    await leave()
    await choose('sui')
    await inject({s:60,x:6.9})
    await click('declineRide')
    await get('rideOffer').waitFor({state:'hidden'})
    await inject({s:1070,x:6.9})
    await get('rideOffer').waitFor()
    assert.match(await get('rideOffer').innerText(),/高速大单/)
    await shot('long-ride')
    await click('acceptRide')
    await get('keypad').waitFor()
    await page.keyboard.type(await page.evaluate(()=>window.testDrive.state.tail))
    await get('keypad').waitFor({state:'detached'})
    const drop=await page.evaluate(()=>window.testDrive.state.stop)
    assert.ok(drop>5270)
    await inject({s:drop,x:2.9})
    await page.waitForFunction(()=>window.testDrive.state.stats['主动接单']===1)
    await leave()
    await choose('sui')
    const task=await page.evaluate(()=>{
      const sim=window.testDrive
      sim.shift('D')
      // Isolate the order flow from collisions, and cover every possible first pickup.
      for(let i=0;i<1200&&!sim.state.task;i++){
        const traffic=sim.state.npcs
        for(let j=traffic.length-1;j>=0;j--)if(traffic[j].kind!=='passenger')traffic.splice(j,1)
        sim.step(.25,{gas:true,brake:false,steer:0})
      }
      return sim.state.task
    })
    assert.equal(task,'code')
    await page.waitForSelector('#keypad')
    const code=await page.evaluate(()=>window.testDrive.state.tail)
    await shot('order')
    await page.keyboard.type(code)
    await page.waitForSelector('#keypad',{state:'detached'})
    await leave()
    await choose('v800')
    await page.evaluate(()=>{
      const sim=window.testDrive,d=sim.state
      const base=d.npcs[0]
      d.npcs.length=0
      Object.assign(d,{s:5480,x:0,gear:'P',speed:0})
      for(const dir of [1,-1])for(let j=0;j<2;j++){
        d.npcs.push({...base,id:4000+d.npcs.length,kind:j?'bus':'truck',s:d.s-dir*(24+j*16),
          x:dir*2,lane:dir*2,dir,speed:13,vs:13*dir,yaw:dir===1?0:Math.PI,cross:false,cruise:1})
      }
      sim.step(6,{gas:false,brake:false,steer:0})
    })
    await page.waitForTimeout(600)
    await shot('queue')
    assert.ok(await page.evaluate(()=>window.testDrive.state.npcs.slice(0,4).every(n=>n.dir*n.x>1.5&&n.speed===0)))
    await page.evaluate(()=>{window.testDrive.state.npcs.length=0})
    await inject({broken:true,gear:'D',s:6700,speed:13})
    await page.waitForSelector('.broken');await shot('broken')
    await inject({s:6799,speed:8,elapsed:451,hp:20,stars:4})
    await page.waitForSelector('#points');await shot('garage')
    await page.waitForFunction(()=>document.querySelector('#points')?.textContent.startsWith('-'))
    await shot('negative')
    await click('backHome');await click('history');await shot('history');await click('close')
    await choose('mega')
    await drag('shifter',0,45)
    await page.evaluate(()=>{
      const d=window.testDrive.state
      Object.assign(d,{s:750,x:8.04,elapsed:66.52,speed:0})
      d.npcs.length=0
    })
    await page.keyboard.down('w')
    await page.waitForFunction(()=>window.testDrive.state.speed>1.2)
    await shot('verge')
    const wheel=await get('wheel').boundingBox()
    await page.mouse.move(wheel.x+wheel.width*.5,wheel.y+10)
    await page.mouse.down()
    await page.mouse.move(wheel.x+10,wheel.y+wheel.height*.5,{steps:5})
    await page.waitForFunction(()=>window.testDrive.state.x<7.2&&window.testDrive.state.s>752)
    await page.mouse.up();await page.keyboard.up('w')
    await shot('rejoined')
    await page.evaluate(()=>{
      const sim=window.testDrive,d=sim.state
      d.speed=0
      sim.shift('P')
      Object.assign(d,{x:2,s:750,hp:100,crashes:0})
      d.npcs.length=0
      d.npcs.push({id:3000,x:2,s:770,dir:-1,lane:2,kind:'heavy',yaw:Math.PI,
        cross:false,speed:23,cruise:23,vs:-23,vx:0,passed:false,hit:false})
    })
    await page.waitForFunction(()=>window.testDrive.state.crashes===1)
    const impact=await page.evaluate(()=>{
      const sim=window.testDrive,d=sim.state
      const firstHP=d.hp
      if(d.task==='fire')sim.solve()
      return firstHP
    })
    assert.ok(impact>=84.5&&impact<=91.25,`truck impact hp ${impact}`)
    await shot('truck-contact')
    await page.waitForFunction(()=>window.testDrive.state.npcs.some(a=>a.id===3000&&a.s<742))
    const truck=await page.evaluate(()=>{
      const d=window.testDrive.state
      return [d.crashes,d.hp,d.s]
    })
    assert.equal(truck[0],1);assert.equal(truck[1],impact)
    assert.ok(truck[2]<748&&truck[2]>741,`truck recoil ${truck[2]}`)
    await page.evaluate(()=>{
      const d=window.testDrive.state
      d.npcs.length=0
      d.s=764
      d.npcs.push({id:3001,kind:'person',x:-1,s:772,dir:1,cross:true,yaw:-Math.PI/2,
        speed:1.6,vs:0,vx:1.6,hit:false})
    })
    await page.waitForFunction(()=>window.testDrive.state.npcs[0].x>-.75)
    await shot('stride')
    await page.waitForFunction(()=>window.testDrive.state.npcs[0].x>.35)
    await shot('next-stride')
    await page.evaluate(()=>{
      const sim=window.testDrive,d=sim.state
      d.npcs.length=0
      sim.shift('D')
      Object.assign(d,{s:3100,x:2,speed:21})
      d.npcs.push({id:3002,kind:'bike',x:2,s:3106,dir:1,cross:true,yaw:-Math.PI/2,
        speed:1.6,vs:0,vx:1.6,hit:false})
    })
    await page.waitForFunction(()=>window.testDrive.state.npcs[0]?.flight?.time>.14)
    await shot('airborne')
    await page.evaluate(()=>{
      const d=window.testDrive.state
      d.npcs.length=0
      Object.assign(d,{s:5220,x:6,speed:10})
    })
    await page.waitForFunction(()=>window.testDrive.state.s>5231)
    await shot('merge')
    await inject({hp:0});await page.waitForSelector('#points')
    await shot('failed');await click('again');await page.waitForSelector('#count')
  }
  await page.close()
}
try{
  await check(false);await check(true)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
