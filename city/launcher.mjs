import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'

const page = new URL('./dist/index.html', import.meta.url)
if (!existsSync(page)) throw Error('Missing city/dist/index.html. Build or fully extract Lost City first.')
const host = '127.0.0.1'
const preferred = Number(process.env.PORT || 4191)
if (!Number.isInteger(preferred) || preferred < 1 || preferred > 65535) throw Error('Invalid PORT')
const check = process.argv.includes('--check')
const local = p => 'http://' + host + ':' + p
const request = url => fetch(url, { signal: AbortSignal.timeout(1600), redirect: 'error' })
const expected = readFileSync(page)

async function sameGame(port) {
  try {
    const status = await request(local(port) + '/api/status')
    if (!status.ok || typeof (await status.json()).ready !== 'boolean') return false
    const r = await request(local(port) + '/')
    return r.ok && expected.equals(Buffer.from(await r.arrayBuffer()))
  } catch { return false }
}

function available(port) {
  return new Promise((resolve, reject) => {
    const socket = createServer()
    socket.once('error', e => ['EADDRINUSE', 'EACCES'].includes(e.code) ? resolve(0) : reject(e))
    socket.listen(port, host, () => {
      const result = socket.address().port
      socket.close(() => resolve(result))
    })
  })
}

let port = await available(check ? 0 : preferred)
const reuse = !port && await sameGame(preferred)
if (reuse) port = preferred
if (!port && process.env.PORT) throw Error('Requested PORT is occupied.')
if (!port) {
  for (let p = 4192; p <= 4199 && !port; p++) port = await available(p)
  if (!port) port = await available(0)
}
if (!port) throw Error('Unable to obtain a local port.')
const url = local(port)
if (!reuse) {
  process.env.PORT = String(port)
  if (check) process.env.NO_BRAIN = '1'
  await import('./server.mjs')
}
if (!reuse && !await sameGame(port)) throw Error('Unable to start Lost City.')
if (check) {
  console.log('PASS: extracted Lost City served correctly')
  process.exit(0)
}

const model = new URL('../brain/qwen2.5-1.5b-instruct-q4_k_m.gguf', import.meta.url)
const waitUntil = Date.now() + (existsSync(model) && process.env.NO_BRAIN !== '1' ? 6000 : 0)
console.log('失控之城 · 末班列车', url)
if (!reuse) console.log('游玩时请保留本窗口，结束后可按 Ctrl+C 关闭服务。')
while (true) {
  let ready = false
  try { ready = (await (await request(url + '/api/status')).json()).ready } catch {}
  if (ready || Date.now() >= waitUntil) {
    console.log(ready ? '本机 Qwen 已就绪' : '当前使用本地策略')
    break
  }
  await wait(260)
}
if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
  const browser = spawn('explorer.exe', [url], { detached: true, windowsHide: true, stdio: 'ignore' })
  browser.on('error', () => console.log('请在浏览器中打开 ' + url))
  browser.unref()
}
