"""Cancel a disposable compile while a child is being launched."""
import asyncio
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'payload/fast'))
from tinyleaf import compiler


async def check(root, validate):
    job = compiler.CompileJob('test', root, 'main.tex', 'latexmk', False, '')
    job.texlive = 'System'
    job.options = {'validate'} if validate else set()
    spawn = asyncio.create_subprocess_exec
    pdf = Path(root, 'main.pdf')
    plain = Path(root, 'main.synctex')
    compressed = Path(root, 'main.synctex.gz')
    pdf.write_bytes(b'original')
    plain.write_bytes(b'mapping')
    started = asyncio.Event()
    release = asyncio.Event()
    child = None

    async def delayed(*cmd, **options):
        nonlocal child
        assert cmd[0] == ('chktex' if validate else 'latexmk')
        assert bool(options.get('start_new_session')) == (not validate)
        child = await spawn(sys.executable, '-c', 'import time;time.sleep(8)', **options)
        if not validate:
            pdf.write_bytes(b'partial')
            plain.unlink()
            compressed.write_bytes(b'partial mapping')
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
            assert pdf.read_bytes() == b'original'
            assert plain.read_bytes() == b'mapping' and not compressed.exists()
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


async def preview_recovery(root):
    source = Path(root, 'main.tex')
    pdf = source.with_suffix('.pdf')
    sync = source.with_suffix('.synctex.gz')

    async def build(text, halt=False):
        source.write_text('\\documentclass{article}\n\\begin{document}\n' + text + '\n\\end{document}\n')
        job = compiler.CompileJob('test', root, 'main.tex', 'latexmk', False, '')
        job.texlive, job.options = 'System', {'halt'} if halt else set()
        await compiler._run_compile(job)
        return job

    assert (await build('Original')).status == 'success'
    original = pdf.read_bytes(), sync.read_bytes()
    for halt in (True, False):
        job = await build(r'\badEverleafCommand Partial ' + str(halt), halt)
        assert job.status == 'error' and not job.pdf_path
        assert 'Undefined control sequence' in source.with_suffix('.log').read_text()
        assert (pdf.read_bytes(), sync.read_bytes()) == original
    assert (await build('\n\nUpdated manuscript')).status == 'success'
    assert pdf.read_bytes() != original[0] and sync.read_bytes() != original[1]


with TemporaryDirectory() as root:
    asyncio.run(preview_recovery(root))
print('PASS failed builds preserve PDF and SyncTeX until the next successful compile')

async def incomplete_scratch(root, fail_move):
    # A successful process exit does not guarantee a complete output set.
    target = Path(root, 'build', 'scratch')
    target.mkdir(parents=True)
    pdf = target / 'main.pdf'
    sync = target / 'main.synctex.gz'
    pdf.write_bytes(b'old PDF')
    sync.write_bytes(b'old mapping')
    job = compiler.CompileJob('scratch', root, 'main.tex', 'latexmk', False, '')
    job.texlive, job.options = 'System', {'scratch'}
    spawn = asyncio.create_subprocess_exec
    replace = compiler.os.replace

    async def run(*cmd, **kwargs):
        folder = Path(root, next(arg.split('=', 1)[1] for arg in cmd if arg.startswith('-outdir=')))
        (folder/'main.log').write_bytes(b'new log')
        (folder/'main.synctex.gz').write_bytes(b'new mapping')
        if fail_move:
            (folder/'main.pdf').write_bytes(b'new PDF')
        return await spawn(sys.executable, '-c', 'pass', **kwargs)

    def move(src, dst):
        if fail_move and Path(dst) == pdf and Path(src).name == pdf.name:
            raise OSError('PDF publication failed')
        replace(src, dst)

    with patch.object(asyncio, 'create_subprocess_exec', run), patch.object(compiler.os, 'replace', move):
        await compiler._run_compile(job)
    assert job.status == 'error'
    assert pdf.read_bytes() == b'old PDF' and sync.read_bytes() == b'old mapping'


for fail_move in (False, True):
    with TemporaryDirectory() as root:
        asyncio.run(incomplete_scratch(root, fail_move))
print('PASS incomplete clean builds and failed publication preserve the previous source map')

