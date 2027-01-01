# Original: web/validation/quickstart/README.md
# Original: web/validation/quickstart/run.cjs
"""Compare two fresh original runs and the staged Blood web build."""

from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from hashlib import sha256
import os
from pathlib import Path
import subprocess
import tempfile
from threading import Thread

HERE = Path(__file__).resolve().parent
BUILD = HERE.parents[1] / 'web' / 'build'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_request(self, code='-', size='-'):
        if str(code).startswith(('4', '5')):
            super().log_request(code, size)


@contextmanager
def serve(root):
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()
            thread.join()


def run(*args, candidate=False):
    env = dict(os.environ, BLOOD_EXPECT_CALLS='1' if candidate else '0')
    subprocess.run(['node', HERE / 'run.cjs', *args], check=True, env=env)


def verify_pngs(out):
    expected = ['01-language', '02-main-menu', '03-world']
    if os.environ.get('BLOOD_OPTIONS') == '1':
        expected.extend(['options-gameplay', 'options-display', 'options-automation', 'options-language'])
    if os.environ.get('BLOOD_WORLD') == '1':
        expected.extend(['04-tutorial', '05-leader', '06-map', '07-overview',
                         '08-overview-stats', '09-overview-units', '10-map-return', '10-warrior-route',
                         '11-settler', '12-capital', '13-tech-tree', '14-capital-return',
                         '15-construction'])
    for name in expected:
        filename = name + '.png'
        original = (out / 'original' / filename).read_bytes()
        for label in ('repeat', 'port'):
            if (out / label / filename).read_bytes() != original:
                raise SystemExit(f'{filename} differs in {label} at the encoded PNG level')
        print(f'{filename} SHA-256 {sha256(original).hexdigest()}')


def main():
    original = BUILD / 'dist/js/webapp'
    port = BUILD / 'blood/site'
    for root in (original, port):
        for name in ('index.html', 'app.js'):
            if not (root / name).is_file():
                raise SystemExit(f'Missing {root / name}')
    out = Path(tempfile.mkdtemp(prefix='parity-', dir=BUILD / 'validation/blood'))
    print(f'Captures in {out}', flush=True)
    with serve(original) as url:
        run('capture', url, out / 'original')
        run('capture', url, out / 'repeat')
    run('compare', out / 'original', out / 'repeat')
    with serve(port) as url:
        run('capture', url, out / 'port', candidate=True)
    run('compare', out / 'original', out / 'port')
    verify_pngs(out)
    return out


if __name__ == '__main__':
    main()

