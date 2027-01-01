"""API request handlers for tinyleaf.

Handlers are pure functions: they receive parsed data (config, body, params)
and return dicts (auto-coerced to JSON by the server) or Response objects.
Errors are raised via abort() / HTTPException.
"""

import io
import json
import os
import re
import stat
import subprocess
import threading
import tempfile
import time
import zipfile

from tinyleaf import compiler, git_ops, registry, vendor
from tinyleaf._vendor import synctex
from tinyleaf._vendor.httpserver import FileResponse, JSONResponse, Response, abort

# Project config file name
CONFIG_FILE = ".tinyleaf.json"
SETTINGS_FILE = "settings.json"

# Serialises settings read-modify-write cycles across request threads.
_settings_lock = threading.Lock()


# ── Helpers ──


def _api_error(status, error, code=None, detail=None):
    """Build an :class:`APIError` without a module-level server import."""
    from tinyleaf.server import APIError

    return APIError(status, error, code, detail)


def _get_project_dir(config, name):
    """Resolve project name to directory path. Raises on failure."""
    if config["mode"] == "single":
        from tinyleaf.projects import resolve
        return resolve(config,name)

    project_dir = registry.get_project_path(config["config_dir"], name)
    if not project_dir:
        abort(404, f"Project not found: {name}")
    if not os.path.isdir(project_dir):
        abort(404, f"Project directory missing: {project_dir}")
    return project_dir


def _read_project_config(project_dir):
    """Read .tinyleaf.json from a project directory."""
    config_path = os.path.join(project_dir, CONFIG_FILE)
    if os.path.exists(config_path):
        with open(config_path) as f:
            return json.load(f)
    return {}


def _write_project_config(project_dir, config_data):
    """Write .tinyleaf.json to a project directory."""
    config_path = os.path.join(project_dir, CONFIG_FILE)
    # Readers (including compilation) must see a complete old or new file.
    tmp = tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=project_dir,
                                      prefix=".config-", delete=False)
    try:
        with tmp:
            json.dump(config_data, tmp, indent=2, ensure_ascii=False)
        os.replace(tmp.name, config_path)
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)


def select_main_file(files, read_start, nested=None):
    """Prefer a real document over a chapter, then shallow paths and main.tex."""
    def rank(name):
        return name.count('/'), os.path.basename(name).lower() != 'main.tex', name

    fallback = None
    # Only walk subdirectories if no root document had a document class.
    for group in (files, nested or ()):
        candidates = sorted((name for name in group if name.lower().endswith('.tex')
                             and not any(part.startswith('.') for part in name.split('/'))), key=rank)
        for name in candidates:
            try:
                text = read_start(name).decode('utf-8-sig', errors='ignore')
            except (OSError, ValueError):
                continue
            fallback = fallback or name
            if re.search(r'^[^%\n]*\\documentclass\b', text, re.MULTILINE):
                return name
    return fallback


def _detect_main_file(project_dir):
    def read_start(name):
        with open(_ensure_within_project(project_dir, name), 'rb') as stream:
            return stream.read(16384)

    def documents():
        for parent, dirs, files in os.walk(project_dir):
            dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ('build','node_modules','__pycache__')]
            names = []
            for file in files:
                if not file.lower().endswith('.tex') or file.startswith('.'):
                    continue
                path = os.path.join(parent, file)
                try:
                    if stat.S_ISREG(os.lstat(path).st_mode):
                        names.append(os.path.relpath(path, project_dir))
                except FileNotFoundError:
                    continue
            yield names

    groups = documents()
    return select_main_file(next(groups, ()), read_start,
                            (name for group in groups for name in group)) or 'main.tex'


def _resolved_main(project_dir, settings):
    main = settings.get('main_file')
    if (isinstance(main, str) and main.lower().endswith('.tex') and
            os.path.isfile(_ensure_within_project(project_dir, main))):
        return main
    return _detect_main_file(project_dir)


def _read_settings(config_dir):
    """Read global settings from config_dir/settings.json."""
    path = os.path.join(config_dir, SETTINGS_FILE)
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def _write_settings(config_dir, data):
    """Write global settings to config_dir/settings.json atomically."""
    path = os.path.join(config_dir, SETTINGS_FILE)
    tmp_path = path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp_path, path)


def _is_within_project(project_dir, full_path):
    """Return True when full_path resolves inside project_dir.

    Uses realpath so a symlink cannot escape the project, and commonpath so
    a sibling directory such as ``/a/proj-secret`` is not mistaken for
    ``/a/proj`` (a plain string-prefix check allowed that).
    """
    base = os.path.realpath(project_dir)
    target = os.path.realpath(full_path)
    try:
        return os.path.commonpath([base, target]) == base
    except ValueError:
        return False


def _ensure_within_project(project_dir, file_path):
    """Validate that file_path resolves inside project_dir."""
    full_path = os.path.join(project_dir, file_path)
    if not _is_within_project(project_dir, full_path):
        abort(403, "Access denied")
    return full_path


# ── Mode ──


def handle_get_mode(config):
    from tinyleaf import __version__

    return {
        "mode": config["mode"],
        "docker": config["use_docker"],
        "image": config["docker_image"],
        "version": __version__,
    }


# ── Docker ──

_DOCKER_IMAGE_PREFIX = "oaklight/texlive"

_KNOWN_TAGS = [
    "latest",
    "alpine-science",
    "alpine-science-cn",
    "alpine-science-jp",
    "alpine-science-kr",
    "alpine-base",
    "alpine-base-cn",
    "alpine-base-jp",
    "alpine-base-kr",
    "debian-science",
    "debian-science-cn",
    "debian-science-jp",
    "debian-science-kr",
    "debian-base",
    "debian-base-cn",
    "debian-base-jp",
    "debian-base-kr",
]


def _allowed_docker_images(config):
    """Return the Docker images this server may pull, run, or remove."""
    allowed = {f"{_DOCKER_IMAGE_PREFIX}:{tag}" for tag in _KNOWN_TAGS}
    default = config.get("docker_image")
    if default:
        allowed.add(default)
    return allowed


def _validate_docker_image(image, config):
    """Reject images that are not the server default or a known tag.

    The compile and pull APIs accept an image name from the browser. Without
    this check a same-origin script could make the server run an arbitrary
    container with the project mounted.
    """
    if image not in _allowed_docker_images(config):
        abort(
            400,
            f"Docker image not allowed: {image}. "
            "Use a known oaklight/texlive tag or start tinyleaf with --image.",
        )
    return image


