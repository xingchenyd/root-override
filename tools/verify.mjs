import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-timer-throttling']})
const offline=process.argv.includes('--offline'),url=offline?pathToFileURL(resolve('dist/index.html')).href:'http://127.0.0.1:'+ (process.env.PORT||4180)
const errors=[],plans=[]
await mkdir('evidence',{recursive:true})
const page=await browser.newPage({viewport:{width:1120,height:790}})
page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
page.on('response',async r=>{if(r.url().endsWith('/api/plan')){const v=await r.json();plans.push(v);console.log('API',v)}})
const shot=async name=>{await page.screenshot({path:'evidence/'+(offline?'off-':'')+name+'.jpg',quality:91})}
const click=k=>page.locator('button[data-act="'+k+'"]:visible').first().click({timeout:4000})
try{
await page.goto(url,{waitUntil:'networkidle'})
await click('settings')
await page.click('[data-name="difficulty"][data-idx="0"]')
await page.click('[data-name="guide"][data-idx="0"]')
await click('back')
await click('start')
await page.keyboard.press('Escape')
assert.equal(await page.locator('h2').innerText(),'战斗暂停')
await click('back')
// Input-only playthrough, via the delivered UI, without altering health, arena or game time.
await page.evaluate(()=>{
 const get=id=>document.getElementById(id),down=new Set()
 function key(code,v=true){document.body.dispatchEvent(new KeyboardEvent(v?'keydown':'keyup',{code,bubbles:true}))}
 function tap(code){key(code);key(code,false)}
 function steer(...wanted){
  for(const k of down)if(!wanted.includes(k)){key(k,false);down.delete(k)}
  for(const k of wanted)if(!down.has(k)){key(k);down.add(k)}
 }
 let ch='',phase=0,last=0,wired=false,wireAt=0
 const loop=()=>{
  const act=k=>document.querySelector('#panel [data-act="'+k+'"]')
  if(!get('overlay').hidden){
   steer()
   if(act('perk')){const cards=Array.from(document.querySelectorAll('.card'));(cards.find(c=>c.innerText.includes('镜像缓存'))||cards.find(c=>c.innerText.includes('数据过载'))||cards[0]).click();ch='';phase++;last=0}
   else if(act('applyLink')){if(performance.now()-wireAt>1350){tap('Enter');wired=true}}
   else if(act('choose')){const cards=Array.from(document.querySelectorAll('.card'));(phase>1&&!cards[2].disabled?cards[2]:cards[0]).click()}
   else if(act('ending')||act('review'))return
  }else{
   if(!wired&&phase===1&&!get('link').hidden){steer();wireAt=performance.now();tap('KeyQ');tap('Digit5');requestAnimationFrame(loop);return}
   const text=get('source').innerText
   const t=get('timer').innerText.split(':').map(Number);const n=t[0]*60+t[1]
   const locked=text.includes('路线已锁定')
   if(!get('edit').disabled&&(locked||phase>1&&Number(get('keys').innerText.split(' ').pop())>=2)){
    steer();tap('KeyE');ch=''
   }else{
    if(!get('pin').disabled)tap('KeyF')
    const dir=['KeyD','KeyW','KeyA','KeyS','KeyD','KeyW','KeyA','KeyS'][n%8]
    if(locked){
     steer(dir)
     if(ch!=='lock'&&!get('dash').disabled)tap('Space')
     ch='lock'
    }else if(phase===1&&get('code').innerText.includes('管理员正在重写')&&n%2===1){steer('KeyA')}
    else if(text.includes('签发')||get('code').innerText.includes('穿过生命线')){steer();ch=''}
    else{steer(dir);ch='run';if(phase===2&&n-last>=3){tap('Space');last=n}}
   }
  }
  requestAnimationFrame(loop)
 }
 loop()
})
const screens=new Set()
let prev=''
for(let i=0;i<620;i++){
 await page.waitForTimeout(385)
 const state=await page.evaluate(()=>['stage','timer','hp','bossNum','source','code','seal'].map(id=>document.getElementById(id).textContent).concat(document.getElementById('overlay').hidden?'':document.querySelector('h2')?.innerText))
 if(state[7]==='编写副条款'&&!screens.has('wire')){screens.add('wire');await page.waitForTimeout(120);await shot('wire')}
 if(state[1]!==prev){console.log(state.join(' | '));prev=state[1]}
 if(state[7]&&['管理员权限已移交','进程已终止'].includes(state[7]))break
 const phase='0'+('壹贰叁'.indexOf(state[0][0])+1)
 if(!screens.has(phase)&&state[4].includes('已锁定')&&state[7]===''){screens.add(phase);await shot('phase-'+phase)}
 if(!screens.has(phase+'intro')&&phase!=='01'&&!state[7]&&state[5].includes('管理员正在重写')&&Number(state[1].slice(-1))%5===0){screens.add(phase+'intro');await shot('phase-'+phase+'-intro')}
}
await shot('finish')
const won=await page.locator('[data-act=ending]:visible').count()>0
if(won)await page.locator('[data-act=ending]').nth(offline?0:1).click()
await click('review')
await page.waitForTimeout(250);await shot('review')
const report=await page.locator('#panel').innerText()
console.log(report)
const [download]=await Promise.all([page.waitForEvent('download'),click('export')])
await download.saveAs('evidence/'+(offline?'offline':'live')+'-session.json')
await click('back');await click('menu');await page.reload({waitUntil:'networkidle'});await click('records');await click('record')
assert.equal(await page.locator('#panel').innerText(),report)
assert.equal(errors.length,0)
if(!offline)assert.ok(plans.filter(p=>p.plan).length>=3)
assert.ok(won)
assert.ok(screens.has('wire'))
await writeFile('evidence/'+(offline?'offline':'live')+'-check.json',JSON.stringify({won,plans,errors},null,2))
}finally{await browser.close()}
