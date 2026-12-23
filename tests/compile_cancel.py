"""Cancel a disposable compile while a child is being launched."""
import asyncio
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'payload/fast/tinyleaf'))
import compiler


async def check(root, validate):
    job = compiler.CompileJob('test', root, 'main.tex', 'latexmk', False, '')
    job.texlive = 'System'
    job.options = {'validate'} if validate else set()
    spawn = asyncio.create_subprocess_exec
    started = asyncio.Event()
    release = asyncio.Event()
    child = None

    async def delayed(*cmd, **options):
        nonlocal child
        assert cmd[0] == ('chktex' if validate else 'latexmk')
        assert bool(options.get('start_new_session')) == (not validate)
        child = await spawn(sys.executable, '-c', 'import time;time.sleep(8)', **options)
        started.set()
        await release.wait()
        return child

    with patch.object(asyncio, 'create_subprocess_exec', delayed):
        task = asyncio.create_task(compiler._run_compile(job))
        try:
            await asyncio.wait_for(started.wait(), 3)
            job.cancel()
            release.set()
            await asyncio.wait_for(task, 3)
            assert child.returncode < 0
            assert job.status == 'cancelled'
        finally:
            release.set()
            if child and child.returncode is None:
                child.kill()
                await child.wait()


with TemporaryDirectory() as root:
    for validate in [False, True]:
        asyncio.run(check(root, validate))
print('PASS cancellation during compiler and validator launch terminates the process')


async def check_output(root, options, code, write):
    job = compiler.CompileJob('test', root, 'main.tex', 'latexmk', False, '')
    job.texlive = 'System'
    job.options = options
    folder = 'build/scratch' if options else '.'
    pdf = Path(root, folder, 'main.pdf')
    pdf.parent.mkdir(parents=True, exist_ok=True)
    pdf.write_bytes(b'%PDF-old')
    spawn = asyncio.create_subprocess_exec

    async def run(*cmd, **kwargs):
        out = next((arg.split('=', 1)[1] for arg in cmd if arg.startswith('-outdir=')), '.')
        if write:
            Path(root, out, 'main.pdf').write_bytes(b'%PDF-new partial')
        return await spawn(sys.executable, '-c', f'raise SystemExit({code})', **kwargs)

    with patch.object(asyncio, 'create_subprocess_exec', run):
        await compiler._run_compile(job)
    assert job.status == ('error' if code else 'success')
    if code and (not write or options):
        assert job.pdf_path is None, job.pdf_path
        assert pdf.read_bytes() == b'%PDF-old'
    else:
        assert job.pdf_path == 'main.pdf'


with TemporaryDirectory() as root:
    asyncio.run(check_output(root, set(), 1, False))
    asyncio.run(check_output(root, {'scratch'}, 1, True))
    asyncio.run(check_output(root, set(), 1, True))
    asyncio.run(check_output(root, set(), 0, False))
print('PASS failed builds exclude stale PDFs and keep fresh partial and up-to-date outputs')


async def long_line(root):
    job = compiler.CompileJob('test', root, 'main.tex', 'latexmk', False, '')
    job.texlive, job.options = 'System', set()
    spawn = asyncio.create_subprocess_exec

    async def run(*cmd, **kwargs):
        return await spawn(sys.executable, '-c',
            "import sys;sys.stdout.buffer.write(('题'*50000+'\\nwarning: next line').encode());open('main.pdf','wb').write(b'%PDF')",
            **kwargs)

    with patch.object(asyncio, 'create_subprocess_exec', run):
        await asyncio.wait_for(compiler._run_compile(job), 5)
    if job.proc.returncode is None:
        await job.proc.communicate()
    assert job.status == 'success', job.log_lines[-1]['line'][:100]
    start = next(i for i,e in enumerate(job.log_lines) if e['line'].startswith('$ ')) + 1
    assert ''.join(entry['line'] for entry in job.log_lines[start:-1]) == '题'*50000
    assert job.log_lines[-1] == {'line':'warning: next line','level':'warning'}


async def nested_main(root):
    folder = Path(root, 'nested folder')
    folder.mkdir()
    (folder/'article.tex').write_text('Test')
    job = compiler.CompileJob('test', root, 'nested folder/article.tex', 'pdflatex', False, '')
    job.texlive, job.options = 'System', set()
    spawn = asyncio.create_subprocess_exec
    commands = []

    async def run(*cmd, **kwargs):
        commands.append((cmd[0], cmd[-1], Path(kwargs['cwd'])))
        return await spawn(sys.executable, '-c', "open('article.pdf','wb').write(b'%PDF')", **kwargs)

    with patch.object(compiler,'_has_latexmk',return_value=False), patch.object(asyncio,'create_subprocess_exec',run):
        await compiler._run_compile(job)
    assert job.status == 'success' and job.pdf_path == 'nested folder/article.pdf',commands
    assert commands[0] == ('pdflatex','article.tex',folder)
    assert commands[1] == ('bibtex','article',folder)


with TemporaryDirectory() as root:
    asyncio.run(nested_main(root))
    asyncio.run(long_line(root))
print('PASS nested direct compiler and multiline Unicode logs exceeding the stream limit')