def handle_list_docker_images():
    local_tags = set()
    try:
        result = subprocess.run(
            ["docker", "images", "--format", "{{.Repository}}:{{.Tag}}", _DOCKER_IMAGE_PREFIX],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if result.returncode == 0:
            for line in result.stdout.strip().split("\n"):
                line = line.strip()
                if line and "<none>" not in line:
                    local_tags.add(line)
    except Exception:
        pass

    all_tags = []
    for name in _KNOWN_TAGS:
        full = f"{_DOCKER_IMAGE_PREFIX}:{name}"
        all_tags.append({"tag": full, "name": name, "local": full in local_tags})
    return JSONResponse(all_tags)


async def handle_docker_pull(body, config):
    image = body.get("image")
    if not image:
        abort(400, "Missing image")
    _validate_docker_image(image, config)

    config_dir = config.get("config_dir")
    registry_mirror = None
    if config_dir:
        settings = _read_settings(config_dir)
        registry_mirror = settings.get("registry_mirror") or None

    success, msg = await compiler.docker_pull_image(image, registry_mirror=registry_mirror)
    return {"success": success, "message": msg}


async def handle_docker_rmi(body, config):
    image = body.get("image")
    if not image:
        abort(400, "Missing image")
    _validate_docker_image(image, config)
    success, msg = await compiler.docker_remove_image(image)
    return {"success": success, "message": msg}


def handle_cancel_docker_pull(body):
    image = body.get("image")
    if not image:
        abort(400, "Missing image")
    cancelled = compiler.cancel_docker_pull(image)
    return {"cancelled": cancelled}


def handle_docker_pull_status(query_params, config):
    """Return live progress for a manual Docker image pull."""
    image = query_params.get("image", [None])[0]
    if not image:
        abort(400, "Missing image")
    _validate_docker_image(image, config)

    state = compiler.get_pull_state(image)
    if state is None:
        return {"known": False, "image": image}

    return {
        "known": True,
        "image": state["image"],
        "lines": list(state["lines"]),
        "layers_done": state["layers_done"],
        "done": state["done"],
        "success": state["success"],
        "message": state["message"],
        "elapsed": round(time.time() - state["started_at"], 2),
    }


# ── Projects ──


def handle_list_projects(config):
    if config["mode"] == "single":
        from tinyleaf.projects import listing
        return JSONResponse(listing(config))
    projects = registry.list_projects(config["config_dir"])
    for p in projects:
        p["git"] = git_ops.has_git(p["path"]) if p["exists"] else False
    return JSONResponse(projects)


def handle_create_project(body, config):
    if config["mode"] == "single":
        from tinyleaf.projects import create
        return create(config,body.get("name"))

    name = body.get("name", "").strip()
    path = body.get("path", "").strip()

    if not name or "/" in name or name.startswith("."):
        abort(400, "Invalid project name")
    if not path:
        abort(400, "Project path required")

    path = os.path.abspath(path)
    full_dir = os.path.join(path, name)

    if os.path.exists(full_dir):
        abort(409, "Directory already exists")

    os.makedirs(full_dir)
    main_tex = os.path.join(full_dir, "main.tex")
    with open(main_tex, "w") as f:
        f.write(
            "\\documentclass{article}\n\n\\begin{document}\n\nHello, World!\n\n\\end{document}\n"
        )

    try:
        registry.register_project(config["config_dir"], name, full_dir)
    except ValueError as e:
        abort(400, str(e))

    return {"name": name, "path": full_dir}, 201


def handle_register_project(body, config):
    if config["mode"] == "single":
        abort(400, "Cannot register projects in single mode")

    path = body.get("path", "").strip()
    if not path:
        abort(400, "Path required")

    path = os.path.abspath(path)
    name = body.get("name", "").strip() or os.path.basename(path)

    try:
        entry = registry.register_project(config["config_dir"], name, path)
    except ValueError as e:
        abort(400, str(e))

    return {"name": name, "path": path, "added_at": entry["added_at"]}, 201


def handle_delete_project(body, config, name):
    if config["mode"] == "single":
        abort(400, "Cannot delete project in single mode")

    delete_files = body.get("delete_files", False)

    try:
        registry.unregister_project(config["config_dir"], name, delete_files=delete_files)
    except KeyError:
        abort(404, f"Project not found: {name}")

    return {"deleted": name, "files_deleted": delete_files}


def handle_rename_project(body, config, name):
    if config["mode"] == "single":
        abort(400, "Cannot rename project in single mode")

    new_name = body.get("new_name", "").strip()
    if not new_name:
        abort(400, "new_name is required")

    try:
        registry.rename_project(config["config_dir"], name, new_name)
    except KeyError:
        abort(404, f"Project not found: {name}")
    except ValueError as e:
        abort(400, str(e))

    return {"old_name": name, "new_name": new_name}


def _is_within_roots(path, roots):
    """Return True when ``path`` resolves inside one of ``roots``."""
    for root in roots:
        root_real = os.path.realpath(os.path.expanduser(root))
        try:
            if os.path.commonpath([root_real, path]) == root_real:
                return True
        except ValueError:
            # Different drives on Windows.
            continue
    return False


def handle_browse_filesystem(query_params, config):
    roots = config.get("browse_roots") or [os.path.expanduser("~")]
    path = query_params.get("path", [roots[0]])[0]
    path = os.path.expanduser(path)

    if not _is_within_roots(os.path.realpath(path), roots):
        abort(403, "Path is outside the allowed browse roots")

    if not os.path.isdir(path):
        abort(400, f"Not a directory: {path}")

    entries = []
    try:
        for item in sorted(os.listdir(path)):
            if item.startswith("."):
                continue
            full = os.path.join(path, item)
            if os.path.isdir(full):
                entries.append(item)
    except PermissionError:
        abort(403, "Permission denied")

    return {"path": path, "dirs": entries}


# ── Vendor ──


def handle_vendor_status(config):
    config_dir = config.get("config_dir")
    if not config_dir:
        return {"ready": False, "reason": "single mode"}
    vendor_dir = os.path.join(config_dir, "vendor")
    manifest = vendor.get_manifest(vendor_dir)
    proxy = vendor.load_proxy(config_dir) or ""
    # A manifest is written even when some downloads failed, so its presence
    # alone does not mean every module exists on disk.
    result = {"ready": vendor.is_vendor_ready(vendor_dir), "proxy": proxy}
    if manifest:
        result["manifest"] = manifest
    return result


def handle_update_vendor(body, config):
    config_dir = config.get("config_dir")
    if not config_dir:
        abort(400, "Not available in single mode")
    proxy = body.get("proxy", "").strip() if body else ""
    vendor.save_proxy(config_dir, proxy)
    vendor_dir = os.path.join(config_dir, "vendor")
    failures = []
    try:
        manifest = vendor.download_vendor(vendor_dir, proxy=proxy or None, failures=failures)
        return {
            "ok": not failures,
            "ready": vendor.is_vendor_ready(vendor_dir),
            "manifest": manifest,
            "failed": failures,
        }
    except Exception as e:
        abort(500, str(e))


# ── Global Settings ──


def handle_get_settings(config):
    config_dir = config.get("config_dir")
    if not config_dir:
        return {}
    return _read_settings(config_dir)


def handle_put_settings(body, config):
    config_dir = config.get("config_dir")
    if not config_dir:
        abort(400, "Not available in single mode")
    with _settings_lock:
        existing = _read_settings(config_dir)
        existing.update(body)
        _write_settings(config_dir, existing)
    return existing


# ── Files ──


def handle_list_files(config, name):
    project_dir = _get_project_dir(config, name)
    return JSONResponse(_build_file_tree(project_dir, project_dir))


def _build_file_tree(base_dir, current_dir):
    entries = []
    try:
        items = sorted(os.listdir(current_dir))
    except OSError:
        return entries

    dirs_list = []
    files_list = []

    for item in items:
        if item in (".git", "__pycache__"):
            continue

        full = os.path.join(current_dir, item)
        rel = os.path.relpath(full, base_dir)

        # A save, rename or compiler cleanup can remove a path between
        # listdir and lstat. Keep the rest of the tree usable in that case.
        try:
            info = os.lstat(full)
        except (FileNotFoundError, NotADirectoryError):
            continue
        if stat.S_ISDIR(info.st_mode):
            children = _build_file_tree(base_dir, full)
            dirs_list.append({"name": item, "path": rel, "type": "dir", "children": children})
        elif stat.S_ISLNK(info.st_mode) and os.path.isdir(full):
            # Preserve the folder icon but never descend into a linked directory.
            dirs_list.append({"name": item, "path": rel, "type": "dir", "children": []})
        else:
            files_list.append(
                {"name": item, "path": rel, "type": "file", "mtime": info.st_mtime}
            )

    return dirs_list + files_list


def handle_read_file(config, name, file_path):
    project_dir = _get_project_dir(config, name)
    full_path = _ensure_within_project(project_dir, file_path)

    if not os.path.exists(full_path):
        abort(404, "File not found")

    try:
        with open(full_path, encoding="utf-8") as f:
            content = f.read()
            mtime = os.fstat(f.fileno()).st_mtime
        return {"path": file_path, "content": content, "mtime": mtime}
    except (FileNotFoundError, NotADirectoryError):
        abort(404, "File not found")
    except UnicodeDecodeError:
        abort(400, "Binary file, cannot read as text")


def handle_check_file(config, name, file_path):
    project_dir = _get_project_dir(config, name)
    full_path = _ensure_within_project(project_dir, file_path)

    if not os.path.exists(full_path):
        return {"exists": False}

    return {"path": file_path, "mtime": os.path.getmtime(full_path)}


def handle_write_file(body, config, name, file_path):
    project_dir = _get_project_dir(config, name)
    full_path = _ensure_within_project(project_dir, file_path)

    if not isinstance(body, dict) or not isinstance(body.get("content"), str):
        abort(400, "Expected text content")
    try:
        content = body["content"].encode("utf-8")
    except UnicodeEncodeError:
        abort(400, "Invalid UTF-8 text")

    if _save_bytes(full_path, content, expected=body.get("history_expected", ...)):
        from tinyleaf import live
        live.created += 1
    return {"path": file_path, "saved": True}


def _save_bytes(full_path, content, *, expected=...):
    """Return whether a new path was published. None requires an absent path."""
    # Local saves and history restores must not truncate a working file if
    # writing or closing its replacement fails. Keep existing access bits.
    parent = os.path.dirname(full_path)
    os.makedirs(parent, exist_ok=True)
    try:
        previous = os.stat(full_path, follow_symlinks=False)
    except FileNotFoundError:
        previous = None
    if previous and not stat.S_ISREG(previous.st_mode):
        abort(400, "Expected a regular file")
    if expected is not ...:
        # Check after stat so the publication guard below covers the entire
        # interval from reading the previewed bytes through writing the temp file.
        import hashlib
        current = None
        if previous is not None:
            try:
                with open(full_path, "rb") as src:
                    current = hashlib.sha256(src.read()).hexdigest()
            except FileNotFoundError:
                abort(409, "File removed during restore")
        if current != expected:
            abort(409, "File changed since preview. Review the new version first.")
    tmp = tempfile.NamedTemporaryFile(dir=parent, prefix=".save-", delete=False)
    try:
        with tmp:
            tmp.write(content)
            if previous:
                os.fchmod(tmp.fileno(), previous.st_mode & 0o777)
        if previous is None:
            try:
                os.link(tmp.name, full_path)
            except FileExistsError:
                abort(409, "File created during save")
        else:
            try:
                current = os.stat(full_path, follow_symlinks=False)
            except FileNotFoundError:
                abort(409, "File removed during save")
            if not os.path.samestat(previous, current) or previous.st_ctime_ns != current.st_ctime_ns:
                abort(409, "File changed during save")
            os.replace(tmp.name, full_path)
    finally:
        if os.path.exists(tmp.name):
            os.unlink(tmp.name)
    return previous is None


def _file_state_change(config, root, old, new=None):
    """Read metadata before moving files, commit only after the filesystem succeeds."""
    from tinyleaf import tracking

    old = os.path.relpath(old, root)
    new = os.path.relpath(new, root) if new else None
    settings = _read_project_config(root)
    main = _resolved_main(root, settings)
    store = tracking.location(config, root)
    records = tracking.read(store)

    def within(path, prefix):
        return path == prefix or path.startswith(prefix + "/")

    def commit():
        nonlocal main
        if within(main, old):
            candidate = new and new + main[len(old):]
            if candidate and candidate.lower().endswith(".tex"):
                main = candidate
            else:
                main = _detect_main_file(root)
            if os.path.isfile(os.path.join(root, main)):
                settings["main_file"] = main
            else:
                settings.pop("main_file", None)
            _write_project_config(root, settings)
        updated = {k: v for k, v in records.items()
                   if not within(k, old) and not (new and within(k, new))}
        if new:
            updated.update({new + k[len(old):]: v for k, v in records.items() if within(k, old)})
        if updated != records:
            tracking.write(store, updated)
        return main
    return commit


def _mutation_path(project_dir, path):
    # Never let recursive removal operate on a final "." or "..". Reject
    # parent references before makedirs can create unintended directories.
    # Keep whitespace and harmless internal "./" and "//" as imported.
    if (not isinstance(path, str) or not path.strip() or "\0" in path or
            os.path.isabs(path) or ".." in path.split("/") or os.path.basename(path) in ("", ".")):
        abort(400, "Invalid project path")
    return _ensure_within_project(project_dir, path)


def handle_delete_file(config, name, file_path):
    project_dir = _get_project_dir(config, name)
    full_path = _mutation_path(project_dir, file_path)

    if os.path.realpath(full_path) == os.path.realpath(project_dir):
        abort(400, "Cannot delete the project root")

    if not os.path.exists(full_path):
        abort(404, "File not found")

    import shutil

    commit = _file_state_change(config, project_dir, full_path)
    if os.path.isdir(full_path):
        shutil.rmtree(full_path)
    else:
        os.remove(full_path)
    return {"path": file_path, "deleted": True, "main_file": commit()}


def handle_mkdir(body, config, name):
    project_dir = _get_project_dir(config, name)

    dir_path = body.get("path") if isinstance(body, dict) else None
    full_path = _mutation_path(project_dir, dir_path)

    if os.path.exists(full_path):
        abort(409, "Path already exists")

    os.makedirs(full_path, exist_ok=True)
    return {"path": dir_path, "created": True}


def handle_rename_path(body, config, name):
    project_dir = _get_project_dir(config, name)

    # Preserve imported names exactly, including whitespace in parent folders.
    old_path = body.get("old_path") if isinstance(body, dict) else None
    new_path = body.get("new_path") if isinstance(body, dict) else None
    old_full = _mutation_path(project_dir, old_path)
    new_full = _mutation_path(project_dir, new_path)

    if os.path.realpath(old_full) == os.path.realpath(project_dir):
        abort(400, "Cannot rename the project root")

    if not os.path.exists(old_full):
        abort(404, "Source not found")

    if os.path.lexists(new_full):
        abort(409, "Destination already exists")
    source = os.path.realpath(old_full)
    if os.path.commonpath((source, os.path.realpath(new_full))) == source:
        abort(400, "Cannot move a path inside itself")

    os.makedirs(os.path.dirname(new_full), exist_ok=True)
    commit = _file_state_change(config, project_dir, old_full, new_full)
    os.rename(old_full, new_full)
    return {"old_path": old_path, "new_path": new_path, "renamed": True, "main_file": commit()}


def handle_upload(request, config, name):
    """Legacy multipart clients may replace assets and send the directory last."""
    from email import policy
    from email.parser import BytesParser
    from tinyleaf import live

    project_dir = _get_project_dir(config, name)
    content_type = request.headers.get("content-type", "")
    if content_type.partition(";")[0].strip().lower() != "multipart/form-data":
        abort(400, "Expected multipart/form-data")
    try:
        header = ("Content-Type: " + content_type + "\r\n\r\n").encode("ascii")
        message = BytesParser(policy=policy.default).parsebytes(header + request.body)
        if message.defects or not message.is_multipart():
            abort(400, "Incomplete multipart upload")
        files = {}
        target_dir = None
        for part in message.iter_parts():
            if part.defects or part.is_multipart() or part.get("Content-Transfer-Encoding", "binary").lower() not in ("binary", "8bit", "7bit"):
                abort(400, "Invalid multipart data")
            if part.get_content_disposition() != "form-data":
                continue
            filename = part.get_param("filename", header="content-disposition")
            if filename:
                if filename in files or "/" in filename or "\\" in filename or filename.startswith(".") or "\0" in filename:
                    abort(400, "Invalid or duplicate filename")
                files[filename] = part.get_payload(decode=True)
            elif part.get_param("name", header="content-disposition") == "target_dir":
                if target_dir is not None:
                    abort(400, "Duplicate target directory")
                target_dir = part.get_payload(decode=True).decode("utf-8")
    except (ValueError, RecursionError):
        abort(400, "Invalid multipart data")
    if not files:
        abort(400, "No files uploaded")
    if target_dir and ("\0" in target_dir or "\\" in target_dir or
                       any(not p or p.startswith(".") for p in target_dir.split("/"))):
        abort(400, "Invalid target directory")

    uploaded = []
    with live.lock:
        for filename, data in files.items():
            rel_path = os.path.join(target_dir or "", filename)
            _save_bytes(_ensure_within_project(project_dir, rel_path), data)
            live.created += 1
            uploaded.append(rel_path)
    return {"uploaded": uploaded, "count": len(uploaded)}


# ── Config ──


def handle_get_config(config, name):
    project_dir = _get_project_dir(config, name)

    if config["mode"] == "multi":
        registry.touch_project(config["config_dir"], name)

    config_data = _read_project_config(project_dir)
    config_data["main_file"] = _resolved_main(project_dir, config_data)
    if "engine" not in config_data:
        config_data["engine"] = "pdflatex"

    config_data['texlive_versions'] = compiler.tex_versions()
    config_data['texlive'] = compiler.tex_version(config_data)
    return config_data


def handle_put_config(body, config, name):
    project_dir = _get_project_dir(config, name)

    existing = _read_project_config(project_dir)
    if "texlive" in body and body["texlive"] not in compiler.tex_versions():
        abort(400, "Unsupported TeX Live version")
    existing.update(body)
    if "docker_image" in body:
        _validate_docker_image(body["docker_image"], config)
    _write_project_config(project_dir, existing)
    return existing


# ── Compile ──


async def handle_compile(body, config, name):
    project_dir = _get_project_dir(config, name)

    config_data = _read_project_config(project_dir)

    main_file = (
        body.get("main_file") or _resolved_main(project_dir, config_data)
    )
    engine = body.get("engine") or config_data.get("engine", "pdflatex")

    use_docker = body.get("use_docker", config_data.get("use_docker", config["use_docker"]))
    docker_image = (
        body.get("docker_image") or config_data.get("docker_image") or config["docker_image"]
    )
    if use_docker:
        _validate_docker_image(docker_image, config)
    config_dir = config.get("config_dir")
    registry_mirror = None
    if config_dir:
        settings = _read_settings(config_dir)
        registry_mirror = settings.get("registry_mirror") or None

    compile_id = await compiler.start_compile(
        paper_revision=body.get("paper_revision"),
        texlive=compiler.tex_version(config_data),
        options={k for k in ("draft","scratch","halt","validate") if body.get(k) is True},
        project_dir=project_dir,
        main_file=main_file,
        engine=engine,
        use_docker=use_docker,
        docker_image=docker_image,
        registry_mirror=registry_mirror,
    )

    return {"compile_id": compile_id, "main_file": main_file, "engine": engine}


def project_compile_job(config, name, compile_id):
    job = compiler.get_job(compile_id)
    if not job or job.project_dir != _get_project_dir(config, name):
        abort(404, "Compile job not found")
    return job


async def sse_compile_stream(job, name):
    """Hold the selected job even if it ages out before the first read."""
    async for entry in job.log_stream():
        yield _sse_frame(entry, event="log")

    done_data = {"status": job.status}
    if job.pdf_path:
        done_data["pdf_url"] = f"/api/projects/{name}/output/{job.pdf_path}"
    yield _sse_frame(done_data, event="done")


def _sse_frame(data, event=None):
    """Format a single SSE frame as bytes."""
    lines = []
    if event:
        lines.append(f"event: {event}")
    if isinstance(data, dict):
        lines.append(f"data: {json.dumps(data, ensure_ascii=False)}")
    else:
        lines.append(f"data: {data}")
    lines.append("")
    lines.append("")
    return "\n".join(lines)


# ── Output ──

_OUTPUT_MIME_MAP = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".bmp": "image/bmp",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".ico": "image/x-icon",
}


