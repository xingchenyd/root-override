import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
const file=process.argv.includes('--file'),pages=process.argv.includes('--pages')
const tag='evidence/'+(pages?'pages':file?'web':'brain')+'-city'
const url=pages?'https://xingchenyd.github.io/root-override/city/':file?pathToFileURL(resolve('city/dist/index.html')).href:'http://127.0.0.1:4191/'
const browser=await chromium.launch({executablePath:process.env.EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
await mkdir('evidence',{recursive:true})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[],plans=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('response',async r=>{if(r.url().endsWith('/api/plan')){try{plans.push(await r.json())}catch{}}})
const snap=async name=>page.screenshot({path:tag+'-'+name+'.jpg',quality:92})
const act=n=>page.locator('[data-act="'+n+'"]:visible').first().click({timeout:4000})
const wait=ms=>page.waitForTimeout(ms)
try{
const response=await page.goto(url,{waitUntil:'networkidle',timeout:60000})
if(pages)assert.equal(response.status(),200)
await act('start');await page.keyboard.press('Escape');await act('back')
await page.keyboard.down('d')
await page.waitForFunction(()=>document.querySelector('#tipTitle').innerText.includes('截获管理权'),null,{timeout:10000})
await page.keyboard.up('d');await page.keyboard.down('e')
await page.waitForFunction(()=>document.querySelector('#roleText').innerText==='城市管理员',null,{timeout:6000})
await page.keyboard.up('e');await wait(1750)
await page.mouse.move(246,529);await page.mouse.down();await page.mouse.move(1128,503,{steps:9});await page.mouse.up()
await page.waitForFunction(()=>document.querySelector('#rail').innerText.includes('自由港'),null,{timeout:11000})
await snap('transfer')
let prevX=-1,stall=0,changed='',seq=0,lastClick=0,lastHop=0,lastR=0,walk=''
const key=async next=>{
 if(walk!==next){
  if(walk)await page.keyboard.up(walk)
  if(next)await page.keyboard.down(next)
  walk=next
 }
}
for(let i=0;i<1250;i++){
 await wait(90)
 const [mode,place,timer,tip,note,dialog,coords]=await page.evaluate(()=>['roleText','rail','time','tipTitle','note'].map(k=>document.getElementById(k).innerText).concat(document.querySelector('#overlay:not([hidden]) h2')?.innerText||'',document.querySelector('#map').getAttribute('aria-label')))
 if(dialog)break
 const s=mode+place
 if(s!==changed){console.log(timer,s,tip,note);changed=s;seq++;if(seq<5)await snap('swap'+seq)}
 const now=Date.now()
 if(mode==='城市管理员'){
  await key('');await page.keyboard.up('e')
  if(place.includes('自由港')){
   if(now-lastClick>750&&!tip.includes('回收')){
    if(tip.includes('空格键')){await page.mouse.move(640,587);await page.mouse.down();await page.mouse.move(893,488,{steps:7});await page.mouse.up()}
    else await page.mouse.click(291,352)
    lastClick=now
   }
  }else if(now-lastR>700){
   if(!tip.includes('回收'))await page.mouse.click(1041,353)
   await page.keyboard.press('r');lastR=now
  }
 }else{
  if(place.includes('自由港')){await key('');await page.keyboard.up('e');continue}
  const [x,y,rx,ry]=coords.match(/\d+/g).map(Number)
  stall=Math.abs(x-prevX)<5?stall+1:0;prevX=x
  const left=timer.split(':').reduce((a,b)=>a*60+Number(b),0)
  const delta=rx-x
  const close=Math.abs(delta)<50
  if(close&&Math.abs(y-ry)<4){
   await key('')
   if(!tip.includes('截获')&&(left>27||left<=7))await page.keyboard.down('e')
   else await page.keyboard.up('e')
  }else{
   await page.keyboard.up('e')
   await key(close?'':delta>0?'d':'a')
   if(ry===820&&y===540&&Math.abs(delta)<370)await page.keyboard.press('s')
   if((stall>2||ry===540&&Math.abs(delta)<225)&&y===820&&now-lastHop>640){
    await page.keyboard.press('w');lastHop=now
   }
  }
 }
}
await key('');await page.keyboard.up('e')
await snap('arrive')
if(await page.locator('#crown').count()){
 const to=await page.locator('[data-act=joint]').count()?'joint':'share'
 await page.locator('#crown').dragTo(page.locator('[data-act='+to+']'))
}
await snap('end')
await act('review')
const [d]=await Promise.all([page.waitForEvent('download'),act('save')])
await d.saveAs(tag+'-run.json')
const report=JSON.parse(await readFile(tag+'-run.json','utf8'))
console.log(report.ending,report.stats,report.swaps,plans.length,'model requests')
assert.ok(report.swaps>=2);assert.ok(report.stats.echoes>=1)
assert.equal(report.districts.length,2)
assert.ok(file||pages?plans.length===0:report.stats.models>=1)
await act('back');await act('menu');await page.reload({waitUntil:'networkidle'});await act('log');await act('record')
await snap('report')
assert.equal(await page.locator('#panel h2').innerText(),'零号的行动记录')
assert.deepEqual(errors,[])
await writeFile(tag+'-check.json',JSON.stringify({errors,plans},null,2))
}finally{await browser.close()}
