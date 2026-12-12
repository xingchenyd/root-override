import test from 'node:test'
import assert from 'node:assert/strict'
import { City, byId, near, HOME, JAIL } from '../engine.js'
import { Conductor, approach, imprint } from '../agent.js'
import { validInput, followUps } from '../brain.js'

// Only steer the body, hold the interaction key, and submit ordinary orders.
// Deadlines use real steps as the simulation clock freezes during a takeover.
const rate = 120
const dt = 1 / rate
const idle = () => ({})
function until(g, done, control = idle, seconds = 12) {
  for (let i = 0; i < Math.ceil(seconds * rate); ++i) {
    if (done()) return
    g.step(dt, control())
  }
  assert.ok(done(), JSON.stringify({t:g.t, root:g.root, phase:g.phase, x:g.body.x,
    y:g.body.y, event:g.history.at(-1)}))
}
const walk = (g, node, use = true) => () => {
  const actions = approach(g,node)
  if (!use) actions.use = false
  return actions
}
const wait = (g, duration) => {
  const end = g.t + duration
  until(g, () => g.t >= end, idle, duration + 2)
}
const ready = g => until(g, () => !g.switchDelay && g.t >= g.next)

test('a grounded contact and sustained input are required to intercept a live seal', () => {
  const g = new City()
  assert.ok(g.order('ai',null,'west'))
  assert.equal(g.interact(),null)
  until(g, () => g.interact()?.id === 'steal', walk(g,byId.west,false))
  for (let i = 0; i < 13; i++) g.step(dt,{use:true})
  assert.ok(g.held > 0 && !g.mine)
  g.step(dt)
  assert.equal(g.held,0)
  until(g, () => g.mine, walk(g,byId.west))
  assert.equal(g.street,'ai')
  assert.equal(g.epoch,1)
  assert.equal(g.stats.steals,1)
  assert.equal(g.sign,null)
  assert.ok(g.gates.west > g.t)
  const {t,run} = g
  assert.equal(g.order('you',null,'east'),false)
  until(g, () => !g.switchDelay, () => ({x:1, use:true}))
  assert.deepEqual([g.t,g.run],[t,run])
  assert.equal(g.order('you',null,'east'),false)
  ready(g)
  assert.equal(g.order('ai',null,'east'),false)
  assert.ok(g.order('you',null,'east'))
  assert.ok(g.gates.west > g.t && g.gates.east > g.t)
})

test('an expired seal grants nothing even while its gate is still closed', () => {
  const g = new City()
  assert.ok(g.order('ai',null,'west'))
  const end = g.sign.end
  until(g, () => near(g.body,byId.west), walk(g,byId.west,false))
  until(g, () => g.t >= end)
  assert.equal(g.sign,null)
  assert.ok(near(g.body,byId.west) && g.gates.west > g.t)
  assert.equal(g.interact(),null)
  for (let i = 0; i < rate; i++) g.step(dt,{use:true})
  assert.equal(g.root,'ai')
})

test('the elevated tower works without an exposed seal, then keys move the eye, not the body', () => {
  const g = new City()
  const drive = walk(g,byId.tower)
  until(g, () => g.held > .8, drive)
  assert.equal(g.mine,false)
  assert.equal(g.body.y,byId.tower.y)
  assert.equal(g.stats.orders,0)
  until(g, () => g.mine, drive)
  assert.equal(g.stats.towers,1)
  assert.equal(g.stats.steals,0)
  assert.equal(g.route,JAIL)
  ready(g)
  const old = [g.body.x,g.body.y], x = g.eye.x
  for (let i = 0; i < rate; i++) g.step(dt,{x:1, jump:true, dash:true, use:true})
  assert.deepEqual([g.body.x,g.body.y],old)
  assert.ok(g.eye.x > x)
  assert.equal(g.epoch,1)
})

test('manual relay hands over the seat, moves the active relay and enforces its lock', () => {
  // A second pilot can only move the body via the usual planner input.
  let g
  const planner = {act:() => g.mine ? approach(g,g.relay) : {}}
  g = new City({planner})
  until(g, () => g.mine, walk(g,byId.r1))
  assert.equal(g.route,HOME)
  assert.equal(g.relay,byId.r2)
  const lock = g.lock
  ready(g)
  assert.equal(g.order('you','p','r1'),false)
  until(g, () => g.t >= lock)
  assert.equal(g.stats.turns,1)
  until(g, () => !g.mine)
  assert.equal(g.route,JAIL)
  assert.equal(g.relay,byId.r1)
  assert.equal(g.stats.turns,2)
  assert.equal(g.epoch,2)
  assert.ok(g.history.filter(e => e.type === 'flip')[1].t >= lock)
})

