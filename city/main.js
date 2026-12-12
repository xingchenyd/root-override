import {City,nodes,byId,port,near,goal,clamp} from './engine.js'
import {Stage,socket} from './view.js'
import {Brain} from './brain.js'
import {Conductor,imprint,verb} from './agent.js'
import {CitySound} from './sound.js'
import {display,icons,clock} from './panels.js'
const $=id=>document.getElementById(id)
const set=(id,s)=>{const el=$(id);if(el.textContent!==s)el.textContent=s}
function get(key,fallback){try{return JSON.parse(localStorage.getItem('lostcity.'+key))??fallback}catch{return fallback}}
function put(key,value){try{localStorage.setItem('lostcity.'+key,JSON.stringify(value))}catch{}}
const prefs={audio:true,model:true,guide:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,...get('prefs',{})}
const sound=new CitySound(),brain=new Brain(),sky=new Image(),world=$('world'),stage=new Stage(world,sky)
sky.src='art/sky.png';stage.motion=prefs.motion
let records=get('records',[]),report=null,g=null,panel='',signed=false,guide='',cursor=0,choice=null,heldCrown=false
const buttons=[...document.querySelectorAll('#actions button')]
const keys=new Set(),pulse=new Set()
let prev=performance.now(),elapsed=0,acc=0,arrive=0,flash='',until=0,roleChanged='',ended=false,lastTick=0
function status(){set('brain',prefs.model&&brain.ready?'QWEN 1.5B　/　本机在线':'ZERO　/　本地规划')}
async function ping(){await brain.ping();status()}
ping();setInterval(()=>{if(!g||!brain.ready)ping()},7000)
function audio(){
 sound.mute(!prefs.audio)
 $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(prefs.audio?'M15 8q4 4 0 8M18 5q7 7 0 14':'M16 9l6 6M22 9l-6 6')+'"/></svg>'
 $('sound').setAttribute('aria-label',prefs.audio?'静音':'开启声音')
}
audio()
$('full').innerHTML='<svg viewBox="0 0 24 24"><path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"/></svg>'
function point(n){
 const v=(n+buttons.length)%buttons.length
 if(cursor!==v)sound.fx('hover')
 cursor=v;buttons.forEach((el,i)=>el.classList.toggle('live',i===v))
}
point(0)
buttons.forEach((el,i)=>{el.onpointerenter=el.onfocus=()=>point(i)})
function clear(){
 keys.clear();pulse.clear();stage.pointer=stage.selected=choice=null;heldCrown=false
}
function music(){
 sound.scene(panel==='result'||panel==='sign'?g?.route==='free'?'win':'loss':panel?'paused':!g?'menu':g.left<15?'final':g.mine?'root':'street')
}
function open(name=''){
 clear();panel=name;$('overlay').hidden=!name;$('tools').hidden=!!name
 if(name){
  $('panel').innerHTML=display(name,{prefs,g,ready:brain.ready,records,report,signed})
  $('panel').scrollTop=0
  document.activeElement?.blur()
 }
 music()
}
function notify(text,seconds=2){
 flash=text;until=elapsed+seconds
}
function event(e,match){
 if(['jump','land','dash','stamp','wire','echo','flip','steal','lose','start'].includes(e.type))sound.fx(e.type)
 if(e.x)stage.burst(e)
 if(e.type==='reroute'){notify(e.text,2);sound.fx('wire')}
 else if(e.type==='district'){notify(e.text,3.2);sound.fx('train')}
 else if(e.type==='steal'||e.type==='lose'){
  clear();music()
  if(match.mine&&match.guided&&!match.taught){
   match.taught=true
   guide=imprint(match,'you')&&match.route==='archive'?'wire':'root'
  }else guide=''
  notify(match.mine?(match.epoch===1?'零号　/　「原来，从下面看，是这样的。」':'零号　/　「你敢把印记留在哪里？」'):'零号　/　「你写的禁令，还在生效。」',3.5)
 }else if(e.type==='arrival'){
  arrive=0;clear();guide='';sound.fx('train')
 }else if(e.type==='flip'||e.type==='echo'){
  notify(e.text,2.2)
 }else if(e.type==='wire'||e.type==='stamp'){
  if(e.from==='space')notify('冲刺权转移　·　空格 → '+byId[e.to].name,3)
  else if(e.who==='you')notify(e.text+'　·　印记已暴露',1.6)
 }
}
function start(){
 guide=prefs.guide?'wait':''
 sound.unlock()
 g=new City({guided:prefs.guide,on:event,planner:new Conductor(prefs.model?brain:null)})
 roleChanged='';lastTick=0;arrive=0;ended=false;signed=false;flash='';until=0;acc=0
 $('app').classList.add('running');$('home').hidden=true;$('play').hidden=false;$('pause').hidden=false
 stage.start();open();document.activeElement?.blur()
}
function menu(){
 $('home').hidden=false;$('play').hidden=true;$('pause').hidden=true;$('app').classList.remove('running')
 g=null;open();ping();point(0)
}
function finish(ending){
 if(ended)return
 ended=true
 report={version:'Lost City',districts:g.districts,date:new Date().toLocaleString('zh-CN',{hour12:false}),seed:g.seed,
  t:g.t,route:g.route,stats:g.stats,swaps:g.epoch,history:g.history,plans:g.plans,ending}
 records.unshift(report);records=records.slice(0,16);put('records',records)
 sound.fx(ending==='lost'?'loss':'win');open('result')
}
function back(){
 if(panel==='pause')open()
 else if(panel==='review')open(g?'result':'log')
 else if(['settings','how','leave','log'].includes(panel))open(g?'pause':'')
}
function action(el){
 sound.unlock()
 const k=el.dataset.act
 if(k!=='sound')sound.fx('click')
 switch(k){
  case 'start':start();break
  case 'menu':menu();break
  case 'back':back();break
  case 'resume':open();break
  case 'toggle':prefs[el.dataset.pref]=!prefs[el.dataset.pref];put('prefs',prefs);stage.motion=prefs.motion;audio();status();open('settings');break
  case 'sound':prefs.audio=!prefs.audio;audio();put('prefs',prefs);break
  case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())?.catch(()=>{});break
  case 'record':report=records[+el.dataset.i];open('review');break
  case 'claim':signed=true;el.classList.add('ready');break
  case 'take':case 'share':case 'joint':
   if(signed)finish(k)
   else{$('crown').animate([{transform:'scale(1)'},{transform:'scale(1.32)'},{transform:'scale(1)'}],{duration:420})}
   break
  case 'save':{
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
   const a=document.createElement('a');a.href=url;a.download='LastTrain-'+report.seed+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break
  }
  case 'pause':case 'how':case 'settings':case 'log':case 'review':case 'leave':open(k);break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(b)action(b)})