def handle_get_output(config, name, file_path):
    project_dir = _get_project_dir(config, name)
    full_path = _ensure_within_project(project_dir, file_path)

    if not os.path.isfile(full_path):
        abort(404, "Output file not found")

    ext = os.path.splitext(file_path)[1].lower()
    content_type = _OUTPUT_MIME_MAP.get(ext, "application/octet-stream")

    from pathlib import Path

    return FileResponse(Path(full_path), content_type=content_type)


# ── SyncTeX ──


def _find_synctex_file(project_dir, query_params):
    """Find the .synctex.gz or .synctex file for a project."""
    config_data = _read_project_config(project_dir)
    main_file = _resolved_main(project_dir, config_data)
    if not main_file:
        abort(404, "No main file found")

    base = os.path.splitext(main_file)[0]
    variant = query_params.get("variant", [""])[0]
    if variant in ("draft", "scratch", "draft-body", "scratch-body"):
        base = "build/" + variant + "/" + base
    synctex_gz = os.path.join(project_dir, base + ".synctex.gz")
    synctex_plain = os.path.join(project_dir, base + ".synctex")

    if os.path.exists(synctex_gz):
        return synctex_gz, main_file
    if os.path.exists(synctex_plain):
        return synctex_plain, main_file

    abort(404, "SyncTeX file not found. Compile with -synctex=1")


