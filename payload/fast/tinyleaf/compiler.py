"""Compilation backend for tinyleaf.

Supports local latexmk and Docker-based compilation.
"""

import asyncio
import codecs
import os
import signal
import shutil
import stat
import time
import uuid
import tempfile
from pathlib import Path

# Worker namespaces expose only the read-only distribution, not its installer.
_root = Path(__file__).resolve()
if _root.parent.parent == Path('/app'):
    _tex = Path('/opt/texlive/2026')
else:
    _tex = next((parent/'tex2026'/'2026' for parent in _root.parents
                 if parent.name == '.tinyleaf'), None)
_texbin = _tex/'bin'/'x86_64-linux' if _tex else None

def tex_versions():
    if _tex and (_tex/'.verified').is_file() and (_texbin/'pdflatex').is_file():
        return ['2026','System']
    return ['System']

def tex_version(settings):
    versions = tex_versions()
    requested = settings.get('texlive')
    return requested if requested in versions else versions[0]

def compile_env(version):
    env = os.environ.copy()
    if version == '2026':
        env['PATH'] = str(_texbin) + os.pathsep + env['PATH']
    env['EVERLEAF_TEXLIVE'] = version
    return env


_DONE_SENTINEL = object()


class CompileJob:
    """Tracks a single compilation run."""

    def __init__(
        self,
        compile_id,
        project_dir,
        main_file,
        engine,
        use_docker,
        docker_image,
        registry_mirror=None,
    ):
        self.compile_id = compile_id
        self.started_us = time.time_ns() // 1000
        self.project_dir = project_dir
        self.main_file = main_file
        self.engine = engine
        self.use_docker = use_docker
        self.docker_image = docker_image
        self.registry_mirror = registry_mirror
        self.log_lines = []
        self.status = "running"  # running | success | error | cancelled
        self.pdf_path = None
        self.pdf_stamp = None
        self.proc = None  # asyncio.subprocess.Process reference for cancellation
        self._group = False
        self._cancelled = False
        self._done_event = asyncio.Event()
        self._subscribers: list[asyncio.Queue] = []
        self._task = None  # asyncio.Task running the compilation

    def append_log(self, line, level="info"):
        entry = {"line": line, "level": level}
        self.log_lines.append(entry)
        for q in self._subscribers:
            q.put_nowait(entry)

    def get_logs_from(self, index):
        return list(self.log_lines[index:])

    def finish(self, status, pdf_path=None):
        if self.is_done:
            return
        if status == "success" and pdf_path:
            try:
                self.pdf_stamp = _pdf_stamp(Path(self.project_dir) / pdf_path)
            except OSError:
                # An inaccessible preview must not prevent stream completion.
                self.pdf_stamp = None
        self.status = status
        self.pdf_path = pdf_path
        for q in self._subscribers:
            q.put_nowait(_DONE_SENTINEL)
        self._done_event.set()

    async def wait(self):
        await self._done_event.wait()

    def attach_process(self, proc, *, group=False):
        # A stop can arrive while create_subprocess_exec is still awaiting
        # the OS. Never leave that newly returned process running untracked.
        self.proc = proc
        self._group = group
        if self.is_cancelled:
            self._stop_process()

    def _stop_process(self):
        if self.proc and self.proc.returncode is None:
            try:
                if self._group:
                    os.killpg(self.proc.pid, signal.SIGKILL)
                else:
                    self.proc.kill()
            except ProcessLookupError:
                pass

    def cancel(self):
        if self.is_done:
            return
        self._cancelled = True
        self._stop_process()
        self.append_log("Cancelled by user.", level="warning")
        self.finish("cancelled")

    async def log_stream(self):
        """Async generator yielding log entries as they arrive.

        Each caller gets its own queue, so multiple consumers (e.g. two
        browser tabs) receive all log entries independently.
        """
        q: asyncio.Queue = asyncio.Queue()
        # If finish() runs during replay, its sentinel follows the remaining
        # diagnostics in this queue. Only late subscribers have no sentinel.
        finished_at_attach = self.is_done
        self._subscribers.append(q)
        try:
            # Replay entries logged before this consumer connected
            for entry in list(self.log_lines):
                yield entry
            if finished_at_attach:
                return
            while True:
                entry = await q.get()
                if entry is _DONE_SENTINEL:
                    return
                yield entry
        finally:
            self._subscribers.remove(q)

    @property
    def is_cancelled(self):
        return self._cancelled

    @property
    def is_done(self):
        return self._done_event.is_set()


