"""One command for everybody, on Mac, Windows or Linux. Run it from anywhere with any Python 3.9 or newer (on Windows type python, not python3).

  python3 tools/dev.py setup          once per computer: makes .venv in this folder and puts playwright in it (needs internet; uses your installed Chrome)
  python3 tools/dev.py play           serves the game on this computer only: http://localhost:8710/web/index.html   (Ctrl+C stops it; play 9000 for another port)
  python3 tools/dev.py check          the checks to run before handing over
  python3 tools/dev.py test ...       tests/run.py with the same arguments
  python3 tools/dev.py shot ...       tools/shot.py with the same arguments
  python3 tools/dev.py deploy ...     put the game on a shared computer for two players far apart: see the top of tools/deploy.py
  python3 tools/dev.py run FILE ...   any other Python script of ours
play needs no setup."""
import functools, http.server, os, pathlib, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent; V = R / '.venv'; PY = V / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
CHECKS = ['tests/money.test.js', 'tests/fuzz.test.js', 'tests/host.test.js', 'tests/cheat.test.js', 'tests/same.test.js']
def call(*a):
    if not PY.exists(): sys.exit('Run this first: python3 tools/dev.py setup')
    return subprocess.call([str(PY), *a], cwd=R, env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8'}  # Windows can get these wrong
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
def main(a):
    what, rest = (a[0], a[1:]) if a else ('', [])
    if what == 'setup':
        if not PY.exists(): subprocess.check_call([sys.executable, '-m', 'venv', str(V)])
        subprocess.check_call([str(PY), '-m', 'pip', 'install', '-q', '--disable-pip-version-check', '-r', str(R / 'tools/requirements.txt')]); print('Ready. Next: python3 tools/dev.py check'); return 0
    if what == 'play':
        port = int(rest[0]) if rest else 8710
        try: s = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=str(R)))
        except OSError: sys.exit(f'Port {port} is busy. The game may already be running, or try: python3 tools/dev.py play {port + 1}')
        print(f'http://localhost:{port}/web/index.html   (Ctrl+C stops it)', flush=True)
        try: s.serve_forever()
        except KeyboardInterrupt: return 0
    if what == 'check': return call('tests/run.py', '--t=120', '-j', '3', *CHECKS)
    if what == 'test': return call('tests/run.py', *rest)
    if what == 'shot': return call('tools/shot.py', *rest)
    if what == 'deploy': return subprocess.call([sys.executable, str(R / 'tools/deploy.py'), *rest])
    if what == 'run' and rest: return call(*rest)
    print(__doc__); return 0 if what in ('', 'help') else 2
if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
