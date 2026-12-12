import {checkPlan,compile,evidence,localPlan,observe,seeded,shortlist,perks,tactics,availableTactics} from './rules.js'
import {readIntent} from './mind.js'
import {Link} from './links.js'
export const W=1120,H=630,X=W/2,Y=H/2
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const tau=Math.PI*2, pos=o=>({x:o.x,y:o.y})
const startHP=[0,232,291,339]
export const phases=['','观测协议','权限封锁','内核崩解']
export const timeStr=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const margin=a=>Math.min(a.x,W-a.x,a.y,H-a.y)
export function barGeometry(p,b){
 const a=Math.atan2(p.y-b.y,p.x-b.x)+Math.PI/2
 const x=(p.x+b.x)*.5,y=(p.y+b.y)*.5
 return {x,y,a,len:Math.min(530,2*(Math.min(x,W-x)/Math.max(.001,Math.abs(Math.cos(a)))),2*(Math.min(y,H-y)/Math.max(.001,Math.abs(Math.sin(a)))))}
}
export function inZone(o,field,hp){
 const {key,x,y,a,len,trail}=field
 switch(key){
  case 'bar':{
   const dx=o.x-x,dy=o.y-y
   return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<=len*hp*.5+5&&Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<14
  }
  case 'edge':return margin(o)<88
  case 'core':return Math.hypot(o.x-X,o.y-Y)<128
  case 'trace':return trail.some(r=>dist(o,r)<41)
  default:return false
 }
}
export class Duel{
 constructor({seed=Date.now(),on=()=>{},think=null,difficulty=1,tutorial=false}={}){
  this.seed=seed>>>0;this.rng=seeded(seed);this.on=on;this.think=think;this.difficulty=difficulty
  this.mode='live';this.t=0;this.phase=1;this.serial=0;this.perks=[];this.keys=0;this.tutorial=tutorial
  this.p={hp:[16,12,9][difficulty],max:[16,12,9][difficulty],ifr:0,hit:0,cd:0,dash:0,slow:0,dir:-Math.PI/2}
  this.b={dir:Math.PI/2,hit:0,charge:0,rush:0,stun:0}
  this.history=[];this.memory={};this.log=[];this.score={rewrites:0,counters:0,perfect:0,hits:0,models:0,locks:0,chains:0,reads:0}
  this.openPhase()
 }
 emit(name,data){this.on(name,data,this)}
 logEvent(msg,kind='sys'){this.log.unshift({msg,kind,t:this.t});this.log.length=Math.min(this.log.length,6)}
 openPhase(){
  const n=this.phase
  Object.assign(this.p,{x:X,y:488,vx:0,vy:0,cd:0,ifr:1.2,slow:0,dash:0})
  Object.assign(this.b,{x:X,y:157,vx:0,vy:0,phase:n,hp:startHP[n],max:startHP[n],stun:0,rush:0,charge:0})
  this.mode='live';this.stageTime=0;this.phaseCounters=0;this.rule=null;this.field=null
  this.cinematic=0
  this.b.mood=n===3?'rage':'watch'
  const prior=this.link?.rule
  this.link=n===1?null:new Link({event:prior?.event==='freeze'?'paradox':prior?.event??'dodge',effect:prior?.effect??'surge'},n)
  this.nextRule=this.t+(n===1?8:7.3);this.planning=null
  this.rows=[];this.sampleIn=0;this.side=0;this.dashCount=0
  this.shots=[];this.bullets=[];this.marks=[]
  this.pauseToken=null;this.tickAt=2.2;this.frozen=0;this.echo=null;this.echoCD=0
  this.meta=this.meta||[]
  this.volleyIn=2;this.fireIn=.38;this.lungeIn=999;this.lastAim=null;this.recovery=0
  this.ground={player:{},boss:{}};this.previous=null;this.moved=0
  this.logEvent('阶段 0'+n+'  /  '+phases[n]);this.emit('phase',n)
 }
 beginPlanning(){
  const stats=observe(this.rows)
  const input={stats,phase:this.phase,memory:{...this.memory},previous:this.previous,first:this.serial===0,
   mind:readIntent(this.history,stats,this.previous)}
  const task={input,reply:null};this.planning=task
  if(this.think)this.think(input).then(r=>{
   if(this.planning===task&&checkPlan(r?.plan,shortlist(input))&&
    availableTactics(input).includes(r.plan.tactic)&&(!input.first||r.plan.effect==='burn'))task.reply=r
  }).catch(()=>{})
 }
 issue(){
  if(!this.planning)this.beginPlanning()
  const {input,reply}=this.planning
  const plan=reply?.plan||localPlan(input,this.rng)
  this.previous=plan.trigger
  this.planning=null
  const n=++this.serial,t=this.t
  const d=this.difficulty
  const r=this.rule={plan,code:compile(plan),n,t,end:t+[16.5,14,12][d],pinned:false,active:t+1.18,avoided:false,spent:false}
  const {p,b}=this
  const trail=this.rows.slice(-24).filter((v,i)=>i%3===0).map(pos)
  trail.push(pos(p))
  this.field={key:plan.trigger,...barGeometry(p,b),trail}
  this.tickAt=Math.min(this.tickAt,this.stageTime+5.5)
  this.ground={player:{cd:0,stay:0,inside:false},boss:{cd:0,stay:0,inside:false}}
  this.lungeIn=1.48;this.volleyIn=3.9
  this.clearAim()
  this.recovery=0
  const facts=evidence(input.stats)
  const rec={n,t,phase:this.phase,plan,input,source:reply?'Qwen':'本地策略',ms:reply?.ms||0,reason:facts[plan.trigger],original:r.code.text,events:[]}
  if(n===1)rec.reason='初始协议 · 生命线测试'
  if(input.mind){
   this.lungeIn=3.2;this.volleyIn=1.25;this.score.reads++
   rec.events.push(input.mind.note)
  }
  this.b.mood=input.mind?'adapt':this.phase===3?'rage':'watch'
  if(reply)this.score.models++
  this.history.push(rec)
  this.logEvent(rec.reason+'  /  '+tactics[plan.tactic],'red')
  this.emit('patch',r)
 }
 get rec(){return this.history.at(-1)}
 get canEdit(){return this.mode==='live'&&!!this.rule&&this.rule.code.edit===null&&!this.rule.spent}
 get canInject(){return this.keys>=2&&(this.phase>=2||this.perks.includes('key'))}
 get canLock(){return this.mode==='live'&&this.phase>=2&&!!this.rule&&!this.rule.pinned&&this.rule.code.edit===0}
 get locked(){return !!this.lastAim&&(this.b.charge>0||this.b.rush>0)}
 get dashCD(){return this.perks.includes('drift')?.92:1.36}
 toggleEdit(){
  if(this.mode==='edit'){this.mode='live';this.emit('resume');return}
  if(!this.canEdit)return
  this.mode='edit';this.emit('edit')
 }
 edit(id){
  if(this.mode!=='edit'||![0,1,2].includes(id)||(id===2&&!this.canInject))return false
  const r=this.rule
  if(id===2){this.keys-=2;this.field.key='fire';r.end=Math.max(r.end,this.t+6);this.volleyIn=Math.max(r.active-this.t+.02,Math.min(.75,this.volleyIn))}
  r.code=compile(r.plan,id);this.score.rewrites++;this.mode='live'
  const locked=this.locked
  Object.assign(this.rec,{edit:id,edited:r.code.text,locked,at:this.t})
  this.rec.events.push(locked?'冲锋已锁定':'自由改写')
  if(id===0&&!locked&&!this.recovery){r.avoided=true;this.lungeIn=Math.max(3.3,this.lungeIn);this.volleyIn=.66}
  this.logEvent(r.code.text,'cyan')
  this.emit('commit',id)
  return true
 }
 pin(){
  if(!this.canLock)return
  const r=this.rule;r.pinned=true;r.end+=6
  this.rec.events.push('锁定 +6s');this.score.locks++
  this.logEvent('已锁定条款  +6s','cyan');this.emit('pin')
 }
 configureLink(plan){
  if(!this.link||this.mode!=='live')return false
  let next
  try{next=new Link(plan,this.phase)}catch{return false}
  if(next.rule.event===this.link.rule.event&&next.rule.effect===this.link.rule.effect)return true
  this.link=next
  this.meta.push({t:this.t,msg:'写入副条款 · '+this.link.rule.text})
  return true
 }
 markLink(event){
  if(this.mode==='live'&&this.link?.mark(event,this.t))this.emit('markLink',this.link.rule)
 }
 selectPerk(i){
  if(this.mode!=='upgrade'||!this.offers[i])return
  const perk=this.offers[i]
  this.perks.push(perk.id)
  if(perk.id==='key')this.keys+=2
  this.p.hp=Math.min(this.p.max,this.p.hp+3)
  this.phase++;this.openPhase()
 }
 dash(dx,dy){
  const p=this.p
  if(this.mode!=='live'||p.cd>0||p.dash>0)return
  let angle=dx||dy?Math.atan2(dy,dx):p.dir
  if(!dx&&!dy&&!p.vx&&!p.vy)angle=Math.atan2(p.y-this.b.y,p.x-this.b.x)
  p.dash=.16;p.cd=this.dashCD;p.ddx=Math.cos(angle);p.ddy=Math.sin(angle);p.ifr=Math.max(p.ifr,this.perks.includes('drift')?.38:.28);p.perfect=false
  if(this.locked)this.markLink('dodge')
  this.dashCount++;this.emit('dash',pos(p))
 }
 perfect(){
  const p=this.p
  if(p.dash<=0||p.perfect)return
  p.perfect=true;this.score.perfect++;this.keys=Math.min(6,this.keys+1);this.emit('perfect',pos(p));this.markLink('perfect')
 }
 hurt(hazard=false){
  const p=this.p
  if(!hazard&&p.ifr>0){this.perfect();return false}
  if(p.hit>0||this.mode!=='live')return false
  p.hp--;p.ifr=1.12;p.hit=.2;this.score.hits++;this.emit('hurt',pos(p))
  if(p.hp<=0){this.mode='defeat';this.emit('lose')}
  return true
 }
 heal(n){
  this.p.hp=Math.min(this.p.max,this.p.hp+n);this.emit('heal',n)
 }
 damage(n,special=false){
  const b=this.b
  if(this.mode!=='live')return
  b.hp=Math.max(0,b.hp-n);b.hit=special?.2:.075
  if(b.hp<=0&&this.phaseCounters===0){
   b.hp=1
   if(!this.shieldAlert||this.t-this.shieldAlert>5){this.shieldAlert=this.t;this.emit('shield')}
  }
  if(b.hp<=0){
   this.planning=null
   this.cinematic=0;this.mode='transition'
   this.clearAim();this.emit('shatter',pos(b))
  }
 }
 finishStage(){
  if(this.phase===3){this.mode='victory';this.emit('win');return}
  this.mode='upgrade'
  this.offers=this.phase===1?[perks[0],perks[1],perks[3]]:perks.filter(p=>!this.perks.includes(p.id)).slice(0,3)
  this.emit('upgrade',this.offers)
 }
 punish(who,event){
  const r=this.rule,g=this.ground[who]
  if(!r||r.spent||this.t<r.active||g.cd>0||!r.code.match(who,event)||this.mode!=='live')return
  const isBoss=who==='boss',obj=isBoss?this.b:this.p
  const key=r.plan.trigger,kind=r.code.effect
  g.cd=isBoss?3.9:2.45
  if(kind==='heal'){
   this.heal(2);r.spent=true;this.rec.events.push('生命修复');r.end=this.t+1.35;return
  }
  if(kind==='bolt'){
   if(isBoss){this.b.stun=.86;this.clearAim();this.lungeIn=3.3}
   this.marks.push({...pos(obj),delay:.72,age:0,who,radius:83,rec:this.rec,shared:r.code.target==='both'})
   this.emit('mark',pos(obj));return
  }
  if(isBoss)this.recoil(kind,this.rec)
  else{
   if(kind==='slow')obj.slow=1.45
   if(this.hurt(true)){
    this.memory[key]=clamp((this.memory[key]||0)+1,-3,3)
    this.rec.events.push('玩家受损')
   }
  }
 }
 recoil(kind,rec){
  if(this.mode!=='live')return
  const key=rec.plan.trigger
  this.score.counters++;this.phaseCounters++
  this.memory[key]=clamp((this.memory[key]||0)-2,-3,3)
  const injected=rec===this.rec&&this.rule?.code.edit===2
  if(injected){this.rule.spent=true;this.rule.end=this.t+1.5}
  const grant=!injected&&!rec.counters
  if(grant)this.keys=Math.min(this.keys+1,6)
  rec.events.push('反噬命中');rec.counters=(rec.counters||0)+1
  this.b.stun=kind==='slow'?2.6:1.5
  this.b.vx=this.b.vy=0
  this.clearAim();this.lungeIn=3.2
  this.bullets.length=0
  if(this.perks.includes('cache')&&grant)this.heal(1)
  const dmg=kind==='slow'?38:kind==='bolt'?55:46
  this.logEvent('反噬  −'+dmg+(grant?'  /  密钥 +1':''),'cyan')
  this.emit('reflect',{...pos(this.b),dmg})
  const link=this.link?.consume(rec,this.t)
  if(link){
   this.score.chains++
   this.b.stun+=link.stun
   if(link.health)this.heal(link.health)
   rec.events.push('连锁 · '+link.text)
   this.emit('chain',{...pos(this.b),dmg:link.damage,caption:link.caption})
  }
  this.damage(dmg+(link?.damage??0),true)
 }
 sample(dt){
  this.sampleIn-=dt
  if(this.sampleIn>0)return
  this.sampleIn+=.1
  const p=this.p,side=Math.sign(p.x-X)
  this.rows.push({...pos(p),dir:p.dir,edge:margin(p)<110,still:!p.vx&&!p.vy,bar:this.side*side<0,dash:this.dashCount,core:Math.hypot(p.x-X,p.y-Y)<155,trace:Math.hypot(p.vx,p.vy)>130})
  if(side)this.side=side
  this.dashCount=0
  if(this.rows.length>70)this.rows.shift()
 }
 zones(dt){
  if(!this.rule||this.t<this.rule.active)return
  for(const k of ['player','boss']){
   const a=k==='boss'?this.b:this.p,g=this.ground[k]
   g.cd-=dt
   const inward=inZone(a,this.field,this.p.hp/this.p.max)
   if(inward&&(!g.inside||g.cd<=0))this.punish(k,this.field.key)
   g.inside=inward
   if(Math.hypot(a.vx,a.vy)<10){g.stay+=dt;if(g.stay>.8){g.stay=0;this.punish(k,'still')}}
   else g.stay=0
  }
 }
 clearAim(){
  this.b.charge=0;this.b.rush=0;this.lastAim=null
 }
 aim(){
  const {p,b}=this
  const duration=[1.94,1.56,1.18][this.difficulty]-(this.phase-1)*.12+(this.serial===1?.55:0)
  const dx=p.x-b.x,dy=p.y-b.y,len=Math.hypot(dx,dy)||1
  const ux=dx/len,uy=dy/len
  const tx=(ux>0?W-54-b.x:b.x-54)/Math.max(.001,Math.abs(ux))
  const ty=(uy>0?H-55-b.y:b.y-55)/Math.max(.001,Math.abs(uy))
  const travel=Math.min(tx,ty,len+260)
  this.lastAim={from:pos(b),to:{x:b.x+ux*travel,y:b.y+uy*travel},duration,remaining:duration}
  b.charge=.001;b.vx=b.vy=0
  this.emit('charge',this.lastAim)
  if(this.tutorial&&this.serial===1&&this.canEdit){
   this.tutorial=false;this.mode='assist';this.emit('assist')
  }
 }
 shoot(){
  const {b,p}=this
  const tactic=this.rule?.code.tactic||'fan'
  const speed=(141+this.phase*18)*[.82,1,1.21][this.difficulty]
  const count=tactic==='nova'?10+this.phase*2:tactic==='track'?3:3+this.phase*2
  const theta=Math.atan2(p.y-b.y,p.x-b.x)
  for(let i=0;i<count;i++){
   const a=tactic==='nova'?i*tau/count+this.t*.74:theta+(i-(count-1)/2)*(tactic==='track'?.135:.28)
   const m=tactic==='track'?speed*1.46:speed
   this.bullets.push({x:b.x+Math.cos(a)*36,y:b.y+Math.sin(a)*36,vx:Math.cos(a)*m,vy:Math.sin(a)*m,a,t:0})
  }
  this.volleyIn=(tactic==='track'?1.2:1.89)*[1.25,1,.8][this.difficulty]-(this.phase-1)*.13
  this.emit('burst',pos(b));this.punish('boss','fire')
 }
 updateBoss(dt){
  const {b,p}=this
  b.dir=Math.atan2(p.y-b.y,p.x-b.x)
  if(b.stun>0){b.stun-=dt;b.vx=b.vy=0;return}
  if(b.charge>0){
   const a=this.lastAim
   a.remaining-=dt;b.charge=clamp(1-a.remaining/a.duration,.001,1)
   if(a.remaining<=0){b.charge=0;b.rush=.42;this.emit('rush',pos(b))}
   return
  }
  if(b.rush>0){
   const {from,to}=this.lastAim
   b.rush=Math.max(0,b.rush-dt)
   const f=1-b.rush/.42
   b.vx=(to.x-from.x)/.42;b.vy=(to.y-from.y)/.42
   b.x=from.x+(to.x-from.x)*f;b.y=from.y+(to.y-from.y)*f
   if(dist(b,p)<48)this.hurt()
   if(!b.rush){
    this.clearAim();this.recovery=1.16;this.lungeIn=3.25;this.volleyIn=1.52
    this.punish('boss','dash')
   }
   return
  }
  if(this.recovery>0){this.recovery-=dt;b.vx=b.vy=0;return}
  this.volleyIn-=dt;this.lungeIn-=dt
  if(this.rule&&this.lungeIn<=0){this.aim();return}
  if(this.volleyIn<=0)this.shoot()
  if(this.mode!=='live'||b.stun>0)return
  const a=this.t*.56, speed=this.rule&&this.t-this.rule.t<1.5?0:68+this.phase*9
  let dest={x:X+Math.cos(a)*282,y:Y+Math.sin(a*1.74)*150}
  if(this.rule?.avoided&&this.lungeIn>1)dest={x:clamp(b.x+(b.x-p.x),110,W-110),y:clamp(b.y+(b.y-p.y),90,H-90)}
  const d=Math.max(1,dist(dest,b))
  b.vx=(dest.x-b.x)/d*speed;b.vy=(dest.y-b.y)/d*speed
  b.x=clamp(b.x+b.vx*dt,54,W-54);b.y=clamp(b.y+b.vy*dt,56,H-56)
 }
 updatePlayer(dt,dx,dy){
  const p=this.p
  p.cd=Math.max(0,p.cd-dt);p.ifr=Math.max(0,p.ifr-dt);p.slow=Math.max(0,p.slow-dt)
  const dash=p.dash>0,speed=p.slow>0?101:245,d=Math.max(1,Math.hypot(dx,dy))
  p.vx=dash?p.ddx*990:dx*speed/d;p.vy=dash?p.ddy*990:dy*speed/d
  if(p.vx||p.vy)p.dir=Math.atan2(p.vy,p.vx)
  const prevX=p.x,prevY=p.y
  p.x=clamp(p.x+dt*p.vx,18,W-18);p.y=clamp(p.y+dt*p.vy,24,H-24)
  p.vx=(p.x-prevX)/dt;p.vy=(p.y-prevY)/dt
  if(dash){p.dash=Math.max(0,p.dash-dt);if(!p.dash)this.punish('player','dash')}
  this.fireIn-=dt
  if(this.fireIn<=0&&!dash){
   this.shots.push({...pos(p),a:Math.atan2(this.b.y-p.y,this.b.x-p.x),t:0})
   this.emit('shoot',pos(p));this.fireIn=.247
  }
 }
 projectiles(dt){
  for(let i=this.shots.length-1;i>=0;i--){
   const v=this.shots[i]
   v.t+=dt;v.a=Math.atan2(this.b.y-v.y,this.b.x-v.x)
   v.x+=Math.cos(v.a)*693*dt;v.y+=Math.sin(v.a)*693*dt
   if(dist(v,this.b)<44){
    this.shots.splice(i,1);this.emit('hit',v)
    this.damage((this.perks.includes('amp')?1.4:1)*(this.b.stun>0?2:1))
    if(this.mode!=='live')return
   }
  }
  for(let i=this.bullets.length-1;i>=0;i--){
   const v=this.bullets[i];v.t+=dt;if(this.frozen>0)continue
   v.x+=dt*v.vx;v.y+=dt*v.vy
   if(dist(v,this.p)<(this.p.dash>0?28:15)){this.hurt();this.bullets.splice(i,1)}
   else if(margin(v)<-20||v.t>7)this.bullets.splice(i,1)
  }
  for(let i=this.marks.length-1;i>=0;i--){
   const v=this.marks[i];v.age+=dt
   if(v.age>=v.delay){
    this.marks.splice(i,1);this.emit('impact',v)
    if(v.who==='player'&&dist(this.p,v)<v.radius)this.hurt()
    if(dist(this.b,v)<v.radius+20&&(v.who==='boss'||v.shared))this.recoil('bolt',v.rec)
   }
  }
 }
 updateMeta(dt){
  const {b,p,stageTime:s}=this
  if(this.phase===2){
   if(this.frozen>0){
    this.frozen=Math.max(0,this.frozen-dt)
    if(this.frozen===0)this.bullets.length=0
    if(this.rule){this.rule.end+=dt;if(this.rule.active>this.t)this.rule.active+=dt}
    else this.nextRule+=dt
    return
   }
   if(!this.pauseToken&&s>=this.tickAt){
    const angle=(Math.floor(this.stageTime)*2.51+this.seed%8)
    this.pauseToken={x:X+Math.cos(angle)*308,y:Y+Math.sin(angle)*175,born:s}
    this.emit('token',this.pauseToken)
    this.tickAt=s+18
   }
   const a=this.pauseToken
   if(a&&s>a.born+.85&&dist(a,p)<43){
    this.frozen=2.8;this.pauseToken=null
    this.meta.push({t:this.t,msg:'夺回暂停键，冻结管理员 2.8 秒'})
    this.emit('freeze',a);this.markLink('freeze')
   }else if(a&&s>a.born+10)this.pauseToken=null
  }
  if(this.phase===3&&this.rows.length>=26){
   this.echoCD-=dt
   const q=this.rows.at(-26),r=this.rows.at(-25),a=clamp(1-this.sampleIn/.1,0,1)
   this.echo={x:q.x+(r.x-q.x)*a,y:q.y+(r.y-q.y)*a,dir:q.dir,cool:this.echoCD}
   if(this.echoCD<=0){
    if(dist(this.echo,b)<63){
     this.echoCD=3.5
     this.meta.push({t:this.t,msg:'管理员与历史进程重叠，悖论 −25'})
     this.emit('paradox',pos(b));this.markLink('paradox');this.damage(25,true)
    }else if(dist(this.echo,p)<24&&s>3.5&&p.ifr<=0){
     this.echoCD=2.5
     this.meta.push({t:this.t,msg:'与历史进程重叠，生命 −1'})
     this.emit('overlap',pos(p));this.hurt()
    }
   }
  }
 }
 step(dt,dx=0,dy=0){
  if(this.mode==='transition'){
   this.cinematic=Math.min(1,this.cinematic+dt/.95)
   if(this.cinematic>=1)this.finishStage()
   return
  }
  if(this.mode!=='live')return
  this.t+=dt;this.stageTime+=dt
  this.p.hit=Math.max(0,this.p.hit-dt);this.b.hit=Math.max(0,this.b.hit-dt)
  if(this.rule&&this.t>=this.rule.end&&!this.locked){
   if(!this.rec.edited)this.rec.events.push('条款过期')
   this.rule=null;this.field=null;this.nextRule=this.t+6.5;this.lungeIn=999
  }
  if(!this.rule&&!this.planning&&this.nextRule-this.t<(this.think?5.15:3.9))this.beginPlanning()
  if(!this.rule&&this.t>=this.nextRule)this.issue()
  this.updatePlayer(dt,dx,dy);this.sample(dt)
  if(this.mode!=='live')return
  this.updateMeta(dt)
  if(this.mode!=='live')return
  if(this.frozen<=0)this.updateBoss(dt)
  if(this.mode!=='live')return
  if(this.frozen<=0)this.zones(dt)
  if(this.mode==='live')this.projectiles(dt)
 }
}