def _project_synctex(synctex_path, project_dir, main_file, docker, only_page=None):
    prefix = "/workspace/" if docker else os.path.abspath(project_dir) + os.sep
    # Preserve absolute paths until after normalization. Removing the root
    # first makes paper/../intro.tex indistinguishable from a local intro.tex.
    data = synctex.parse_synctex(synctex_path, only_page=only_page)
    # A shared project can be mounted under a different absolute path. Only
    # rebase paths rooted at the original main document, never system sources.
    first = os.path.normpath(data.inputs.get(1, ""))
    suffix = "/" + os.path.normpath(main_file)
    old_root = None
    if os.path.isabs(first) and first.endswith(suffix):
        old_root = first[:-len(suffix)] + "/"
    inputs = {}
    base = os.path.dirname(main_file)
    for tag, raw in data.inputs.items():
        path = os.path.normpath(raw)
        if os.path.isabs(path):
            root = prefix if path.startswith(prefix) else old_root
            if not root or root == "/" or not path.startswith(root):
                continue
            choices = [path[len(root):]]
        elif base and not raw.startswith(base + '/'):
            # latexmk -cd resolves relative inputs from the main file's directory.
            choices = [os.path.normpath(os.path.join(base, path)), path]
        else:
            choices = [path]
        for candidate in choices:
            if candidate == ".." or candidate.startswith("../") or os.path.isabs(candidate):
                continue
            full = os.path.join(project_dir, candidate)
            if _is_within_project(project_dir, full) and os.path.isfile(full):
                inputs[tag] = candidate
                break
    data.inputs = inputs
    return data


