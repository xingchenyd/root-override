import { spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
if (!existsSync('dist/index.html')) throw Error('Missing dist/index.html. Run npm ci and npm run build first.')

const check = process.argv.includes('--check')
const host = '127.0.0.1'
const requested = Number(process.env.PORT || 4180)
if (!Number.isInteger(requested) || requested < 1 || requested > 65535) throw Error('Invalid PORT')
const page = readFileSync('dist/index.html')
async function isThisBuild(base) {
  try {
    const request = path => fetch(base + path, {signal: AbortSignal.timeout(1800), redirect:'error'})
    const status = await request('/api/status')
    if (!status.ok || typeof (await status.json()).ready !== 'boolean') return false
    const res = await request('/')
    return res.ok && page.equals(Buffer.from(await res.arrayBuffer()))
  } catch {
    return false
  }
}

function freePort(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', e => e.code === 'EADDRINUSE' ? resolve(null) : reject(e))
    probe.listen(port, host, () => {
      const available = probe.address().port
      probe.close(() => resolve(available))
    })
  })
}

// Avoid accidentally opening an older game still running on the preferred port.
let port = await freePort(check ? 0 : requested)
let active = false
if (!port) {
  active = await isThisBuild('http://' + host + ':' + requested)
  if (!active && process.env.PORT) throw Error('The requested PORT is occupied.')
  if (active) port = requested
  for (let p = 4181; !port && p < 4190; ++p) port = await freePort(p)
  if (!port) port = await freePort(0)
}
process.env.PORT = String(port)
const url = 'http://' + host + ':' + port
if (check) process.env.NO_BRAIN = '1'
if (!active) {
  console.log('正在启动本机游戏。请在游玩期间保留这个窗口。')
  await import('./server.mjs')
}
if (check) {
  if (!await isThisBuild(url)) throw Error('Game startup check failed')
  console.log('PASS: extracted game served correctly')
  process.exit(0)
}

const hasModel = existsSync('brain/qwen2.5-1.5b-instruct-q4_k_m.gguf')
for (let i = 0; i < 50; ++i) {
  try {
    const status = await (await fetch(url + '/api/status', {signal:AbortSignal.timeout(1800)})).json()
    if (status.ready || i >= 20 || !hasModel) {
      console.log('权限争夺战', url, status.ready ? 'Qwen 就绪' : '使用自适应策略')
      if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
        const browser = spawn('explorer.exe', [url], {detached:true,windowsHide:true,stdio:'ignore'})
        browser.on('error', () => console.log('请在浏览器中打开 ' + url))
        browser.unref()
      }
      if (!active) console.log('结束游戏后可按 Ctrl+C 关闭本地服务。')
      break
    }
  } catch {
    if (i === 49) throw Error('无法启动本机服务，请确认端口未被占用。')
  }
  await wait(260)
}
