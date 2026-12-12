// Local planning assessment. Vary the simulated player's reaction time
// without modifying the clock, agent, locks, ownership or train.
import {City,byId} from '../engine.js'
import {Conductor,approach,imprint} from '../agent.js'
import assert from 'node:assert/strict'
const dt=1/120
function match(wait,policy){
 const g=new City({guided:true,planner:new Conductor()})
 const roleBreaks=[]
 let epoch=0
 for(let tick=0;tick<210*120&&g.phase==='play';tick++){
  if(epoch!==g.epoch){epoch=g.epoch;roleBreaks.push(+g.t.toFixed(2))}
  const canAct=!epoch||g.t-g.switchT>=wait
  let input={}
  if(g.mine&&canAct){
   if(policy!=='idle'&&g.next<=g.t){
    const past=imprint(g,'you')
    if(g.route==='archive'){
     if(past)g.order('you',past.id,g.relay.id)
     else g.yieldSeat('you')
    }else if(policy!=='echo'&&g.cool.fan<=g.t)g.order('you',null,'fan')
    else if(policy==='rewire'&&g.wire?.from.id!=='space')g.order('you','space',g.relay===byId.r2?'west':'east')
   }
  }else if(!g.mine&&canAct&&g.route==='archive'){
   const intro=policy!=='idle'&&!epoch
   input=approach(g,intro?byId.west:g.relay,!intro)
   input.use=input.use&&g.interact()?.id===(intro?'steal':'lever')
  }
  g.step(dt,input)
 }
 assert.equal(g.phase,'arrived')
 assert.equal(g.districts.length,2)
 return {wait,policy,route:g.route,turns:g.stats.turns,swaps:g.epoch,echoes:g.stats.echoes,keys:g.stats.rerouted,
  seconds:+g.t.toFixed(3),longestSeat:+Math.max(...roleBreaks.map((t,i)=>t-(roleBreaks[i-1]||0)),g.t-(roleBreaks.at(-1)||0)).toFixed(2)}
}
const batches=['idle','echo','express','rewire'].map(policy=>{
 const runs=Array.from({length:12},(_,i)=>match(i*.25,policy))
 return {policy,wins:runs.filter(r=>r.route==='free').length,longestSeat:Math.max(...runs.map(x=>x.longestSeat)),runs}
})
console.log(JSON.stringify(batches,null,2))
