import test from 'node:test'
import {drive as pilot} from '../tools/pilot.mjs'
import assert from 'node:assert/strict'
import {setImmediate as flush} from 'node:timers/promises'
import {Duel, W, H, X, Y, dist, inZone, barGeometry} from '../src/game.js'
import {
  checkPlan, compile, evidence, hazardKeys, kindKeys, localPlan, observe,
  planKeys, rank, seeded, shortlist, triggers
} from '../src/rules.js'

const dt = 1 / 60
const firstPlan = {trigger: 'bar', effect: 'burn', tactic: 'fan'}

function until(g, done, turn = () => g.step(dt), budget = 90) {
  for (let i = 0; i < budget / dt; i++) {
    if (done()) return
    turn()
  }
  assert.fail(JSON.stringify({seed: g.seed, mode: g.mode, phase: g.phase,
    t: g.t, hp: g.p.hp, boss: g.b.hp, latest: g.rec, score: g.score}))
}

function rewrite(g, choice) {
  assert.ok(g.canEdit)
  g.toggleEdit()
  assert.equal(g.mode, 'edit')
  assert.equal(g.edit(choice), true)
  assert.equal(g.canEdit, false)
  assert.equal(g.mode, 'live')
}

test('DSL: compile every allowed plan and verify the exact scope of all three edits', () => {
  for (const trigger of hazardKeys) for (const effect of kindKeys) for (const tactic of planKeys) {
    const plan = Object.freeze({trigger, effect, tactic})
    assert.ok(checkPlan(plan))
    for (const edit of [null, 0, 1, 2]) {
      const code = compile(plan, edit)
      assert.ok(Object.isFrozen(code))
      assert.equal(code.tactic, tactic)
      assert.equal(code.effect, edit === 1 ? 'heal' : effect)
      assert.equal(code.trigger, edit === 2 ? 'fire' : trigger)
      for (const role of ['player', 'boss', 'unknown']) for (const event of Object.keys(triggers)) {
        const inScope = role === 'player' ? edit !== 2 : role === 'boss' && (edit === 0 || edit === 2)
        assert.equal(code.match(role, event), inScope && event === code.trigger)
      }
    }
  }
})

test('DSL: reject malformed, privileged, out-of-window and extended plans', () => {
  for (const plan of [null, [], {}, 'bar', {...firstPlan, effect: 'heal'},
    {...firstPlan, tactic: null}, {...firstPlan, target: 'boss'}, {...firstPlan, trigger: 'fire'}]) {
    assert.equal(checkPlan(plan), false)
    assert.throws(() => compile(plan))
  }
  assert.equal(checkPlan(firstPlan, ['edge']), false)
  for (const edit of [false, -1, 3, '0']) assert.throws(() => compile(firstPlan, edit))
})

test('observation: wall-hugging, dashing and camping produce different rule priorities', () => {
  const base = {edge: false, still: false, core: false, dash: 0, bar: false, trace: false}
  for (const key of ['edge', 'dash', 'still', 'bar', 'trace', 'core']) {
    const rows = Array.from({length: 30}, (_, i) => ({
      ...base, [key]: key === 'dash' || key === 'bar' ? Number(i % 6 === 0) : true
    }))
    const stats = observe(rows)
    const state = {stats, memory: {}, first: false, previous: null}
    assert.ok(evidence(stats)[key])
    assert.equal(shortlist(state)[0], key)
    assert.equal(localPlan(state, () => .5).trigger, key)
    assert.ok(!shortlist({...state, previous: key}).includes(key))
    const priority = memory => rank(stats, memory).find(e => e.k === key).score
    assert.ok(priority({[key]: -1}) < priority({[key]: 1}))
  }
  assert.ok(Object.values(observe([])).every(Number.isFinite))
  const a = seeded(3), b = seeded(3)
  for (let i = 0; i < 40; i++) assert.equal(a(), b())
})

test('the stolen bar changes its collision length with HP, including oblique charges', () => {
  for (const p of [{x: X, y: Y * 1.5}, {x: X * 1.5, y: Y}, {x: X * 1.6, y: Y * 1.6}]) {
    const f = {key: 'bar', ...barGeometry(p, {x: X, y: Y})}
    const point = {x: f.x + Math.cos(f.a) * f.len * .4, y: f.y + Math.sin(f.a) * f.len * .4}
    assert.ok(inZone(point, f, 1))
    assert.equal(inZone(point, f, .5), false)
    assert.ok(inZone(f, f, .5))
    assert.equal(inZone(p, f, 1), false)
  }
})

