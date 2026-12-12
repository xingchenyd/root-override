import { createServer } from 'node:http'
import { readFile, realpath } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, relative, isAbsolute, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validInput, followUps } from './brain.js'

const host = '127.0.0.1'
const port = Number(process.env.PORT || 4191)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid PORT')
const base = 'http://' + host + ':18765'
const model = 'qwen2.5-1.5b'
const dist = fileURLToPath(new URL('./dist/', import.meta.url))
const disabled = process.env.NO_BRAIN === '1'
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg'
}
let worker, busy = false

async function ready() {
  if (disabled) return false
  try {
    const r = await fetch(base + '/v1/models', { signal: AbortSignal.timeout(800), redirect: 'error' })
    return r.ok && (await r.json()).data.some(m => m.id === model)
  } catch { return false }
}

// Both positions are constrained at generation time. For example, taking
// the admin seat can only be followed by a city action, never a street action.
function grammar(s) {
  return 'root ::= ' + s.choices.map(first => {
    const second = followUps(s.role, first, s.route).map(k => JSON.stringify(k)).join(' | ')
    return JSON.stringify(first + ' ') + ' (' + second + ')'
  }).join(' | ')
}

const task = '赛博列车策略。目标：终点走归档。输出两步英文动作。管理员gate拦截，fast加速保归档，slow减速救自由线，link残影转轨，bait让位。街头relay扳杆转回归档并升任管理员，plate踏板转轨，decoy佯动，steal夺位。'
const sources = { echo:'残影', plate:'实体', camera:'镜头', key:'冲刺键' }
async function plan(s) {
  const [source, action] = s.wire.split(':')
  const observation = [
    s.role === 'root' ? '管理员' : '街头',
    '还剩' + Math.round(s.seconds) + '秒', s.route === 'archive' ? '归档线' : '自由线',
    '距离' + Math.round(s.distance), '换位' + Math.round(s.steals), '残影' + Math.round(s.echoes),
    action ? sources[source] + '触发' + action : '无连线',
    '首选范围 ' + s.choices.join(' ')
  ].join(' ')
  const body = {
    model, max_tokens: 10, temperature: 0.4, grammar: grammar(s),
    messages: [{ role: 'system', content: task }, { role: 'user', content: observation }]
  }
  const start = performance.now()
  const r = await fetch(base + '/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(4250)
  })
  if (!r.ok) throw Error('Inference unavailable')
  const words = (await r.json()).choices[0].message.content.trim().split(/\s+/)
  const [first, second] = words
  if (words.length !== 2 || !s.choices.includes(first) ||
      !followUps(s.role, first, s.route).includes(second)) throw Error('Unusable plan')
  const ms = Math.round(performance.now() - start)
  console.log('[CITY] Qwen', s.role, s.route, first, '→', second, ms + 'ms')
  return { first, second, ms }
}

async function serve(path, res, head) {
  const file = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1))
  const type = mime[extname(file).toLowerCase()]
  if (!type || !file.split('/').every(x => /^[\w-][\w.-]*$/.test(x))) throw Error()
  const root = await realpath(dist)
  const target = await realpath(join(root, file))
  const local = relative(root, target)
  if (local.startsWith('..' + sep) || isAbsolute(local)) throw Error()
  const bytes = await readFile(target)
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length })
  res.end(head ? undefined : bytes)
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const send = (code, data = {}) => {
    res.writeHead(code, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  const path = req.url.split('?')[0]
  if (![host + ':' + port, 'localhost:' + port].includes(req.headers.host)) return send(400)
  if (path === '/api/status' && req.method === 'GET') return send(200, { ready: await ready() })
  if (path === '/api/plan' && req.method === 'POST') {
    if ((req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
        req.headers['content-type']?.split(';')[0] !== 'application/json') return send(403)
    let s
    try {
      let raw = ''
      for await (const part of req) {
        raw += part
        if (raw.length > 2048) return send(413)
      }
      s = JSON.parse(raw)
    } catch { return send(400) }
    if (!validInput(s)) return send(400)
    if (busy) return send(429)
    busy = true
    try {
      if (!await ready()) return send(503, { ready: false })
      return send(200, await plan(s))
    } catch {
      return send(504)
    } finally { busy = false }
  }
  if (req.method === 'GET' || req.method === 'HEAD') {
    try { return await serve(path, res, req.method === 'HEAD') }
    catch { return send(404) }
  }
  return send(405)
})

server.listen(port, host, async () => {
  console.log('[CITY] http://' + host + ':' + port + '/')
  if (disabled) return
  if (existsSync(new URL('../brain/start.mjs', import.meta.url))) {
    try {
      const { startBrain } = await import('../brain/start.mjs')
      worker = await startBrain()
      console.log('[CITY] Qwen', worker.reused ? 'connected' : 'started')
    } catch { console.log('[CITY] Using local strategy') }
  }
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  worker?.stop()
  process.exit(0)
})