def handle_synctex_query(query_params, config, name):
    project_dir = _get_project_dir(config, name)

    try:
        page = int(query_params.get("page", [None])[0])
        x = float(query_params.get("x", [None])[0])
        y = float(query_params.get("y", [None])[0])
    except (TypeError, ValueError, IndexError):
        abort(400, "Missing or invalid page/x/y parameters")

    synctex_path, main_file = _find_synctex_file(project_dir, query_params)

    try:
        data = _project_synctex(synctex_path, project_dir, main_file, config["use_docker"], only_page=page)
        result = synctex.inverse_search(data, page, x, y)
    except Exception as exc:
        raise _api_error(
            422,
            "SyncTeX parse error",
            "processing_failed",
            {"reason": str(exc)[:2000]},
        ) from exc

    if result is None:
        abort(404, "No match found")

    return result


def handle_synctex_forward(query_params, config, name):
    project_dir = _get_project_dir(config, name)

    file_param = query_params.get("file", [None])[0]
    line_param = query_params.get("line", [None])[0]

    if not file_param or not line_param:
        abort(400, "Missing file or line parameter")

    try:
        line_num = int(line_param)
    except ValueError:
        abort(400, "Invalid line parameter")

    synctex_path, main_file = _find_synctex_file(project_dir, query_params)

    try:
        data = _project_synctex(synctex_path, project_dir, main_file, config["use_docker"])
        result = synctex.forward_search(data, file_param, line_num)
    except Exception as exc:
        raise _api_error(
            422,
            "SyncTeX parse error",
            "processing_failed",
            {"reason": str(exc)[:2000]},
        ) from exc

    if result is None:
        abort(404, "No match found")

    return result


