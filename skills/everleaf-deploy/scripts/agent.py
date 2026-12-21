"""Noninteractive deployment of a new instance, diagnostics and acceptance."""
import argparse
import http.client
import json
import os
from pathlib import Path
import platform
import secrets
import shutil
import socket
import string
import subprocess
import sys
import tempfile

import deploy
from deploy import need

PACKAGES = {
    'git': 'git', 'pdflatex': 'texlive-latex-base', 'latexmk': 'latexmk',
    'synctex': 'texlive-binaries', 'bwrap': 'bubblewrap', 'kpsewhich': 'texlive-binaries',
}
TEX = ['texlive-latex-extra', 'texlive-fonts-recommended', 'texlive-xetex',
       'texlive-luatex', 'texlive-bibtex-extra', 'biber', 'ghostscript']


def run(*args, **kwargs):
    subprocess.run(args, check=True, stdin=subprocess.DEVNULL, **kwargs)


def environment(prepare, persistent):
    need(platform.system() == 'Linux' and platform.machine() == 'x86_64',
         'Use a Linux x86-64 host with unprivileged user namespaces.')
    need(os.geteuid() != 0, 'Use a dedicated non-root service account.')
    run('bash', 'setup.sh', 'verify')
    bindir = os.environ.get('PIPX_BIN_DIR') or str(Path.home()/'.local/bin')
    os.environ['PATH'] = os.environ['PATH'] + os.pathsep + bindir
    missing = {pkg for cmd, pkg in PACKAGES.items() if not shutil.which(cmd)}
    if not shutil.which('uv') and not shutil.which('pipx'):
        missing.add('pipx')
    if prepare:
        need(shutil.which('apt-get') and shutil.which('sudo'),
             'For automatic package setup use Debian/Ubuntu with sudo, or install dependencies separately.')
        run('sudo', '-n', 'apt-get', 'update')
        run('sudo', '-n', 'apt-get', 'install', '-y', '--no-remove', 'ca-certificates',
            *sorted(missing), *TEX)
    elif missing:
        sys.exit('Missing packages: ' + ', '.join(sorted(missing)) + '. See docs/install.md or use --prepare.')
    if not shutil.which('uv'):
        need(prepare, 'Install uv with pipx or use --prepare.')
        run('pipx', 'install', 'uv')
    if prepare:
        run('uv', 'python', 'install', '3.10')
    need(subprocess.run(['uv', 'python', 'find', '--managed-python', '3.10'],
                        stdout=subprocess.DEVNULL).returncode == 0,
         'Run uv python install 3.10 as the service user.')
    for file in ['article.cls', 'booktabs.sty', 'geometry.sty', 'hyperref.sty', 'amsmath.sty']:
        need(subprocess.run(['kpsewhich', file], stdout=subprocess.DEVNULL).returncode == 0,
             'Missing ' + file + '. Install the TeX packages in docs/install.md.')
    need(subprocess.run(['/usr/bin/bwrap', '--unshare-all', '--ro-bind', '/usr', '/usr',
                         '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib64', '/lib64',
                         '--', '/usr/bin/true']).returncode == 0,
         'Isolation unavailable. Check the host policy in docs/operations.md.')
    if persistent:
        need(shutil.which('systemctl') and subprocess.run(
            ['systemctl','--user','show-environment'], stdout=subprocess.DEVNULL).returncode == 0,
            'No user service manager. Log into the service account with a systemd user session.')
    print('PASS host, dependencies, managed Python and worker isolation', flush=True)


def verify_owner(host, port, owner, password):
    # Use only the fresh local smoke process, never a public URL or an existing project.
    headers = {'Host': host, 'Origin': 'https://' + host, 'Content-Type': 'application/json'}

    def request(path, data=None, status=200):
        conn = http.client.HTTPConnection('127.0.0.1', port, timeout=90)
        try:
            body = json.dumps(data) if data is not None else None
            conn.request('POST' if body else 'GET', path, body, headers)
            res = conn.getresponse()
            need(res.status == status, f'{path} returned {res.status}, expected {status}')
            if path == '/account/login':
                headers['Cookie'] = res.getheader('Set-Cookie', '').split(';')[0]
                need(headers['Cookie'].startswith('__Host-workspace='), 'Missing login session')
            return res.read()
        finally:
            conn.close()

    request('/account/login', {'email': owner, 'password': password})
    try:
        request('/api/projects')
        base = '/api/projects/Welcome/compile'
        job = json.loads(request(base, {'main_file': 'main.tex'}))['compile_id']
        stream = request(base + '/' + job + '/stream').decode().replace('\r\n', '\n')
        done = [json.loads(frame.split('data: ', 1)[1]) for frame in stream.split('\n\n')
                if frame.startswith('event: done\ndata: ')]
        need(done and done[-1].get('status') == 'success', 'Welcome compilation failed. Inspect smoke.log and TeX packages.')
        pdf = done[-1].get('pdf_url', '')
        need(pdf.startswith('/api/projects/Welcome/output/') and request(pdf).startswith(b'%PDF-'),
             'Welcome PDF could not be downloaded.')
    finally:
        request('/api/auth/logout', {})
    request('/api/projects', status=401)
    print('PASS owner login, compile stream, PDF download and logout', flush=True)


