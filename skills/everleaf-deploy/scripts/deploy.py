"""Install a new isolated user instance."""
import argparse, hashlib, http.client, json, os, re, secrets, shutil, socket
import subprocess, time
from pathlib import Path

ROOT = Path.cwd()
SSO = Path('automation/sso')
PUBLIC = 'papers.example.org'
SCRIPT = Path(__file__).resolve().parent

def need(condition, msg):
    if not condition:
        raise SystemExit(msg)

def manifest(root):
    result = {}
    for f in sorted(root.rglob('*')):
        need(not f.is_symlink(), 'Symlink in release: '+str(f))
        if '__pycache__' in f.parts or f.suffix=='.pyc':continue
        if f.is_file():
            result[str(f.relative_to(root))] = hashlib.sha256(f.read_bytes()).hexdigest()
    return result

def probe(host,port):
    for path,expected in [('/login',200),('/static/js/projects.js',200),('/vendor/pdfjs.js',200),
                          ('/api/projects',401),('/',303)]:
        conn = http.client.HTTPConnection('127.0.0.1',port,timeout=8)
        try:
            conn.request('GET',path,headers={'Host':host})
            resp = conn.getresponse()
            body = resp.read()
            if resp.status!=expected or (path=='/' and not (resp.getheader('Location') or '').startswith('/login')):
                raise RuntimeError(f'{path} got HTTP {resp.status}, expected {expected}')
            if path=='/login' and b'password' not in body: raise RuntimeError('Missing login form')
        finally:
            conn.close()

def check(instance):
    cfg=json.loads((instance/'instance.json').read_text())
    probe(cfg['host'],cfg['port'])
    print('Local service, assets and anonymous access checks passed',cfg['host'])

def validate_target(args):
    host=args.host.lower()
    need(re.fullmatch(r'(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}',host)
         and not host.endswith('.localhost'),'Use a DNS hostname without scheme or port')
    instance=args.dest.expanduser().resolve()
    need(ROOT.resolve() not in instance.parents,'Install outside the source checkout')
    # Keep this dependency-free preflight in sync with accounts.EMAIL.
    args.owner=args.owner.strip().lower()
    need(len(args.owner)<=254 and re.fullmatch(r"[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}",args.owner),
         'Enter a valid administrator email')
    need(re.fullmatch(r'/[A-Za-z0-9_./-]+',str(instance)) and not instance.exists(),'Choose a new absolute directory without spaces')
    need(1024<=args.port<=65535 and os.geteuid()!=0,'Use a non-root user and unprivileged port')
    need(len(str(instance/'.tinyleaf'/SSO/'state/members/1234567890/ipc/editor.sock').encode())<108,
         'Choose a shorter installation path for Linux workspace sockets')
    return host,instance

