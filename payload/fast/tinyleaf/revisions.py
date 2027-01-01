"""Local source and asset snapshots. No project files or Git metadata are written here."""
import difflib
import io
import zipfile
import hashlib
import json
import logging
import os
from pathlib import Path
import sqlite3
import threading
import time
import zlib

from ._vendor.httpserver import abort

EXTENSIONS = {".tex", ".bib", ".sty", ".cls", ".bst", ".tikz", ".ltx", ".md", ".txt", ".csv", ".cfg", ".bbx", ".cbx", ".dbx", ".lbx", ".def"}
ASSETS = {".png", ".jpeg", ".jpg", ".pdf", ".eps", ".webp", ".svg", ".gif", ".otf", ".ttf", ".bmp", ".tif", ".tiff"}
logger = logging.getLogger(__name__)


class History:
    def __init__(self, config):
        self.root = Path(config["project_path"]).resolve()
        project = hashlib.sha256(os.fsencode(self.root)).hexdigest()[:24]
        self.db = sqlite3.connect(str(Path(config["config_dir"]) / ("history-" + project + ".sqlite3")),
                                  check_same_thread=False)
        self.lock = threading.RLock()
        self.cache = {}
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS blobs(hash TEXT PRIMARY KEY, data BLOB NOT NULL);
            CREATE TABLE IF NOT EXISTS versions(
              id INTEGER PRIMARY KEY, stamp REAL NOT NULL, files TEXT NOT NULL,
              changed TEXT NOT NULL, label TEXT NOT NULL DEFAULT '');
        """)
        row = self.db.execute("SELECT files FROM versions ORDER BY id DESC LIMIT 1").fetchone()
        self.last = json.loads(row[0]) if row else None
        self.checkpoint()
        if config.get('watch_history', True):
            threading.Thread(target=self.watch, daemon=True).start()

    def watch(self):
        while True:
            time.sleep(2)
            self.checkpoint()

    def checkpoint(self):
        try:
            self.scan()
        except Exception:
            # A temporary file race or unavailable history must not block editing.
            logger.exception("Could not capture project history")

    def scan(self):
        with self.lock, self.db:
            from .handlers import _read_project_config
            files, cache = {}, {}
            try:
                main = _read_project_config(str(self.root)).get("main_file")
            except (ValueError, OSError, AttributeError):
                main = None
            output = os.path.splitext(main)[0]+".pdf" if isinstance(main, str) else None
            def fail(exc):
                raise exc
            for directory, dirs, names in os.walk(self.root, onerror=fail):
                dirs[:] = [d for d in dirs if not d.startswith(".") and d not in {"build", "node_modules"}]
                for name in names:
                    path = Path(directory) / name
                    if name.startswith(".") or path.suffix.lower() not in EXTENSIONS | ASSETS or path.is_symlink() or not path.is_file():
                        continue
                    key = path.relative_to(self.root).as_posix()
                    if path.suffix.lower() == ".pdf" and (key == output or
                            (path.with_suffix(".tex").exists() and path.with_suffix(".log").exists())):
                        continue
                    stat = path.stat()
                    signature = (stat.st_ino, stat.st_mtime_ns, stat.st_ctime_ns, stat.st_size)
                    settled = time.time_ns() - stat.st_ctime_ns >= 1_000_000_000
                    if settled and key in self.cache and self.cache[key][0] == signature:
                        files[key] = self.cache[key][1]
                    else:
                        data = path.read_bytes()
                        try:
                            if path.suffix.lower() not in ASSETS:
                                data.decode("utf-8")
                        except UnicodeDecodeError:
                            continue
                        digest = hashlib.sha256(data).hexdigest()
                        if (self.last or {}).get(key) != digest:
                            self.db.execute("INSERT OR IGNORE INTO blobs VALUES (?,?)", (digest,zlib.compress(data,3)))
                        files[key] = digest
                    # A second write can keep all four stat fields within
                    # one filesystem tick. Only cache a digest first read
                    # after that tick, even if the next scan is much later.
                    if settled:
                        cache[key] = (signature,files[key])
            if files != self.last:
                previous = self.last or {}
                changed = sorted(k for k in files.keys() | previous.keys() if previous.get(k) != files.get(k))
                self.db.execute("INSERT INTO versions(stamp,files,changed) VALUES(?,?,?)",
                                (time.time(), json.dumps(files,sort_keys=True), json.dumps(changed)))
                self.db.commit()
                self.last = files
            self.cache = cache

    def listing(self, query):
        self.scan()
        try:
            limit = max(1, int(query.get("limit",["80"])[0]))
        except ValueError:
            abort(400,"Invalid limit")
        clause = "WHERE label != '' OR id=(SELECT MAX(id) FROM versions)" if query.get("labels")==["1"] else ""
        with self.lock:
            latest = self.db.execute("SELECT id,stamp FROM versions ORDER BY id DESC LIMIT 1").fetchone()
            limit = min(limit, latest[0]+1)
            rows = self.db.execute("SELECT id,stamp,changed,label FROM versions "+clause+
                                   " ORDER BY id DESC LIMIT ?", (limit+1,)).fetchall()
            return {"latest":latest,"versions":[dict(id=i,time=stamp,changed=json.loads(changed),label=label)
                                for i,stamp,changed,label in rows[:limit]],"more":len(rows)>limit}

    def image(self, version, path):
        mime = {".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png",
                ".gif":"image/gif", ".webp":"image/webp"}.get(Path(path).suffix.lower())
        with self.lock:
            row = self.db.execute("SELECT files FROM versions WHERE id=?", (version,)).fetchone()
            if not mime or not row or path not in json.loads(row[0]):
                abort(404, "Unknown image")
            blob = self.db.execute("SELECT data FROM blobs WHERE hash=?", (json.loads(row[0])[path],)).fetchone()
        return zlib.decompress(blob[0]), mime

    def archive(self, version):
        # Use only the immutable blobs recorded at that revision.
        with self.lock:
            row = self.db.execute("SELECT files FROM versions WHERE id=?", (version,)).fetchone()
        if not row:
            abort(404, "Unknown version")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as archive:
            for path, digest in json.loads(row[0]).items():
                with self.lock:
                    blob = self.db.execute("SELECT data FROM blobs WHERE hash=?", (digest,)).fetchone()
                archive.writestr(path, zlib.decompress(blob[0]))
        return buf.getvalue()

    def details(self, version, query):
        with self.lock:
            row = self.db.execute("SELECT files,changed FROM versions WHERE id=?", (version,)).fetchone()
            if not row:
                abort(404,"Unknown version")
            files, changed = map(json.loads,row)
            path = query.get("file",changed or [""])[0]
            if path not in files and path not in changed:
                abort(404,"Unknown file")
            prev = self.db.execute("SELECT files FROM versions WHERE id<? ORDER BY id DESC LIMIT 1",(version,)).fetchone()
            old = json.loads(prev[0]) if prev else {}
            if Path(path).suffix.lower() in ASSETS:
                return dict(path=path, paths=sorted(set(files)|set(changed)), asset=True,
                            removed=path not in files, current=files.get(path)==self.last.get(path),
                            text=None, diff=[])
            def read(snapshot):
                if path not in snapshot:
                    return None
                blob = self.db.execute("SELECT data FROM blobs WHERE hash=?",(snapshot[path],)).fetchone()[0]
                return zlib.decompress(blob).decode("utf-8")
            text = read(files)
            expected = self.last.get(path)
            latest = read(self.last)
            before,after = (text,latest) if query.get("latest")==["1"] else (read(old),text)
        diff = difflib.unified_diff((before or "").splitlines(True),(after or "").splitlines(True),n=4)
        return dict(path=path,paths=sorted(set(files)|set(changed)),text=text,
                    current=text==latest,expected=expected,diff=[line.rstrip("\r\n") for line in diff])

    def label(self, version, body):
        label = body.get("label")
        expected = body.get("expected_label")
        if not isinstance(label, str) or len(label) > 100:
            abort(400, "Invalid label")
        if "expected_label" in body and not isinstance(expected, str):
            abort(400, "Invalid previous label")
        label = label.strip()
        with self.lock, self.db:
            # Compare and update together, including across worker processes.
            # Older clients without a precondition retain the original API.
            result = self.db.execute(
                "UPDATE versions SET label=? WHERE id=? AND (? IS NULL OR label=?)",
                (label, version, expected, expected),
            )
            if not result.rowcount:
                row = self.db.execute("SELECT label FROM versions WHERE id=?", (version,)).fetchone()
                if not row:
                    abort(404, "Unknown version")
                if row[0] != label:
                    abort(409, "Version label changed. Reopen the label before editing.")
        return {"saved": True}
