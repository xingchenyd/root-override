"""Check trusted, locally built releases in fresh directories, with no browser opened."""
import argparse
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path
from zipfile import ZipFile

sys.dont_write_bytecode = True
from release import BASE, MODEL, ROOT, file_hash


def require(condition, msg):
    if not condition:
        raise ValueError(msg)


def manifest(folder):
    sums = {}
    for line in (folder / 'SHA256SUMS.txt').read_text(encoding='ascii').splitlines():
        checksum, key = line.split('  ', maxsplit=1)
        require(re.fullmatch(r'[a-f0-9]{64}', checksum) and re.fullmatch(r'[\w.\-]+', key), line)
        require(key not in sums and file_hash(folder / key) == checksum, f'Invalid SHA-256: {key}')
        sums[key] = checksum
    return sums


def extract(path, temp, web):
    with ZipFile(path) as z:
        names = z.namelist()
        require(len(names) == len(set(names)), 'Duplicate archive entries')
        for item in names:
            require(not set(item.split('/')).intersection({'', '..', '.', 'evidence', 'node_modules',
                        '.git', '__pycache__', '.env'}) and '\\' not in item and ':' not in item, item)
        z.extractall(temp)
    here = temp if web else temp / BASE
    checks = json.loads((here / 'checksums.json').read_text(encoding='utf-8'))
    prefix = '' if web else BASE + '/'
    require(set(names) == {prefix + key for key in (*checks, 'checksums.json')}, 'Unexpected file list')
    for key, expected in checks.items():
        require(file_hash(here / key) == expected, 'Extracted hash mismatch: ' + key)
    return here


def assets(folder):
    for name in ('index.html', 'portrait.png', 'override.png', 'clock.png', 'abyss.png',
                 'sanctum.png', 'logotype.png', 'mark.svg', 'fonts/README.md',
                 'fonts/OFL-mashanzheng.txt', 'fonts/OFL-notoserifsc.txt',
                 'fonts/OFL-barlowcondensed.txt'):
        require((folder / name).is_file(), name)
    html = (folder / 'index.html').read_text(encoding='utf-8')
    require('src/main.js' not in html and 'src/style.css' not in html, 'Expected a compiled build')
    for name in re.findall(r"""(?:<img src=["']|<link rel="icon" href=["']|url\(["'])([^"']+)["']""", html):
        require((folder / name).is_file(), 'Missing asset: ' + name)


def run_cmd(cwd, script, hide_node):
    env = dict(os.environ)
    if hide_node:
        system = Path(os.environ['SYSTEMROOT']) / 'System32'
        env['PATH'] = os.pathsep.join((str(system), str(system / 'WindowsPowerShell/v1.0')))
    proc = subprocess.run([env.get('COMSPEC', 'cmd.exe'), '/d', '/c', script, '--check'],
                          cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, creationflags=subprocess.CREATE_NO_WINDOW,
                          timeout=120)
    if proc.returncode:
        raise RuntimeError(proc.stdout.decode('utf-8', errors='replace'))
    return proc.stdout


def model_smoke(here):
    # Launch a private copy on an unused loopback port to exclude other installations.
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    base = f'http://127.0.0.1:{port}'
    env = {k: v for k, v in os.environ.items() if k.upper() in {'SYSTEMROOT', 'WINDIR', 'TEMP', 'TMP'}}
    env['PATH'] = os.path.join(os.environ['SystemRoot'], 'System32')
    cmd = [here / 'brain/runtime/llama-server.exe', '--model', Path(MODEL).name,
           '--alias', 'qwen2.5-1.5b', '--offline', '--no-ui', '--no-agent', '--no-mmproj',
           '--host', '127.0.0.1', '--port', str(port), '--parallel', '1', '--threads', '4',
           '--ctx-size', '2048']
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    proc = subprocess.Popen(cmd, cwd=here / 'brain', env=env, stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
    try:
        for _ in range(120):
            require(proc.poll() is None, 'Extracted model process stopped early')
            try:
                with opener.open(base + '/health', timeout=2) as r:
                    if json.load(r)['status'] == 'ok':
                        break
            except OSError:
                pass
            time.sleep(.25)
        else:
            raise TimeoutError('Model did not finish loading')
        body = {'model': 'qwen2.5-1.5b', 'temperature': 0, 'max_tokens': 6,
                'messages': [{'role': 'user', 'content': 'Player dashes 5 times. Choose dash or still.'}],
                'grammar': 'root ::= ("dash" | "still")'}
        req = urllib.request.Request(base + '/v1/chat/completions', data=json.dumps(body).encode(),
                                    headers={'Content-Type': 'application/json'})
        with opener.open(req, timeout=20) as r:
            choice = json.load(r)['choices'][0]['message']['content'].strip()
        require(choice in ('dash', 'still'), 'Invalid constrained response')
        print('PASS independent model inference:', choice, flush=True)
    finally:
        proc.terminate()
        proc.wait(timeout=10)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'release')
    parser.add_argument('--model', action='store_true', help='Also test the bundled model in isolation.')
    parser.add_argument('--split', action='store_true', help='Restore and verify split distribution in isolation.')
    args = parser.parse_args()
    folder = args.out.resolve()
    sums = manifest(folder)
    for tag in ('Web', 'Source', 'Win64', 'Win64-Lite'):
        name = f'{BASE}-{tag}.zip'
        if tag == 'Win64-Lite' and name not in sums:
            continue
        require(name in sums, 'Missing archive ' + name)
        with tempfile.TemporaryDirectory(prefix='游戏 test ') as tmp:
            here = extract(folder / name, Path(tmp), tag == 'Web')
            require((here / 'README.md').is_file(), 'Missing README')
            assets(here if tag == 'Web' else here / 'dist')
            if tag != 'Web':
                require((here / MODEL).exists() == (tag == 'Win64'), 'Unexpected model packaging')
                require((here / '下载模型.cmd').exists() == (tag == 'Win64-Lite'), 'Unexpected installer packaging')
                if tag.startswith('Win64'):
                    require((here / 'runtime/LICENSE-Node.txt').is_file(), 'Missing Node license')
                out = run_cmd(here, '启动游戏.cmd', tag.startswith('Win64'))
                require(b'PASS: extracted game' in out, 'Launcher did not complete startup check')
                if tag == 'Win64' and args.model:
                    model_smoke(here)
            print('PASS', name, flush=True)
    if args.split:
        import shutil
        parts = folder / 'split'
        files = manifest(parts)
        with tempfile.TemporaryDirectory(prefix='分片 test ') as tmp:
            for key in files:
                shutil.copyfile(parts / key, Path(tmp) / key)
            run_cmd(tmp, 'Restore-Win64.cmd', True)
            name = f'{BASE}-Win64.zip'
            require(file_hash(Path(tmp) / name) == sums[name], 'Restored ZIP differs from full release')
            print('PASS split restore', len(files) - 1, 'parts')


if __name__ == '__main__':
    main()