test('a declared handover takes time, and a tower cannot immediately bounce the seat back', () => {
  const g = new City()
  until(g, () => g.mine, walk(g,byId.tower))
  ready(g)
  assert.equal(g.yieldSeat('you'),false)
  wait(g,4.51)
  assert.equal(g.yieldSeat('ai'),false)
  assert.ok(g.yieldSeat('you'))
  const promised = g.releaseAt
  assert.equal(g.yieldSeat('you'),false)
  wait(g,.5)
  assert.ok(g.mine && g.t < promised)
  until(g, () => !g.mine)
  assert.ok(g.t >= promised)
  assert.equal(g.releaseAt,0)
  assert.ok(g.towerLock > g.t)
  assert.ok(near(g.body,byId.tower))
  assert.equal(g.interact(),null)
  until(g, () => g.t >= g.towerLock)
  assert.equal(g.interact()?.id,'tower')
})

test('interception cancels the previous owner’s pending handover', () => {
  const g = new City()
  wait(g,5)
  assert.ok(g.order('ai',null,'west'))
  assert.ok(g.yieldSeat('ai'))
  const promised = g.releaseAt
  until(g, () => g.mine, walk(g,byId.west))
  assert.equal(g.stats.steals,1)
  assert.ok(g.t < promised)
  assert.equal(g.releaseAt,0)
  wait(g,3)
  assert.equal(g.root,'you')
  assert.equal(g.epoch,1)
})

test('a losing administrator can recover even when the other side ignores all bait', () => {
  const g = new City({guided:true,planner:new Conductor()})
  until(g, () => g.mine, walk(g,byId.west))
  ready(g)
  assert.ok(g.order('you','e1','r1'))
  until(g, () => g.route === HOME)
  until(g, () => g.t - g.switchT >= 4.5)
  assert.ok(g.yieldSeat('you'))
  until(g, () => !g.mine)
  // The user wants to keep the free port route and declines the AI’s bait.
  // The AI must still have a path back to its own objective.
  until(g, () => g.route === JAIL, idle, 24)
  assert.ok(g.stats.turns >= 2)
  assert.ok(g.plans.some(p => p.move === 'release' || p.move === 'link'))
})

test('the route changes for the signal owner rather than the author of the wire', () => {
  const g = new City()
  assert.ok(g.order('ai','p','r1'))
  assert.equal(g.wire.by,'ai')
  until(g, () => g.route === HOME, walk(g,byId.p,false))
  assert.equal(g.root,'ai')
  assert.equal(g.stats.turns,1)
  assert.equal(g.history.find(e => e.type === 'flip').who,'you')
  assert.equal(g.wire,null)
})

for (const id of ['p','cam']) {
  test(id+' remains actionable if a runner arrives before the relay lock expires', () => {
    const g = new City({guided:true,planner:new Conductor()})
    until(g, () => g.mine, walk(g,byId.r1))
    const unlock = g.lock
    ready(g)
    assert.ok(g.order('you',id,'r2'))
    const touching = () => id === 'cam'
      ? Math.abs(g.body.x-byId.cam.x) <= 103
      : near(g.body,byId.p,69)
    until(g,touching)
    assert.ok(g.t < unlock)
    assert.equal(g.route,HOME)
    until(g, () => g.route === JAIL, idle, 6)
    assert.ok(g.t >= unlock)
    const pulse = g.history.find(e => e.type === 'echo')
    assert.deepEqual([pulse.from,pulse.to,pulse.who],[id,'r2','ai'])
  })
}

test('guided play supports stealing a seal, delegating to the recorded runner, and counterplay', () => {
  const g = new City({guided:true,planner:new Conductor()})
  until(g, () => g.mine, walk(g,byId.west))
  assert.equal(g.stats.steals,1)
  assert.equal(g.replay.owner,'you')
  assert.equal(imprint(g,'you'),byId.e1)
  assert.equal(imprint(g,'ai'),null)
  ready(g)
  assert.equal(g.order('you',null,'r1'),false)
  assert.ok(g.order('you','e1','r1'))
  assert.equal(g.route,JAIL)
  until(g, () => g.stats.echoes > 0)
  assert.equal(g.route,HOME)
  assert.equal(g.street,'ai')
  assert.equal(g.stats.echoes,1)
  assert.equal(g.wire,null)
  const echo = g.history.find(e => e.type === 'echo')
  assert.deepEqual([echo.who,echo.from,echo.to],['you','e1','r1'])
  until(g, () => g.route === JAIL, idle, 22)
  assert.ok(g.plans.some(p => p.role === 'street'))
})

