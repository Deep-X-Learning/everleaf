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
