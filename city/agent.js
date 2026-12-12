import {byId,near} from './engine.js'
import {followUps} from './brain.js'
export const verb={release:'主动让位',gate:'封路',slow:'减速',fast:'提速',link:'授权残影',bait:'诱导换位',relay:'抢道岔',decoy:'佯攻',plate:'借踏板',steal:'截印'}
const range=(p,n)=>Math.abs(p.x-n.x)+Math.abs(p.y-n.y)*.75
const toSign=(g)=>g.sign&&g.sign.end>g.t+range(g.body,g.sign.node)/355+.18?g.sign.node:null
export function imprint(g,who){
 if(g.replay?.owner!==who||g.replay.end<g.t+.25)return null
 return [byId.e1,byId.e2].find(n=>g.replay.data.some(p=>near(p,n,62)))||null
}
function blocking(g,target){
 const p=g.body
 return [byId.west,byId.east].find(n=>g.gates[n.id]>g.t&&Math.abs(p.x-n.x)<144&&(p.x-n.x)*(target.x-n.x)<0)
}
// Closed-loop locomotion. The player and full simulation tests have no
// privileged teleport or remote lever. The controller emits ordinary input.
export function approach(g,target,rush=true){
 const p=g.body,dx=target.x-p.x,dir=Math.sign(dx)
 const climb=target.y===540
 const wall=blocking(g,target)
 const jump=p.floor&&p.y>700&&(wall||climb&&Math.abs(dx)<224)
 const down=p.floor&&p.y===540&&!climb&&!wall&&Math.abs(dx)<180&&
   ![620,1570].some(x=>Math.abs(x-p.x)<64&&(target.x-x)*(p.x-x)<0)
 const x=Math.abs(dx)<34||Math.abs(dx)<68&&Math.sign(p.vx)===dir&&Math.abs(p.vx)>325?0:dir
 const dash=rush&&Math.abs(dx)>407&&!wall&&p.floor&&!jump&&p.cd<=0
 return {x,jump,down,dash,use:near(p,target,75)}
}
const nearestDoor=g=>g.body.x<1035?byId.west:byId.east
const role=g=>g.mine?'street':'root'
const sceneKey=g=>[g.epoch,g.route,g.relay.id].join('/')
export class Conductor {
 constructor(brain=null){
  this.brain=brain;this.epoch=-1;this.look=0;this.due=0;this.objective=null
  this.lost={};this.turn=0;this.readDash=0
 }
 weigh(g){
  const p=g.body,win=g.route==='archive',sig=toSign(g),memory=imprint(g,'ai')
  const choices=[]
  const offer=(k,v,n)=>{if(n&&v>0)choices.push({k,v,n})}
  if(!g.mine){
   const gate=[byId.west,byId.east].filter(n=>(p.x-n.x)*(g.relay.x-n.x)<0&&g.gates[n.id]<=g.t).sort((a,b)=>range(a,p)-range(b,p))[0]||nearestDoor(g)
   const aligned=(p.x-gate.x)*(g.relay.x-gate.x)<0
   const risk=!!this.lost[gate.id]
   if(memory&&!win)offer('link',g.lock>g.t+1?4:12,memory)
   if(g.gates[gate.id]<g.t&&aligned)offer('gate',(win?8.4:3)+(Math.abs(p.vx)>40?1:0)-(risk?2:0)-(p.y<630?1.4:0),gate)
   if(!win)offer('bait',memory?3:8.4,gate)
   const k=win?'fast':'slow',node=win?byId.fan:byId.coil
   if(g.cool[node.id]<=g.t)offer(k,(win?6.4:5.8)+(g.left<16?3:0)+(risk?1.7:0),node)
   if(!choices.length)offer('gate',4,gate)
  }else{
   const w=g.wire
   if(w?.to===g.relay&&!win&&w.from.kind!=='key'){
    if(w.from.kind!=='echo'||w.end>g.t+3)offer('plate',9.5-range(p,w.from)/500,w.from)
   }
   if(!win)offer('relay',8+(g.left<16?4:0)-Math.min(range(p,g.relay)/460,3),g.relay)
   if(sig)offer('steal',win?8.4:g.left>9&&range(p,g.relay)>750?5:2,sig)
   if(win||(!sig&&g.lock>g.t+3))offer('decoy',win?4.9:3.2,win?byId.tower:g.relay)
  }
  return choices.sort((a,b)=>b.v-a.v)
 }
 observe(g,c){
  return {role:role(g),seconds:Math.round(g.left),distance:Math.round(range(g.body,g.relay)),route:g.route,
   steals:g.stats.steals,echoes:g.stats.echoes,wire:g.wire?g.wire.from.kind+':'+g.wire.to.kind:'none',choices:c.map(a=>a.k)}
 }
 predict(g,choices){
  if(!this.brain?.ready||this.busy||this.waitUntil>g.t||!choices.length)return
  if(choices.length===1&&!['relay','steal','bait'].includes(choices[0].k))return
  const input=this.observe(g,choices),key=sceneKey(g),at=g.t
  this.busy=true;this.waitUntil=g.t+1.75
  this.brain.plan(input).then(r=>{
   if(!r||key!==sceneKey(g)||g.phase!=='play'||g.t-at>5||!input.choices.includes(r.first)||!followUps(input.role,r.first,input.route).includes(r.second))return
   this.proposal={...r,key,at,input}
  }).catch(()=>{}).finally(()=>{this.busy=false})
 }
 choose(g,choices){
  const best=choices[0],reply=this.proposal
  let move=best,source='本地规划',second=null,ms=0,decision=null
  if(this.follow&&this.follow.until>=g.t){
   const next=choices.find(v=>v.k===this.follow.k&&best.v-v.v<3.5)
   if(next){move=next;source=this.follow.source+' · 续步'}
  }
  if(!source.includes('续步')&&reply&&reply.key===sceneKey(g)&&g.t-reply.at<5.7){
   const hit=choices.find(v=>v.k===reply.first&&best.v-v.v<3.8)
   if(hit){move=hit;source=reply.input.choices.length>1?'Qwen':'本地执行';ms=reply.ms;second=reply.second;decision=reply.input;if(source==='Qwen')g.stats.models++}
  }
  this.proposal=null
  this.follow=second?{k:second,until:g.t+9,source:'Qwen'}:source.includes('续步')?null:this.follow
  this.turn++
  const reason=move.k==='link'?'检测到我在踏板上留下的足迹':move.k==='gate'?'封锁通向道岔的直线':move.k==='bait'?'需要身体取回道岔':move.k==='decoy'?'等待转轨窗口，诱导管理员签发':move.k==='steal'?'对方签发时暴露了管理权':move.k==='relay'?'当前终点不符，夺回道岔':move.k==='plate'?'已有通向道岔的授权线':this.lost[nearestDoor(g).id]?'上次封路被截印，避开原处':g.route==='archive'?'缩短对手的翻盘时间':'为重夺控制争取时间'
  g.plans.push({t:+g.t.toFixed(2),role:role(g),move:move.k,target:move.n.id,second,source,ms,reason,input:decision||this.observe(g,choices)})
  this.objective=move
  return move
 }
 act(g){
  const p=g.body
  if(this.epoch!==g.epoch){
   if(this.lastIssued&&g.mine&&g.history.at(-1)?.reason==='截获印记')this.lost[this.lastIssued]=true
   this.epoch=g.epoch;this.objective=null;this.proposal=null;this.waitUntil=0
   this.due=g.t+(g.epoch===0?1.05:g.mine?1.23:1.65);this.look=g.t
  }
  if(g.t>=this.look){
   this.look=g.t+.28
   const ranked=this.weigh(g)
   if(!(g.guided&&g.stats.orders===0&&g.epoch===0))this.predict(g,ranked.filter(a=>ranked[0].v-a.v<3.8))
  }
  if(!g.mine){
   if(g.route==='free'&&g.t-g.switchT>=(g.left>15?7:4.55)&&!g.releaseAt&&(!imprint(g,'ai')||g.t-g.switchT>11)){
    if(g.yieldSeat('ai'))g.plans.push({role:'root',t:+g.t.toFixed(2),move:'release',source:'本地规划',reason:'让出席位，回到地面手动扳道'})
   }
   if(g.t>=this.due&&g.next<=g.t&&!g.releaseAt){
    const intro=g.epoch===0&&g.stats.orders===0&&g.guided
    const c=this.choose(g,intro?[{k:'gate',n:byId.west,v:9}]:this.weigh(g))
    const n=c.k==='link'?g.relay:c.n
    const keyTrap=!intro&&c.k==='gate'&&g.stats.dashes>this.readDash&&g.stats.dashes>=2
    const routed=c.k==='gate'&&!intro&&p.x<1140&&c.n.id==='east'&&g.relay===byId.r1
    const source=keyTrap?'space':c.k==='link'?c.n.id:routed?'cam':null
    if(g.order('ai',source,n.id)){
     if(keyTrap){
      this.readDash=g.stats.dashes
      g.plans.at(-1).reason='观察到你已冲刺 '+g.stats.dashes+' 次，改接你的空格键'
      g.plans.at(-1).sourceNode='space'
     }
     this.lastIssued=n.id;this.due=g.t+4.45
    }else this.due=g.t+.4
   }
   return {focus:this.objective?.n}
  }
  if(g.t<this.due&&!this.objective)return {}
  const stale=this.objective?.k==='steal'&&g.sign?.node!==this.objective.n||
   this.objective?.k==='plate'&&!g.wire||this.objective?.k==='relay'&&g.relay!==this.objective.n
  if(g.t>=this.due||stale||this.objective?.k==='decoy'&&g.route==='free'&&g.lock<=g.t){
   const c=this.choose(g,this.weigh(g))
   this.due=g.t+(c.k==='steal'?2.5:1.85)
  }
  const c=this.objective
  if(!c)return {}
  if(c.k==='decoy'){
   const aim=g.t-g.switchT<5?{x:p.x>1160?850:1420,y:820}:byId.tower
   const u=approach(g,aim,false)
   u.use=aim===byId.tower&&g.t-g.switchT>6&&u.use
   return u
  }
  const u=approach(g,c.n,g.left<22||g.t-g.switchT>4)
  if(g.wire?.from.kind==='key'){
   if(g.wire.to===g.relay&&g.route==='free'&&g.lock<=g.t)u.dash=true
   else if(g.stats.rerouted>0)u.dash=false
  }
  u.use=u.use&&g.interact()?.id===(c.k==='relay'?'lever':c.k==='steal'?'steal':'none')
  return u
 }
}