def install(args, password=None, acceptance=None):
    src=ROOT/'payload'
    need(src.is_dir() and manifest(src)==json.loads((ROOT/'manifest.json').read_text()),'Missing or modified payload')
    host,instance=validate_target(args)
    for cmd in ('uv','pdflatex','latexmk','synctex','git','bwrap'):
        need(shutil.which(cmd),'Missing executable: '+cmd)
    try:
        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
            sock.bind(('127.0.0.1',args.port))
            sock.listen(1)
    except OSError as exc:
        raise SystemExit('Cannot use this loopback port: '+str(exc)) from None
    isolation=subprocess.run(['/usr/bin/bwrap','--unshare-all','--ro-bind','/usr','/usr','--symlink','usr/lib','/lib','--symlink','usr/lib64','/lib64','--','/usr/bin/true'])
    need(isolation.returncode==0,'Worker isolation unavailable. Check user namespaces and the bubblewrap policy before installing.')
    service='everleaf-'+str(args.port)+'.service'
    unit=Path.home()/'.config/systemd/user'/service
    if args.enable:
        need(not unit.exists() and not unit.is_symlink(),'Service already exists')
        need(shutil.which('systemctl') and subprocess.run(['systemctl','--user','show-environment'],stdout=subprocess.DEVNULL).returncode==0,
             'User systemd unavailable. Log in as the service user or omit --enable.')
    instance.mkdir(parents=True,mode=0o700)
    app=instance/'.tinyleaf'
    shutil.copytree(src,app,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    for name in ('reset-password','setup-gmail'):
        (app/SSO/name).chmod(0o700)
    for name in ('fast/tinyleaf/server.py','fast/tinyleaf/static/everleaf.mjs',
                 'automation/sso/accounts.py','automation/sso/settings.html','automation/sso/gmail_sender.py','automation/sso/password_cli.py'):
        f=app/name
        need(PUBLIC in f.read_text(),'Review domain binding in '+name)
        f.write_text(f.read_text().replace(PUBLIC,host))
    subprocess.run(['uv','venv','--managed-python','--python','3.10',app/'venv'],check=True)
    py=app/'venv/bin/python'
    subprocess.run(['uv','pip','install','--python',py,'--target',app/SSO/'lib','-r',app/SSO/'requirements.txt'],check=True)
    project=instance/'Welcome'
    project.mkdir()
    shutil.copyfile(SCRIPT/'welcome.tex',project/'main.tex')
    (app/'token').write_text(secrets.token_urlsafe(36))
    env=dict(os.environ,PYTHONPATH=os.pathsep.join(str(app/p) for p in ('fast',SSO,SSO/'lib')))
    env['PYTHONDONTWRITEBYTECODE']='1'
    subprocess.run([py,SCRIPT/'preflight.py'],env=env,cwd=app,check=True)
    if callable(password):
        password = password()
    subprocess.run([py,SCRIPT/'owner.py',args.owner],env=env,cwd=app,check=True,
                   input=(password+'\n').encode() if password is not None else None)
    (instance/'instance.json').write_text(json.dumps(dict(host=host,port=args.port)))
    run=instance/'run'
    run.write_text(f'''#!/bin/bash
set -eu
umask 077
cd {app}
export PYTHONPATH="$PWD/fast:$PWD/automation/sso:$PWD/automation/sso/lib"
exec venv/bin/python -m tinyleaf.cli {project} --no-docker --host 127.0.0.1 --port {args.port} --allowed-host {host} --no-browser --config-dir "$PWD/config" --browse-root {project} --token-file "$PWD/token"
''')
    run.chmod(0o700)
    (instance/service).write_text(f'''[Unit]
Description=Everleaf {host}
[Service]
WorkingDirectory={app}
ExecStart={run}
UMask=0077
Restart=on-failure
RestartSec=5
[Install]
WantedBy=default.target
''')
    with (instance/'smoke.log').open('w') as log:
        proc=subprocess.Popen([run],stdout=log,stderr=log)
        try:
            for _ in range(60):
                need(proc.poll() is None,'Startup failed. Inspect smoke.log')
                try:check(instance);break
                except ConnectionRefusedError:time.sleep(.5)
            else:raise SystemExit('Startup timeout')
            if acceptance:
                acceptance(host, args.port, args.owner, password)
        finally:
            proc.terminate()
            proc.wait(timeout=15)
    if args.enable:
        unit.parent.mkdir(parents=True,exist_ok=True)
        with unit.open('x') as f:f.write((instance/service).read_text())
        subprocess.run(['systemctl','--user','daemon-reload'],check=True)
        subprocess.run(['systemctl','--user','enable','--now',service],check=True)
        for _ in range(60):
            try:check(instance);break
            except ConnectionRefusedError:time.sleep(.5)
        else:raise SystemExit('Check systemctl --user status '+service)
    print('Installed',instance,'systemd enabled' if args.enable else 'smoke test only, service stopped')

if __name__=='__main__':
    os.umask(0o077)
    parser=argparse.ArgumentParser()
    sub=parser.add_subparsers(dest='cmd',required=True)
    sub.add_parser('verify')
    sub.add_parser('check').add_argument('dest',type=Path)
    install_parser=sub.add_parser('install')
    install_parser.add_argument('--dest',type=Path,required=True)
    install_parser.add_argument('--host',required=True)
    install_parser.add_argument('--port',type=int,default=18473)
    install_parser.add_argument('--owner',required=True)
    install_parser.add_argument('--enable',action='store_true')
    args=parser.parse_args()
    if args.cmd=='verify':
        need(manifest(ROOT/'payload')==json.loads((ROOT/'manifest.json').read_text()),'Missing or modified payload')
        print('Payload verified')
    elif args.cmd=='check':check(args.dest)
    else:install(args)
