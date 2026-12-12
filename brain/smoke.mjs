import assert from 'node:assert/strict'
import { startBrain } from './start.mjs'

const time = performance.now()
const brain = await startBrain()
console.log(JSON.stringify({ reused: brain.reused, startupMs: Math.round(performance.now() - time) }))
const system = '你是动作游戏Boss，根据观测，针对玩家最频繁的习惯，制定一条规则。trigger取dash表示惩罚冲刺，wall表示惩罚贴墙，idle表示惩罚静止。effect取damage或slow。只返回JSON。'
const schema = {
  type: 'object',
  properties: {
    trigger: { type: 'string', enum: ['dash', 'wall', 'idle'] },
    effect: { type: 'string', enum: ['damage', 'slow'] }
  },
  required: ['trigger', 'effect'], additionalProperties: false
}
const cases = [
  ['移动中多次冲刺（8次），贴墙时间为0%，10秒未进入中心区。', 'dash'],
  ['贴墙时间为99%，没有冲刺，2秒内进入中心区。', 'wall'],
  ['原地不动', 'idle']
]

try {
  let correct = 0
  for (const [observation, expected] of cases) {
    const start = performance.now()
    const res = await fetch('http://127.0.0.1:18765/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000), redirect: 'error',
      body: JSON.stringify({
        model: 'qwen2.5-1.5b', stream: false, temperature: 0, max_tokens: 42,
        messages: [{ role: 'system', content: system }, { role: 'user', content: observation }],
        response_format: { type: 'json_schema', json_schema: { name: 'boss', strict: true, schema } }
      })
    })
    assert.equal(res.status, 200)
    const data = await res.json()
    const rule = JSON.parse(data.choices[0].message.content)
    assert.deepEqual(Object.keys(rule).sort(), ['effect', 'trigger'])
    for (const [key, spec] of Object.entries(schema.properties)) assert.ok(spec.enum.includes(rule[key]))
    if (rule.trigger === expected) correct++
    console.log(JSON.stringify({ expected, rule, ms: Math.round(performance.now() - start), tokens: data.usage }))
  }
  console.log('观察与决策相符 ' + correct + '/' + cases.length)
  assert.ok(correct >= 2, '本次返回的策略与观测匹配不足两项')
} finally {
  brain.stop()
}