# ── Clean ──

_CLEAN_EXTENSIONS = git_ops.ARTIFACT_EXTENSIONS


def handle_clean_cache(config, name):
    """Clear main-document outputs only. Preserve source, PDF, SyncTeX and the last diagnostic report."""
    root = _get_project_dir(config, name)
    if any(not job.is_done and os.path.realpath(job.project_dir)==os.path.realpath(root)
           for job in compiler._jobs.values()):
        abort(409, "Compilation in progress")
    main = _resolved_main(root, _read_project_config(root))
    if not isinstance(main,str) or not main.lower().endswith(".tex") or any(
            not p or p.startswith(".") for p in main.split("/")):
        abort(400, "Invalid main file")
    stem = main[:-4]
    count = 0
    for folder in ("", "build/tinyleaf/work", "build/draft", "build/draft-body/work", "build/draft-body"):
        base = os.path.join(folder,stem)
        if not any(os.path.isfile(_ensure_within_project(root,base+suffix))
                   for suffix in (".log",".fdb_latexmk",".aux")):
            continue
        extensions = _CLEAN_EXTENSIONS - {".synctex.gz", ".log", ".blg"}
        if not os.path.isfile(_ensure_within_project(root,base+".blg")):
            extensions = extensions - {".bbl"}
        for suffix in extensions:
            path = _ensure_within_project(root,base+suffix)
            if os.path.isfile(path) and not os.path.islink(path):
                os.remove(path)
                count += 1
        if folder.endswith("/work"):
            key = _ensure_within_project(root,os.path.join(os.path.dirname(folder),"key"))
            if os.path.isfile(key) and not os.path.islink(key):
                os.remove(key)
    return {"count":count}


def handle_clean(config, name):
    project_dir = _get_project_dir(config, name)

    removed = []
    for root, dirs, filenames in os.walk(project_dir):
        dirs[:] = [d for d in dirs if not d.startswith(".")]
        for fname in filenames:
            if git_ops.artifact_extension(fname) not in _CLEAN_EXTENSIONS:
                continue
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, project_dir)
            try:
                os.remove(full)
                removed.append(rel)
            except OSError:
                pass

    return {"removed": removed, "count": len(removed)}


# ── Word Count ──


def handle_word_count(config, name):
    project_dir = _get_project_dir(config, name)

    config_data = _read_project_config(project_dir)
    main_file = _resolved_main(project_dir, config_data)

    use_docker = config_data.get("use_docker", config["use_docker"])
    docker_image = config_data.get("docker_image") or config["docker_image"]
    if use_docker:
        _validate_docker_image(docker_image, config)

    texcount_cmd = ["texcount", "-inc", "-sum", "-merge", main_file]

    if use_docker:
        cmd = [
            "docker",
            "run",
            "--rm",
            "-v",
            f"{project_dir}:/workspace",
            "-w",
            "/workspace",
            docker_image,
        ] + texcount_cmd
        cwd = None
    else:
        cmd = texcount_cmd
        cwd = project_dir

    try:
        result = subprocess.run(
            cmd,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=30,
        )
    except FileNotFoundError:
        dependency = "docker" if use_docker else "texcount"
        hint = (
            "Pull the configured image or enable Docker."
            if use_docker
            else "Enable Docker or install texcount locally."
        )
        raise _api_error(
            503,
            f"{dependency} not found",
            "dependency_missing",
            {"dependency": dependency, "hint": hint},
        )
    except subprocess.TimeoutExpired:
        raise _api_error(504, "texcount timed out", "timeout", {"dependency": "texcount"})

    if result.returncode != 0:
        stderr = result.stderr.strip() or result.stdout.strip()
        raise _api_error(
            422,
            "texcount failed",
            "processing_failed",
            {"stderr": stderr[:2000]},
        )

    return _parse_texcount_output(result.stdout)


def _parse_texcount_output(output):
    stats = {
        "words_in_text": 0,
        "words_in_headers": 0,
        "words_outside_text": 0,
        "words_in_captions": 0,
        "math_inline": 0,
        "math_display": 0,
    }

    patterns = {
        "words_in_text": r"Words in text:\s*(\d+)",
        "words_in_headers": r"Words in headers:\s*(\d+)",
        "words_outside_text": r"Words outside text.*?:\s*(\d+)",
        "words_in_captions": r"Words in float captions:\s*(\d+)",
        "math_inline": r"Number of math inlines:\s*(\d+)",
        "math_display": r"Number of math displayed:\s*(\d+)",
    }

    for key, pattern in patterns.items():
        match = re.search(pattern, output)
        if match:
            stats[key] = int(match.group(1))

    stats["total"] = (
        stats["words_in_text"] + stats["words_in_headers"] + stats["words_outside_text"]
    )

    return stats


# ── Export ──

_EXPORT_SKIP_DIRS = {".git", "__pycache__", ".tinyleaf", "build/tinyleaf"}

_EXPORT_SKIP_EXTS = git_ops.ARTIFACT_EXTENSIONS


def handle_export_zip(config, name):
    project_dir = _get_project_dir(config, name)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(project_dir):
            dirs[:] = [d for d in dirs if d not in _EXPORT_SKIP_DIRS and os.path.relpath(os.path.join(root,d),project_dir) not in _EXPORT_SKIP_DIRS]
            for fname in files:
                if fname == CONFIG_FILE:
                    continue
                if git_ops.artifact_extension(fname) in _EXPORT_SKIP_EXTS:
                    continue
                full = os.path.join(root, fname)
                if not _is_within_project(project_dir, full):
                    continue
                arcname = os.path.relpath(full, project_dir)
                zf.write(full, arcname)

    data = buf.getvalue()
    safe_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", name) or "project"
    return Response(
        body=data,
        status_code=200,
        content_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}.zip"',
        },
    )


# ── Search ──

_SEARCH_SKIP_DIRS = {".git", "__pycache__", ".ruff_cache", "node_modules"}
_SEARCH_BINARY_EXTS = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".svg",
    ".webp",
    ".bmp",
    ".ico",
    ".zip",
    ".tar",
    ".gz",
    ".bz2",
    ".xz",
    ".7z",
    ".rar",
    ".exe",
    ".dll",
    ".so",
    ".dylib",
    ".o",
    ".a",
    ".woff",
    ".woff2",
    ".ttf",
    ".otf",
    ".eot",
    ".mp3",
    ".mp4",
    ".avi",
    ".mov",
    ".wav",
    ".flac",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
}


