"""Single workspace server inside a private mount, PID and network namespace."""
import os
import resource
from pathlib import Path
from tinyleaf import server

os.umask(0o077)
resource.setrlimit(resource.RLIMIT_AS,(1536*1024**2,1536*1024**2))
resource.setrlimit(resource.RLIMIT_FSIZE,(512*1024**2,512*1024**2))
resource.setrlimit(resource.RLIMIT_CORE,(0,0))
root=Path('/work/Welcome')
if not root.exists():
    root.mkdir()
    (root/'main.tex').write_text('\\documentclass{article}\n\\begin{document}\nWelcome to your private workspace!\n\\end{document}\n')
from tinyleaf import live
server.run_server(dict(mode='single',project_path=str(root),config_dir='/work/config',
    host='127.0.0.1',port=0,allowed_hosts=[],use_docker=False,docker_image='',
    browse_roots=['/work'],read_only=False,token=None,worker_socket='/ipc/editor.sock'))
