import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:process.env.EDGE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
await mkdir('evidence',{recursive:true})
const page=await browser.newPage({viewport:{width:1440,height:810}})
page.on('pageerror',e=>console.error(e.stack))
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
page.on('response',async r=>{if(r.url().endsWith('/api/plan'))console.log(await r.text())})
const snap=async name=>{console.log(name,await page.locator('#tip').innerText());await page.screenshot({path:'evidence/city-'+name+'.jpg',quality:91})}
const act=(n)=>page.locator('[data-act='+n+']:visible').first().click({timeout:4000})
try{
await page.goto(process.argv.includes('--file')?pathToFileURL(resolve('city/dist/index.html')).href:'http://127.0.0.1:4191/',{waitUntil:'networkidle'})
await page.evaluate(()=>document.fonts.ready)
await snap('home')
await act('how');await snap('how');await act('back')
await act('start');await page.waitForTimeout(750);await snap('street')
await page.keyboard.down('d')
await page.waitForFunction(()=>document.querySelector('#tipTitle').innerText.includes('截获管理权'),null,{timeout:10000})
await page.keyboard.up('d');await snap('seal')
await page.keyboard.down('e')
await page.waitForFunction(()=>document.querySelector('#roleText').innerText==='城市管理员',null,{timeout:5000})
await page.keyboard.up('e');await page.waitForTimeout(1500);await snap('sky')
await page.mouse.move(280,592);await page.mouse.down();await page.mouse.move(1268,568,{steps:10});await page.mouse.up()
await page.waitForTimeout(270);await snap('wire')
await page.waitForTimeout(2750);await snap('turn')
await page.keyboard.press('Escape');await snap('pause')
}finally{await browser.close()}
