import test from 'node:test'
import assert from 'node:assert/strict'
import {Duel} from '../src/game.js'
import {compileLink,events,inputsFor,Link,outputs} from '../src/links.js'
import {drive} from '../tools/pilot.mjs'

const dodge={event:'dodge',effect:'surge'}
const dt=1/60
function until(g,done,move=()=>drive(g,dt),seconds=90){
  for(let i=0;i<seconds/dt;i++){
    if(done())return
    move()
  }
  assert.fail('Unreached state in phase '+g.phase+' at '+g.t+' ('+g.mode+')')
}
function enter(phase,plan,on){
  const g=new Duel({difficulty:0,seed:1,on})
  g.phase=phase
  g.openPhase()
  assert.equal(g.configureLink(plan),true)
  return g
}

test('each phase accepts only its own event/effect matrix and assigns fixed payouts',()=>{
  const windows={dodge:3.5,perfect:7,freeze:11,paradox:9}
  const allowed=[[],[],['dodge','perfect','freeze'],['dodge','perfect','paradox']]
  assert.deepEqual(Object.keys(events),Object.keys(windows))
  assert.deepEqual(Object.keys(outputs),['surge','mend','seal'])
  for(const phase of [1,2,3]){
    assert.deepEqual(inputsFor(phase),allowed[phase])
    for(const [event,seconds] of Object.entries(windows))for(const effect of Object.keys(outputs)){
      if(!allowed[phase].includes(event)){
        assert.throws(()=>compileLink({event,effect},phase),/Invalid link/)
        continue
      }
      const r=compileLink({event,effect},phase)
      const scale=event==='dodge'?1:2
      assert.deepEqual([r.event,r.effect,r.seconds],[event,effect,seconds])
      assert.deepEqual([r.damage,r.health,r.stun],[
        effect==='surge'?22*scale:0,effect==='mend'?scale:0,effect==='seal'?scale+1:0])
      assert.ok(Object.isFrozen(r)&&Object.isFrozen(events[event]))
      assert.ok(r.text.includes(r.reward)&&r.text.includes(String(seconds)))
    }
  }
})

test('invalid phases, unknown names, extra fields and implicit conversions are rejected',()=>{
  for(const phase of [null,undefined,0,2.1,4,NaN,'2',[3],{}]){
    assert.deepEqual(inputsFor(phase),[])
    assert.throws(()=>compileLink(dodge,phase),/Invalid link/)
  }
  const bad=[null,undefined,0,true,'dodge',[],{},Object.create(dodge),{effect:'mend'},{event:'perfect'},
    {...dodge,seconds:6},{...dodge,[Symbol()]:true},Object.defineProperty({...dodge},'extra',{value:1}),
    {get event(){throw Error('getter executed')},effect:'seal'}]
  for(const value of [0,true,null,undefined,'unknown','toString','constructor','__proto__',['dodge'],['surge'],{}]){
    bad.push({...dodge,event:value},{...dodge,effect:value})
  }
  for(const plan of bad)assert.throws(()=>new Link(plan,2),/Invalid link/)
})

test('marks refresh only on matching events and expire after the inclusive end of the window',()=>{
  for(const event of Object.keys(events)){
    const link=new Link({event,effect:'seal'},event==='paradox'?3:2)
    assert.equal(link.ready(-1),false)
    assert.equal(link.consume({n:1},0),null)
    assert.ok(link.mark(event,0))
    assert.ok(link.mark(event,2))
    for(const t of [1,-1,Infinity,NaN,'3',null]){
      assert.equal(link.mark(event,t),false)
      assert.equal(link.ready(t),false)
    }
    assert.equal(link.mark('wrong',3),false)
    assert.equal(link.at,2)
    const end=2+events[event].seconds
    assert.ok(link.ready(2)&&link.ready(end))
    assert.equal(link.ready(end+.001),false)
    assert.equal(link.consume({n:1},end+.001),null)
    assert.ok(link.mark(event,end+1))
    assert.equal(link.consume({n:1},end+1+events[event].seconds),link.rule)
  }
})

test('a mark pays once, and each patch pays at most once even after rearming or changing clauses',()=>{
  const link=new Link(dodge,2)
  link.mark('dodge',1)
  for(const rec of [undefined,null,{},...['1',0,-1,1.5,Infinity,NaN].map(n=>({n}))]){
    assert.equal(link.consume(rec,1),null)
  }
  const rec={n:2}
  assert.equal(link.consume(rec,2),link.rule)
  assert.deepEqual(rec.link,{...dodge,at:1,hit:2,text:link.rule.text})
  assert.equal(link.consume({n:3},2),null)
  link.mark('dodge',3)
  for(const old of [rec,{n:2},{n:1}])assert.equal(link.consume(old,3),null)
  assert.equal(link.consume({n:3},3),link.rule)
  const replacement=new Link({...dodge,effect:'mend'},2)
  replacement.mark('dodge',4)
  assert.equal(replacement.consume(rec,4),null)
  assert.equal(replacement.consume({n:4},4),replacement.rule)
})

