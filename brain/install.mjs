import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('此安装程序仅适用于 Windows x64，请使用相应版本的 Node.js。')
}
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const runtimeHash = 'bbc58649304f1b498bfd5a24f4f526eabc612d8e23b1b164885204457de792e5'
const archive = {
  file: 'llama.zip',
  url: 'https://github.com/ggml-org/llama.cpp/releases/download/b12977/llama-b12977-bin-win-cpu-x64.zip',
  sha: '1c61e1b217253870cd32b1f8b066c8d9873776b30a3f26720f33468361dd78f8',
  bytes: 25598865
}
const model = {
  file: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
  url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf',
  sha: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e',
  bytes: 1117320736
}

async function hash(file) {
  const h = createHash('sha256')
  for await (const block of createReadStream(file)) h.update(block)
  return h.digest('hex')
}

async function runtimeOk() {
  const sum = createHash('sha256')
  for (const name of readdirSync('runtime').sort()) {
    sum.update(name + '\n' + await hash('runtime/' + name) + '\n')
  }
  return sum.digest('hex') === runtimeHash
}

function run(binary, args) {
  const p = spawnSync(binary, args, { windowsHide: true, stdio: 'inherit' })
  if (p.error) throw p.error
  if (p.status !== 0) throw new Error(binary + ' 失败，退出码 ' + p.status)
}

async function prepare({ file, url, sha, bytes }) {
  const tmp = file + '.part'
  const local = existsSync(file)
  if (!local && (!existsSync(tmp) || statSync(tmp).size < bytes)) {
    console.log('正在下载 ' + file)
    run('curl.exe', ['--fail', '--location', '--proto', '=https', '--retry', '3',
      '--connect-timeout', '20', '--continue-at', '-', '--output', tmp, url])
  }
  const candidate = local ? file : tmp
  if (statSync(candidate).size !== bytes || await hash(candidate) !== sha) {
    throw new Error(candidate + ' 未通过 SHA-256 校验，请将该文件移出 brain 目录后重试。')
  }
  if (!local) renameSync(tmp, file)
  console.log('SHA-256 OK  ' + file)
}

if (!existsSync('runtime')) {
  await prepare(archive)
  mkdirSync('runtime')
  run('tar.exe', ['-xf', archive.file, '-C', 'runtime'])
}
if (!await runtimeOk()) throw new Error('运行库校验失败，请先将 brain/runtime 移出项目再重试。')
console.log('SHA-256 OK  llama.cpp b12977')
await prepare(model)
console.log('本地模型就绪。')
