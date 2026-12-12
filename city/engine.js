// The simulation has exactly one body and one administrator. All actions,
// including those chosen by the planner, use the same authority checks.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const HOME='free', JAIL='archive'
export const goal=who=>who==='you'?HOME:JAIL
export const other=who=>who==='you'?'ai':'you'
export const whoName=w=>w==='you'?'你':'零号'
export const port=r=>r===HOME?'自由港':'归档塔'
export const platforms=[[70,2170,820],[70,620,540],[800,1440,540],[1620,2170,540]]
export const nodes=[
 ['west','西闸',620,820,'gate'],['east','东闸',1570,820,'gate'],
 ['e1','残影板',420,820,'echo'],['e2','残影板',1730,820,'echo'],
 ['p','压力板',1050,820,'plate'],['cam','监视器',1330,540,'camera'],
 ['r1','东道岔',1990,820,'relay'],['r2','西道岔',233,540,'relay'],
 ['fan','加速',500,540,'fast'],['coil','减速',1840,540,'slow'],
 ['tower','夺权塔',990,540,'tower'],['space','空格键',1120,965,'key']
].map(([id,name,x,y,kind])=>({id,name,x,y,kind,sensor:['plate','camera','echo','key'].includes(kind)}))
export const byId=Object.fromEntries(nodes.map(n=>[n.id,n]))
export const near=(p,n,r=83)=>!!n&&Math.abs(p.x-n.x)<r&&Math.abs(p.y-n.y)<70
export const sources=nodes.filter(n=>n.sensor)
export const kinds={gate:'封门',fast:'加速',slow:'减速',relay:'转轨',tower:'夺权'}
export const isDirect=n=>['gate','fast','slow'].includes(n?.kind)
export const travel=90
const sample=p=>({x:p.x,y:p.y,dir:p.dir,vx:p.vx,vy:p.vy,dash:p.dash,hit:0,ifr:0})
const distance=(p,n)=>Math.hypot(p.x-n.x,p.y-n.y)
export class City {
 constructor({on=()=>{},seed=Date.now(),planner=null,guided=false}={}){
  this.seed=seed>>>0;this.on=on;this.planner=planner;this.guided=guided
  this.t=0;this.run=0;this.epoch=0;this.phase='play';this.root='ai'
  this.route=JAIL;this.relay=byId.r1;this.lock=0;this.speed=1;this.boost=0
  this.cool={coil:0,fan:0};this.releaseAt=0;this.towerLock=0;this.gates={west:0,east:0};this.flows=[];this.history=[];this.plans=[]
  this.eye={x:780,y:349};this.body={x:156,y:820,dir:0,vx:0,vy:0,ifr:0,dash:0,hit:0,floor:true,cd:0}
  this.sign=null;this.wire=null;this.next=0;this.switchDelay=0;this.switchT=0;this.held=0
  this.trail=[];this.sampleAt=0;this.echo=null;this.replay=null;this.districts=[]
  this.stats={steals:0,towers:0,echoes:0,turns:0,orders:0,dashes:0,rerouted:0,models:0,free:0}
  this.emit('start','末班列车已离站')
 }
 get street(){return other(this.root)}
 get left(){return Math.max(0,travel-this.run)}
 get mine(){return this.root==='you'}
 get hub(){return this.relay}
 emit(type,text='',data={}){
  const e={type,text,t:+this.t.toFixed(3),...data}
  if(text)this.history.push(e)
  this.on(e,this)
 }
 output(n){return isDirect(n)||n===this.relay}
 change(who,reason){
  if(this.phase!=='play'||this.lock>this.t||this.route===goal(who))return false
  this.route=goal(who);this.lock=this.t+6
  const prev=this.relay;this.relay=prev===byId.r1?byId.r2:byId.r1
  this.stats.turns++
  if(this.wire?.to.kind==='relay')this.wire=null
  this.emit('flip',port(this.route)+'  ·  '+reason,{who,route:this.route,x:prev.x,y:prev.y-70})
  return true
 }
 transfer(reason){
  const out=this.street
  if(this.phase!=='play'||this.switchDelay>0)return false
  const data=this.trail.filter(v=>v.t>=this.t-2.5)
  this.replay=data.length?{data,owner:out,start:this.t,end:this.t+13}:null
  this.trail=[];this.sampleAt=this.t;this.echo=null;this.sign=null
  this.releaseAt=0;this.root=out;this.epoch++;this.held=0;this.switchT=this.t
  this.next=this.t+.05;this.switchDelay=.96
  this.body.dash=0;this.body.vx=0;this.body.cd=0
  this.emit(out==='you'?'steal':'lose',reason+'  ·  '+whoName(out)+'接管城市',{root:out,reason})
  return true
 }
 yieldSeat(who){
  if(this.root!==who||this.phase!=='play'||this.switchDelay>0||this.releaseAt||this.t-this.switchT<4.5)return false
  this.releaseAt=this.t+2.4
  this.emit('recall',whoName(who)+'主动让位，准备交接',{who})
  return true
 }
 interact(){
  const p=this.body
  if(this.sign&&near(p,this.sign.node,116))return {id:'steal',time:.2,name:'截获管理权'}
  if(this.t>=this.towerLock&&near(p,byId.tower,85))return {id:'tower',time:1.4,name:'接管城市'}
  if(near(p,this.relay,85)&&this.route!==goal(this.street)&&this.t>=this.lock)return {id:'lever',time:1.0,name:'转向'+port(goal(this.street))}
  return null
 }
 order(who,fromId,toId){
  const from=byId[fromId],to=byId[toId]
  if(this.phase!=='play'||this.switchDelay>0||who!==this.root||this.next>this.t||!to||!this.output(to))return false
  if(fromId!=null?!from?.sensor:!isDirect(to))return false
  if(!from&&this.cool[to.id]>this.t)return false
  const n=to
  this.stats.orders++
  this.next=this.t+3.8
  this.sign={node:n,owner:who,at:this.t,end:this.t+3.15}
  const receipt={x:n.x,y:n.y-62,who,to:n.id,from:fromId}
  if(from){
   this.wire={from,to,by:who,birth:this.t,end:this.t+12,inside:new Set(),ready:0}
   this.emit('wire',whoName(who)+'　'+from.name+' → '+to.name,receipt)
  }else{
   this.apply(to,who)
   this.emit('stamp',whoName(who)+'　'+(n.kind==='gate'?'封闭':'列车')+n.name,receipt)
  }
  return true
 }
 apply(n,who,src){
  if(n.kind==='relay'){
   if(!src)return false
   return this.change(who,src.kind==='echo'?'过去的'+whoName(who)+'改写了终点':src.name+'联动')
  }
  if(n.kind==='gate'){this.gates[n.id]=this.t+5.8;return true}
  if(n.kind!=='fast'&&n.kind!=='slow')return false
  if(this.cool[n.id]>this.t)return false
  this.cool[n.id]=this.t+10
  this.speed=n.kind==='fast'?1.85:.42;this.boost=this.t+6;return true
 }
 updateWire(){
  const w=this.wire
  if(!w)return
  if(w.end<=this.t){this.wire=null;return}
  const {from,to}=w
  // Identity is attached to the signal, not the creator of the wire.
  if(from.kind==='key')return
  const contacts=from.kind==='echo'?this.flows:[{...this.body,owner:this.street,key:'body'}]
  const inside=new Set()
  for(const v of contacts){
   if(from.kind==='camera'?Math.abs(v.x-from.x)>103:!near(v,from,69))continue
   if(to.kind==='relay'&&this.t<this.lock)continue
   inside.add(v.key)
   if(w.inside.has(v.key)||w.ready>this.t)continue
   if(!this.apply(to,v.owner,from))continue
   w.ready=this.t+2.35
   if(from.kind==='echo')this.stats.echoes++
   this.emit('echo',whoName(v.owner)+'的'+from.name+'触发'+to.name,{x:to.x,y:to.y-50,who:v.owner,from:from.id,to:to.id})
   if(!this.wire)return
  }
  w.inside=inside
 }
 sample(){
  if(this.t>=this.sampleAt){
   this.trail.push({...sample(this.body),t:this.t});this.sampleAt=this.t+.025
   while(this.trail.length>1&&this.trail[1].t<=this.t-2.5)this.trail.shift()
  }
  this.flows=[]
  if(this.replay&&this.t>=this.replay.end)this.replay=null
  if(this.replay){
   const {data,owner,start}=this.replay
   const index=Math.floor((this.t-start)%2.5/.025)
   // Keep the actual final 2.5 seconds, including a short first trip.
   const moment=start-2.5+index*.025
   let lo=0,hi=data.length-1
   while(lo<hi){const mid=(lo+hi+1)>>1;if(data[mid].t<=moment)lo=mid;else hi=mid-1}
   if(moment>=data[0].t-.03)this.flows.push({...data[lo],owner,key:'loop'})
  }
  const first=this.trail[0]
  if(first&&first.t<=this.t-2.46)this.flows.push({...first,owner:this.street,key:'live'})
 }
 move(dt,u){
  const p=this.body,x0=p.x,y0=p.y,oldFloor=p.floor
  p.cd=Math.max(0,p.cd-dt);p.dash=Math.max(0,p.dash-dt)
  if(u.x)p.dir=u.x<0?Math.PI:0
  if(u.dash&&p.cd<=0){
   p.cd=1.14
   if(this.wire?.from.kind==='key'&&this.wire.end>this.t){
    const w=this.wire
    const ok=this.apply(w.to,this.street,w.from)
    this.stats.rerouted++
    this.emit('reroute',whoName(this.street)+'的冲刺 → '+w.to.name+(ok?'':' · 设备未就绪'),
     {who:this.street,to:w.to.id,by:w.by,x:w.to.x,y:w.to.y-45,ok})
   }else{
    if(this.street==='you')this.stats.dashes++
    p.dash=.159;p.vy=Math.min(0,p.vy);this.emit('dash')
   }
  }
  if(u.down&&p.floor&&p.y===540){p.y+=6;p.floor=false;p.vy=110}
  if(u.jump&&p.floor&&!(u.use&&this.interact())){p.vy=-996;p.floor=false;this.emit('jump')}
  const brace=u.use&&p.floor&&this.interact()
  const target=brace?0:clamp(u.x||0,-1,1)*292
  p.vx=p.dash>0?Math.cos(p.dir)*1030:p.vx+(target-p.vx)*(1-Math.exp(-dt*(p.floor?24:15)))
  p.vy+=dt*(p.dash>0?420:1430)
  p.x=clamp(p.x+p.vx*dt,90,2150);p.y+=p.vy*dt;p.floor=false
  for(const id of ['west','east']){
   const x=byId[id].x
   if(this.gates[id]<=this.t||p.y<=603)continue
   if(x0<x&&p.x>x-31&&x0<=x+31)p.x=x-31
   else if(x0>=x&&p.x<x+31&&x0>=x-31)p.x=x+31
   if(Math.abs(p.x-x)<=31)p.vx=0
  }
  for(const [a,b,y] of platforms){
   if(p.x<a||p.x>b||p.vy<0||y0>y||p.y<y||(y===540&&u.down))continue
   p.y=y;p.vy=0;p.floor=true;break
  }
  if(!oldFloor&&p.floor)this.emit('land')
  const act=this.interact()
  if(!u.use||!act||!this.body.floor){this.held=0;return}
  if(this.pending!==act.id){this.pending=act.id;this.held=0}
  this.held+=dt
  if(this.held<act.time)return
  this.held=0
  if(act.id==='lever'){
   if(this.change(this.street,'手动扳道'))this.transfer('签发转轨令')
  }else if(act.id==='steal'){this.stats.steals++;this.transfer('截获印记')}
  else{this.towerLock=this.t+10;this.stats.towers++;this.transfer('登上夺权塔')}
 }
 step(dt,input={}){
  if(this.phase!=='play')return
  if(this.switchDelay>0){this.switchDelay=Math.max(0,this.switchDelay-dt);return}
  this.t+=dt
  if(this.t>=this.boost)this.speed=1
  if(this.sign&&this.t>=this.sign.end)this.sign=null
  this.run+=dt*this.speed
  if(this.route===HOME)this.stats.free+=dt
  if(this.districts.length<2&&this.run>=30*(this.districts.length+1)){
   const name=['千代电器街','夜行里'][this.districts.length]
   this.districts.push({name,route:this.route})
   this.relay=this.relay===byId.r1?byId.r2:byId.r1
   if(this.wire?.to.kind==='relay')this.wire.to=this.relay
   this.emit('district',name+(this.route===HOME?'的记忆已送出':'的记忆已封存')+'　·　换至'+this.relay.name,{route:this.route})
  }
  if(this.left<=0){
   this.phase='arrived';this.emit('arrival',port(this.route)+'  ·  列车通过分岔口',{route:this.route});return
  }
  if(this.releaseAt&&this.t>=this.releaseAt){this.transfer('主动让位');return}
  const epoch=this.epoch
  const a=this.planner?.act(this,dt)||{}
  if(this.mine){
   const eye=this.eye
   const tx=input.tx??(eye.x+(input.x||0)*dt*610)
   const ty=input.ty??(eye.y+(input.y||0)*dt*610)
   const k=input.tx==null?1:1-Math.exp(-dt*8)
   eye.x=clamp(eye.x+(tx-eye.x)*k,90,2150)
   eye.y=clamp(eye.y+(ty-eye.y)*k,142,842)
  }else{
   const n=a.focus||this.sign?.node||this.body,eye=this.eye
   eye.x+=clamp(n.x+180-eye.x,-305*dt,305*dt)
   eye.x=clamp(eye.x,125,2070);eye.y+=(355+Math.sin(this.t*.8)*42-eye.y)*dt*4
  }
  this.move(dt,this.mine?a:input)
  if(epoch!==this.epoch)return
  this.sample()
  this.updateWire()
 }
}