def accept(site, https, service):
    cfg = json.loads((site/'instance.json').read_text())
    deploy.check(site)
    if service:
        unit = f"everleaf-{cfg['port']}.service"
        for action in ('is-active', 'is-enabled'):
            run('systemctl', '--user', action, '--quiet', unit)
        actual = subprocess.check_output(['systemctl','--user','show',unit,
                                          '--property=WorkingDirectory','--value'], text=True).strip()
        need(Path(actual) == site/'.tinyleaf', 'Unit points to another instance.')
        print('PASS enabled and active', unit)
    if https:
        for route, code in [('/login', 200), ('/api/projects', 401)]:
            conn = http.client.HTTPSConnection(cfg['host'], timeout=15)
            try:
                conn.request('GET', route)
                res = conn.getresponse()
                need(res.status == code, f'HTTPS {route} returned {res.status}, expected {code}. Check the proxy or access gateway.')
                if route == '/login':
                    need(b'password' in res.read(), 'HTTPS did not return the login form.')
            finally:
                conn.close()
        print('PASS trusted HTTPS and anonymous access checks')


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(required=True, dest='action')
    doctor = commands.add_parser('doctor')
    auto = commands.add_parser('auto')
    check = commands.add_parser('accept')
    for cmd in (doctor, auto):
        cmd.add_argument('--prepare', action='store_true', help='Install host packages with sudo -n and prepare uv')
    for cmd in (check, auto):
        cmd.add_argument('--dest', type=Path, default=Path.home()/'everleaf-site')
    for cmd in (doctor, check):
        cmd.add_argument('--service', action='store_true')
    check.add_argument('--https', action='store_true')
    auto.add_argument('--host', required=True)
    auto.add_argument('--owner', required=True)
    auto.add_argument('--port', type=int)
    auto.add_argument('--trial', action='store_true', help='Stop after testing instead of enabling systemd')
    auto.add_argument('--password-stdin', action='store_true')
    args = parser.parse_args()
    if args.action == 'accept':
        return accept(args.dest.expanduser().resolve(), args.https, args.service)
    if args.action == 'doctor':
        return environment(args.prepare, args.service)
    args.enable = not args.trial
    site = args.dest.expanduser().absolute()
    need(not site.exists() and not site.is_symlink(), 'Destination exists. Use accept for a running instance or a new directory.')
    need(site.resolve() != deploy.ROOT and deploy.ROOT not in site.resolve().parents, 'Install outside the checkout.')
    if args.port is None:
        for port in range(18473, 18573):
            unit = Path.home()/'.config/systemd/user'/f'everleaf-{port}.service'
            if unit.exists() or unit.is_symlink():
                continue
            with socket.socket() as sock:
                try:
                    sock.bind(('127.0.0.1', port))
                except OSError:
                    continue
                args.port = port
                break
        need(args.port, 'Specify a free --port.')
    deploy.validate_target(args)
    if args.password_stdin:
        need(not sys.stdin.isatty(), 'Pipe one password from a secret manager.')
        password = sys.stdin.readline().rstrip('\r\n')
        need(password, 'Empty password on stdin.')
    else:
        password = lambda: create_password(args.owner, site.resolve())
    environment(args.prepare, args.enable)
    print('Selected loopback port', args.port, flush=True)
    deploy.install(args, password, verify_owner)
    if args.enable:
        accept(site.resolve(), False, True)
    else:
        print('PASS trial stopped. No persistent service was enabled.')


def create_password(owner, site):
    folder = Path.home()/'.config/everleaf'
    for root in (deploy.ROOT, site):
        need(root != folder.resolve() and root not in folder.resolve().parents,
             'Keep the private password directory outside the checkout and site.')
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    need(not folder.is_symlink() and folder.stat().st_uid == os.getuid()
         and not folder.stat().st_mode & 0o077, 'Use a private ~/.config/everleaf directory.')
    alphabet = [c for c in string.ascii_letters + string.digits if c.lower() != owner[0].lower()]
    password = ''.join(secrets.choice(alphabet) for _ in range(48))
    with tempfile.NamedTemporaryFile(mode='w', dir=folder, prefix='owner-', delete=False) as f:
        f.write(password+'\n')
    print('Private initial password file (rotate after login):', f.name, flush=True)
    return password


if __name__ == '__main__':
    try:
        main()
    except subprocess.CalledProcessError as exc:
        sys.exit(f'{Path(exc.cmd[0]).name} exited with {exc.returncode}. See skills/everleaf-deploy/SKILL.md.')
    except (OSError, RuntimeError, ValueError, KeyError, http.client.HTTPException) as exc:
        sys.exit(f'Deployment failed: {exc}. See skills/everleaf-deploy/SKILL.md.')