def handle_search_files(query_params, config, name):
    project_dir = _get_project_dir(config, name)

    query = query_params.get("q", [None])[0]
    if not query:
        abort(400, "Missing search query")

    case_sensitive = query_params.get("case", ["0"])[0] == "1"
    max_results = 500

    flags = 0 if case_sensitive else re.IGNORECASE
    try:
        pattern = re.compile(re.escape(query), flags)
    except re.error:
        abort(400, "Invalid search pattern")

    results = {}
    total = 0

    for root, dirs, filenames in os.walk(project_dir):
        dirs[:] = [d for d in dirs if d not in _SEARCH_SKIP_DIRS]
        for fname in sorted(filenames):
            if fname.endswith(".synctex.gz"):
                continue
            ext = os.path.splitext(fname)[1].lower()
            if ext in _SEARCH_BINARY_EXTS:
                continue

            full = os.path.join(root, fname)
            rel = os.path.relpath(full, project_dir)

            try:
                with open(full, encoding="utf-8") as f:
                    for line_num, line_text in enumerate(f, 1):
                        if pattern.search(line_text):
                            if rel not in results:
                                results[rel] = []
                            results[rel].append(
                                {
                                    "line": line_num,
                                    "text": line_text.rstrip("\n\r")[:300],
                                }
                            )
                            total += 1
                            if total >= max_results:
                                break
            except (UnicodeDecodeError, OSError):
                continue

            if total >= max_results:
                break
        if total >= max_results:
            break

    return {
        "query": query,
        "case_sensitive": case_sensitive,
        "results": results,
        "total": total,
        "truncated": total >= max_results,
    }


# ── Symbols (labels & citations) ──

_SYMBOLS_SKIP_DIRS = {".git", "__pycache__", ".ruff_cache", "node_modules"}


