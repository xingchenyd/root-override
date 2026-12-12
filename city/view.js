import {drawBoss,drawHero} from '../src/actors.js'
import {drawStation} from './station.js'
import {nodes,byId,port,whoName,travel,clamp,near} from './engine.js'
const tau=Math.PI*2
export const mint='#4affdf',red='#ff385a',gold='#ffd07c',violet='#be95ff'
const tone=who=>who==='you'?mint:red
const line=(c,a,b,x,y,color,w=2)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke()}
const box=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
function poly(c,pts,f,stroke,w=2){
 c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath()
 if(f){c.fillStyle=f;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function arc(c,x,y,r,color,w=2,a=0,b=tau){
 c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function glow(c,x,y,w,h,col){
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
 c.save();c.translate(x,y);c.scale(w,h);box(c,-1,-1,2,2,g);c.restore()
}
function txt(c,text,x,y,size,color,font='ui',align='center'){
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
 c.font='bold '+size+'px '+(font==='en'?'Cond,Impact':'"Microsoft YaHei","PingFang SC",sans-serif')
 c.fillText(text,x,y)
}
function label(c,x,y,s,color,sz=19,bright=false){
 const w=[...s].reduce((n,k)=>n+sz*(k.charCodeAt(0)>127?1:.58),0)+25
 c.save();c.translate(x,y)
 poly(c,[-w/2+6,-sz*.85,w/2,-sz*.85,w/2,sz*.85-6,w/2-6,sz*.85,-w/2,sz*.85,-w/2,-sz*.85+6],bright?color:'#06101ff0',bright?'#ffffff':color+'99',1.3)
 box(c,-w/2,-5,3,10,color)
 txt(c,s,0,1,sz,bright?'#031321':color);c.restore()
}
const isSensor=n=>n.kind==='echo'||n.kind==='plate'
export const socket=n=>({x:n.x,y:n.y-(isSensor(n)?22:n.kind==='gate'?82:n.kind==='camera'?65:54)})
function path(c,src,dst,color,t,loop=false){
 const {x,y}=src;const {x:X,y:Y}=dst
 const top=Math.min(y,Y)-clamp(Math.abs(x-X)*.21,76,320)
 c.save();c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x,top,X,top,X,Y)
 c.lineWidth=12;c.strokeStyle='#030820ba';c.stroke()
 c.lineWidth=9;c.strokeStyle=color+'46';c.stroke()
 c.lineWidth=3;c.strokeStyle=color;c.stroke()
 c.setLineDash([17,50]);c.lineDashOffset=-t*165;c.strokeStyle='#fff';c.lineWidth=4;c.stroke()
 c.restore()
}
function gate(c,n,t,until){
 const closed=until>t,accent=closed?red:'#649fb3'
 for(const dx of [-1,1]){
  c.save();c.scale(dx,1)
  poly(c,[7,-218,25,-218,37,-203,37,-189,15,-168,7,-168],'#0c1731','#607493')
  box(c,11,-211,10,31,accent)
  poly(c,[8,2,32,2,32,-22,21,-37,8,-37],'#081325','#697f96')
  box(c,15,-24,7,22,accent)
  c.restore()
 }
 if(closed){
  glow(c,0,-108,84,197,'#ff133742')
  box(c,-20,-192,40,181,'#6b0e32ab')
  for(let x=-19;x<=19;x+=19){box(c,x-4,-196,8,193,'#ff274a');box(c,x-1.8,-194,3.6,188,'#ffd9c9')}
  for(let j=0;j<6;j++){const y=-182+j*28;line(c,-17,y,17,y+18,'#ff6983',3)}
  label(c,0,-229,(until-t).toFixed(1)+'s',red,19,true)
 }else{
  for(let j=0;j<6;j++)box(c,-1,-155+j*19,2,5,'#9ad4f376')
 }
}
function hardware(c,n,g,t,focus){
 c.save();c.translate(n.x,n.y)
 const kind=n.kind,lit=kind==='relay'?g.relay===n:true
 const a=focus?gold:kind==='echo'?violet:kind==='gate'?red:kind==='relay'?lit?gold:'#67839c':kind==='tower'?gold:mint
 const pulse=1+.06*Math.sin(6*t)
 glow(c,0,-3,87,24,a+'55')
 if(kind==='key'){
  const linked=g.wire?.from===n,col=linked?gold:a
  const info=linked?'→ '+g.wire.to.name:'冲刺键'
  const w=142
  poly(c,[-w,-85,w,-85,w,-32,w-15,-17,-w,-17],'#031221ef',col+'99',1.8)
  box(c,-w+16,-74,108,44,col)
  txt(c,'SPACE',-w+70,-52,27,'#061022','en')
  txt(c,info,61,-52,22,col)
  if(focus)box(c,-w,-19,2*w,4,col)
 }else if(kind==='gate')gate(c,n,g.t,g.gates[n.id])
 else if(isSensor(n)){
  poly(c,[-64,0,-52,-12,52,-12,64,0],'#101125',a)
  box(c,-48,-10,96,5,a)
  glow(c,0,-23,67,60,a+'44')
  for(let i=-2;i<=2;i++){
   box(c,i*19,-37+8*Math.sin(t*3+i),3,16,a+'ab')
   if(kind==='echo')arc(c,0,-6,28+i*4,a+'88',2,3.6,5.81)
  }
 }else if(kind==='camera'){
  poly(c,[-18,-59,18,-59,104,270,-104,270],'#34e6ff17')
  line(c,0,-65,Math.sin(t*1.8)*96,270,'#7efff99e',2)
  box(c,-4,-68,8,68,'#0a1020')
  c.translate(0,-65);c.rotate(Math.sin(t*1.8)*.23)
  poly(c,[-27,-18,21,-18,29,2,9,20,-15,20,-25,6],'#0b1728',a)
  box(c,-14,8,28,9,a);arc(c,0,-1,7,a,3)
 }else{
  const h=kind==='tower'?147:78
  poly(c,[-35,0,-27,-18,-24,-h+9,-15,-h,18,-h,26,-h+10,26,-15,35,0],'#0c1529','#617491',2.3)
  box(c,-19,-h+6,38,h-18,'#162f44')
  for(const x of [-23,20])box(c,x,-h+12,3,h-24,a)
  for(let y=-23;y>=-h+15;y-=15)box(c,-13,y,26,3,a+'7d')
  if(kind==='relay'){
   line(c,0,-23,19,-57,'#141428',10);line(c,0,-23,19,-57,a,6)
   box(c,5,-64,29,9,a)
   if(lit){glow(c,0,-80,83,115,a+'4d');for(let j=0;j<2;j++)poly(c,[-12,-134-j*14,0,-123-j*14,12,-134-j*14,0,-128-j*14],a)}
  }else if(kind==='tower'){
   glow(c,0,-122,82,102,a+'66')
   for(let j=0;j<3;j++)arc(c,0,-164,16+j*15,a,3,3.7,5.72)
   arc(c,0,-163,5,a,6)
  }else{
   const s=kind==='fast'?1:-1
   for(let j=-1;j<=1;j+=2)poly(c,[-11,-43+j*10+s*6,0,-43+j*10-s*5,11,-43+j*10+s*6,0,-43+j*10],a)
  }
  box(c,-34,-8,68,8,'#07111e')
  box(c,-29,-6,58,3,a)
 }
 c.restore()
}
function cursor(c,x,y,col){
 c.save();c.translate(x,y);c.rotate(-.18);poly(c,[0,0,24,23,14,22,18,34,11,37,7,24,0,30],col,'#051221',2);c.restore()
}
function offscreen(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
export class Stage{
 constructor(canvas,sky){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false})
  this.sky=sky;this.buff=offscreen(500,500);this.unit=offscreen(450,450)
  this.w=1600;this.h=900;this.focus=null;this.particles=[];this.rain=[]
  for(let i=0;i<290;i++)this.rain.push([Math.random(),Math.random(),.25+.8*Math.random()])
 }
 start(){
  this.cx=570;this.cy=561;this.zoom=1.27;this.particles=[];this.pointer=null;this.selected=null
 }
 burst(e){
  if(!e.x)return
  for(let i=0;i<30;i++){
   const a=Math.random()*tau,r=Math.random()*210+42
   this.particles.push({x:e.x,y:e.y,vx:r*Math.cos(a),vy:r*Math.sin(a),life:Math.random()*.5+.31,c:tone(e.who)})
  }
 }
 screen(v){return {x:(v.x-this.cx)*this.zoom+800,y:(v.y-this.cy)*this.zoom+450}}
 world(v){return {x:(v.x-800)/this.zoom+this.cx,y:(v.y-450)/this.zoom+this.cy}}
 eventPoint(e){const r=this.canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*1600,y:(e.clientY-r.top)/r.height*900}}
 pick(p,g){
  const w=this.world(p)
  if(Math.abs(w.x-1120)<142&&w.y>875&&w.y<952)return byId.space
  const list=nodes.filter(n=>n.sensor||g.output(n)).map(n=>{
   const q=socket(n)
   const dx=Math.abs(w.x-q.x),dy=clamp(w.y-q.y,-174,65)
   return {n,d:dx+Math.abs(w.y-q.y)*.29,ok:dx<86&&w.y-q.y>-165&&w.y-q.y<64}
  })
  return list.filter(o=>o.ok).sort((a,b)=>a.d-b.d)[0]?.n||null
 }
 actor(c,p,t,owner,echo=false){
  const a=this.unit.getContext('2d')
  a.setTransform(3,0,0,3,0,0);a.clearRect(0,0,150,150);drawHero(a,{...p,x:75,y:75,hit:0,ifr:0},t)
  c.save()
  if(echo){a.globalCompositeOperation='source-atop';box(a,0,0,150,150,'#ac84ffb9');a.globalCompositeOperation='source-over';c.globalAlpha=.61}
  else if(owner==='ai')c.filter='hue-rotate(169deg)'
  const k=echo?1.56:1.75
  c.drawImage(this.unit,p.x-k*75,p.y-k*(75+22),150*k,150*k)
  c.restore()
 }
 draw(g,t,dt,extra=0){
  const c=this.c,eye=g.eye,p=g.body,root=g.mine
  const width=Math.min(2200,Math.max(1100,Math.floor(this.canvas.clientWidth*Math.min(1.4,devicePixelRatio))))
  if(this.canvas.width!==width){this.canvas.width=width;this.canvas.height=Math.round(width*9/16)}
  c.setTransform(width/1600,0,0,this.canvas.height/900,0,0)
  const a=1-Math.exp(-dt*6)
  const overview=root||g.phase==='arrived'
  const z=overview?.701:1.235
  this.zoom+=(z-this.zoom)*a
  this.cx+=((overview?1120:clamp(p.x+(p.dir? -152:152),571,1669))-this.cx)*a
  this.cy+=((overview?509:clamp(p.y-230,465,548))-this.cy)*a
  const offset=(this.cx-1120)*.145
  box(c,0,0,1600,900,'#030b17')
  if(this.sky.complete&&this.sky.naturalWidth)c.drawImage(this.sky,-102-offset,-61,1804,1015)
  box(c,0,0,1600,900,overview?'#020c24a0':'#060d245c')
  if(overview){
   for(let x=0;x<=1600;x+=55)box(c,x,0,1,900,'#4bcddd12')
   for(let y=0;y<=900;y+=55)box(c,0,y,1600,1,'#4bcddd12')
  }
  c.save();c.translate(800,450);c.scale(this.zoom,this.zoom);c.translate(-this.cx,-this.cy)
  drawStation(c,t,Math.min(1.25,g.run/travel+extra),g.route,root)
  const hover=this.pointer&&root?this.pick(this.pointer,g):null
  this.focus=hover
  for(const n of nodes)if(n.id!=='space'||root)hardware(c,n,g,t,this.selected===n||hover===n)
  if(g.wire)path(c,socket(g.wire.from),socket(g.wire.to),tone(g.wire.by),t)
  if(this.selected&&this.pointer&&root)path(c,socket(this.selected),hover&&g.output(hover)?socket(hover):this.world(this.pointer),gold,t)
  if(g.sign)path(c,eye,socket(g.sign.node),tone(g.sign.owner),t)
  for(const flow of g.flows){
   if(Math.hypot(p.x-flow.x,p.y-flow.y)<65)continue
   this.actor(c,flow,t,flow.owner,true)
   box(c,flow.x-18,flow.y-6,36,3,tone(flow.owner))
  }
  const b=this.buff.getContext('2d')
  b.setTransform(2,0,0,2,0,0);b.clearRect(0,0,250,250)
  drawBoss(b,{x:125,y:125,dir:Math.atan2(p.y-eye.y,p.x-eye.x),phase:2,charge:g.sign?.4:0,rush:0,hit:0,mood:root?'adapt':'watch'},t)
  c.save()
  if(root)c.filter='hue-rotate(168deg)'
  c.drawImage(this.buff,eye.x-166,eye.y-166,332,332);c.restore()
  this.actor(c,p,t,g.street)
  if(g.sign){
   const q=socket(g.sign.node),x=q.x,y=q.y-43,color=gold
   glow(c,x,y,90,90,'#ffb73699')
   poly(c,[x,y-27,x+25,y,x,y+27,x-25,y],'#492010',color,3.2)
   poly(c,[x,y-14,x+12,y,x,y+14,x-12,y],color)
   arc(c,x,y,35,'#ffffff',3,-1.57,-1.57+(g.sign.end-g.t)/3.15*tau)
  }
  for(const n of nodes){
   if(n.kind==='key'||n.kind==='relay'&&n!==g.relay&&n!==g.sign?.node)continue
   const q=socket(n),act=hover===n||this.selected===n
   const prime=this.recommend?.includes(n.id)
   const show=root||n===g.relay||n.id==='tower'||n.kind==='echo'||n===g.sign?.node||near(p,n,172)||g.wire?.from===n
   if(!show)continue
   let text=g.cool[n.id]>g.t?n.name+' '+Math.ceil(g.cool[n.id]-g.t)+'s':n.name
   const locked=g.lock-g.t
   if(n.kind==='relay')text=locked>0?'锁定 '+locked.toFixed(1)+'s':n.name
   const marked=n===g.sign?.node
   if(marked)text=root?'印记暴露':'截获印记'
   const y=marked?q.y-114:n.kind==='tower'?n.y-223:n.kind==='relay'?n.y-174:n.kind==='gate'?n.y-146:n.y-114
   const color=act||prime||marked||n===g.relay||n.kind==='tower'?gold:n.kind==='echo'?violet:'#bceaf9'
   if(root||!near(p,n,64)||marked)label(c,n.x,y,text,color,root?23:16,!!(prime||act||marked))
   if(act||prime||root&&this.selected&&g.output(n)){
    arc(c,q.x,q.y,45+Math.sin(t*6)*3,color,2.5,t*3,t*3+4.8)
    arc(c,q.x,q.y,51,color+'66',1.6)
   }
  }
  if(!root&&g.sign){
   const q=socket(g.sign.node),f=clamp((g.t-g.sign.at)*3.2,0,1)
   cursor(c,eye.x+(q.x-eye.x)*f+20,eye.y+(q.y-eye.y)*f-30,red)
  }
  if(root&&!this.pointer)cursor(c,eye.x+30,eye.y+20,mint)
  const air=p.y<785&&p.y!==540
  const place=p.y-(root?124:110)
  const op=g.interact()
  if(g.held>0&&op)arc(c,p.x,p.y-36,57,mint,5,-1.57,-1.57+tau*clamp(g.held/op.time,0,1))
  if(!g.sign||Math.abs(g.sign.node.x-p.x)>100){
   const crowd=nodes.find(n=>Math.abs(n.x-p.x)<83&&Math.abs(p.y-n.y)<80)
   const shift=crowd&&root?(p.x<crowd.x?-68:68):0
   label(c,p.x+shift,place+(air?9:0),root?'AI':'你',tone(g.street),root?22:16,true)
  }
  for(const s of this.particles){
   s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=dt*135;s.life-=dt
   line(c,s.x,s.y,s.x+s.vx*.04,s.y+s.vy*.04,s.c,2.7)
  }
  this.particles=this.particles.filter(s=>s.life>0)
  c.restore()
  c.lineWidth=1;c.strokeStyle='#a0effd46';c.beginPath()
  if(this.motion)for(const [i,j,v] of this.rain){
   const x=((i*1800-t*90*v-offset)%1800+1800)%1800-100,y=(j*980+t*v*1100)%980-30
   c.moveTo(x,y);c.lineTo(x-v*2,y+v*21)
  }
  c.stroke()
  if(!root&&g.phase==='play'){
   const n=g.relay
   const q=this.screen(n)
   if(q.x<50||q.x>1550){
    const east=q.x>1550,x=east?1509:91
    label(c,x,clamp(q.y-94,230,668),east?n.name+'  ›':'‹  '+n.name,gold,22,false)
   }
  }
  if(g.switchDelay>0){
   const f=g.switchDelay/.96
   if(this.motion&&f>.68)box(c,0,0,1600,900,(root?'#5cffff':'#ff6c72')+Math.floor(190*(f-.68)*3).toString(16).padStart(2,'0'))
   if(f>.2){
    box(c,0,330,1600,183,'#030914df')
    txt(c,root?'你接管了城市':'身体已归还',800,404,54,root?mint:'#fff')
    txt(c,root?'零号正在使用你的身体':'零号已重获管理员席位',800,467,23,'#d5e6ef')
   }
  }
 }
}