test('two real input streams with one seed generate different observation snapshots', () => {
  const still = new Duel({seed: 1}), moving = new Duel({seed: 1})
  until(still, () => still.canEdit)
  until(moving, () => moving.canEdit, () => moving.step(dt, 1, 0))
  const idleStats = still.rec.input.stats, movingStats = moving.rec.input.stats
  assert.ok(idleStats.still > movingStats.still)
  assert.ok(idleStats.trace < movingStats.trace)
  assert.equal(still.rec.plan.tactic, 'track')
  assert.notDeepEqual(still.rec.input, moving.rec.input)
})

test('training freezes the charge and editor cannot consume an unavailable privilege', () => {
  const g = new Duel({tutorial: true, seed: 1})
  assert.equal(g.edit(0), false)
  until(g, () => g.mode === 'assist')
  assert.ok(g.locked)
  const t = g.t, aim = structuredClone(g.lastAim)
  g.step(dt, 1, 1)
  assert.equal(g.t, t)
  assert.deepEqual(g.lastAim, aim)
  const other = new Duel({seed: 1})
  until(other, () => other.canEdit)
  other.toggleEdit()
  const before = other.t
  assert.equal(other.edit(2), false)
  assert.equal(other.edit(-1), false)
  other.step(dt, 1, 0)
  assert.equal(other.t, before)
  other.toggleEdit()
  assert.equal(other.mode, 'live')
  assert.equal(other.score.rewrites, 0)
})

test('bait: changing scope early invites ranged fire, changing on lock reflects the charge', () => {
  const early = new Duel({seed: 1}), late = new Duel({seed: 1})
  until(early, () => early.canEdit)
  until(late, () => late.canEdit)
  assert.deepEqual(early.rule.plan, late.rule.plan)
  rewrite(early, 0)
  assert.equal(early.rec.locked, false)
  assert.ok(early.rule.avoided)
  until(late, () => late.locked)
  until(early, () => early.t >= late.t)
  assert.equal(early.locked, false)
  const committed = structuredClone(late.lastAim)
  rewrite(late, 0)
  assert.equal(late.rec.locked, true)
  assert.deepEqual(late.lastAim, committed)
  const hp = late.b.hp
  until(late, () => late.score.counters > 0, () => late.step(dt, 1, 0))
  assert.ok(late.b.hp < hp)
  assert.ok(late.rec.counters > 0)
  assert.ok(late.memory[late.rec.plan.trigger] < 0)
  assert.ok(late.keys > 0)
  assert.notEqual(late.rec.original, late.rec.edited)
  assert.equal(late.edit(1), false)
})

test('reversing the effect heals once, then consumes the clause', () => {
  let heals = 0
  const g = new Duel({seed: 1, on: event => { if (event === 'heal') heals++ }})
  until(g, () => g.canEdit)
  rewrite(g, 1)
  until(g, () => g.t >= g.rule.active)
  const hp = g.p.hp
  until(g, () => g.rule.spent, () => g.step(dt, g.field.x - g.p.x, g.field.y - g.p.y))
  assert.ok(g.p.hp > hp && g.p.hp <= g.p.max)
  until(g, () => !g.rule)
  assert.equal(heals, 1)
  assert.equal(g.score.counters, 0)
})

test('multiple reflections of one shared rule award just one key', () => {
  const g = new Duel({seed: 1, difficulty: 0})
  until(g, () => g.locked)
  rewrite(g, 0)
  const rec = g.rec
  until(g, () => rec.counters >= 2 || !g.rule || g.rec !== rec)
  assert.ok(rec.counters >= 2)
  assert.equal(g.score.perfect, 0)
  assert.equal(g.keys, 1)
})

test('dash can award at most one perfect dodge per invulnerable pass', () => {
  const g = new Duel({seed: 1})
  g.dash(1, 0)
  const hp = g.p.hp
  g.hurt()
  g.hurt()
  g.dash(0, 1)
  assert.equal(g.p.hp, hp)
  assert.equal(g.score.perfect, 1)
  assert.equal(g.keys, 1)
  assert.ok(g.p.cd > 0)
})

test('without a counter the shield prevents an automatic victory, defeat is terminal', () => {
  const g = new Duel({seed: 1})
  g.damage(g.b.hp)
  assert.equal(g.mode, 'live')
  assert.ok(g.b.hp > 0)
  until(g, () => g.mode === 'defeat')
  assert.equal(g.phase, 1)
  const t = g.t
  g.dash(1, 0)
  g.toggleEdit()
  g.step(dt)
  assert.equal(g.t, t)
  assert.equal(g.mode, 'defeat')
  assert.equal(g.p.hp, 0)
})

// These fixtures test the asynchronous contract only. No model service is contacted.
async function withPlanner(think) {
  const g = new Duel({seed: 7, think})
  until(g, () => g.planning !== null)
  await flush()
  const oldLength = g.history.length
  until(g, () => g.history.length > oldLength)
  return g
}

