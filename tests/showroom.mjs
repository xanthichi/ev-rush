import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'

// Exercise the same turntable, paint, lighting and models that the player sees.
const out='output/playwright/'+(process.argv[2]??'models')
const url=process.argv[3]??'http://localhost:5264/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
const errors=[]
try {
  const page=await browser.newPage({viewport:{width:1350,height:800}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await page.waitForFunction(()=>document.querySelectorAll('.choice img[src]').length===6)
  const ids=['mu7','m10','v800','tm3','sui','mega']
  const crop={x:433,y:95,width:827,height:501}
  const sheet=new PNG({width:3*413,height:6*250})
  const painted=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  async function draw(){
    await painted()
    await page.waitForFunction(()=>document.getElementById('stage').width>innerWidth*1.75)
    await painted()
  }
  async function spin(dx) {
    await page.mouse.move(789,300);await page.mouse.down()
    await page.mouse.move(789+dx,300,{steps:4});await page.mouse.up()
    await draw()
  }
  for(const [i,id] of ids.entries()){
    await page.locator('.choice').nth(i).click()
    await draw()
    let prev,angle=2.28
    for(const [j,to] of [2.28,Math.PI/2,.73].entries()){
      if(j)await spin((to-angle)/.012)
      angle=to
      const png=PNG.sync.read(await page.screenshot({clip:crop,path:`${out}/${id}-${j}.png`}))
      if(prev)assert.notEqual(Buffer.compare(prev,png.data),0,id+' turntable')
      prev=png.data
      for(let y=0;y<250;y++)for(let x=0;x<413;x++){
        const a=4*(2*y*png.width+2*x),b=4*((i*250+y)*sheet.width+j*413+x)
        sheet.data.writeUInt32BE(png.data.readUInt32BE(a),b)
      }
    }
  }
  await writeFile(`${out}/fleet.png`,PNG.sync.write(sheet))
  await page.locator('#next').click()
  await draw()
  const before=await page.screenshot({clip:crop})
  await page.locator('.paint button').nth(1).click();await draw()
  const after=await page.screenshot({clip:crop})
  assert.equal(Buffer.compare(before,after),0,'Changing between identical black swatches should not reset the inspection angle')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