test('a locked dash and a reflected hit pay real damage, healing or stun relative to an unarmed duel',()=>{
  function play(plan){
    const signals=[]
    const g=enter(2,plan,e=>{if(['markLink','reflect','chain'].includes(e))signals.push(e)})
    until(g,()=>g.locked,()=>g.step(dt),12)
    g.toggleEdit()
    assert.ok(g.edit(0))
    g.dash(1,0)
    until(g,()=>g.score.counters>0,()=>g.step(dt),4)
    assert.deepEqual(signals,plan.event==='dodge'?['markLink','reflect','chain']:['reflect'])
    return g
  }
  const base=play({event:'freeze',effect:'surge'})
  assert.ok(base.p.hp<base.p.max)
  assert.equal(base.score.chains,0)
  for(const [effect,damage,heal,stun] of [['surge',22,0,0],['mend',0,1,0],['seal',0,0,2]]){
    const g=play({event:'dodge',effect})
    assert.equal(g.t,base.t)
    assert.deepEqual([g.b.hp,g.p.hp,g.b.stun],[base.b.hp-damage,base.p.hp+heal,base.b.stun+stun])
    assert.equal(g.score.chains,1)
    assert.equal(g.rec.link.effect,effect)
    assert.equal(g.rec.link.hit,g.t)
    assert.equal(g.link.ready(g.t),false)
    g.markLink('dodge')
    g.recoil('burn',g.rec)
    assert.equal(g.score.counters,2)
    assert.equal(g.score.chains,1)
  }
})

test('only actual perfect dodges, token pickups and echo collisions arm their clauses',()=>{
  const perfect=enter(2,{event:'perfect',effect:'mend'})
  perfect.dash(1,0)
  assert.equal(perfect.link.ready(perfect.t),false)
  perfect.hurt()
  assert.ok(perfect.link.ready(perfect.t))
  perfect.issue()
  perfect.recoil('slow',perfect.rec)
  assert.equal(perfect.p.hp,perfect.p.max)
  assert.equal(perfect.score.chains,1)
  const freeze=enter(2,{event:'freeze',effect:'seal'})
  until(freeze,()=>freeze.pauseToken,()=>freeze.step(dt),4)
  assert.equal(freeze.link.ready(freeze.t),false)
  until(freeze,()=>freeze.frozen>0,()=>freeze.step(dt,freeze.pauseToken.x-freeze.p.x,freeze.pauseToken.y-freeze.p.y),5)
  assert.ok(freeze.link.ready(freeze.t))
  const echo=enter(3,{event:'paradox',effect:'surge'})
  until(echo,()=>echo.echo,()=>echo.step(dt),4)
  assert.equal(echo.link.ready(echo.t),false)
  Object.assign(echo.b,{x:echo.echo.x,y:echo.echo.y})
  echo.step(dt)
  assert.ok(echo.echoCD>0&&echo.link.ready(echo.t))
  assert.equal(echo.score.chains,0)
})

test('invalid or unchanged edits preserve a mark, actual changes clear it, and editing pauses timers',()=>{
  const g=enter(2,dodge)
  g.issue()
  g.markLink('dodge')
  const original=g.link
  assert.equal(g.configureLink({...dodge,damage:200}),false)
  assert.equal(g.configureLink(null),false)
  assert.equal(g.configureLink(dodge),true)
  g.toggleEdit()
  assert.equal(g.configureLink({...dodge,effect:'seal'}),false)
  g.step(5)
  assert.equal(g.t,0)
  assert.equal(g.link,original)
  assert.ok(g.link.ready(g.t))
  g.toggleEdit()
  for(const plan of [{...dodge,effect:'seal'},{event:'freeze',effect:'seal'}]){
    g.markLink('dodge')
    assert.ok(g.link.ready(g.t))
    assert.ok(g.configureLink(plan))
    assert.equal(g.link.ready(g.t),false)
  }
})

test('all three shatter transitions stop the duel clock and hand off exactly once',()=>{
  const events=[]
  const g=new Duel({difficulty:0,seed:1,on:e=>{if(['phase','shatter','upgrade','win'].includes(e))events.push(e)}})
  assert.equal(g.configureLink(dodge),false)
  for(let phase=1;phase<=3;phase++){
    assert.equal(g.phase,phase)
    assert.equal(g.stageTime,0)
    if(phase===2){
      assert.equal(g.link.rule.event,'dodge')
      assert.ok(g.configureLink({event:'freeze',effect:'seal'}))
    }
    if(phase===3){
      assert.deepEqual([g.link.rule.event,g.link.rule.effect],['paradox','seal'])
      assert.equal(g.link.ready(g.t),false)
    }
    until(g,()=>g.mode==='transition')
    const state=()=>[g.t,g.stageTime,g.b.hp,g.p.hp,g.p.x,g.p.y,g.history.length,g.link?.at]
    const snapshot=state()
    assert.equal(g.cinematic,0)
    assert.equal(g.locked,false)
    assert.equal(g.configureLink(dodge),false)
    g.step(.5,1,1)
    assert.ok(g.cinematic>0&&g.cinematic<1)
    assert.equal(g.mode,'transition')
    assert.deepEqual(state(),snapshot)
    g.step(.46,1,1)
    assert.equal(g.mode,phase===3?'victory':'upgrade')
    assert.equal(g.cinematic,1)
    g.step(2,1,1)
    assert.deepEqual(state(),snapshot)
    if(phase<3)drive(g,dt)
  }
  assert.deepEqual(events,['phase','shatter','upgrade','phase','shatter','upgrade','phase','shatter','win'])
})
