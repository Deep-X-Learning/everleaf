"""Local projects live in a private directory beside the history database."""
import io
import os
from pathlib import Path
import shutil
import tempfile
import zipfile
import zlib
import lzma

from tinyleaf._vendor.httpserver import abort


def store(config):
    return Path(config['config_dir']) / 'projects'


def valid(name):
    return (isinstance(name, str) and name and name == name.strip()
            and not name.startswith('.') and len(name.encode()) <= 180
            and not any(c in '<>/\\"?#' or ord(c) < 32 for c in name))


def resolve(config, name):
    main = Path(config['project_path'])
    if name == main.name:
        return str(main)
    if valid(name):
        path = store(config) / name
        if path.is_dir() and not path.is_symlink():
            return str(path)
    abort(404, 'Project not found')


def listing(config):
    from tinyleaf import git_ops
    from tinyleaf.revisions import EXTENSIONS
    root = store(config)
    paths = [Path(config['project_path'])]
    if root.is_dir():
        paths.extend(p for p in sorted(root.iterdir())
                     if valid(p.name) and p.is_dir() and not p.is_symlink())
    rows = []
    for path in paths:
        latest = 0
        for parent, dirs, files in os.walk(path):
            dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ('build','node_modules')]
            for file in files:
                if Path(file).suffix.lower() in EXTENSIONS:
                    try:
                        latest = max(latest, os.lstat(os.path.join(parent, file)).st_mtime)
                    except OSError:
                        pass
        from tinyleaf.handlers import _resolved_main, _read_project_config
        main = _resolved_main(str(path), _read_project_config(str(path)))
        pdf = None
        if main:
            for candidate in (Path(main).with_suffix(".pdf"), Path("build/tinyleaf") / Path(main).with_suffix(".pdf")):
                if not candidate.is_absolute() and ".." not in candidate.parts and (path / candidate).is_file():
                    pdf = str(candidate)
                    break
        rows.append(dict(name=path.name, path=str(path), exists=True, pdf=pdf,
                         git=git_ops.has_git(str(path)), modified=latest))
    return rows


def unpack(data, temp):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            items = [i for i in z.infolist() if not i.is_dir()]
            if len(items) > 5000 or sum(i.file_size for i in items) > 256*1024*1024:
                abort(413, 'Project too large')
            paths = []
            for i in items:
                parts = Path(i.filename).parts
                if not parts or Path(i.filename).is_absolute() or '..' in parts or '\\' in i.filename:
                    abort(400, 'Invalid archive path')
                if any(p.startswith('.') or p == '__MACOSX' for p in parts):
                    continue
                paths.append((i,parts))
            strip = int(len({p[0] for _,p in paths}) == 1 and all(len(p)>1 for _,p in paths))
            # Validate the effective paths after removing the archive wrapper.
            # Generated files alone cannot be selected as a document.
            if not any(p[-1].lower().endswith('.tex') and
                       not any(d in ('build','node_modules','__pycache__') for d in p[strip:-1])
                       for _,p in paths):
                abort(400, 'No .tex source file found')
            for item, parts in paths:
                target = temp.joinpath(*parts[strip:])
                target.parent.mkdir(parents=True, exist_ok=True)
                with z.open(item) as src, target.open('xb') as dst:
                    shutil.copyfileobj(src, dst)
    except (zipfile.BadZipFile, RuntimeError, OSError, ValueError, EOFError, zlib.error, lzma.LZMAError):
        abort(400, 'Cannot unpack this ZIP file')


def create(config, name, data=None):
    if not valid(name):
        abort(400,'Invalid project name')
    root = store(config)
    root.mkdir(mode=0o700, exist_ok=True)
    target = root / name
    if name == Path(config['project_path']).name or os.path.lexists(target):
        abort(409,'Project already exists')
    with tempfile.TemporaryDirectory(dir=root,prefix='.creating-') as work:
        temp = Path(work) / 'src'
        temp.mkdir()
        if data is None:
            (temp/'main.tex').write_text('\\documentclass{article}\n\n\\begin{document}\n\nHello, World!\n\n\\end{document}\n')
        else:
            unpack(data,temp)
        from tinyleaf.handlers import _detect_main_file
        main_file = _detect_main_file(temp)
        try:
            temp.rename(target)
        except OSError:
            abort(409,'Project could not be created')
    return {'name': name, 'main_file': main_file}
