# /// zerodep
# version = "0.2.0"
# deps = []
# tier = "simple"
# category = "text"
# note = "Install/update via `zerodep add synctex`"
# ///
"""SyncTeX parser for bidirectional search between PDF and source.

Pure Python implementation using only the standard library.
Parses .synctex or .synctex.gz files produced by TeX engines with
``-synctex=1`` and provides spatial queries for both directions:

- **Inverse search**: PDF position → source file and line number
- **Forward search**: Source file and line number → PDF position

Typical usage::

    data = parse_synctex("main.synctex.gz", strip_prefix="/workspace/")

    # Inverse: click on PDF → find source
    result = inverse_search(data, page=1, x=150.0, y=300.0)
    # result: {"file": "main.tex", "line": 42}

    # Forward: jump from source → find PDF position
    result = forward_search(data, file="main.tex", line=42)
    # result: {"page": 1, "x": 150.0, "y": 300.0}

Part of zerodep: https://github.com/Oaklight/zerodep
Copyright (c) 2026 Peng Ding. MIT License.
"""

from __future__ import annotations

import gzip
import re
from dataclasses import dataclass, field

__all__ = [
    "SyncTeXData",
    "parse_synctex",
    "inverse_search",
    "forward_search",
]

# 1 TeX point = 65536 scaled points
# 1 inch = 72.27 TeX points = 72 PDF points (bp)
# So 1 bp = 72.27/72 pt = 1.00375 pt
_BP_TO_SP = 65536.0 * 72.27 / 72.0  # ≈ 65781.76


@dataclass
class HBox:
    """A horizontal box record from a SyncTeX file.

    Represents a line-level element with its source location and
    bounding box in scaled points.
    """

    tag: int
    line: int
    x: int  # left edge in scaled points
    y: int  # top edge in scaled points (from page top)
    width: int = 0
    height: int = 0
    depth: int = 0
    # Source transitions on the baseline, as (left edge, input tag, line).
    runs: list[tuple[int, int, int]] = field(default_factory=list)


@dataclass
class SyncTeXData:
    """Parsed SyncTeX data ready for spatial queries.

    Attributes:
        inputs: Mapping from file tag (int) to file path (str).
        pages: Mapping from 1-based page number to list of HBox records.
        magnification: TeX magnification factor (typically 1000).
        unit: Coordinate unit in scaled points (typically 1).
        x_offset: Horizontal offset in scaled points.
        y_offset: Vertical offset in scaled points.
    """

    inputs: dict[int, str] = field(default_factory=dict)
    pages: dict[int, list[HBox]] = field(default_factory=dict)
    magnification: int = 1000
    unit: int = 1
    x_offset: int = 0
    y_offset: int = 0


def parse_synctex(
    synctex_path: str,
    *,
    strip_prefix: str = "",
    only_page: int | None = None,
) -> SyncTeXData:
    """Parse a SyncTeX file (.synctex or .synctex.gz).

    Args:
        only_page: Optionally restrict box parsing to one page.
        synctex_path: Path to the SyncTeX file.
        strip_prefix: Prefix to strip from input file paths.
            For Docker builds this is typically ``"/workspace/"``.

    Returns:
        Parsed SyncTeX data for use with :func:`inverse_search`.

    Raises:
        FileNotFoundError: If the file does not exist.
        ValueError: If the file cannot be parsed.
    """
    content = _read_synctex(synctex_path)
    return _parse_content(content, strip_prefix=strip_prefix, only_page=only_page)


def inverse_search(
    data: SyncTeXData,
    page: int,
    x: float,
    y: float,
) -> dict[str, str | int] | None:
    """Find the source location for a point on a PDF page.

    Args:
        data: Parsed SyncTeX data from :func:`parse_synctex`.
        page: 1-based page number.
        x: Horizontal position in PDF points (72 DPI), from the left edge.
        y: Vertical position in PDF points (72 DPI), from the top edge.

    Returns:
        A dict ``{"file": "...", "line": N}`` on success, or ``None``
        if no matching source location is found.
    """
    boxes = data.pages.get(page)
    if not boxes:
        return None

    # Convert PDF points to scaled points
    scale = data.unit * data.magnification / 1000.0
    if scale == 0:
        scale = 1.0
    target_x = int(x * _BP_TO_SP / scale) + data.x_offset
    target_y = int(y * _BP_TO_SP / scale) + data.y_offset

    boxes = [b for b in boxes if (b.tag in data.inputs and b.line > 0)
             or any(tag in data.inputs for _, tag, _ in b.runs)]
    best = _find_closest_hbox(boxes, target_x, target_y)
    if best is None:
        return None

    for start, tag, line in reversed(best.runs):
        if start <= max(target_x, best.x) and tag in data.inputs:
            return {"file": data.inputs[tag], "line": line}
    file_path = data.inputs.get(best.tag)
    if file_path is None:
        return None

    return {"file": file_path, "line": best.line}


