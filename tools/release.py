"""Run npm run build first, then python -X utf8 tools/release.py [--lite] [--split]."""
import argparse
import json
import re
import subprocess
import tempfile
from hashlib import sha256
from pathlib import Path
from shutil import copyfileobj, which
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[\w.-]+)?', VERSION, re.ASCII):
    raise ValueError('Expected a numeric package version, optionally followed by a prerelease tag.')
BASE = 'RootOverride-' + VERSION
MODEL = 'brain/qwen2.5-1.5b-instruct-q4_k_m.gguf'
PART_SIZE = 80 * 1024 * 1024
PUBLIC_DOCS = ('docs/*.md', 'docs/images/*.jpg', 'docs/images/*.jpeg', 'docs/images/*.png',
               'docs/images/*.webp', 'docs/checks/*.json')
CODE = ('src/*.js', 'src/*.css', 'tests/*.test.js', 'tools/*.mjs')
BUILD_FILES = ('tools/build.mjs', 'tools/fonts.py', 'tools/verify.mjs', 'tools/preview.mjs',
               'tools/release.py', 'tools/check-release.py')
LEGAL = ('NOTICE.md', 'NOTICE', 'LICENSE', 'LICENSE.md', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.md')
WEB_README = f"""# 权限争夺战 · ROOT OVERRIDE {VERSION} · Web

请先将整个压缩包解压，再双击同级 index.html。图片和 fonts 文件夹应保留在原位置。
推荐使用桌面版 Edge 或 Chrome 横屏游玩。无需安装 Node.js 或下载模型。

此版使用自适应本地策略。它会根据近期移动、冲刺和规则反噬结果作出决策。
若希望使用 Qwen 本机推理，请下载同版本 Win64 包并运行「启动游戏.cmd」。

WASD 或方向键移动，空格冲刺。管理员锁定冲锋后，按 E 暂停并改写规则，
再按 1 把适用对象扩大为双方，横向闪开。其余操作见主菜单的作战手册。

随包字体的来源与许可见 fonts/README.md 和 fonts/OFL-*.txt。
checksums.json 记录此包的文件 SHA-256。整包校验值见发行页的 SHA256SUMS.txt。
"""
INSTALL = r"""@echo off
setlocal
pushd "%~dp0" || exit /b 1
title ROOT OVERRIDE - Qwen installer
echo This optional download requires around 1.14 GB and verifies SHA-256.
".\runtime\node.exe" brain\install.mjs
set "STATUS=%ERRORLEVEL%"
if "%STATUS%"=="0" echo Done. Close the old game window and run the game launcher again.
popd
pause
exit /b %STATUS%
"""


def digest(stream):
    h = sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(chunk)
    return h.hexdigest()


def file_hash(path):
    with path.open('rb') as stream:
        return digest(stream)


def windows_cmd(script):
    return script.replace('\r\n', '\n').replace('\n', '\r\n').encode('ascii')


def checked_file(key):
    path = ROOT / key
    if not path.is_file() or path.is_symlink() or path.resolve() != path:
        raise ValueError(f'Expected a regular project file: {key}')
    return path


def files(patterns):
    # Keep packaged file types and directories explicit. Ignore development output
    # and dotfiles even if a future tool writes them next to the sources.
    result = {}
    for pattern in patterns:
        for path in ROOT.glob(pattern):
            if path.is_file() and not path.name.startswith('.'):
                key = path.relative_to(ROOT).as_posix()
                result[key] = checked_file(key)
    return result


def contents():
    legal = files(LEGAL)
    assets = files(('public/*.png', 'public/*.svg', 'public/fonts/*.woff2',
                    'public/fonts/OFL-*.txt', 'public/fonts/README.md'))
    for name in ('mashanzheng', 'notoserifsc', 'barlowcondensed'):
        checked_file('public/fonts/OFL-' + name + '.txt')
    dist = {'dist/index.html': checked_file('dist/index.html')}
    for key, path in assets.items():
        compiled = 'dist/' + key.removeprefix('public/')
        dup = checked_file(compiled)
        if file_hash(path) != file_hash(dup):
            raise ValueError(f'Rebuild stale dist asset: {compiled}')
        dist[compiled] = dup
    web = {k.removeprefix('dist/'): v for k, v in dist.items()}
    web.update(legal)
    web['README.md'] = WEB_README.encode('utf-8')
    required = ('README.md', 'index.html', 'server.mjs', 'launcher.mjs', '启动游戏.cmd',
                'package.json', 'package-lock.json', '.gitignore', 'brain/README.md',
                'brain/install.mjs', 'brain/start.mjs', 'brain/smoke.mjs',
                'brain/LICENSE-Qwen.txt', 'brain/LICENSE-llama.cpp.txt', *BUILD_FILES)
    src = {k: checked_file(k) for k in required}
    src.update(assets | dist | legal | files(CODE + PUBLIC_DOCS))
    return web, src


def node_runtime():
    location = which('node')
    if not location:
        raise RuntimeError('Node.js 22 x64 is needed to build Windows packages.')
    node = Path(location).resolve()
    platform = subprocess.check_output(
        [node, '-p', 'process.platform+"-"+process.arch'], text=True).strip()
    license_file = node.with_name('LICENSE')
    if platform != 'win32-x64' or not license_file.is_file():
        raise RuntimeError('Expected Windows x64 Node.js with its LICENSE file.')
    return {'runtime/node.exe': node, 'runtime/LICENSE-Node.txt': license_file}


def brain_runtime():
    engine = files(('brain/runtime/*.dll', 'brain/runtime/*.exe', 'brain/runtime/LICENSE-*'))
    approved = checked_file('brain/install.mjs').read_text(encoding='utf-8')
    runtime = sha256()
    for _, path in sorted(engine.items()):
        runtime.update((path.name + '\n' + file_hash(path) + '\n').encode())
    if f"runtimeHash = '{runtime.hexdigest()}'" not in approved:
        raise ValueError('llama.cpp file set differs from the verified installer.')
    checked_file('brain/runtime/LICENSE-LLVM-OpenMP')
    model = checked_file(MODEL)
    if f"sha: '{file_hash(model)}'" not in approved:
        raise ValueError('Qwen SHA-256 differs from the verified installer.')
    return engine | {MODEL: model}


def pack(path, items, prefix):
    hashes = {}
    with ZipFile(path, 'w') as z:
        def add(key, value):
            info = ZipInfo(prefix + key)  # fixed timestamps for repeatable builds
            if Path(key).suffix in ('.gguf', '.png', '.jpg', '.jpeg', '.webp', '.woff2'):
                info.compress_type = ZIP_STORED
            else:
                info.compress_type = ZIP_DEFLATED
            if isinstance(value, bytes):
                z.writestr(info, value)
                return sha256(value).hexdigest()
            with value.open('rb') as src, z.open(info, 'w') as dest:
                copyfileobj(src, dest, 1024 * 1024)
            return file_hash(value)

        for k, file in sorted(items.items()):
            hashes[k] = add(k, file)
        add('checksums.json', json.dumps(hashes, ensure_ascii=False, indent=2).encode())
    with ZipFile(path) as z:
        if len(z.infolist()) != len(hashes) + 1:
            raise ValueError('Unexpected archive entries')
        for key, expected in hashes.items():
            with z.open(prefix + key) as f:
                if digest(f) != expected:
                    raise ValueError('Archive validation failed for ' + key)
    print(path.name, path.stat().st_size, 'bytes', len(hashes), 'files verified', flush=True)
    return file_hash(path)


def recovery_cmd(archive, checksum, parts):
    # Only generated, fixed filenames and hex digests enter the command.
    # Work in a new file next to the chunks, then rename only after verification.
    hashes = ','.join("'" + h + "'" for h in parts.values())
    script = (
        "$ErrorActionPreference='Stop'; "
        "function Read-FileDigest($path) {"
        "$hash=[Security.Cryptography.SHA256]::Create(); $stream=[IO.File]::OpenRead($path); "
        "try {[BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','')} "
        "finally {$stream.Dispose(); $hash.Dispose()}}; "
        f"$name='{archive}'; $expected='{checksum}'; $parts=@({hashes}); "
        "if(Test-Path -LiteralPath $name){throw 'ZIP already exists. Keep it or move it first.'}; "
        "$tmp=$name+'.'+[guid]::NewGuid().ToString('N')+'.partial'; "
        "$target=[IO.File]::Open($tmp,'CreateNew','Write','None'); "
        "try {try {for($i=0;$i -lt $parts.Count;$i++){"
        "$part=$name+'.'+($i+1).ToString('000'); "
        "if(!(Test-Path -LiteralPath $part)){throw ('Missing file: '+$part)}; "
        "if((Read-FileDigest $part) -ne $parts[$i]){throw ('Corrupt file: '+$part)}; "
        "Write-Host ('Verified '+$part); $src=[IO.File]::OpenRead($part); "
        "try {$src.CopyTo($target)} finally {$src.Dispose()} "
        "}} finally {$target.Dispose()}; "
        "if((Read-FileDigest $tmp) -ne $expected){throw 'Final SHA-256 mismatch'}; "
        "[IO.File]::Move($tmp,$name); Write-Host ('SHA-256 OK. Extract '+$name+' to play.') "
        "} finally {if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp}}"
    )
    if len(script) > 7700:
        raise ValueError('Too many split parts for CMD')
    return windows_cmd(
        '@echo off\nsetlocal\npushd "%~dp0" || exit /b 1\n'
        'powershell.exe -NoLogo -NoProfile -NonInteractive -Command "' + script + '"\n'
        'set "STATUS=%ERRORLEVEL%"\npopd\nif not "%~1"=="--check" pause\nexit /b %STATUS%\n'
    )


def write_sums(folder, hashes):
    (folder / 'SHA256SUMS.txt').write_text(
        ''.join(h + '  ' + name + '\n' for name, h in hashes.items()), encoding='ascii', newline='\n')


def split_zip(path, folder, checksum, part_size=PART_SIZE):
    folder.mkdir(exist_ok=True)
    parts = {}
    with path.open('rb') as src:
        for index, data in enumerate(iter(lambda: src.read(part_size), b''), start=1):
            name = path.name + f'.{index:03d}'
            (folder / name).write_bytes(data)
            parts[name] = sha256(data).hexdigest()
    script = folder / 'Restore-Win64.cmd'
    script.write_bytes(recovery_cmd(path.name, checksum, parts))
    write_sums(folder, parts | {script.name: file_hash(script)})
    print('Split archive:', len(parts), 'parts. Use split/Restore-Win64.cmd to restore.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'release')
    parser.add_argument('--lite', action='store_true', help='Also build Win64-Lite with optional model installer.')
    parser.add_argument('--split', action='store_true', help='Also cut Win64 into 80 MiB chunks in split/.')
    args = parser.parse_args()
    dest = args.out.resolve()
    dest.mkdir(parents=True, exist_ok=True)
    web, src = contents()
    portable = src | node_runtime()
    packages = {'Web': web, 'Source': src}
    if args.lite:
        packages['Win64-Lite'] = portable | {'下载模型.cmd': windows_cmd(INSTALL)}
    packages['Win64'] = portable | brain_runtime()
    with tempfile.TemporaryDirectory(dir=dest) as scratch:
        build = Path(scratch)
        sums = {}
        for tag, items in packages.items():
            name = BASE + '-' + tag + '.zip'
            sums[name] = pack(build / name, items, '' if tag == 'Web' else BASE + '/')
        write_sums(build, sums)
        if args.split:
            split_zip(build / name, build / 'split', sums[name])
        for path in build.rglob('*'):
            if path.is_file():
                target = dest / path.relative_to(build)
                target.parent.mkdir(parents=True, exist_ok=True)
                path.replace(target)


if __name__ == '__main__':
    main()
