"""Build both Lost City archives after compiling city/dist on Windows x64."""
import argparse
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from release import (ROOT, checked_file, files, node_runtime, brain_runtime, pack,
                     windows_cmd, write_sums, file_hash)

BASE = 'RootOverride-LostCity'
DEST = ROOT / 'release' / 'city'
CMD = '启动失控之城.cmd'
DIST = 'city/dist/'
REQUIRED = ('index.html', 'mark.svg', 'art/key.png', 'art/sky.png',
            'art/credits.md', 'fonts/README.md')
PATTERNS = ('index.html', 'mark.svg', 'art/*.png', 'art/*.md',
            'fonts/*.woff2', 'fonts/OFL-*.txt', 'fonts/README.md')


def assembled():
    dist = files(tuple(DIST + name for name in PATTERNS))
    for name in REQUIRED:
        checked_file(DIST + name)
    for file in files(('city/art/*.png', 'city/art/*.md')):
        target = DIST + file.removeprefix('city/')
        if target not in dist or file_hash(dist[target]) != file_hash(ROOT / file):
            raise ValueError('Rebuild stale city asset: ' + file)
    if not any(key.endswith('.woff2') for key in dist):
        raise ValueError('No bundled fonts')
    if not any(key.startswith(DIST + 'fonts/OFL-') for key in dist):
        raise ValueError('Missing font license')
    docs = {'README.md': checked_file('city/README.md'), 'NOTICE.md': checked_file('NOTICE.md')}
    web = docs | {key.removeprefix(DIST): path for key, path in dist.items()}
    runtime = {key: checked_file(key) for key in (
        'city/launcher.mjs', 'city/server.mjs', 'city/brain.js',
        'brain/start.mjs', 'brain/install.mjs', 'brain/smoke.mjs',
        'brain/README.md', 'brain/LICENSE-Qwen.txt', 'brain/LICENSE-llama.cpp.txt'
    )}
    runtime[CMD] = windows_cmd(checked_file('city/' + CMD).read_text(encoding='ascii'))
    runtime['city/package.json'] = b'{"type":"module","private":true}\n'
    # These shared helpers reject any change in the pinned model, CPU library
    # contents or missing Node.js license before creating a distributable ZIP.
    portable = docs | dist | runtime | node_runtime() | brain_runtime()
    return {'Web': web, 'Win64': portable}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DEST)
    dest = parser.parse_args().out.resolve()
    dest.mkdir(parents=True, exist_ok=True)
    items = assembled()
    with tempfile.TemporaryDirectory(dir=dest) as scratch:
        folder = Path(scratch)
        hashes = {}
        for tag, members in items.items():
            name = f'{BASE}-{tag}.zip'
            hashes[name] = pack(folder / name, members, '')
        write_sums(folder, hashes)
        for name in (*hashes, 'SHA256SUMS.txt'):
            (folder / name).replace(dest / name)
    print(dest)


if __name__ == '__main__':
    main()