# Global compile job registry (single-threaded asyncio, no lock needed)
_jobs: dict[str, CompileJob] = {}
_COMPLETED_HISTORY = 64


def _trim_history():
    # Keep recent jobs available for reconnects. Already-connected streams
    # hold the job directly, so eviction cannot interrupt delivery.
    finished = [key for key, job in _jobs.items() if job.is_done]
    for key in finished[:-_COMPLETED_HISTORY]:
        del _jobs[key]


def get_job(compile_id):
    return _jobs.get(compile_id)


def cancel_compile(compile_id):
    """Cancel a running compilation job.

    Returns:
        True if the job was found and cancelled, False otherwise.
    """
    job = get_job(compile_id)
    if not job or job.is_done:
        return False
    job.cancel()
    return True


async def start_compile(
    project_dir,
    main_file="main.tex",
    engine="pdflatex",
    use_docker=False,
    docker_image="oaklight/texlive:alpine-science-cn",
    registry_mirror=None,
    options=None,
    texlive=None,
    paper_revision=None,
):
    """Start a compilation and return the compile_id.

    Args:
        project_dir: Absolute path to the project directory.
        main_file: Main .tex file relative to project_dir.
        engine: Compilation engine (pdflatex, latex, lualatex, xelatex).
        use_docker: Whether to use Docker for compilation.
        docker_image: Docker image to use.
        registry_mirror: Optional registry mirror (e.g. "docker.1ms.run").

    Returns:
        compile_id string.
    """
    compile_id = uuid.uuid4().hex[:12]
    job = CompileJob(
        compile_id,
        project_dir,
        main_file,
        engine,
        use_docker,
        docker_image,
        registry_mirror=registry_mirror,
    )

    job.texlive = tex_version({"texlive":texlive})
    job.options = options or set()
    # Multiple editors may receive the same API revision. Share the
    # existing log stream only for identical project and build settings.
    if type(paper_revision) is int and paper_revision > 0:
        job.paper_key = (paper_revision, main_file, engine, use_docker, docker_image,
                         job.texlive, job.options)
        for previous in reversed(_jobs.values()):
            if previous.project_dir != project_dir:
                continue
            if (getattr(previous, 'paper_key', None) == job.paper_key and
                    (not previous.is_done or
                     (previous.status == 'success' and previous.pdf_path and
                      job.started_us - previous.started_us < 30_000_000 and
                      previous.pdf_stamp and
                      _pdf_stamp(Path(project_dir) / previous.pdf_path) == previous.pdf_stamp))):
                return previous.compile_id
            break
    _trim_history()
    _jobs[compile_id] = job
    job._task = asyncio.create_task(_run_compile(job))
    return compile_id


def _build_latexmk_args(engine, main_file):
    """Build latexmk command arguments."""
    engine_flag = {
        "latex": "-pdfps",
        "pdflatex": "-pdf",
        "lualatex": "-lualatex",
        "xelatex": "-xelatex",
    }.get(engine, "-pdf")

    return [
        "latexmk",
        engine_flag,
        "-cd",
        "-synctex=1",
        "-interaction=nonstopmode",
        "-file-line-error",
        main_file,
    ]


def _build_multipass_cmds(engine, main_file):
    """Build multi-pass compile commands for direct engine use.

    Flow: engine -> bibtex -> engine -> engine (3 passes with bibliography).
    """
    base = os.path.splitext(main_file)[0]
    common_flags = ["-synctex=1", "-interaction=nonstopmode", "-file-line-error"]
    engine_cmd = [engine] + common_flags + [main_file]
    bibtex_cmd = ["bibtex", base]
    return [engine_cmd, bibtex_cmd, engine_cmd, engine_cmd]


