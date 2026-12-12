import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel} from '../src/game.js'
import {readIntent} from '../src/mind.js'
import {availableTactics, localPlan, planKeys, seeded, shortlist} from '../src/rules.js'

const wall = Object.freeze({edge:.87, still:.07, trace:.76, core:0, bar:0, dash:1})
const prior = Object.freeze({
  n:2, plan:{trigger:'edge',tactic:'fan',effect:'slow'},
  input:{stats:wall,first:false}, edit:0, locked:true, counters:1
})
const unrelated = {...prior,n:3,plan:{...prior.plan,trigger:'core'},counters:0}

test('a repeated tell is evidence only after a successful locked expansion',()=>{
  for (const changes of [
    {counters:0}, {locked:false}, {edit:1}, {edit:2}, {edit:undefined},
    {input:{stats:wall,first:true}}, {input:{stats:{...wall,edge:.19},first:false}}
  ]) {
    assert.equal(readIntent([{...prior,...changes}],wall,null),null)
  }
  assert.equal(readIntent([prior],{...wall,edge:.13},null),null)
  assert.equal(readIntent([],wall,null),null)
  const result=readIntent([prior,unrelated],wall,'core')
  assert.equal(result.trap,'edge')
  assert.equal(result.prior,2)
  assert.equal(result.lostTactic,'fan')
  assert.equal(result.now,wall.edge)
  assert.match(result.note,/#2 .*87%/)
  assert.ok(result.line.includes('贴边'))
})

test('the same successful trap cannot sustain a permanent penalty',()=>{
  const reaction=readIntent([prior],wall,'edge')
  assert.ok(reaction.immediate)
  const observed={...unrelated,input:{...unrelated.input,mind:reaction}}
  assert.equal(readIntent([prior,observed],wall,null),null)
  assert.equal(readIntent([prior,{...prior,n:3,counters:0}],wall,null),null)
  assert.ok(readIntent([prior,unrelated,unrelated,unrelated],wall,null))
  assert.equal(readIntent([prior,unrelated,unrelated,unrelated,unrelated],wall,null),null)
  assert.equal(readIntent([prior,observed,{...prior,n:4}],wall,null).prior,4)
})

test('recognition changes actual local decisions and the allowed model vocabulary',()=>{
  const base={stats:wall,phase:2,first:false,memory:{edge:-2},previous:'core'}
  assert.equal(shortlist(base)[0],'edge')
  assert.equal(localPlan(base,()=>.5).tactic,'fan')
  assert.deepEqual(availableTactics(base),planKeys)
  const state={...base,mind:readIntent([prior,unrelated],wall,base.previous)}
  assert.ok(!shortlist(state).includes('edge'))
  assert.deepEqual(availableTactics(state),['nova','track'])
  const rng=seeded(24)
  for(let repeat=0;repeat<50;repeat++){
    const p=localPlan(state,rng)
    assert.notEqual(p.trigger,'edge')
    assert.notEqual(p.tactic,'fan')
  }
  assert.deepEqual(shortlist({...state,first:true}),['bar'])
  assert.deepEqual(availableTactics({...state,first:true}),planKeys)
})

test('counts and time fractions use separate evidence thresholds',()=>{
  const examples={edge:.60,still:.58,core:.61,trace:.97,bar:2,dash:2}
  for(const [trigger,amount] of Object.entries(examples)){
    const stats={...wall,[trigger]:amount}
    const incident={...prior,plan:{...prior.plan,trigger},input:{stats,first:false}}
    const mind=readIntent([incident],stats,null)
    assert.equal(mind.trap,trigger)
    assert.equal(mind.before,amount)
    assert.equal(readIntent([incident],{...stats,[trigger]:amount/2},null),null)
  }
})

test('wall riding provokes a real volley before the next committed charge',()=>{
  const actions=[]
  const g=new Duel({seed:1,difficulty:0,on:(event,_,duel)=>{
    if(duel.rule&&duel.rec.input.mind&&['burst','charge'].includes(event))actions.push(event)
  }})
  for(let tick=0;tick<120*90&&!actions.includes('charge');tick++){
    if(g.mode==='upgrade')g.selectPerk(0)
    if(g.locked&&g.canEdit){g.toggleEdit();g.edit(0)}
    g.step(1/120,Math.sign(Math.cos(g.t)),g.p.y<574?1:0)
  }
  const rec=g.history.find(r=>r.input.mind)
  assert.ok(rec)
  assert.equal(rec.input.mind.trap,'edge')
  const original=g.history.find(r=>r.n===rec.input.mind.prior)
  assert.equal(original.plan.trigger,'edge')
  assert.ok(original.locked&&original.edit===0&&original.counters>0)
  assert.ok(rec.events.includes(rec.input.mind.note))
  assert.notEqual(rec.plan.trigger,original.plan.trigger)
  assert.notEqual(rec.plan.tactic,original.plan.tactic)
  assert.equal(actions[0],'burst')
  assert.equal(actions.at(-1),'charge')
})
