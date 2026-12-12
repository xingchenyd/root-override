"""Verify trusted local Lost City releases in clean folders on Windows x64."""
import argparse
import importlib.util
import re
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
from package import BASE, CMD, DEST, DIST, REQUIRED, ROOT
from release import MODEL

spec = importlib.util.spec_from_file_location('check_release', ROOT / 'tools/check-release.py')
checks = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checks)


def verify_site(folder):
    for name in REQUIRED:
        checks.require((folder / name).is_file(), 'Missing asset: ' + name)
    fonts = folder / 'fonts'
    checks.require(any(fonts.glob('*.woff2')) and any(fonts.glob('OFL-*.txt')), 'Missing fonts')
    html = (folder / 'index.html').read_text(encoding='utf-8')
    checks.require(not re.search(r'<script\b[^>]*\bsrc=', html), 'Expected an inline Web build')
    pattern = r'''["'](?:\./)?((?:art|fonts)/[\w.-]+\.(?:png|woff2)|mark\.svg)["']'''
    for name in re.findall(pattern, html):
        checks.require((folder / name).is_file(), 'Unresolved asset: ' + name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DEST)
    parser.add_argument('--model', action='store_true',
                        help='Also check the packaged CPU model on a fresh private port.')
    args = parser.parse_args()
    folder = args.out.resolve()
    sums = checks.manifest(folder)
    checks.require(set(sums) == {f'{BASE}-{tag}.zip' for tag in ('Web', 'Win64')},
                   'Expected a complete Web + Win64 pair')
    for name in sums:
        win = name.endswith('-Win64.zip')
        with tempfile.TemporaryDirectory(prefix='失控之城 test ') as scratch:
            # Both packages intentionally put their entry point at ZIP root.
            root = checks.extract(folder / name, Path(scratch), True)
            for key in ('README.md', 'NOTICE.md'):
                checks.require((root / key).is_file(), 'Missing ' + key)
            verify_site(root / DIST if win else root)
            if win:
                for key in (CMD, MODEL, 'city/launcher.mjs', 'city/brain.js', 'city/server.mjs',
                            'runtime/node.exe', 'runtime/LICENSE-Node.txt', 'brain/start.mjs',
                            'brain/LICENSE-Qwen.txt', 'brain/LICENSE-llama.cpp.txt',
                            'brain/runtime/LICENSE-LLVM-OpenMP', 'brain/runtime/llama-server.exe'):
                    checks.require((root / key).is_file(), 'Missing ' + key)
                output = checks.run_cmd(root, CMD, True)
                checks.require(b'PASS: extracted Lost City' in output, 'Launcher did not start')
                if args.model:
                    checks.model_smoke(root)
            else:
                for key in ('runtime', 'brain', 'city', CMD):
                    checks.require(not (root / key).exists(), 'Unexpected Web entry: ' + key)
            print('PASS', name, flush=True)


if __name__ == '__main__':
    main()
