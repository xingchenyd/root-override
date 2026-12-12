import {Duel,phases,timeStr,clamp} from './game.js'
import {hints,tactics} from './rules.js'
import {inputsFor,outputs} from './links.js'
import {World} from './view.js'
import {Soundtrack} from './audio.js'
import {markup} from './panels.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const get=(k,f)=>{try{return JSON.parse(localStorage.getItem('ro.'+k))??f}catch{return f}}
function put(k,v){try{localStorage.setItem('ro.'+k,JSON.stringify(v))}catch{}}
const prefs={music:52,sfx:72,mute:0,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,difficulty:1,guide:1,model:1,...get('prefs',{})}
let records=get('records',[]),detail=null
const sound=new Soundtrack(),keys=new Set(),coarse=matchMedia('(pointer:coarse)').matches
const options=[...document.querySelectorAll('#actions button')]
let cursor=0
function point(i){
 cursor=(i+options.length)%options.length
 options.forEach((b,n)=>b.classList.toggle('active',n===cursor))
}
options.forEach((b,i)=>{b.addEventListener('pointerenter',()=>point(i));b.addEventListener('focus',()=>point(i))})
for(const f of ['sanctum','clock','abyss','portrait']){
 const img=new Image();img.src='public/'+f+'.png'
}
let g=null,view=null,panel='',page=0,ready=false,clock=0,toastTo=0,acc=0,prev=performance.now(),axis=[0,0]
const isHttp=['localhost','127.0.0.1'].includes(location.hostname)&&location.protocol.startsWith('http')
let draft=null
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
function status(){
 $('network').textContent=prefs.model&&ready?'QWEN 1.5B  ·  本机在线':'自适应策略  ·  '+(isHttp?'本机在线':'本地运行')
}
async function ping(){
 if(isHttp){try{ready=(await (await fetch('/api/status',{signal:AbortSignal.timeout(1800)})).json()).ready}catch{ready=false}}
 status()
}
ping();setInterval(()=>{if(!g||!ready)ping()},5500)
async function think(input){
 if(!prefs.model||!isHttp)return
 const r=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(5600)})
 if(r.ok){ready=true;return r.json()}
}
function audio(){
 sound.setVolume(prefs.mute?0:prefs.music*.01,prefs.mute?0:prefs.sfx*.01)
 document.querySelector('[data-act=sound]').innerHTML=icon(prefs.mute?'mute':'sound')
 status();put('prefs',prefs)
}
audio()
function stopKeys(){keys.clear();axis=[0,0];$('pad').firstElementChild.style.transform='none'}
function open(name=''){
 if(panel!==name&&![panel,name].includes('edit'))stopKeys()
 panel=name;$('overlay').hidden=!panel
 const inspecting=g&&['assist','edit','upgrade','link'].includes(name)
 $('app').classList.toggle('inspect',!!inspecting)
 if(inspecting){
  const center=(g.p.x+g.b.x)/2240
  document.querySelector('.console').style.setProperty('--focus',clamp(25-8.2-83.6*center,-47,0)+'%')
 }
 if(panel){
  $('overlay').dataset.scene=name
  $('panel').className=['help','review','records'].includes(panel)?'wide':panel==='result'&&g.mode==='defeat'?'warn':''
  $('panel').innerHTML=markup(panel,{g,prefs,records,page,detail,ready,draft,local:isHttp});$('panel').scrollTop=0
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
 }
 let scene=!g?'menu':g.mode==='victory'?'victory':g.mode==='defeat'?'defeat':['edit','assist','upgrade','link'].includes(panel)?'edit':panel?'paused':'battle'+g.phase
 sound.scene(scene)
}
function goBack(){
 if(panel==='edit'){g.toggleEdit();open();return}
 if(panel==='link'){open();return}
 if(panel==='review'){open(g?'result':'records');return}
 if(['pause','settings','records','help','quit'].includes(panel))open(g&&panel!=='pause'?'pause':'')
}
function message(s,seconds=2,bad=false){
 $('toast').textContent=s;$('toast').className='show'+(bad?' bad':'');toastTo=g.t+seconds
}
function result(ending=null){
 detail={version:'1.1.0',date:new Date().toLocaleString('zh-CN',{hour12:false}),seed:g.seed,difficulty:g.difficulty,score:g.score,phase:g.phase,perks:g.perks,end:g.mode==='victory',ending,t:g.t,history:g.history,meta:g.meta}
 records.unshift(detail);records=records.slice(0,24);put('records',records)
 open('result')
}
function event(k,v,duel){
 view?.event(k,v,duel)
 if(['phase','patch','edit','shoot','hit','hurt','dash','charge','rush','burst','reflect','heal','lose','win','commit','chain','shatter'].includes(k))sound.fx(k)
 switch(k){
 case 'phase':if(g===duel)message(v===3?'引诱管理员撞上 2.5 秒前的你':'Q  副条款已解锁  ·  锁定时冲刺，再反噬',3.6);break
 case 'chain':message('双条款连锁　'+duel.link.rule.reward,1.35);break
 case 'shatter':stopKeys();message('阶段 0'+duel.phase+'　防护瓦解',.9);break
 case 'token':message('暂停键脱落  /  拾取可冻结敌方',2);sound.fx('patch');break
 case 'freeze':sound.fx('commit');break
 case 'paradox':message('历史重叠  /  悖论成立',1.35);sound.fx('reflect');break
 case 'overlap':message('不要碰到自己的历史残影！',1.6,true);break
 case 'patch':message(duel.rec.input.mind?.line??(duel.serial===1?'「借你的血条用一下。」':'「'+duel.rec.reason+'。还要继续吗？」'),duel.rec.input.mind?2.55:1.6,true);break
 case 'edit':open('edit');break
 case 'assist':open('assist');break
 case 'pin':message('条款已锁定  +6 秒');sound.fx('commit');break
 case 'commit':open();message(v===0?(duel.locked?'规则已改写  /  横向闪避！':'管理员已察觉修改，转为远程压制'):v===1?'主动触发条款，修复生命':'注入完成  /  等待弹幕',1.8);break
 case 'shield':message('最后一层护盾  /  需要反噬管理员一次',2.4,true);break
 case 'reflect':message(['「你改了适用对象？」','「这条规则，连我也不能撤销。」','「等等。我曾经也……」'][duel.phase-1],1.7);break
 case 'upgrade':open('upgrade');break
 case 'win':open('victory');break
 case 'lose':result();break
 }
}
function start(){
 g=null
 $('menu').hidden=true;$('game').hidden=false;$('app').classList.add('playing')
 view=new World($('arena'),prefs)
 g=new Duel({on:event,difficulty:prefs.difficulty,tutorial:!!prefs.guide,think:isHttp&&prefs.model?think:null})
 $('playerHp').innerHTML='<i></i>'.repeat(g.p.max)
 open();acc=0;sound.fx('enter')
 message(coarse?'拖动左摇杆移动  ·  右键冲刺  ·  自动攻击':'WASD 移动   /   空格冲刺   /   自动攻击',4.5)
 hud();view.paint(g,0)
}
function menu(){point(0);g=null;view=null;$('menu').hidden=false;$('game').hidden=true;$('app').classList.remove('playing');open();ping()}
function setText(id,v){const el=$(id);if(el.textContent!==v)el.textContent=v}
function hud(){
 const {p,b,t,rule:r}=g
 if(toastTo<=t)$('toast').className=''
 setText('hp',p.hp+' / '+p.max);setText('bossNum',Math.ceil(b.hp)+' / '+b.max)
 document.querySelector('.console').dataset.stage=g.phase
 setText('stage',['','壹　沉没圣殿','贰　日蚀钟楼','叁　破碎深渊'][g.phase]);setText('timer',timeStr(t))
 $('playerHp').classList.toggle('stolen',g.field?.key==='bar')
 document.querySelector('.pause').classList.toggle('displaced',!!g.pauseToken)
 for(let i=0;i<p.max;i++)$('playerHp').children[i].classList.toggle('off',i>=p.hp)
 $('bossHp').style.width=b.hp/b.max*100+'%'
 setText('seal',g.phaseCounters?'已破盾　反噬 ×'+g.phaseCounters:'反噬一次可破盾');setText('keys','× '+g.keys)
 $('edit').disabled=!g.canEdit;$('pin').disabled=!g.canLock;$('dash').disabled=p.cd>0
 $('link').hidden=!g.link
 if(g.link){
  const active=g.link.ready(t),used=!!g.rec?.link&&!!r
  $('link').classList.toggle('primed',active&&!used)
  setText('condition',g.link.rule.title)
  setText('window',used?'本条已连锁':active?'反噬窗口  '+Math.max(0,g.link.until-t).toFixed(1)+'s':'副条款　·　可编辑')
 }
 $('dash').lastElementChild.style.width=100*(1-p.cd/g.dashCD)+'%'
 $('source').parentElement.classList.toggle('red',!!r&&r.code.edit===null)
 if(r){
  const code=r.code,rec=g.rec
  setText('source','#'+String(r.n).padStart(3,'0')+'   /   '+(code.edit===null?rec.source+' 签发':'已改写')+'   ·   '+(g.locked?'路线已锁定　':r.pinned?'已延期　':'')+'剩余 '+Math.max(0,r.end-t).toFixed(1)+'s')
  setText('code',code.text+(r.spent?'  ✓':''))
  setText('reason',(rec.input.mind?'识破诱饵 #'+rec.input.mind.prior:rec.reason)+'　|　'+hints[code.trigger])
 }else{
  setText('source','ROOT  /  '+(g.planning?'正在分析行为':'观测中')+'    ·    '+Math.max(0,g.nextRule-t).toFixed(1)+'s')
  setText('code',g.serial?'管理员正在重写规则':'保持移动，躲避红色弹幕')
  setText('reason',g.serial?'重复动作会被识别。试着诱导它写下你需要的规则。':'管理员锁定冲锋时，按 E 改写规则，让它自食其果。')
 }
}
const direction=()=>[axis[0]+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),axis[1]+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))]
function act(name,i,el){
 if(!['sound','dash'].includes(name))sound.fx('click')
 switch(name){
 case 'link':
  if(g?.link&&g.mode==='live'&&!panel){draft={event:g.link.rule.event,effect:g.link.rule.effect};open('link')}
  break
 case 'wire':
  if(i<3)draft.event=inputsFor(g.phase)[i]
  else draft.effect=Object.keys(outputs)[i-3]
  open('link');break
 case 'applyLink':
  if(g.configureLink(draft)){open();message(g.link.rule.text,2.35);sound.fx('commit')}
  break
 case 'start':start();break
 case 'menu':menu();break
 case 'help':page=0;open('help');break
 case 'sound':prefs.mute=prefs.mute?0:1;audio();break
 case 'full':if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else document.documentElement.requestFullscreen?.().catch(()=>{});break
 case 'back':goBack();break
 case 'record':detail=records[i];open('review');break
 case 'export':{
  const url=URL.createObjectURL(new Blob([JSON.stringify(detail,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.download='override-'+detail.seed+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break
 }
 case 'prev':case 'next':page+=name==='prev'?-1:1;open('help');break
 case 'pref':prefs[el.dataset.name]=i;if(g&&el.dataset.name==='model'){g.think=isHttp&&i?think:null;g.planning=null}audio();open('settings');break
 case 'dash':if(!panel&&g)g.dash(...direction());break
 case 'skip':case 'assistEdit':
  prefs.guide=0;put('prefs',prefs);g.mode='live';open();if(name==='assistEdit')g.toggleEdit();break
 case 'edit':if(g?.canEdit)g.toggleEdit();break
 case 'pin':g?.pin();break
 case 'choose':g.edit(i);break
 case 'perk':g.selectPerk(i);open();break
 case 'ending':result(i);break
 default:open(name)
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-act]')
 if(!el||el.disabled)return
 sound.unlock();act(el.dataset.act,Number(el.dataset.idx),el);el.blur()
})
document.addEventListener('pointerover',e=>{if(e.target.closest('button:enabled'))sound.fx('hover')})
document.addEventListener('input',e=>{
 const k=e.target.dataset.level
 if(k){prefs[k]=+e.target.value;e.target.nextElementSibling.textContent=prefs[k];audio()}
})
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 const k=e.code
 if(k==='Tab')return
 if(e.target.matches?.('input')&&k!=='Escape')return
 if(['Space','Enter'].includes(k)&&e.target.closest?.('button'))return
 if(['Space','Enter','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
 if(e.repeat)return
 sound.unlock()
 if(k==='KeyM'){act('sound');if(panel==='settings')open('settings');return}
 if(panel){
  if(panel==='link'&&/^Digit[1-6]$/.test(k))act('wire',+k.at(-1)-1)
  else if(panel==='link'&&['Enter','KeyQ'].includes(k))act('applyLink')
  else if(k==='Escape'||panel==='edit'&&k==='KeyE')goBack()
  else if(panel==='assist'&&['Enter','KeyE','Space'].includes(k))act('assistEdit')
  else if(panel==='pause'&&k==='Enter')goBack()
  else if(panel==='result'&&k==='Enter')start()
  else if(panel==='help'&&k==='ArrowRight'&&page<3)act('next')
  else if(panel==='help'&&k==='ArrowLeft'&&page>0)act('prev')
  else if(/^Digit[123]$/.test(k)||k==='Enter'&&panel==='edit'){
   const el=$('panel').querySelector('[data-idx="'+(k==='Enter'?0:Number(k.at(-1))-1)+'"].card')
   if(el&&!el.disabled)el.click()
  }
  return
 }
 if(!g){
  if(k==='Enter'||k==='Space')options[cursor].click()
  if(k==='ArrowUp'||k==='KeyW')point(cursor-1)
  if(k==='ArrowDown'||k==='KeyS')point(cursor+1)
  if(k==='KeyH')act('help')
  return
 }
 if(g.mode==='transition')return
 keys.add(k)
 if(k==='KeyQ')act('link')
 if(k==='Escape'||k==='KeyP')open('pause')
 if(k==='Space'||k==='ShiftLeft')act('dash')
 if(k==='KeyE')act('edit')
 if(k==='KeyF')act('pin')
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function blur(){stopKeys();if(g&&!panel&&g.mode==='live')open('pause')}
window.addEventListener('blur',blur)
document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
window.addEventListener('resize',()=>view?.resize())
const pad=$('pad')
function movePad(e){
 const r=pad.getBoundingClientRect(),x=e.clientX-r.x-r.width*.5,y=e.clientY-r.y-r.height*.5,l=Math.max(r.width*.31,Math.hypot(x,y))
 axis=[x/l,y/l];pad.firstElementChild.style.transform='translate('+axis.map(v=>v*67+'%').join(',')+')'
}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);movePad(e)}
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))movePad(e)}
pad.onlostpointercapture=()=>{axis=[0,0];pad.firstElementChild.style.transform='none'}
const emb=$('embers'),ec=emb.getContext('2d')
function dust(){
 const w=innerWidth,h=innerHeight
 if(emb.width!==w||emb.height!==h){emb.width=w;emb.height=h}
 ec.clearRect(0,0,w,h)
 if(!prefs.motion)return
 for(let i=0;i<96;i++){
  const x=(i*1721+clock*(i%9+2))%w,y=h-(i*331+clock*((i%11)*2+10))%h
  ec.fillStyle=i%3===0?'#ff3442':'#85fbff'
  ec.globalAlpha=(.45+.4*Math.sin(clock*1.6+i))*(x<w*.5?.32:1)
  ec.fillRect(x,y,1+i%3,i%5+1)
 }
 ec.globalAlpha=1
}
let lastHUD=0,lastDust=0
function frame(now){
 const delta=clamp((now-prev)/1000,0,.09);prev=now;clock+=delta
 requestAnimationFrame(frame)
 if(!g){if(clock-lastDust>.033){dust();lastDust=clock}return}
 if(panel){acc=0;return}
 acc+=delta
 const [dx,dy]=direction()
 while(acc>=1/120&&!panel){g.step(1/120,dx,dy);acc-=1/120}
 view.paint(g,delta)
 if(clock-lastHUD>.05||panel){hud();lastHUD=clock}
}
requestAnimationFrame(frame)