test('a timely legal model proposal reaches the arena and is counted in the trace', async () => {
  const g = await withPlanner(async input => ({
    plan: {...firstPlan, trigger: shortlist(input)[0]}, ms: 25
  }))
  assert.equal(g.score.models, 1)
  assert.equal(g.rec.ms, 25)
  assert.deepEqual(g.rule.plan, g.rec.plan)
  assert.equal(g.rule.code.text, g.rec.original)
})

test('model fallback: invalid, rejected and late proposals cannot change a published rule', async () => {
  let release
  const reference = await withPlanner(null)
  const replies = [
    async () => ({plan: {...firstPlan, target: 'both'}}),
    async () => { throw new Error('local inference unavailable') },
    () => new Promise(resolve => { release = resolve })
  ]
  for (const think of replies) {
    const g = await withPlanner(think)
    if (release) {
      release({plan: firstPlan, ms: 10})
      await flush()
    }
    assert.equal(g.score.models, 0)
    assert.deepEqual(g.rule.plan, reference.rule.plan)
    assert.equal(g.rec.source, reference.rec.source)
    assert.equal(g.planning, null)
  }
})

// At the strictest difficulty the pilot uses its second clause to heal.
function drive(g) { pilot(g, dt, g.difficulty === 2) }

function run(seed, difficulty) {
  const g = new Duel({seed, difficulty})
  until(g, () => ['victory', 'defeat'].includes(g.mode), () => drive(g), 420)
  return g
}

function secondPhase(perk, on) {
  const g = new Duel({seed: 1, difficulty: 0, on})
  until(g, () => g.mode === 'upgrade', () => drive(g))
  const index = g.offers.findIndex(e => e.id === perk)
  assert.ok(index >= 0)
  g.selectPerk(index)
  until(g, () => g.canEdit)
  return g
}

test('pinning is exclusive to shared rules and extends one deadline only once', () => {
  const g = secondPhase('drift')
  assert.ok(!g.canLock)
  until(g, () => g.locked)
  rewrite(g, 0)
  const original = g.rule.end
  assert.ok(g.canLock)
  g.pin()
  assert.ok(!g.canLock)
  const extended = g.rule.end
  assert.ok(extended > original)
  g.pin()
  assert.equal(g.rule.end, extended)
  assert.equal(g.score.locks, 1)
})

test('injection costs keys, intercepts the next volley and cannot refuel itself', () => {
  let volleys = 0
  const g = secondPhase('key', event => { if (event === 'burst') volleys++ })
  const before = g.keys
  assert.ok(g.canInject)
  rewrite(g, 2)
  const after = g.keys
  assert.ok(after < before && after >= 0)
  assert.equal(g.rule.code.trigger, 'fire')
  assert.ok(!g.canLock)
  volleys = 0
  const rec = g.rec
  until(g, () => !!rec.counters || g.rec !== rec)
  assert.equal(volleys, 1)
  assert.ok(g.rule.spent)
  until(g, () => !g.rule)
  assert.equal(rec.counters, 1)
  assert.equal(g.keys, after)
})

test('upgrades and all three phases are playable at every difficulty', () => {
  const hp = []
  for (const difficulty of [0, 1, 2]) {
    const g = run(1, difficulty)
    hp.push(g.p.max)
    assert.equal(g.mode, 'victory', JSON.stringify({difficulty, score: g.score, t: g.t}))
    assert.equal(g.b.hp, 0)
    assert.ok(g.p.hp > 0 && g.p.hp <= g.p.max)
    assert.equal(new Set(g.perks).size, 2)
    for (const phase of [1, 2, 3]) {
      assert.ok(g.history.some(r => r.phase === phase && r.counters > 0 && r.edited))
    }
    assert.equal(g.history.reduce((sum, r) => sum + (r.counters || 0), 0), g.score.counters)
    const t = g.t
    g.step(dt)
    assert.equal(g.t, t)
  }
  assert.ok(hp[0] > hp[1] && hp[1] > hp[2])
})

test('a fresh duel with the same seed and same inputs reproduces the run without sharing state', () => {
  const a = run(1, 1), b = run(1, 1)
  assert.deepEqual(a.history, b.history)
  assert.deepEqual(a.score, b.score)
  assert.equal(a.t, b.t)
  assert.notStrictEqual(a.history, b.history)
  assert.notStrictEqual(a.memory, b.memory)
  const retry = new Duel({seed: a.seed})
  assert.equal(retry.history.length, 0)
  assert.equal(retry.serial, 0)
  assert.equal(retry.p.hp, retry.p.max)
  assert.equal(retry.phase, 1)
  assert.equal(retry.keys, 0)
  assert.deepEqual(retry.memory, {})
})