def _docker_run_prefix(project_dir, image, workdir="/workspace"):
    """Build the ``docker run`` arguments used for compilation.

    The container runs as the invoking user so it does not leave root-owned
    output files in the bind-mounted project. ``HOME`` points at the writable
    container ``/tmp`` because the image has no home for an arbitrary uid.
    Platforms without ``os.getuid`` (Windows) keep the image default user.
    """
    prefix = ["docker", "run", "--rm"]
    if hasattr(os, "getuid"):
        prefix += ["--user", f"{os.getuid()}:{os.getgid()}", "-e", "HOME=/tmp"]
    prefix += [
        "-v",
        f"{project_dir}:/workspace",
        "-w",
        workdir,
        image,
    ]
    return prefix


async def _log_lines(stream):
    """Drain long diagnostics in chunks, even across a UTF-8 boundary."""
    decode = codecs.getincrementaldecoder("utf-8")(errors="replace")
    while True:
        try:
            raw = await stream.readuntil(b"\n")
        except asyncio.LimitOverrunError as exc:
            yield decode.decode(await stream.readexactly(exc.consumed))
        except asyncio.IncompleteReadError as exc:
            tail = decode.decode(exc.partial, final=True)
            if tail:
                yield tail
            return
        else:
            yield decode.decode(raw).rstrip("\n")


def _pdf_stamp(path):
    try:
        info = os.stat(path)
    except FileNotFoundError:
        return None
    if not stat.S_ISREG(info.st_mode) or not info.st_size:
        return None
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


class _PreviewBackup:
    """Protect the displayed PDF and its source map, never the error log."""

    def __init__(self, root, output):
        self.pdf = Path(output)
        self.root = Path(root).resolve()
        self.directory = self.pdf.parent.resolve()
        self.directory.relative_to(self.root)
        self.identity = self.directory.stat()
        self.saved = {}
        self.temp = None

    def save(self):
        sync = self.pdf.with_suffix(".synctex.gz")
        plain = self.pdf.with_suffix(".synctex")
        if not _pdf_stamp(self.pdf) or not (_pdf_stamp(sync) or _pdf_stamp(plain)):
            return
        if any(path.is_symlink() for path in (self.pdf, sync, plain)):
            return
        # TeX can truncate files in place, so a hard link is not a snapshot.
        self.temp = tempfile.TemporaryDirectory(prefix="everleaf-preview-")
        for path in (self.pdf, sync, plain):
            stamp = _pdf_stamp(path)
            if stamp:
                shutil.copy2(path, Path(self.temp.name, path.name))
            self.saved[path] = stamp

    def close(self, restore):
        if not self.temp:
            return
        try:
            if not restore or not self.directory.exists():
                return
            if (self.pdf.parent.resolve() != self.directory or
                    not os.path.samestat(self.identity, self.directory.stat())):
                return
            for path, stamp in self.saved.items():
                if path.is_symlink() or (path.exists() and not path.is_file()):
                    continue
                if not stamp:
                    # A newly generated gzip map would shadow a saved plain map.
                    if path.suffix == ".gz":
                        path.unlink(missing_ok=True)
                    continue
                if _pdf_stamp(path) == stamp:
                    continue
                with tempfile.NamedTemporaryFile(dir=self.directory, delete=False) as out:
                    staged = Path(out.name)
                try:
                    shutil.copy2(Path(self.temp.name, path.name), staged)
                    os.replace(staged, path)
                finally:
                    staged.unlink(missing_ok=True)
        finally:
            self.temp.cleanup()


async def _run_compile(job: CompileJob):
    # Owner and team workers can mount the same project under different paths.
    # Serialize writers on the directory inode so rollback cannot undo a newer build.
    fd = None
    try:
        if os.name == "posix":
            import fcntl
            fd = os.open(job.project_dir, os.O_RDONLY | os.O_DIRECTORY)
            while not job.is_cancelled:
                try:
                    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    break
                except BlockingIOError:
                    await asyncio.sleep(0.1)
        if not job.is_cancelled:
            await _run_locked(job)
    except OSError as exc:
        job.append_log(f"Preview storage error: {exc}", level="error")
        job.finish("error")
    finally:
        if fd is not None:
            os.close(fd)


