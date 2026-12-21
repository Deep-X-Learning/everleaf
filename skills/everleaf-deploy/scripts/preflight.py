"""Check the isolated member worker and compile the bundled sample off-project."""
import asyncio
import subprocess
import tempfile
from pathlib import Path
import workspaces


async def test_worker(base):
    try:
        await workspaces.get_worker(base, 1)
    finally:
        await workspaces.stop(1)


with tempfile.TemporaryDirectory() as tmp:
    asyncio.run(test_worker(Path(tmp)))
    subprocess.run(['pdflatex', '-interaction=nonstopmode', '-halt-on-error',
                    '-no-shell-escape', Path.cwd().parent/'Welcome/main.tex'],
                   cwd=tmp, check=True, timeout=60, stdout=subprocess.DEVNULL)
    if not (Path(tmp)/'main.pdf').is_file():
        raise SystemExit('No PDF generated')
print('Isolated worker and sample compilation passed')
