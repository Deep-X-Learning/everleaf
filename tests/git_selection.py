"""Exercise Git selection against a disposable repository, without a remote."""
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "payload/fast/tinyleaf"))
import git_ops


with TemporaryDirectory() as directory:
    root = Path(directory)

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root, text=True)

    git("init", "-q")
    git("config", "user.name", "Test")
    git("config", "user.email", "test@example.invalid")
    git("config", "commit.gpgsign", "false")
    for name in ["paper.tex", "other.tex", "old.tex"]:
        (root / name).write_text(name)
    git("add", ".")
    git("commit", "-qm", "initial")
    (root / "other.tex").write_text("staged")
    git("add", "other.tex")
    (root / "paper.tex").write_text("changed")
    assert git_ops.commit(root, "paper", ["paper.tex"])["success"]
    assert git("diff", "--cached", "--name-only").strip() == "other.tex"
    assert git("show", "HEAD:other.tex") == "other.tex"
    names = ["中文 [1].tex", "-paper.tex", "a*.tex", "abc.tex"]
    for name in names:
        (root / name).write_text(name)
    git("mv", "old.tex", "renamed.tex")
    changed = {f["path"] for f in git_ops.status(root)["files"]}
    assert set(names + ["old.tex", "renamed.tex"]) <= changed
    assert git_ops.commit(root, "rename", names[:3] + ["old.tex", "renamed.tex"])["success"]
    assert git("diff", "--cached", "--name-only").strip() == "other.tex"
    assert not git("ls-files", "abc.tex")
    assert not git_ops.commit(root, "empty", [])["success"]
    assert git("log", "-1", "--format=%s").strip() == "rename"
    print("PASS Git commits only selected files and handles Unicode, renames and literal names")