async def _run_locked(job: CompileJob):
    """Run the compilation as an async task.

    Cancellation is cooperative via job._cancelled flag + proc.kill(),
    not via asyncio task cancellation, so CancelledError won't bypass
    the except handler.
    """
    temporary = None
    preview = None
    cwd = job.project_dir
    docker_cwd = "/workspace"
    try:
        # Ensure the image is present before probing for latexmk. `docker run`
        # implicitly pulls a missing image, and the probe's 15s timeout would
        # kill that pull, then the explicit pull would start over.
        if job.use_docker:
            if not await _docker_image_exists(job.docker_image):
                if job.is_cancelled:
                    return
                if not await _docker_pull(job, job.docker_image, job.registry_mirror):
                    return
            if job.is_cancelled:
                return

        if job.engine in ("latexmk", "latex"):
            # Traditional LaTeX needs latexmk to run dvips and ps2pdf.
            cmds = [_build_latexmk_args(job.engine, job.main_file)]
        elif job.engine in ("pdflatex", "lualatex", "xelatex"):
            if await _has_latexmk(job):
                cmds = [_build_latexmk_args(job.engine, job.main_file)]
            else:
                # Match latexmk -cd so inputs, BibTeX and SyncTeX all use
                # the main document's folder when latexmk is unavailable.
                root = Path(job.project_dir).resolve()
                cwd = (root / job.main_file).parent.resolve()
                relative = cwd.relative_to(root)
                docker_cwd = (Path("/workspace") / relative).as_posix()
                filename = os.path.basename(job.main_file)
                if filename.startswith("-"):
                    filename = "./" + filename
                cmds = _build_multipass_cmds(job.engine, filename)
        else:
            cmds = [_build_latexmk_args("pdflatex", job.main_file)]

        if job.is_cancelled:
            return
        env = None if job.use_docker else compile_env(job.texlive)
        if env:
            job.append_log("TeX Live " + job.texlive, level="info")
        opts = job.options
        variant = None
        if opts and job.use_docker:
            raise ValueError("Extended compilation options require the local compiler.")
        if "draft" in opts or "scratch" in opts:
            root = Path(job.project_dir).resolve()
            main = Path(job.main_file)
            if main.is_absolute() or '..' in main.parts:
                raise ValueError("Invalid main document path")
            source_dir = (root / main.parent).resolve()
            source_dir.relative_to(root)
            variant = "draft" if "draft" in opts else "scratch"
            pretex = r"\PassOptionsToPackage{draft}{graphicx}" if "draft" in opts else ""
            if job.engine == "body":
                variant += "-body"

            # latexmk -cd interprets -outdir from the main document's folder.
            # Mirror its project-relative path so same-named papers stay separate.
            destination = root / "build" / variant / main.parent
            destination.resolve().relative_to(root)
            destination.mkdir(parents=True, exist_ok=True)
            if "scratch" in opts:
                temporary = tempfile.TemporaryDirectory(dir=root / "build")
            folder = os.path.relpath(temporary.name if temporary else destination, source_dir)
            cmd = _build_latexmk_args(job.engine, job.main_file)
            cmd.insert(-1, "-outdir="+folder)
            if pretex:
                cmd.insert(-1, "-usepretex="+pretex)
            cmds = [cmd]
        # An engine or distribution change can leave the old PDF up to date.
        if env and not temporary and os.path.basename(job.main_file) == job.main_file:
            folder = "build/" + variant if variant else "."
            log = Path(job.project_dir)/folder/Path(job.main_file).with_suffix(".log")
            if log.is_file() and not log.is_symlink():
                with log.open("rb") as stream:
                    header = stream.read(512)
                engine = "pdflatex" if job.engine in ("latexmk", "body") else job.engine
                if (("TeX Live " + job.texlive).encode() not in header or
                        ("format=" + engine).encode() not in header):
                    for cmd in cmds:
                        if cmd[0] == "latexmk":
                            cmd.insert(1,"-g")
        if "halt" in opts:
            for cmd in cmds:
                if cmd[0] == "bash":
                    cmd.append("halt")
                elif cmd[0] != "bibtex":
                    cmd.insert(-1, "-halt-on-error")
        if "validate" in opts:
            check = await asyncio.create_subprocess_exec(
                "chktex","-q","-f","%f:%l: %k %n: %m\n","./"+job.main_file,
                cwd=job.project_dir,env=env,stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.STDOUT)
            job.attach_process(check)
            report,_ = await check.communicate()
            if job.is_cancelled:
                return
            errors = [l for l in report.decode(errors="replace").splitlines() if ": Error " in l]
            if errors or check.returncode < 0:
                for line in errors:
                    job.append_log(line, level="error")
                job.finish("error")
                return

        if job.use_docker:
            docker_prefix = _docker_run_prefix(job.project_dir, job.docker_image, docker_cwd)
            cmds = [docker_prefix + c for c in cmds]

        base = os.path.splitext(job.main_file)[0]
        pdf_name = base + ".pdf"
        if job.engine == "body":
            pdf_name = "build/tinyleaf/" + pdf_name
        if variant:
            pdf_name = "build/" + variant + "/" + base + ".pdf"
        pdf_full = os.path.join(job.project_dir, pdf_name)

        # A failed build may leave the previous PDF untouched. Only advertise
        # partial output if this run actually updated the file.
        previous_pdf = _pdf_stamp(pdf_full)
        if not temporary and previous_pdf:
            # A PDF packaged with a ZIP may have latexmk state but no usable
            # source map. A no-op run would keep navigation broken.
            if not any(_pdf_stamp(Path(pdf_full).with_suffix(ext)) for ext in ('.synctex.gz','.synctex')):
                for cmd in cmds:
                    if 'latexmk' in cmd and '-g' not in cmd:
                        cmd.insert(cmd.index('latexmk') + 1, '-g')
            preview = _PreviewBackup(job.project_dir, pdf_full)
            await asyncio.to_thread(preview.save)
        last_rc = 0
        for cmd in cmds:
            if job.is_cancelled:
                return

            job.append_log(f"$ {' '.join(cmd)}", level="info")

            # latexmk launches TeX and bibliography helpers. Stop the whole
            # local process group so they cannot overwrite the next build.
            grouped = os.name == "posix" and not job.use_docker
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
                cwd=cwd if not job.use_docker else None,
                env=env,
                start_new_session=grouped,
            )
            job.attach_process(proc, group=grouped)

            assert proc.stdout is not None
            async for line in _log_lines(proc.stdout):
                if job.is_cancelled:
                    continue  # drain buffered output before waiting for exit
                level = _classify_log_line(line)
                job.append_log(line, level=level)

            await proc.wait()
            last_rc = proc.returncode

            if job.is_cancelled:
                return

            is_bibtex = cmd[-1].endswith((".aux",)) or "bibtex" in cmd
            if last_rc != 0 and not is_bibtex:
                break

        if temporary and last_rc == 0:
            # A missing PDF or failed final rename must not leave a new
            # SyncTeX map paired with an older, still displayed document.
            outputs = [Path(temporary.name, main.stem + ext) for ext in (".log", ".synctex.gz", ".pdf")]
            if any(p.is_symlink() or not _pdf_stamp(p) for p in outputs):
                raise ValueError("Incomplete clean build output")
            if previous_pdf:
                preview = _PreviewBackup(job.project_dir, pdf_full)
                await asyncio.to_thread(preview.save)
                if job.is_cancelled:
                    return
            for path in outputs:
                os.replace(path, destination / path.name)
        current_pdf = _pdf_stamp(pdf_full)
        if last_rc == 0 and current_pdf:
            job.finish("success", pdf_path=pdf_name)
        else:
            job.append_log(
                f"Compilation failed (exit code {last_rc})",
                level="error",
            )
            if not temporary and not (preview and preview.saved) and current_pdf and current_pdf != previous_pdf:
                job.finish("error", pdf_path=pdf_name)
            else:
                job.finish("error")

    except Exception as e:
        if not job.is_cancelled:
            job.append_log(f"Internal error: {e}", level="error")
            job.finish("error")

    finally:
        if temporary:
            temporary.cleanup()
        if preview:
            preview.close(job.status != "success")