def forward_search(
    data: SyncTeXData,
    file: str,
    line: int,
) -> dict[str, int | float] | None:
    """Find the PDF position for a source file and line number.

    Args:
        data: Parsed SyncTeX data from :func:`parse_synctex`.
        file: Source file path (relative, as stored in ``data.inputs``).
        line: 1-based line number in the source file.

    Returns:
        A dict ``{"page": N, "x": float, "y": float}`` with coordinates
        in PDF points (72 DPI) on success, or ``None`` if no matching
        position is found.
    """
    # Reverse-lookup: find all tags that map to this file
    tags = {tag for tag, path in data.inputs.items() if path == file}
    if not tags:
        return None

    scale = data.unit * data.magnification / 1000.0
    if scale == 0:
        scale = 1.0

    # A paragraph wrapper can report the closing line on every row.
    # Prefer actual text at equal line distance, even in another input file
    # nested in a box whose own tag does not match the requested source.
    best = None
    for page_num, boxes in data.pages.items():
        for box in boxes:
            for start, tag, ln in box.runs:
                if tag in tags:
                    rank = (abs(ln - line), 0)
                    if best is None or rank < best[0]:
                        best = rank, page_num, start, box
            if box.tag in tags and box.line > 0:
                rank = (abs(box.line - line), 1)
                if best is None or rank < best[0]:
                    best = rank, page_num, box.x, box
            if best and best[0] == (0, 0):
                break
        if best and best[0] == (0, 0):
            break

    if best is None:
        return None

    _, best_page, start, best_box = best
    pdf_x = (start - data.x_offset) * scale / _BP_TO_SP
    pdf_y = (best_box.y - data.y_offset) * scale / _BP_TO_SP

    return {"page": best_page, "x": round(pdf_x, 2), "y": round(pdf_y, 2)}


# -- Internal helpers ------------------------------------------------------


def _read_synctex(path: str) -> str:
    """Read a .synctex or .synctex.gz file and return its text content."""
    if path.endswith(".gz"):
        with gzip.open(path, "rt", errors="replace") as f:
            return f.read()
    with open(path, errors="replace") as f:
        return f.read()


_INPUT_RE = re.compile(r"^Input:(\d+):(.+)$")
_PAGE_OPEN_RE = re.compile(r"^\{(\d+)")
_PAGE_CLOSE_RE = re.compile(r"^\}(\d+)")
# Match hbox records: (tag,line:x,y:w,h,d  or  (tag,line:x,y
_HBOX_RE = re.compile(
    r"^\((\d+),(\d+)(?:,\d+)?:(-?\d+),(-?\d+)" r"(?::(-?\d+),(-?\d+),(-?\d+))?$"
)
# Match void hbox records: h tag,line:x,y:w,h,d
_VOID_HBOX_RE = re.compile(
    r"^h(\d+),(\d+)(?:,\d+)?:(-?\d+),(-?\d+)" r"(?::(-?\d+),(-?\d+),(-?\d+))?$"
)


_RUN_RE = re.compile(r"^([xkg])(\d+),(\d+)(?:,\d+)?:(-?\d+),(-?\d+)(?::(-?\d+))?$")