test('the wrong echo pad does not grant a free remote turn and its wire really expires', () => {
  const g = new City()
  assert.ok(g.order('ai',null,'west'))
  until(g, () => g.mine, walk(g,byId.west))
  ready(g)
  assert.ok(g.order('you','e2','r1'))
  wait(g,14)
  assert.equal(g.route,JAIL)
  assert.equal(g.stats.echoes,0)
  assert.equal(g.replay,null)
  assert.equal(g.wire,null)
})

for (const id of ['fan','coil']) {
  test(id+' survives an authority transfer, then expires on the game clock', () => {
    const g = new City(), n = byId[id]
    until(g, () => near(g.body,n,60), walk(g,n,false))
    assert.ok(g.order('ai',null,id))
    const {boost,speed} = g
    assert.ok(id === 'fan' ? speed > 1 : speed < 1)
    until(g, () => g.mine, walk(g,n))
    assert.equal(g.stats.steals,1)
    ready(g)
    assert.deepEqual([g.boost,g.speed],[boost,speed])
    const {run,t} = g
    wait(g,.5)
    assert.ok(Math.abs(g.run-run-(g.t-t)*speed) < 1e-8)
    until(g, () => g.t >= boost)
    assert.equal(g.speed,1)
  })
}

test('denied orders consume no charge and no order can change an arrived train', () => {
  const g = new City()
  const denied = [
    ['you',null,'west'], ['third',null,'fan'], ['ai','west','fan'],
    ['ai',null,'r1'], ['ai','cam','r2'], ['ai','unknown','east'],
    ['ai','e1','tower'], ['ai','p','cam'], ['ai',null,'missing']
  ]
  for (const args of denied) assert.equal(g.order(...args),false)
  assert.equal(g.stats.orders,0)
  assert.equal(g.sign,null)
  assert.equal(g.wire,null)
  assert.ok(g.order('ai','cam','east'))
  assert.equal(g.order('ai',null,'west'),false)
  until(g, () => g.phase === 'arrived', idle, 92)
  const t = g.t
  assert.equal(g.left,0)
  assert.equal(g.route,JAIL)
  assert.equal(g.order('ai',null,'west'),false)
  g.step(dt,{x:1,use:true})
  assert.equal(g.t,t)
  assert.equal(g.history.filter(v => v.type === 'arrival').length,1)
})

test('a delayed valid model response is discarded when the seat changes mid-request', async () => {
  let answer, request
  const planner = new Conductor({
    ready:true,
    plan:input => new Promise(resolve => { answer = resolve; request = input })
  })
  const g = new City({planner,guided:true})
  until(g, () => g.mine, walk(g,byId.west))
  assert.ok(validInput(request))
  assert.equal(request.role,'root')
  const first = request.choices[0]
  answer({first, second:followUps(request.role,first,request.route)[0], ms:900})
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(!planner.proposal)
  assert.equal(g.stats.models,0)
  until(g, () => g.plans.some(p => p.role === 'street'))
  assert.equal(g.stats.models,0)
})

test('a timely valid plan for the current seat is actually used', async () => {
  const planner = new Conductor({
    ready:true,
    async plan(input) {
      const first = input.choices[0]
      return {first,second:followUps(input.role,first,input.route)[0],ms:456}
    }
  })
  const g = new City({planner})
  g.step(dt)
  await new Promise(resolve => setImmediate(resolve))
  until(g, () => g.stats.orders > 0)
  assert.equal(g.stats.models,1)
  assert.equal(g.plans[0].source,'Qwen')
  assert.equal(g.plans[0].ms,456)
})

test('a route change also invalidates a pending plan without exchanging seats', async () => {
  let answer, request
  const planner = new Conductor({
    ready:true,
    plan:input => new Promise(resolve => { answer = resolve; request = input })
  })
  const g = new City({planner})
  assert.ok(g.order('ai','p','r1'))
  until(g, () => g.route === HOME, walk(g,byId.p,false))
  assert.equal(g.epoch,0)
  assert.equal(request.route,JAIL)
  assert.equal(request.role,'root')
  assert.ok(validInput(request))
  const first = request.choices[0]
  answer({first, second:followUps(request.role,first,request.route)[0], ms:2300})
  await new Promise(resolve => setImmediate(resolve))
  assert.ok(!planner.proposal)
  assert.equal(g.stats.models,0)
})