def handle_project_symbols(config, name):
    project_dir = _get_project_dir(config, name)

    labels = []
    citations = []
    definitions = []
    packages = set()
    package_files = {}

    for root, dirs, files in os.walk(project_dir):
        dirs[:] = [d for d in dirs if d not in _SYMBOLS_SKIP_DIRS and not os.path.islink(os.path.join(root, d))]
        for fname in files:
            full = os.path.join(root, fname)
            rel = os.path.relpath(full, project_dir)

            if os.path.islink(full) or not os.path.isfile(full):
                continue
            if fname.lower().endswith((".tex", ".sty", ".cls", ".ltx")):
                try:
                    with open(full, encoding="utf-8", errors="replace") as fh:
                        lines = []
                        for i, line in enumerate(fh, 1):
                            source = re.split(r"(?<!\\)%", line, 1)[0]
                            lines.append(source)
                            if len(definitions) < 4000:
                                for macro in re.finditer(
                                    r"\\(newcommand|renewcommand|providecommand|DeclareMathOperator|newtheorem|newenvironment|renewenvironment|def|gdef)\*?"
                                    r"\s*\{?\s*(\\?[A-Za-z]+[*]?)\s*\}?\s*(?:\[([1-9])\](\s*\[)?|((?:#[1-9])+))?", source
                                ):
                                    if len(definitions) >= 4000:
                                        break
                                    kind, key, argc, optional, params = macro.groups()
                                    env = kind.endswith(("environment", "theorem"))
                                    if env == key.startswith("\\") or len(key) > 100:
                                        continue
                                    definitions.append({"name": key.lstrip("\\"), "environment": env,
                                                        "optional": bool(optional), "args": int(argc or 0) - bool(optional) + len(params or "") // 2, "file": rel})
                            for m in re.finditer(r"\\label\{([^}]+)\}", line):
                                labels.append(
                                    {
                                        "key": m.group(1),
                                        "file": rel,
                                        "line": i,
                                        "context": line.strip()[:80],
                                    }
                                )
                        declared = set()
                        for package in re.finditer(
                            r"\\(?:usepackage|RequirePackage|documentclass)\s*(?:\[[^]]*\]\s*)?\{([^{}]+)\}",
                            " ".join(lines)
                        ):
                            declared.update(part.strip() for part in package[1].split(",")
                                            if re.fullmatch(r"[-+.\w]{1,80}", part.strip()))
                        if declared:
                            packages.update(declared)
                            package_files[rel] = sorted(declared)
                except OSError:
                    continue

            elif fname.endswith(".bib"):
                try:
                    with open(full, encoding="utf-8", errors="replace") as fh:
                        content = fh.read()
                except OSError:
                    continue

                for m in re.finditer(r"@\w+\{([^,\s]+),", content):
                    key = m.group(1)
                    pos = m.end()
                    window = content[pos : pos + 500]
                    title_m = re.search(r"title\s*=\s*[{\"]([^}\"]+)", window)
                    author_m = re.search(r"author\s*=\s*[{\"]([^}\"]+)", window)
                    year_m = re.search(r"year\s*=\s*[{\"](\d{4})", window)
                    citations.append(
                        {
                            "key": key,
                            "title": title_m.group(1).strip() if title_m else "",
                            "author": author_m.group(1).strip()[:50] if author_m else "",
                            "year": year_m.group(1) if year_m else "",
                            "file": rel,
                        }
                    )

    return {"labels": labels, "citations": citations, "definitions": definitions, "packages": sorted(packages),
            "packageFiles": package_files}


# ── Git ──


def handle_git_branches(query_params, config, name):
    """List branches, optionally fetching first."""
    project_dir = _get_project_dir(config, name)

    fetch_info = None
    if query_params.get("fetch", [""])[0] == "true":
        fetch_info = git_ops.fetch(project_dir)
    result = git_ops.list_branches(project_dir)
    if fetch_info is not None:
        result["fetch"] = fetch_info
    return result


def handle_git_switch_branch(body, config, name):
    project_dir = _get_project_dir(config, name)
    branch = body.get("branch", "").strip()
    if not branch:
        abort(400, "Branch name required")
    force = body.get("force", False)
    return git_ops.switch_branch(project_dir, branch, force=force)


def handle_git_create_branch(body, config, name):
    project_dir = _get_project_dir(config, name)
    branch_name = body.get("name", "").strip()
    if not branch_name:
        abort(400, "Branch name required")
    start_point = body.get("start_point", "").strip() or None
    return git_ops.create_branch(project_dir, branch_name, start_point=start_point)


def handle_git_delete_branch(body, config, name, branch_name):
    project_dir = _get_project_dir(config, name)
    force = body.get("force", False)
    return git_ops.delete_branch(project_dir, branch_name, force=force)


def handle_git_stash(config, name):
    project_dir = _get_project_dir(config, name)
    return git_ops.stash(project_dir)


def handle_git_stash_pop(config, name):
    project_dir = _get_project_dir(config, name)
    return git_ops.stash_pop(project_dir)


def handle_git_status(query_params, config, name):
    project_dir = _get_project_dir(config, name)
    include = query_params.get("include_artifacts", ["0"])[0].lower()
    return git_ops.status(project_dir, include_artifacts=include in ("1", "true", "yes"))


def _parse_diff_qs(query_params):
    staged_raw = query_params.get("staged", ["both"])[0]
    staged = staged_raw if staged_raw in ("both", "staged", "unstaged") else "both"
    fmt_raw = query_params.get("format", ["text"])[0]
    fmt = "json" if fmt_raw == "json" else "text"
    return staged, fmt


def handle_git_diff(query_params, config, name):
    project_dir = _get_project_dir(config, name)
    commit = query_params.get("commit", [""])[0] if query_params else ""
    if commit:
        result = git_ops.show_commit(project_dir, commit)
        return Response(
            body=result.encode("utf-8"),
            content_type="text/plain; charset=utf-8",
        )
    staged, fmt = _parse_diff_qs(query_params)
    result = git_ops.diff(project_dir, staged=staged, fmt=fmt)
    if fmt == "json":
        return result
    return Response(
        body=result.encode("utf-8"),
        content_type="text/plain; charset=utf-8",
    )


def handle_git_diff_file(query_params, config, name, file_path):
    project_dir = _get_project_dir(config, name)
    staged, fmt = _parse_diff_qs(query_params)
    result = git_ops.diff(project_dir, file_path=file_path, staged=staged, fmt=fmt)
    if fmt == "json":
        return result
    return Response(
        body=result.encode("utf-8"),
        content_type="text/plain; charset=utf-8",
    )


def handle_git_commit(body, config, name):
    project_dir = _get_project_dir(config, name)

    message = body.get("message", "").strip()
    if not message:
        abort(400, "Commit message required")

    allow_artifacts = body.get("allow_artifacts") is True
    files = body.get("files")
    if files is not None and (
        not isinstance(files, list) or not all(isinstance(path, str) and path for path in files)
    ):
        raise _api_error(400, "files must be a list of paths", "bad_request")
    if files == []:
        return {"success": False, "message": "No files selected"}
    if not allow_artifacts:
        if files:
            blocked = [path for path in files if git_ops.is_build_artifact(path)]
            if blocked:
                raise _api_error(
                    400,
                    "Refusing to commit build artifacts",
                    "artifacts_not_allowed",
                    {"paths": blocked},
                )
        else:
            status = git_ops.status(project_dir, include_artifacts=True)
            files = [
                entry["path"]
                for entry in status.get("files", [])
                if not git_ops.is_build_artifact(entry["path"])
            ]
            if not files:
                return {"success": False, "message": "No files to commit"}
    return git_ops.commit(project_dir, message, files=files)


def handle_git_ignore_artifacts(body, config, name):
    """Write artifact patterns to .gitignore and optionally untrack them."""
    project_dir = _get_project_dir(config, name)
    if not isinstance(body, dict):
        raise _api_error(400, "Request body must be a JSON object", "bad_request")
    if not git_ops.has_git(project_dir):
        raise _api_error(400, "Not a git repository", "not_a_git_repository")
    dry_run = body.get("dry_run", False)
    untrack = body.get("untrack", True)
    if not isinstance(dry_run, bool) or not isinstance(untrack, bool):
        raise _api_error(400, "dry_run and untrack must be booleans", "bad_request")
    return git_ops.ignore_build_artifacts(project_dir, dry_run=dry_run, untrack=untrack)


def handle_git_push(config, name):
    project_dir = _get_project_dir(config, name)
    return git_ops.push(project_dir)


def handle_git_pull(config, name):
    project_dir = _get_project_dir(config, name)
    return git_ops.pull(project_dir)


def handle_git_log(config, name):
    project_dir = _get_project_dir(config, name)
    return JSONResponse(git_ops.log(project_dir))


# ── Git Worktrees ──


def handle_git_worktree_list(config, name):
    project_dir = _get_project_dir(config, name)
    return JSONResponse(git_ops.worktree_list(project_dir))


def handle_git_worktree_add(body, config, name):
    project_dir = _get_project_dir(config, name)
    branch = body.get("branch", "").strip()
    if not branch:
        abort(400, "Branch name required")
    # Default path: sibling directory named <project>--<branch>
    wt_name = body.get("name", "").strip() or branch.replace("/", "-")
    if os.sep in wt_name or wt_name.startswith(".") or ".." in wt_name:
        abort(400, "Invalid worktree name")
    parent_dir = os.path.dirname(os.path.abspath(project_dir))
    project_basename = os.path.basename(os.path.abspath(project_dir))
    wt_path = os.path.join(parent_dir, f"{project_basename}--{wt_name}")
    return git_ops.worktree_add(project_dir, wt_path, branch)


def handle_git_worktree_remove(body, config, name):
    project_dir = _get_project_dir(config, name)
    path = body.get("path", "").strip()
    if not path:
        abort(400, "Worktree path required")
    force = body.get("force", False)
    return git_ops.worktree_remove(project_dir, path, force=force)


def handle_git_worktree_switch(body, config, name):
    """Switch the active project to a different worktree path.

    Only supported in single-project mode. The change is ephemeral —
    on server restart, project_path reverts to the original value.
    """
    if config["mode"] != "single":
        abort(400, "Worktree switch is only supported in single-project mode")

    path = body.get("path", "").strip()
    if not path:
        abort(400, "Worktree path required")
    if not os.path.isdir(path):
        abort(404, f"Worktree directory not found: {path}")
    if not git_ops.has_git(path):
        abort(400, f"Not a git repository or worktree: {path}")

    config["project_path"] = path
    return {"success": True, "path": path}