def _parse_content(content: str, *, strip_prefix: str = "", only_page: int | None = None) -> SyncTeXData:
    """Parse the text content of a SyncTeX file."""
    data = SyncTeXData()
    current_page: int | None = None

    stack: list[tuple[HBox | None, int]] = []
    for raw_line in content.split("\n"):
        line = raw_line.rstrip("\r")

        # Preamble fields
        if line.startswith("Input:"):
            m = _INPUT_RE.match(line)
            if m:
                tag = int(m.group(1))
                path = _clean_path(m.group(2), strip_prefix)
                data.inputs[tag] = path
            continue

        if line.startswith("Magnification:"):
            try:
                data.magnification = int(line.split(":", 1)[1])
            except (ValueError, IndexError):
                pass
            continue

        if line.startswith("Unit:"):
            try:
                data.unit = int(line.split(":", 1)[1])
            except (ValueError, IndexError):
                pass
            continue

        if line.startswith("X Offset:"):
            try:
                data.x_offset = int(line.split(":", 1)[1])
            except (ValueError, IndexError):
                pass
            continue

        if line.startswith("Y Offset:"):
            try:
                data.y_offset = int(line.split(":", 1)[1])
            except (ValueError, IndexError):
                pass
            continue

        # Page boundaries
        m = _PAGE_OPEN_RE.match(line)
        if m:
            current_page = int(m.group(1))
            stack.clear()
            if only_page is not None and current_page != only_page:
                current_page = None
            elif current_page not in data.pages:
                data.pages[current_page] = []
            continue

        m = _PAGE_CLOSE_RE.match(line)
        if m:
            current_page = None
            continue

        if current_page is None:
            continue

        if line == ")":
            if stack:
                stack.pop()
            continue
        if not line.startswith(("(", "h")):
            if not stack:
                continue
            box, previous = stack[-1]
            m = _RUN_RE.match(line)
            if box is None or not m:
                continue
            tag, ln, x, y = map(int, m.group(2, 3, 4, 5))
            if not tag or not ln or y != box.y or not previous <= x <= box.x + box.width:
                continue
            # x marks the end of a text run. XeTeX may only emit spaces
            # (k/g). Ignore the zero-width kern terminating a typeset row.
            if m[1] == "k" and m[6] == "0":
                continue
            runs = box.runs
            if not runs or runs[-1][1:] != (tag, ln):
                # At a wrap, pdfTeX can give the first word the paragraph
                # end's line number. Its following space identifies the row.
                if len(runs) == 1 and runs[0][1:] == (box.tag, box.line) and m[1] in "kg":
                    runs.clear()
                start = previous if runs else box.x
                if runs and m[1] == "k" and m[6]:
                    start = max(start, min(x, x - int(m[6])))
                runs.append((start, tag, ln))
            stack[-1] = box, x
            continue

        hbox = _try_parse_hbox(line)
        if line.startswith("("):
            stack.append((hbox, hbox.x if hbox else 0))
        if hbox is not None:
            data.pages[current_page].append(hbox)

    return data


def _try_parse_hbox(line: str) -> HBox | None:
    """Try to parse a line as an hbox or void hbox record."""
    m = _HBOX_RE.match(line)
    if m is None:
        m = _VOID_HBOX_RE.match(line)
    if m is None:
        return None

    tag = int(m.group(1))
    ln = int(m.group(2))
    x = int(m.group(3))
    y = int(m.group(4))
    w = int(m.group(5)) if m.group(5) else 0
    h = int(m.group(6)) if m.group(6) else 0
    d = int(m.group(7)) if m.group(7) else 0

    return HBox(tag=tag, line=ln, x=x, y=y, width=w, height=h, depth=d)


def _clean_path(path: str, strip_prefix: str) -> str:
    """Clean up a file path from a SyncTeX Input record.

    Strips the given prefix and normalizes ``./`` prefixes.
    """
    if strip_prefix and path.startswith(strip_prefix):
        path = path[len(strip_prefix) :]
    # Normalize leading ./
    while path.startswith("./"):
        path = path[2:]
    return path


def _find_closest_hbox(
    boxes: list[HBox],
    target_x: int,
    target_y: int,
) -> HBox | None:
    """Prefer the nearest text row over a page wrapper in interline gaps."""
    def rank(box: HBox):
        dx = _x_distance(box, target_x)
        dy = _y_distance(box, target_y)
        # Column wrappers often cover the full page, including whitespace.
        penalty = 3 * _BP_TO_SP if not box.runs and box.height + box.depth > 24 * _BP_TO_SP else 0
        return (dx * dx + dy * dy + penalty * penalty, box.width * (box.height + box.depth))

    return min(boxes, key=rank, default=None)


def _x_distance(box: HBox, target_x: int) -> int:
    """Horizontal distance from target_x to box's x-range."""
    if target_x < box.x:
        return box.x - target_x
    if target_x > box.x + box.width:
        return target_x - box.x - box.width
    return 0


def _y_distance(box: HBox, target_y: int) -> int:
    """Vertical distance from target_y to box's y-range."""
    top = box.y - box.height
    bottom = box.y + box.depth
    if target_y < top:
        return top - target_y
    if target_y > bottom:
        return target_y - bottom
    return 0