document.addEventListener('pointerdown',e=>{
 if(e.target.id==='crown'){heldCrown={x:e.clientX,y:e.clientY};signed=true;e.target.classList.add('ready')}
})
document.addEventListener('pointermove',e=>{
 if(!heldCrown||!$('crown'))return
 $('crown').style.cssText='pointer-events:none;position:relative;z-index:5;transform:translate('+(e.clientX-heldCrown.x)+'px,'+(e.clientY-heldCrown.y)+'px)'
})
document.addEventListener('pointerup',e=>{
 if(!heldCrown)return
 const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('.signers button')
 if($('crown'))$('crown').style.cssText=''
 heldCrown=false
 if(b)action(b)
})
function designate(n){
 if(!n||!g?.mine||g.switchDelay>0)return
 if(n.sensor){
  stage.selected=n;sound.fx('click');return
 }
 if(n.kind==='tower'){giveUp();return}
 const from=stage.selected
 if(g.order('you',from?.id??null,n.id)){
  if(guide==='wire'||guide==='root')guide=''
  stage.selected=null
 }else{
  sound.fx('deny');notify(g.cool[n.id]>g.t?'设备散热中　'+Math.ceil(g.cool[n.id]-g.t)+'s':g.next>g.t?'印记正在回收　'+(g.next-g.t).toFixed(1)+'s':'先选残影板、压力板或监视器',1.6)
 }
}
function giveUp(){
 if(g?.mine&&g.yieldSeat('you'))guide=''
 else notify('接管满 4.5 秒后才能主动让位')
}
world.addEventListener('pointerdown',e=>{
 if(!g?.mine||g.switchDelay>0||panel)return
 if(e.button!==0){stage.selected=null;return}
 stage.pointer=stage.eventPoint(e)
 const n=stage.pick(stage.pointer,g)
 if(!n){stage.selected=null;return}
 world.setPointerCapture(e.pointerId)
 choice=n;designate(n)
})
world.addEventListener('pointerup',e=>{
 if(!choice||!g?.mine)return
 const n=stage.pick(stage.eventPoint(e),g)
 if(n&&choice.sensor&&n!==choice&&g.output(n))designate(n)
 choice=null
})
world.addEventListener('pointermove',e=>{if(g?.mine&&!panel&&!g.switchDelay)stage.pointer=stage.eventPoint(e)})
world.addEventListener('contextmenu',e=>e.preventDefault())
world.addEventListener('pointercancel',()=>{stage.selected=choice=null})
function pause(){if(g?.phase==='play'&&!panel)open('pause')}
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('keydown',e=>{
 const k=e.code
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(k==='Escape'){
  if(e.repeat)return
  if(panel)back()
  else if(stage.selected)stage.selected=null
  else pause()
  return
 }
 if((k==='Enter'||k==='Space')&&e.target.closest('button')&&!e.target.closest('#actions'))return
 if(['Space','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
 if(e.repeat){if(g&&!panel&&!g.switchDelay)keys.add(k);return}
 if(k==='KeyM'){action($('sound'));return}
 if(panel){if(k==='Enter'&&panel==='pause')open();else if(k==='Enter'&&panel==='result')start();return}
 if(!g){
  if(['ArrowUp','KeyW','ArrowDown','KeyS'].includes(k))point(cursor+(['ArrowUp','KeyW'].includes(k)?-1:1))
  if(k==='Enter'||k==='Space')action(buttons[cursor])
  return
 }
 if(g.phase!=='play')return
 if(g.switchDelay>0){keys.add(k);return}
 if(guide==='wait'&&['KeyA','KeyD','ArrowLeft','ArrowRight','Space','KeyW'].includes(k))guide='first'
 if(g.mine){
  if(k==='KeyR')giveUp()
  if(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))stage.pointer=null
  if(k==='KeyE')designate(stage.pick(stage.screen(g.eye),g))
 }
 keys.add(k);pulse.add(k)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
const any=(group,...ks)=>ks.some(k=>group.has(k))
function controls(){
 const i={x:+any(keys,'KeyD','ArrowRight')-any(keys,'KeyA','ArrowLeft'),y:+any(keys,'KeyS','ArrowDown')-any(keys,'KeyW','ArrowUp'),
  jump:any(pulse,'KeyW','ArrowUp'),down:any(keys,'KeyS','ArrowDown'),dash:pulse.has('Space'),use:keys.has('KeyE')}
 if(g.mine&&stage.pointer){
  const pos=stage.world(stage.pointer)
  i.tx=pos.x;i.ty=pos.y-57
 }
 pulse.clear();return i
}
function hint(code,title,s){
 set('tipId',code);set('tipTitle',title);set('tipText',s)
}
const keysStreet='<span><kbd>A</kbd> <kbd>D</kbd> 移动</span><span><kbd>W</kbd> <kbd>S</kbd> 跳 / 落</span><span><kbd>空格</kbd> 冲刺</span><span><kbd>E</kbd> 交互</span>'
const keysRoot='<span><kbd>左键</kbd> 操控 / 接线</span><span><kbd>右键</kbd> 取消</span><span><kbd>R</kbd> 让位</span>'
function hud(){
 const p=g.body,act=g.interact(),sign=g.sign,win=g.route==='free'
 const diverted=g.wire?.from.kind==='key'?g.wire.to.name:''
 const role=g.mine?'root':'street'
 if(roleChanged!==role+diverted){
  roleChanged=role+diverted
  $('roleIcon').innerHTML=icons[role]
  set('roleText',g.mine?'城市管理员':'地面入侵者')
  set('roleHint',g.mine?'你控制城市　/　零号控制身体':'你控制身体　/　零号控制城市')
  $('helpkeys').innerHTML=g.mine?keysRoot:diverted?keysStreet.replace('冲刺','<b style="color:var(--gold)">→ '+diverted+'</b>'):keysStreet
 }
 const last=g.plans.at(-1)
 set('think','ZERO   /   '+(last?.source?.startsWith('Qwen')?'QWEN 1.5B':'AGENT'))
 set('zero',last?'零号 · '+verb[last.move]:'零号正在观察')
 $('map').dataset.seat=role
 $('map').setAttribute('aria-label','身体横坐标 '+Math.round(p.x)+'，高度 '+Math.round(p.y)+'，'+g.relay.name+' '+g.relay.x+'，高度 '+g.relay.y)
 for(const [id,pt] of [['dot',p],['fork',g.relay]]){
  $(id).style.left=clamp((pt.x-70)/21,0,100)+'%'
  $(id).style.top=clamp((pt.y-540)/2.8,-14,100)+'%'
 }
 set('time',clock(Math.ceil(g.left)))
 $('journey').dataset.d1=g.districts[0]?.route||''
 $('journey').dataset.d2=g.districts[1]?.route||''
 set('rail',(win?'↗ ':'↘ ')+port(g.route))
 set('trainName',g.speed===1?'剩余行程':g.speed.toFixed(2)+' ×')
 $('journey').style.setProperty('--color',win?'var(--cyan)':'var(--red)')
 $('progress').style.width=(g.run/90*100)+'%'
 const command=g.releaseAt?'即将换位　'+(g.releaseAt-g.t).toFixed(1)+'s　·　'+(g.mine?'接回身体':'接管城市'):elapsed<until?flash:g.wire?g.wire.from.name+' → '+g.wire.to.name+'　'+(g.wire.end-g.t).toFixed(1)+'s':''
 set('note',command)
 stage.recommend=null
 if(g.mine){
  const saved=imprint(g,'you'),n=stage.focus
  world.style.cursor=n?'pointer':stage.selected?'crosshair':'default'
  const from=stage.selected
  if(guiding()){
   stage.recommend=guide==='wire'&&saved?[saved.id,g.relay.id]:[win?'fan':'coil']
  }
  if(g.next>g.t)hint('↳','印记回收中　'+Math.max(.1,g.next-g.t).toFixed(1)+'s',g.sign?'零号可以截获金色印记。交接后，已经签发的规则仍然生效。':'当前终点 · '+port(g.route))
  else if(from)hint('02','从'+from.name+'接到目标',!win&&saved===from?'点击金色的'+g.relay.name+'，让你刚刚留下的残影转轨。':'可接道岔、闸门或车速设备。触发者决定终点，右键取消。')
  else if(!win&&saved)hint('01','把过去的你接入'+g.relay.name,'从亮起的残影板拖至金色道岔。也可以依次点击两端。')
  else if(win)hint('↗','守住自由港　·　点击加速','封住零号前方的闸门，或让列车提前通过分岔口。零号也能抢印。')
  else hint('↘','点击减速，准备夺回身体','按 R 让位，回到地面手动转轨。也可以从传感器拖线，改变设备。')
  if(win&&!from&&g.cool.fan>g.t&&g.next<=g.t)hint('↗','把空格键接到零号面前的闸门','从下方的 SPACE 拖一条线，零号再冲刺就会触发它。换位后线路依然有效。')
  if(guide==='root'&&!win)hint('01','你接管了城市　·　点击减速','零号正在用你的身体。点击右上站台的减速装置，再按 R 让位。')
  if(!guiding()&&!from&&n?.sensor&&g.next<=g.t)hint('＋',n.name+'　·　拖线到设备',{plate:'身体踏上压力板时触发。',echo:'只有 2.5 秒前的脚步能触发。',camera:'身体从镜头上下方经过时触发。',key:'接走身体的冲刺键。按下空格将改为驱动目标设备，换位后仍生效。'}[n.kind])
 }else{
  world.style.cursor='default'
  if(guide==='wait')hint('01','赶上末班车　·　按 D 向右跑','你要把全城的记忆送往自由港。零号会封路，贴近闸门按住 E 抢印。')
  else if(act)hint('E','按住 E　'+act.name+(g.held?'　'+Math.floor(g.held/act.time*100)+'%':''),act.id==='lever'?'扳道后你将升入管理席，零号接管身体。':act.id==='tower'?'接管管理员席位。先前下达的命令仍会继续。':'拿到印记，你就是管理员。你的身体将交给零号。')
  else if(diverted)hint('！','冲刺键已改接至'+diverted,'你依然可以跳跃。空格将在接线失效前触发'+diverted+'，道岔承认按键者的身份。')
  else if(sign&&Math.abs(p.x-sign.node.x)<510)hint('E','靠近'+sign.node.name+'的金色印记　'+(sign.end-g.t).toFixed(1)+'s','贴近后按住 E 夺权，也可以按 W 越过封锁，直接抢道岔。')
  else if(g.lock>g.t)hint('…','道岔锁定　'+(g.lock-g.t).toFixed(1)+'s','提前赶往'+g.relay.name+'。上层中央的夺权塔也能交换身份。')
  else if(near(p,byId.tower)&&g.towerLock>g.t)hint('E','夺权塔冷却　'+(g.towerLock-g.t).toFixed(1)+'s','也可接近正在执行指令的设备截印。')
  else if(win)hint('↗','当前通往自由港　·　保持航向','上层中央夺权塔可以换位。零号随时可能主动让位，把身体交接给它。')
  else hint('E','前往'+(g.relay===byId.r1?'右下':'左上')+'的'+g.relay.name+'　·　按住 E 转轨','W 跳上高台，S 下落。遇到封锁可截印，也能从上方越过。')
 }
}
function guiding(){return ['wire','root'].includes(guide)}
function weather(t){
 if(!prefs.motion)return
 const c=$('weather').getContext('2d');c.clearRect(0,0,1600,900)
 c.beginPath();c.strokeStyle='#b5f5ff3d'
 for(let i=0;i<165;i++){
  const x=(i*487-t*47+2e6)%1620,y=(i*159.31+t*(420+i%4*118))%940-28
  c.moveTo(x,y);c.lineTo(x-1.8,y+7+i%15)
 }
 c.stroke()
}
function frame(time){
 const dt=Math.min(.07,Math.max(0,(time-prev)/1000));prev=time
 if(!panel){
  elapsed+=dt
  if(!g)weather(elapsed)
  else{
   if(g.phase==='play'){
    const slow=g.guided&&!g.switchDelay&&(guide==='first'&&g.sign&&g.t<5&&Math.abs(g.body.x-g.sign.node.x)<149||guiding()&&g.t-g.switchT<1.5)
    acc+=guide==='wait'?0:dt*(slow?.22:1)
    while(acc>=1/120&&g.phase==='play'){
     g.step(1/120,controls());acc-=1/120
    }
    if(g.left<15&&g.left>0){
     sound.scene('final')
     if(lastTick!==Math.ceil(g.left)){lastTick=Math.ceil(g.left);sound.fx('tick')}
    }
    if(guiding()&&g.t-g.switchT>=1.5)guide=''
   }else{
    arrive+=dt
    if(arrive>2.25&&!ended){
     if(g.route==='free')open('sign')
     else finish('lost')
    }
   }
   hud();stage.draw(g,elapsed,dt,arrive*.116)
  }
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
