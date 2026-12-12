// Input-only local simulation. Both controllers expand on lock and take the
// first offered perk. The independent variable is their movement policy.
import assert from 'node:assert/strict'
import {Duel,X,Y} from '../src/game.js'
import {localPlan,seeded} from '../src/rules.js'

const dt=1/120
const seeds=Array.from({length:40},(_,i)=>i+1)
const paths={
  rim:g=>[Math.sign(Math.cos(g.t)),g.p.y<574?1:0],
  mixed:g=>{
    // Move between the center and edges, occasionally pause near a waypoint.
    const x=X+505*Math.cos(.61*g.t)
    const y=Y+246*Math.sin(.79*g.t)
    return Math.hypot(x-g.p.x,y-g.p.y)<40?[0,0]:[x-g.p.x,y-g.p.y]
  }
}

function trial(seed,path){
  const actions=new Map()
  const g=new Duel({seed,difficulty:0,on:(kind,_,duel)=>{
    if((kind==='burst'||kind==='charge')&&duel.rule&&!actions.has(duel.rec.n)){
      actions.set(duel.rec.n,kind)
    }
  }})
  for(let tick=0;tick<300/dt;tick++){
    if(g.mode==='victory'||g.mode==='defeat')break
    if(g.mode==='upgrade')g.selectPerk(0)
    if(g.canEdit&&g.locked){g.toggleEdit();g.edit(0)}
    g.step(dt,...path(g))
  }

  // Replay the same random stream up to each decision. For a detected tell,
  // remove just that recognition and recompute the immediate recommendation.
  // This counterfactual is not a prediction of the rest of the fight.
  const decisions=[]
  const reads=[]
  for(const rec of g.history){
    const mind=rec.input.mind
    if(mind){
      const prior=g.history.find(h=>h.n===mind.prior)
      assert.ok(prior?.locked&&prior.edit===0&&prior.counters>0&&!prior.input.first)
      assert.ok(rec.n>prior.n&&rec.n-prior.n<=4)
      assert.equal(prior.plan.trigger,mind.trap)
      assert.notEqual(rec.plan.trigger,mind.trap)
      assert.notEqual(rec.plan.tactic,prior.plan.tactic)
      const rng=seeded(seed)
      for(const earlier of decisions)assert.deepEqual(localPlan(earlier.input,rng),earlier.plan)
      const without=localPlan({...rec.input,mind:null},rng)
      reads.push({seed,at:+rec.t.toFixed(2),n:rec.n,prior:prior.n,trap:mind.trap,
        before:mind.before,now:mind.now,without,actual:rec.plan,firstAction:actions.get(rec.n)??'interrupted'})
    }
    decisions.push(rec)
  }
  assert.equal(g.score.models,0)
  assert.equal(g.score.reads,reads.length)
  return {seed,mode:g.mode,readCount:reads.length,reads,clauses:g.history.length}
}

function sample(path){
  const runs=seeds.map(s=>trial(s,path))
  const reads=runs.flatMap(run=>run.reads)
  const changed=reads.filter(r=>r.actual.trigger!==r.without.trigger||r.actual.tactic!==r.without.tactic)
  return {
    runs:runs.length,
    issued:runs.reduce((n,r)=>n+r.clauses,0),
    runsWithRead:runs.filter(r=>r.readCount>0).length,
    runsWithWallRead:runs.filter(r=>r.reads.some(v=>v.trap==='edge')).length,
    reads:reads.length,
    changedTriggerOrTactic:changed.length,
    volleyBeforeCharge:reads.filter(r=>r.firstAction==='burst').length,
    interrupted:reads.filter(r=>r.firstAction==='interrupted').length,
    firstExample:changed.find(v=>v.trap==='edge')??changed[0]??reads[0]??null,
    ...(process.argv.includes('--details')?{details:runs}:{})
  }
}
const rim=sample(paths.rim)
const mixed=sample(paths.mixed)
console.log(JSON.stringify({difficulty:'漫游',firstSeed:1,lastSeed:40,model:false,rim,mixed},null,2))
assert.ok(rim.runsWithWallRead>mixed.runsWithWallRead)
assert.ok(rim.changedTriggerOrTactic>0&&rim.volleyBeforeCharge>0)