def _classify_log_line(line):
    """Classify a log line as info/warning/error."""
    lower = line.lower()
    if "error" in lower or "!" in line[:5]:
        return "error"
    if "warning" in lower or "overfull" in lower or "underfull" in lower:
        return "warning"
    return "info"


async def _has_latexmk(job):
    """Check if latexmk is available (in Docker or locally).

    When Docker is in use this must not trigger a pull: `docker run` on a
    missing image pulls implicitly, which is exactly the behaviour the
    compile flow now avoids.
    """
    try:
        if job.use_docker and not await _docker_image_exists(job.docker_image):
            return False
        if job.use_docker:
            proc = await asyncio.create_subprocess_exec(
                "docker",
                "run",
                "--rm",
                job.docker_image,
                "which",
                "latexmk",
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
        else:
            proc = await asyncio.create_subprocess_exec(
                "which",
                "latexmk",
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL,
            )
        await asyncio.wait_for(proc.wait(), timeout=15)
        return proc.returncode == 0
    except asyncio.TimeoutError:
        proc.kill()
        await proc.wait()
        return False
    except Exception:
        return False


async def _docker_image_exists(image):
    """Check if a Docker image exists locally."""
    try:
        proc = await asyncio.create_subprocess_exec(
            "docker",
            "image",
            "inspect",
            image,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL,
        )
        await asyncio.wait_for(proc.wait(), timeout=10)
        return proc.returncode == 0
    except asyncio.TimeoutError:
        proc.kill()
        await proc.wait()
        return False
    except Exception:
        return False


async def _retag_image(pull_image, image):
    """Retag a mirror-pulled image to its canonical name and drop the mirror tag."""
    retag = await asyncio.create_subprocess_exec(
        "docker",
        "tag",
        pull_image,
        image,
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.DEVNULL,
    )
    await asyncio.wait_for(retag.wait(), timeout=10)
    rmi = await asyncio.create_subprocess_exec(
        "docker",
        "rmi",
        pull_image,
        stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.DEVNULL,
    )
    await asyncio.wait_for(rmi.wait(), timeout=10)


async def _docker_pull(job, image, registry_mirror=None):
    """Pull a Docker image, streaming output to the compile job log.

    Tries the configured mirror first, then the default registry. A slow or
    broken mirror therefore cannot block the first compile.

    Returns:
        True if pull succeeded, False otherwise.
    """
    candidates = []
    if registry_mirror:
        candidates.append((f"{registry_mirror}/{image}", True))
    candidates.append((image, False))

    for pull_image, via_mirror in candidates:
        if job.is_cancelled:
            return False

        if via_mirror:
            job.append_log(
                f"Image '{image}' not found locally, pulling from mirror {registry_mirror}..."
            )
        elif registry_mirror:
            job.append_log(
                f"Pull from mirror failed; retrying '{image}' from the default registry...",
                level="warning",
            )
        else:
            job.append_log(f"Image '{image}' not found locally, pulling...")

        try:
            proc = await asyncio.create_subprocess_exec(
                "docker",
                "pull",
                pull_image,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            job.attach_process(proc)

            assert proc.stdout is not None
            async for line in _log_lines(proc.stdout):
                if job.is_cancelled:
                    continue
                job.append_log(line)
            await proc.wait()
        except Exception as e:
            job.append_log(f"Pull error: {e}", level="error")
            job.finish("error")
            return False

        if job.is_cancelled:
            return False

        if proc.returncode == 0:
            if via_mirror:
                await _retag_image(pull_image, image)
                job.append_log(f"Retagged '{pull_image}' -> '{image}'")
            job.append_log("Image ready.")
            return True

        job.append_log(f"Failed to pull image '{pull_image}'", level="error")

    job.finish("error")
    return False


async def docker_pull_image(image, registry_mirror=None):
    """Pull a Docker image (standalone, not tied to a compile job).

    Tries the configured mirror first, then the default registry.

    Returns:
        Tuple of (success: bool, message: str).
    """
    reset_pull_state(image)

    candidates = []
    if registry_mirror:
        candidates.append((f"{registry_mirror}/{image}", True))
    candidates.append((image, False))

    last_error = "Pull failed"
    for pull_image, via_mirror in candidates:
        try:
            proc = await asyncio.create_subprocess_exec(
                "docker",
                "pull",
                pull_image,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            _pull_procs[image] = proc

            assert proc.stdout is not None
            output_lines = []
            async for line in _log_lines(proc.stdout):
                output_lines.append(line + "\n")
                _record_pull_line(image, line)
            await proc.wait()

            _pull_procs.pop(image, None)

            if proc.returncode != 0:
                if proc.returncode in (-9, -15):
                    _finish_pull_state(image, False, "Cancelled")
                    return False, "Cancelled"
                last_error = "".join(output_lines).strip() or "Pull failed"
                continue

            if via_mirror:
                await _retag_image(pull_image, image)

            _finish_pull_state(image, True, "OK")
            return True, "OK"
        except asyncio.TimeoutError:
            _pull_procs.pop(image, None)
            last_error = "Pull timed out"
        except Exception as e:
            _pull_procs.pop(image, None)
            last_error = str(e)

    _finish_pull_state(image, False, last_error)
    return False, last_error


# Track standalone pull processes for cancellation
_pull_procs: dict[str, asyncio.subprocess.Process] = {}

# Progress state for the manual pull endpoint (single-threaded asyncio).
_pull_states: dict[str, dict] = {}


def reset_pull_state(image):
    """Start a fresh progress record for a manual image pull."""
    _pull_states[image] = {
        "image": image,
        "lines": [],
        "layers_done": 0,
        "done": False,
        "success": None,
        "message": "",
        "started_at": time.time(),
        "finished_at": None,
    }


def get_pull_state(image):
    """Return the progress record for *image*, or None."""
    return _pull_states.get(image)


def _record_pull_line(image, line):
    state = _pull_states.get(image)
    if state is None:
        return
    lines = state["lines"]
    lines.append(line)
    if len(lines) > 200:
        del lines[:-200]
    if "Pull complete" in line:
        state["layers_done"] += 1


def _finish_pull_state(image, success, message):
    state = _pull_states.get(image)
    if state is None:
        return
    state["done"] = True
    state["success"] = success
    state["message"] = message
    state["finished_at"] = time.time()


def cancel_docker_pull(image):
    """Cancel a running standalone docker pull.

    Returns:
        True if a pull was found and killed, False otherwise.
    """
    proc = _pull_procs.pop(image, None)
    if proc and proc.returncode is None:
        proc.kill()
        return True
    return False


def shutdown_all():
    """Cancel every running compile job and image pull.

    Registered as a server shutdown hook so child processes do not outlive
    the HTTP server (zerodep httpserver ``on_shutdown`` signal).
    """
    for job in list(_jobs.values()):
        if not job.is_done:
            job.cancel()
    for image in list(_pull_procs):
        proc = _pull_procs.pop(image, None)
        if proc is not None and proc.returncode is None:
            proc.kill()


async def docker_remove_image(image):
    """Remove a local Docker image.

    Returns:
        Tuple of (success: bool, message: str).
    """
    try:
        proc = await asyncio.create_subprocess_exec(
            "docker",
            "rmi",
            image,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        _, stderr = await asyncio.wait_for(proc.communicate(), timeout=30)
        if proc.returncode == 0:
            return True, "OK"
        return False, stderr.decode("utf-8", errors="replace").strip() or "Remove failed"
    except Exception as e:
        return False, str(e)
