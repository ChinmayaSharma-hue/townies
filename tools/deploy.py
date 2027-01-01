"""Puts the game on a Linux computer that both players can reach over Tailscale, or updates it there. Needs ssh to it, and python3, tailscale and cron on it; no admin rights.
  python3 tools/dev.py deploy USER@HOST            copy the game, (re)start it, show the address
  python3 tools/dev.py deploy USER@HOST --codes    show the two sign-in codes
  python3 tools/dev.py deploy USER@HOST --remove   stop it and take it out of cron; the town stays in ~/townies/data
Everything lives in ~/townies there: app (replaced each time), data (the town, codes, 14 daily backups, log.txt). Cron starts it again within a minute after a crash or reboot.
It listens only on the Tailscale address. An update that changes engine/ changes how a town already being played works out: agree on it first."""
import io, pathlib, subprocess, sys, tarfile, time
R = pathlib.Path(__file__).resolve().parent.parent; PORT = 8710
STOP = 'if [ -f ~/townies/pid ] && grep -qa home.py /proc/$(cat ~/townies/pid)/cmdline 2>/dev/null; then kill $(cat ~/townies/pid); for i in 1 2 3 4 5 6 7 8 9 10; do kill -0 $(cat ~/townies/pid) 2>/dev/null || break; sleep .3; done; fi\n'
def ssh(target, script, data=None): return subprocess.run(['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', target, script], input=data, stdout=subprocess.PIPE, check=True).stdout.decode()
def main(a):
    if not a or a[0].startswith('-'): sys.exit(__doc__)
    t = a[0]; host = t.split('@')[-1]
    if not all(c.isalnum() or c in '.-_' for c in host): sys.exit('That does not look like a host name.')
    if '--codes' in a: return print(ssh(t, 'python3 ~/townies/app/server/home.py --data ~/townies/data --codes'))
    if '--remove' in a: return print(ssh(t, '(crontab -l 2>/dev/null | grep -v townies/run.sh) | crontab -\n' + STOP + 'echo Stopped. The town is still in ~/townies/data'))
    skip = {'SPOILERS.md', 'dev.html', 'store-local.js', '.DS_Store'}; b = io.BytesIO()
    with tarfile.open(fileobj=b, mode='w:gz') as z:
        for d in ('engine', 'web'):
            for p in sorted((R / d).rglob('*')):
                if p.is_file() and p.name not in skip and '__pycache__' not in p.parts: z.add(p, p.relative_to(R))
        z.add(R / 'server/home.py', 'server/home.py')
    run = f'''#!/bin/sh
cd "$HOME/townies" || exit 1
ip=$(tailscale ip -4 2>/dev/null | head -1); [ -n "$ip" ] || exit 1
echo $$ > pid
[ "$(stat -c %s data/log.txt 2>/dev/null || echo 0)" -gt 1000000 ] && mv data/log.txt data/log.old.txt
exec python3 app/server/home.py --bind "$ip" --port {PORT} --names "{host},{host.split('.')[0]},$ip" --data data >> data/log.txt 2>&1
'''
    print(f'Copying {len(b.getvalue()) // 1024} KB'); ssh(t, 'umask 077; mkdir -p ~/townies/data && cd ~/townies && rm -rf app.new && mkdir app.new && tar xzf - -C app.new', b.getvalue()); ssh(t, 'umask 077; cat > ~/townies/run.sh && chmod 700 ~/townies/run.sh', run.encode())
    print(ssh(t, STOP + f'''cd ~/townies && rm -rf app.old && ([ ! -d app ] || mv app app.old) && mv app.new app
(crontab -l 2>/dev/null | grep -v townies/run.sh; echo '* * * * * flock -n $HOME/townies/lock $HOME/townies/run.sh') | crontab -
setsid flock -n ~/townies/lock ~/townies/run.sh < /dev/null > /dev/null 2>&1 &
ip=$(tailscale ip -4 | head -1); for i in $(seq 40); do python3 -c "import urllib.request as u;u.urlopen('http://$ip:{PORT}/',timeout=3)" 2>/dev/null && ok=1 && break; sleep .5; done; tail -2 ~/townies/data/log.txt; [ -n "$ok" ] && echo Running || echo NOT RUNNING''')); print(f'http://{host}:{PORT}')
if __name__ == '__main__': main(sys.argv[1:])
