import {W,H,X,Y,clamp} from './game.js'
import {drawHero,drawBoss} from './actors.js'
import {summon,fracture,link} from './cinematic.js'
const RED='#ff3756',BLUE='#36f9ed',ICE='#d3ffff',GOLD='#ffd06a',tau=Math.PI*2
const {cos,sin}=Math
function line(c,x,y,x2,y2,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function ring(c,x,y,r,col,w=1,start=0,end=tau){c.beginPath();c.arc(x,y,r,start,end);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function disc(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function glow(c,x,y,r,col){
 let g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(c,x-r,y-r,r*2,r*2,g)
}
function label(c,x,y,msg,col,size=12){
 c.save();c.textAlign='center';c.font='800 '+size+'px "InkSerif", "Microsoft YaHei",sans-serif'
 const w=c.measureText(msg).width+22
 x=clamp(x,w*.5+6,W-w*.5-6);y=clamp(y,18,H-17)
 const grad=c.createLinearGradient(x-w*.64,0,x+w*.64,0)
 grad.addColorStop(0,'#04061000');grad.addColorStop(.18,'#060911df');grad.addColorStop(.82,'#060911df');grad.addColorStop(1,'#04061000')
 rect(c,x-w*.64,y-size/2-6,w*1.28,size+12,grad);c.shadowColor='#030609';c.shadowBlur=4
 c.fillStyle=col;c.fillText(msg,x,y+.36*size);c.restore()
}
export class World{
 constructor(canvas,settings){
  this.canvas=canvas;this.c=canvas.getContext('2d');this.particles=[];this.text=[];this.waves=[];this.settings=settings;this.shake=0;this.phase=0;this.ghost=[];this.flash=0
  this.ratio=0;this.resize()
  this.lastShot=this.lastVolley=-10
  this.impact=null;this.chain=null
 }
 resize(){
  const r=Math.max(1,Math.min(2,Math.ceil(devicePixelRatio*this.canvas.clientWidth/W*4)/4))
  if(r!==this.ratio){this.ratio=r;this.canvas.width=(W+96)*r;this.canvas.height=(H+96)*r;this.phase=0}
 }
 spark(o,col,count=16,speed=230){
  const n=this.settings.motion?count:Math.ceil(count*.32)
  for(let i=0;i<n;i++){
   const a=Math.random()*tau,s=Math.random()*speed+20
   this.particles.push({x:o.x,y:o.y,vx:cos(a)*s,vy:sin(a)*s,t:0,life:.13+Math.random()*.43,col})
  }
 }
 wave(o,col,r=79){this.waves.push({x:o.x,y:o.y,r,col,t:0})}
 words(o,msg,col,offset=0,enemy=false){
  const below=o.y<(enemy?150:100)
  const y=below?o.y+60+offset:o.y-40-offset
  this.text.push({x:o.x,y,t:0,col,msg,dy:below?31:-31,enemy})
 }
 event(k,v,g){
  if(k==='phase'){
   this.ghost=[];this.text=[];this.particles=[];this.waves=[]
   this.shake=this.flash=0;this.impact=this.chain=null
   this.lastShot=this.lastVolley=-10
  }
  if(k==='shoot')this.lastShot=g.t
  if(k==='burst')this.lastVolley=g.t
  if(k==='shatter')this.shake=6
  if(k==='paradox'){this.words(v,'悖论  −25',GOLD);this.wave(v,GOLD,190);this.spark(v,RED,50);this.shake=8}
  if(k==='freeze'){this.words(v,'时间冻结',ICE);this.wave(v,BLUE,400);this.spark(v,BLUE,44,360)}
  if(k==='hit')this.spark(v,BLUE,4,135)
  if(k==='dash'){this.wave(v,BLUE,61);this.spark(v,BLUE,24,146)}
  if(k==='rush'){this.spark(v,RED,25,350);this.wave(v,RED,96);this.shake=3}
  if(k==='commit'||k==='pin'){this.wave(g.p,BLUE,180);this.spark(g.p,BLUE,30,360)}
  if(k==='charge')this.wave(g.b,RED,133)
  if(k==='perfect'){this.words(v,'极限闪避  +1',GOLD);this.wave(v,GOLD,85)}
  if(k==='impact'){this.spark(v,GOLD,45);this.wave(v,RED,111);this.shake=6}
  if(k==='hurt'){this.words(v,'−1',RED);this.wave(v,RED);this.spark(v,RED,20);this.shake=8;this.flash=.31}
  if(k==='reflect'){
   this.words(v,'反噬  −'+v.dmg,BLUE,0,true);this.spark(v,BLUE,44,475);this.wave(v,ICE,161);this.shake=8
   this.impact={x:v.x,y:v.y,age:0}
  }
  if(k==='chain'){
   const receiver=g.link?.rule?.health?g.p:g.b
   const source=receiver===g.p?g.b:g.p
   this.chain={x:receiver.x,y:receiver.y,ox:source.x,oy:source.y,age:0}
   this.words(v,v.caption||(v.dmg?'连锁  −'+v.dmg:'连锁'),GOLD,32,true)
   this.spark(v,GOLD,19,180)
  }
  if(k==='heal'){this.words(g.p,'修复  +'+v,BLUE);this.wave(g.p,BLUE,103)}
 }
 paint(g,dt){
  const {c,settings,ratio}=this,{p,b,t,rule:r,field:f}=g
  const finish=g.mode==='transition'?clamp(g.cinematic||0,0,1):b.hp<=0?1:0
  const moving=!!settings.motion
  const entrance=moving?Math.max(0,1-g.stageTime/.88)**2:0
  const collapse=clamp((finish-.14)/.86,0,1)
  const split=moving?1-(1-collapse)**2:0
  const locked=g.lastAim
  const enemy={
   ...b,split,emerge:entrance,
   recoil:moving?Math.max(0,1-(t-this.lastVolley)/.2)**2:0,
   dir:locked?Math.atan2(locked.to.y-locked.from.y,locked.to.x-locked.from.x):b.dir
  }
  const hero={...p,aim:Math.atan2(b.y-p.y,b.x-p.x),kick:moving?Math.max(0,1-(t-this.lastShot)/.125)**2:0}
  c.setTransform(ratio,0,0,ratio,48*ratio,48*ratio)
  c.clearRect(-48,-48,W+96,H+96)
  this.shake*=Math.pow(.006,dt)
  if(settings.motion&&this.shake>.3)c.translate((Math.random()-.5)*this.shake,(Math.random()-.5)*this.shake)
  const n=g.phase
  for(let i=1;i<=(moving?64:10);i++){
   const x=(i*781+t*(i%7)+9*sin(i+t*.9))%(W+80)-40,y=H+44-((i*123+t*(9+i%16))%(H+88))
   c.globalAlpha=.6+.3*cos(t*2+i)
   c.save();c.translate(x,y);c.rotate(t+i)
   if(n===1){c.scale(1,.52);disc(c,0,0,i%3+1.6,i%2?'#ff4738':'#e2985a')}
   else if(n===2){disc(c,0,0,1.5,'#f9e1ff');if(i%3===1)glow(c,0,0,8,'#ce79ffdb')}
   else {rect(c,-1,-2,2,4,'#ffbd69');glow(c,0,0,7,'#ff5819c9')}
   c.restore()
  }
  c.globalAlpha=1
  if(n===2){
   c.save();c.translate(X,Y-39);c.scale(1,.91);c.rotate(t*.22)
   line(c,0,30,0,-238,'#f5d7a23b',2);disc(c,0,-238,4,'#e5c79690');c.restore()
  }
  if(r&&!finish)this.zone(g)
  if(g.pauseToken&&!finish){
   const a=g.pauseToken,z=clamp((g.stageTime-a.born)/.85,0,1),u=1-(1-z)**3
   const x=W-22+(a.x-W+22)*u,y=-42+(a.y+42)*u
   glow(c,x,y,89,'#a791ff69')
   c.save();c.translate(x,y);c.rotate(Math.PI*2*u)
   const col='#c3bbff'
   ring(c,0,0,39+sin(t*4)*2,col,1.3,t,t+4.9)
   for(let i=0;i<12;i++)line(c,cos(i*tau/12)*28,sin(i*tau/12)*28,cos(i*tau/12)*31,sin(i*tau/12)*31,col,2)
   rect(c,-21,-21,42,42,'#170f2a');c.strokeStyle=col;c.lineWidth=2;c.strokeRect(-21,-21,42,42)
   for(const n of [-10,3])rect(c,n,-11,7,22,ICE)
   c.restore()
   if(z===1)label(c,x,y-58,'回收暂停键',col)
  }
  if(g.echo&&!finish){
   const q=g.echo,col='#ff57cd'
   const path=g.rows.slice(-26)
   c.save();c.setLineDash([7,6])
   for(let i=1;i<path.length;i++)line(c,path[i-1].x,path[i-1].y,path[i].x,path[i].y,col+'8a',1.5)
   c.setLineDash([]);c.globalAlpha=q.cool>0?.23:.88
   glow(c,q.x,q.y,54,'#ff0099b0')
   drawHero(c,{...p,x:q.x,y:q.y,hit:0,dash:0,ifr:0,dir:q.dir},t-2.5)
   disc(c,q.x,q.y,23,'#ff00915a');ring(c,q.x,q.y,26,col,2,t*3,t*3+5.3)
   if(q.cool<=0)label(c,q.x,q.y-42,'−2.5s',col,11)
   c.restore()
  }
  if(g.lastAim&&!finish){
   const {from,to,remaining}=g.lastAim
   const angle=Math.atan2(to.y-from.y,to.x-from.x),l=Math.hypot(to.y-from.y,to.x-from.x)
   c.save();c.translate(from.x,from.y);c.rotate(angle)
   rect(c,0,-33,l,66,'#ff1c4233')
   rect(c,0,-33,l*b.charge,66,'#ff1c4245')
   for(let y of [-33,33])line(c,0,y,l,y,RED+'da',1.5)
   for(let x=12+t*140%55;x<l;x+=55){line(c,x-9,-10,x,0,RED,3);line(c,x-9,10,x,0,RED,3)}
   c.restore()
   ring(c,to.x,to.y,30,RED,2)
   if(remaining>0)ring(c,from.x,from.y,86,GOLD,3,-Math.PI*.5,-Math.PI*.5+b.charge*tau)
  }
  if(!finish)for(const v of g.marks){
   const f=v.age/v.delay
   disc(c,v.x,v.y,v.radius,RED+'25');ring(c,v.x,v.y,v.radius,GOLD,2);ring(c,v.x,v.y,v.radius*(1-f),RED,3)
  }
  if(!finish&&f?.key==='still'){
   for(const [who,body] of [['player',p],['boss',b]]){
    if(who==='player'||r.code.target==='both')ring(c,body.x,body.y,who==='player'?36:74,GOLD,4,-1.57,-1.57+g.ground[who].stay/.8*tau)
   }
  }
  c.globalAlpha=1-finish
  glow(c,b.x,b.y,134,b.stun>0?'#55fcff56':'#ff173345')
  c.globalAlpha=1
  glow(c,p.x,p.y,74,'#00f5f76a')
  if(moving&&!finish&&dt>0&&(b.rush>0||p.dash>0)){
   const body=b.rush>0?b:p
   if(!this.ghost.length||Math.hypot(this.ghost.at(-1).x-body.x,this.ghost.at(-1).y-body.y)>26){
    this.ghost.push({x:body.x,y:body.y,col:b.rush>0?RED:BLUE,life:.17,big:b.rush>0})
   }
  }
  for(const v of this.ghost){
   c.globalAlpha=v.life*1.6;disc(c,v.x,v.y,v.big?39:15,v.col);v.life-=dt
  }
  this.ghost=this.ghost.filter(v=>v.life>0)
  c.globalAlpha=1
  if(moving&&g.stageTime<1.35)summon(c,b,g.stageTime)
  if(finish<1){
   c.save()
   c.globalAlpha=(1-collapse**1.8)*(1-entrance*.6)
   c.translate(b.x,b.y);c.scale(1.12,1.15);c.translate(-b.x,-b.y)
   drawBoss(c,enemy,t+finish*.95);c.restore()
  }
  if(this.impact){
   if(moving&&!finish)fracture(c,this.impact.x,this.impact.y,this.impact.age,n)
   this.impact.age+=dt
   if(this.impact.age>.5)this.impact=null
  }
  if(this.chain){
   if(moving)link(c,this.chain)
   this.chain.age+=dt
   if(this.chain.age>.55)this.chain=null
  }
  if(moving&&finish)fracture(c,b.x,b.y,finish*.95,n,true)
  c.save();c.translate(p.x,p.y);c.scale(1.21,1.24);c.translate(-p.x,-p.y);drawHero(c,hero,t+finish*.95);c.restore()
  if(p.slow>0)ring(c,p.x,p.y,29,GOLD,2)
  if(p.dash<=0)disc(c,p.x,p.y,2.5,'#fff')
  c.globalAlpha=Math.max(0,1-finish*4)
  for(const v of g.shots){
   line(c,v.x,v.y,v.x-cos(v.a)*21,v.y-sin(v.a)*21,BLUE+'92',3)
   line(c,v.x,v.y,v.x-cos(v.a)*11,v.y-sin(v.a)*11,ICE,2)
  }
  for(const v of g.bullets){
   disc(c,v.x,v.y,10.5,'#360b16b9')
   line(c,v.x,v.y,v.x-cos(v.a)*18,v.y-sin(v.a)*18,RED+'8a',6)
   disc(c,v.x,v.y,10,RED+'5c');disc(c,v.x,v.y,6.5,RED);disc(c,v.x,v.y,3.8,'#fff3dc')
  }
  c.globalAlpha=1
  if(!finish&&g.frozen>0){
   rect(c,0,0,W,H,'#98d4ff1c')
   c.save()
   c.setLineDash([3,7])
   ring(c,b.x,b.y,90,BLUE,4)
   c.restore()
   for(let v of g.bullets)ring(c,v.x,v.y,11,BLUE,2)
   label(c,b.x,b.y-100,'时间冻结  '+g.frozen.toFixed(1)+'s',ICE,15)
  }else if(!finish&&g.locked&&b.charge>0){
   const msg='锁定  '+g.lastAim.remaining.toFixed(1)+'s'+(g.canEdit?'   [E] 改写':'')
   label(c,b.x,b.y<115?b.y+106:b.y-103,msg,GOLD,16)
  }else if(!finish&&b.stun>0){
   const occupied=this.text.some(v=>v.enemy)
   const y=occupied?(b.y<150||b.y>H-99?b.y-95:b.y+99):b.y<104?b.y+106:b.y-98
   const x=occupied&&(b.y<104||b.y>H-99)?b.x+(b.x<X?141:-141):b.x
   label(c,x,y,'破防  /  '+b.stun.toFixed(1)+'s',BLUE,14)
  }
  if(g.stageTime<3.6)label(c,p.x,p.y-53,'▼  你',BLUE,13)
  for(let v of this.particles){
   const d=1-v.t/v.life;c.globalAlpha=d
   line(c,v.x,v.y,v.x-v.vx*.04,v.y-v.vy*.04,v.col,1+2*d)
   v.t+=dt;v.x+=dt*v.vx;v.y+=dt*v.vy
  }
  for(let v of this.waves){
   const d=1-v.t/.52;c.globalAlpha=d
   ring(c,v.x,v.y,(1-d*d)*v.r+2,v.col,3*d+.4)
   v.t+=dt
  }
  for(let v of this.text){
   c.globalAlpha=Math.min(1,(1-v.t)*3)
   label(c,v.x,v.y+v.dy*v.t,v.msg,v.col,17);v.t+=dt
  }
  this.particles=this.particles.filter(v=>v.t<v.life);this.waves=this.waves.filter(v=>v.t<.52);this.text=this.text.filter(v=>v.t<1)
  c.globalAlpha=1
  this.flash=Math.max(0,this.flash-dt)
  if(this.flash>0){
   c.strokeStyle=RED;c.lineWidth=9;c.globalAlpha=this.flash*3;c.strokeRect(0,0,W,H);c.globalAlpha=1
  }
 }
 zone(g){
  const c=this.c,r=g.rule,f=g.field,t=g.t,age=t-r.t
  const col=r.spent?'#63757d':r.code.effect==='heal'?BLUE:r.code.target==='both'?GOLD:RED
  const {x,y,a,len}=f
  c.save()
  if(age<1.18)c.globalAlpha=this.settings.motion?.62+.18*sin(t*12):.77
  switch(f.key){
   case 'bar':{
    const move=clamp(age/.85,0,1),s=1-(1-move)**3
    c.translate(113+(x-113)*s,H+50+(y-H-50)*s);c.rotate(a*s)
    const w=250+(len-250)*s,h=g.p.hp/g.p.max*w
    rect(c,-w/2,-11,w,22,'#070c17c9')
    rect(c,-h/2,-17,h,34,col+'30');rect(c,-h/2,-12,h,24,col+'39')
    const step=w/g.p.max
    c.shadowBlur=10;c.shadowColor=col
    for(let i=0;i<g.p.hp;i++)rect(c,-h/2+i*step+1.5,-8,step-3,16,col)
    c.shadowBlur=0
    line(c,-h/2,0,h/2,0,ICE,1.5)
    for(let sx of [-1,1]){
     ring(c,sx*h/2,0,12,col,2);disc(c,sx*h/2,0,4,ICE)
     c.setLineDash([4,6]);line(c,sx*h/2,0,sx*w/2,0,'#9fdada71');c.setLineDash([])
    }
    c.restore()
    if(move===1)label(c,x+cos(a)*h*.45,y+sin(a)*h*.45-34,'HP   '+g.p.hp+' / '+g.p.max,col,13)
    return
   }
   case 'edge':
    c.strokeStyle=col+'26';c.lineWidth=88;c.strokeRect(44,44,W-88,H-88)
    c.strokeStyle=col;c.lineWidth=2;c.strokeRect(88,88,W-176,H-176)
    for(let i=0;i<W;i+=25){line(c,i,0,i+82,85,col+'41',4);line(c,i,H,i-82,H-85,col+'41',4)}
    break
   case 'core':
    disc(c,X,Y,128,col+'29');ring(c,X,Y,128,col,2)
    c.setLineDash([10,8]);ring(c,X,Y,120,col,6,t,t+tau);break
   case 'trace':
    for(let i=0;i<f.trail.length;i++){
     const pt=f.trail[i];disc(c,pt.x,pt.y,41,col+'21');ring(c,pt.x,pt.y,40,col+'b5',1.5)
     if(i>0)line(c,f.trail[i-1].x,f.trail[i-1].y,pt.x,pt.y,col+'8c',2)
    }break
   case 'dash':
    ring(c,g.p.x,g.p.y,32,col,2,t,t+4);break
  }
  c.restore()
 }
}
