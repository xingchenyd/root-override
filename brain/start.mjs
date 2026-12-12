import { fork, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const file = fileURLToPath(import.meta.url)
const here = fileURLToPath(new URL('.', import.meta.url))
const isMain = process.argv[1] && resolve(process.argv[1]) === file
const executable = join(here, 'runtime', 'llama-server.exe')
const model = 'qwen2.5-1.5b-instruct-q4_k_m.gguf'
const endpoint = 'http://127.0.0.1:18765'
const alias = 'qwen2.5-1.5b'

async function ready() {
  try {
    const res = await fetch(endpoint + '/v1/models', {
      signal: AbortSignal.timeout(650), redirect: 'error'
    })
    return res.ok && (await res.json()).data?.some(m => m.id === alias)
  } catch {
    return false
  }
}

// A separate Node process owns the native child. The IPC channel also closes
// when Windows terminates the parent without a chance to run its exit hooks.
function supervise() {
  if (!process.connected) throw new Error('Missing launcher IPC')
  const args = [
    '--model', model, '--alias', alias, '--offline', '--no-ui',
    '--no-agent', '--no-slots', '--no-mmproj', '--cors-origins', 'localhost',
    '--host', '127.0.0.1', '--port', '18765', '--parallel', '1',
    '--threads', String(Math.max(1, Math.min(5, availableParallelism() - 1))),
    '--ctx-size', '2048', '--cache-ram', '64', '--timeout', '30'
  ]
  const child = spawn(executable, args, {
    cwd: here, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
    env: Object.fromEntries(Object.entries(process.env).filter(
      ([k]) => /^(SystemRoot|WINDIR|TEMP|TMP|PATH|LOCALAPPDATA|APPDATA|USERPROFILE)$/i.test(k)
    ))
  })
  let tail = ''
  child.stderr.on('data', data => { tail = (tail + data.toString()).slice(-500) })
  const kill = () => {
    if (child.pid && child.exitCode === null && !child.killed) child.kill()
  }
  for (const signal of ['disconnect', 'exit', 'SIGINT', 'SIGTERM']) process.once(signal, kill)
  child.once('error', err => { tail = err.message })
  child.once('close', () => {
    if (process.connected) {
      process.send({ error: tail || 'llama-server exited' })
      process.disconnect()
    }
  })
}

export async function startBrain() {
  if (await ready()) return { stop() {}, reused: true }
  if (!existsSync(executable) || !existsSync(join(here, model))) {
    throw new Error('本地模型尚未安装，可运行 node brain/install.mjs')
  }
  const owner = fork(file, ['--supervise'], {
    cwd: here, windowsHide: true, execArgv: [], stdio: ['ignore', 'ignore', 'inherit', 'ipc']
  })
  let failed
  let closed = false
  const stop = () => {
    if (closed) return
    closed = true
    process.removeListener('exit', stop)
    if (owner.connected) owner.disconnect()
  }
  process.once('exit', stop)
  owner.once('error', err => { failed = err.message })
  owner.once('message', msg => { failed = msg.error })
  owner.once('exit', code => {
    failed ||= '模型进程已退出，退出码 ' + code
    if (!closed) console.warn(failed)
    stop()
  })
  for (let i = 0; i < 200 && !failed; i++) {
    if (await ready()) {
      if (!isMain) {
        owner.unref()
        owner.channel?.unref()
      }
      return { stop, reused: false }
    }
    await delay(100)
  }
  stop()
  throw new Error(failed || '本地模型启动超时')
}

if (isMain && process.argv[2] === '--supervise') {
  supervise()
} else if (isMain) {
  const started = performance.now()
  const { stop, reused } = await startBrain()
  console.log((reused ? '已复用' : '已启动') + ' ' + alias + '  ' + endpoint +
    '/v1/chat/completions  ' + Math.round(performance.now() - started) + ' ms')
  if (!reused) {
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
  }
}
