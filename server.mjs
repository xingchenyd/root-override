import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {checkPlan,shortlist,hazardKeys,kindKeys,planKeys,availableTactics,rank} from './src/rules.js'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const base='http://127.0.0.1:18765'
const port=Number(process.env.PORT||4180)
const host='127.0.0.1'
let worker, busy=false
function info(...v){console.log('[ROOT]',...v)}
async function health(){
 try{return (await fetch(base+'/health',{signal:AbortSignal.timeout(900)})).ok}catch{return false}
}
async function choose(s){
 const validate=(x)=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=100
 if(!s||!s.stats||!s.memory||typeof s.first!=='boolean'||![1,2,3].includes(s.phase)||!hazardKeys.every(k=>validate(s.stats[k])&&validate(s.memory[k]||0))||!(s.previous===null||hazardKeys.includes(s.previous)))throw Error('observations')
 if(s.mind!=null&&(s.first||!hazardKeys.includes(s.mind.trap)||!planKeys.includes(s.mind.lostTactic)))throw Error('history')
 const allowed=shortlist(s)
 const ranked=rank(s.stats,s.memory).filter(r=>allowed.includes(r.k))
 // Reject weak hypotheses. Only a clear lead fixes the trigger; the model
 // always combines an effect and a tactic, and breaks close calls itself.
 const best=ranked[0].score
 const contenders=ranked.filter(r=>best-r.score<=Math.max(.18,best*.3))
 const keys=contenders.map(r=>r.k)
 const vals=ranked.map(r=>r.k+'='+Math.round(100*r.score)).join(' ')
 const choice=xs=>'('+xs.map(v=>JSON.stringify(v)).join(' | ')+')'
 const options=availableTactics(s)
 const grammar='root ::= '+choice(keys)+' " " '+choice(options)+' " " '+choice(s.first?['burn']:kindKeys)
 // Never feed free-form replay text into the model. Only the two verified
 // enum values from the past incident are relevant to tactical selection.
 const warning=s.mind?' 上次玩家以 '+s.mind.trap+' 诱导锁定反击，避开 '+s.mind.lostTactic+'，先用 '+options.join(' 或 ')+' 压制。':''
 const messages=[
 {role:'system',content:'游戏Boss针对高分行为，输出三个词：行为 战术 效果。战术例：edge fan，still track，dash nova，trace nova，core track。效果自由搭配：burn伤害、slow减速、bolt落雷。'},
 {role:'user',content:'阶段'+s.phase+' '+vals+warning}]
 const body={model:'qwen2.5-1.5b',temperature:.65,max_tokens:12,messages,grammar}
 const start=Date.now()
 const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(7700)})
 if(!r.ok)throw Error('model '+r.status)
 const payload=await r.json()
 const words=payload.choices[0].message.content.trim().split(/\s+/)
 const [trigger,tactic,effect]=words
 const plan={trigger,effect,tactic}
 if(words.length!==3||!checkPlan(plan,keys)||!options.includes(tactic)||(s.first&&effect!=='burn'))throw Error('invalid output')
 const ms=Date.now()-start
 info('Qwen',vals,plan,ms+'ms')
 return {plan,ms}
}
const files={'/':'index.html','/index.html':'index.html','/override.png':'override.png','/mark.svg':'mark.svg'}
for(const f of ['portrait','sanctum','clock','abyss','logotype'])files['/'+f+'.png']=f+'.png'
for(const f of ['barlow-condensed-700-italic','barlow-condensed-800-italic','ma-shan-zheng-400','noto-serif-sc-800'])files['/fonts/'+f+'.woff2']='fonts/'+f+'.woff2'
const mime={woff2:'font/woff2',html:'text/html; charset=utf-8',png:'image/png',svg:'image/svg+xml'}
const srv=createServer(async(req,res)=>{
 res.setHeader('Cache-Control',/\.(?:png|woff2)$/.test(req.url)?'private, max-age=3600':'no-store')
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 const path=req.url.split('?')[0]
 if(![host+':'+port,'localhost:'+port].includes(req.headers.host))return send(400,{})
 if(req.method==='GET'&&Object.hasOwn(files,path)){
  const f=files[path]
  try{const buf=await readFile('dist/'+f);res.writeHead(200,{'Content-Type':mime[f.split('.').pop()]});res.end(buf)}catch{send(404,{error:'Run npm run build'})}
 }else if(path==='/api/status'&&req.method==='GET'){
  send(200,{ready:await health()})
 }else if(path==='/api/plan'&&req.method==='POST'){
  if((req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)||req.headers['content-type']!=='application/json')return send(403,{})
  if(busy)return send(429,{})
  busy=true
  try{
   let raw=''
   for await(const chunk of req){raw+=chunk;if(raw.length>2400)throw Error('size')}
   send(200,await choose(JSON.parse(raw)))
  }catch(e){info('local fallback',e.message);send(503,{ready:false})}
  finally{busy=false}
 }else send(404,{})
})
srv.listen(port,host,async()=>{
 info('http://'+host+':'+port)
 if(process.env.NO_BRAIN!=='1'&&existsSync('brain/start.mjs')&&existsSync('brain/qwen2.5-1.5b-instruct-q4_k_m.gguf')){
  try{worker=await (await import('./brain/start.mjs')).startBrain();info('Qwen connected')}catch(e){info('Adaptive mode',e.message)}
 }
})
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await worker?.stop();process.exit(0)})
