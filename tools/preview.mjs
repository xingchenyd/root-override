import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true})
await mkdir('evidence',{recursive:true})
const page=await browser.newPage({viewport:{width:1440,height:900}})
page.on('pageerror',e=>console.log(e.message,e.stack));page.on('console',e=>{if(e.type()==='error')console.log(e.text())})
page.on('response',async r=>{if(r.url().endsWith('/api/plan'))console.log(await r.text())})
const shot=async name=>{await page.waitForTimeout(330);await page.screenshot({path:'evidence/'+name+'.jpg',quality:90})}
try{
await page.goto('http://127.0.0.1:'+(process.env.PORT||4180),{waitUntil:'networkidle'})
await shot('menu')
await page.click('[data-act=help]');await shot('manual')
await page.keyboard.press('Escape')
await page.click('[data-act=start]')
await page.waitForTimeout(1800);await shot('battle')
await page.waitForSelector('.stolen',{timeout:22000});await page.waitForTimeout(950);await shot('line')
await page.waitForSelector('[data-act=assistEdit]',{timeout:5500});await shot('assist')
await page.keyboard.press('e');await shot('edit')
await page.keyboard.press('1');await shot('bait')
await page.keyboard.down('a')
await page.waitForTimeout(590);await page.keyboard.up('a')
await page.waitForTimeout(1150);await shot('counter')
console.log(await page.locator('#seal').innerText())
}finally{await browser.close()}