async def nested_variants(root):
    project = Path(root)
    folder = project / 'paper files' / 'src'
    folder.mkdir(parents=True)
    main = folder / 'paper.tex'
    main.write_text(r'\documentclass{article}\begin{document}\input{chapter}\end{document}')
    (folder / 'chapter.tex').write_text('Nested test.\n\nAnother line.\n\n')
    name = main.relative_to(project)
    from tinyleaf import handlers
    (project/'.tinyleaf.json').write_text(json.dumps({'main_file': str(name)}))
    for options in ({'draft'}, {'scratch'}, {'draft', 'scratch'}):
        job = compiler.CompileJob('nested', root, str(name), 'latexmk', False, '')
        job.texlive, job.options = 'System', options
        await compiler._run_compile(job)
        variant = 'draft' if 'draft' in options else 'scratch'
        output = Path('build', variant, name)
        assert job.status == 'success', job.log_lines[-5:]
        assert job.pdf_path == str(output.with_suffix('.pdf'))
        for suffix in ('.pdf', '.synctex.gz', '.log'):
            assert (project / output.with_suffix(suffix)).stat().st_size > 0
            assert not main.with_suffix(suffix).exists()
        chapter = str(name.with_name('chapter.tex'))
        args = {'variant': [variant], 'file': [chapter], 'line': ['3']}
        config = {'use_docker': False}
        with patch.object(handlers, '_get_project_dir', return_value=root):
            point = handlers.handle_synctex_forward(args, config, 'Welcome')
            args.update({k: [str(v)] for k, v in point.items()})
            target = handlers.handle_synctex_query(args, config, 'Welcome')
            assert target['file'] == chapter and target['line'] == 3, target

with TemporaryDirectory() as root:
    asyncio.run(nested_variants(root))
print('PASS nested main files build isolated drafts and clean PDF/SyncTeX pairs')


async def shared_agent_build(root):
    async def build(job):
        await asyncio.sleep(0)
        job.finish('success', pdf_path='main.pdf')

    with patch.object(compiler, '_run_compile', build):
        Path(root, 'main.pdf').write_bytes(b'preview')
        start = compiler.start_compile
        first = await start(root, paper_revision=123)
        assert await start(root, paper_revision=123) == first
        await compiler.get_job(first).wait()
        assert await start(root, paper_revision=123) == first
        replacement = Path(root, 'other.pdf')
        replacement.write_bytes(b'changed')
        replacement.replace(Path(root, 'main.pdf'))
        rebuilt = await start(root, paper_revision=123)
        assert rebuilt != first
        assert await start(root, paper_revision=124) != rebuilt
        draft = await start(root, options={'draft'}, paper_revision=124)
        assert await start(root, paper_revision=124) != draft
        assert await start(root) != await start(root)
        await asyncio.gather(*(j.wait() for j in compiler._jobs.values() if j.project_dir == root))


with TemporaryDirectory() as root:
    asyncio.run(shared_agent_build(root))
print('PASS concurrent API previews share only identical builds, manual builds remain independent')


async def log_replay(root):
    job = compiler.CompileJob('stream', root, 'main.tex', 'latexmk', False, '')
    job.append_log('before subscription')
    slow = job.log_stream()
    assert (await slow.__anext__())['line'] == 'before subscription'
    job.append_log('final diagnostic', level='error')
    job.finish('error')
    assert [entry['line'] async for entry in slow] == ['final diagnostic']
    assert [entry['line'] async for entry in job.log_stream()] == ['before subscription', 'final diagnostic']
    assert not job._subscribers


with TemporaryDirectory() as root:
    asyncio.run(asyncio.wait_for(log_replay(root), 2))
print('PASS subscribers receive diagnostics emitted while replaying earlier log lines')


async def job_history(root):
    from tinyleaf import handlers, server
    from tinyleaf._vendor.httpserver import HTTPException

    config = dict(mode='single', project_path=str(Path(root, 'Welcome')), config_dir=root)
    Path(root, 'Welcome').mkdir()
    Path(root, 'projects', 'Other').mkdir(parents=True)
    jobs = {}
    with patch.object(compiler, '_jobs', jobs), patch.object(server, '_config', config):
        for name in ('active', 'old', 'new'):
            jobs[name] = compiler.CompileJob(name, config['project_path'], 'main.tex', 'latexmk', False, '')
        for route in (server.api_compile_stream, server.api_cancel_compile):
            try:
                await route(None, 'Other', 'active')
            except HTTPException as exc:
                assert exc.status_code == 404
            else:
                raise AssertionError('Wrong project accepted')
        assert not jobs['active'].is_cancelled
        jobs['old'].append_log('retained')
        stream = handlers.sse_compile_stream(handlers.project_compile_job(config, 'Welcome', 'old'), 'Welcome')
        jobs['old'].finish('error')
        jobs['new'].finish('error')
        with patch.object(compiler, '_COMPLETED_HISTORY', 1):
            compiler._trim_history()
        assert set(jobs) == {'active', 'new'}
        frames = [frame async for frame in stream]
        assert len(frames) == 2 and 'retained' in frames[0] and 'event: done' in frames[1]
        assert (await server.api_cancel_compile(None, 'Welcome', 'active'))['cancelled']


with TemporaryDirectory() as root:
    asyncio.run(job_history(root))
print('PASS bounded compile history preserves active jobs and streams within the selected project')
