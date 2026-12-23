"""Inverse search across wrapped text, source files and columns."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'payload/fast/tinyleaf/_vendor'))
import synctex

# One paragraph box spans a page. The second row has only XeTeX kern
# records. The right column starts slightly higher than the left.
data = synctex._parse_content("""Input:1:./main.tex
Input:2:./chapter.tex
Input:3:./ignored.sty
{1
(1,22:0,9000000:18000000,9000000,0
(1,12:0,4000000:8000000,500000,0
x1,12:1000000,4000000
k1,5:1200000,4000000:200000
x1,5:4000000,4000000
g2,8:4200000,4000000
x2,8:8000000,4000000
k1,12:8000000,4000000:0
)
(1,12:0,4800000:8000000,500000,0
k1,9:3200000,4800000:200000
k1,10:6200000,4800000:200000
)
(2,14:9000000,4600000:8000000,500000,0
x2,13,4:15000000,4600000
)
h3,20:10000000,4600000:1000000,500000,0
)
}1
{2
h1,23:0,4000000:8000000,500000,0
}2
""", only_page=1)
del data.inputs[3]
assert list(data.pages) == [1]
for x, y, file, line in [
    (10, 58, 'main.tex', 5),
    (100, 58, 'chapter.tex', 8),
    (160, 66, 'chapter.tex', 13),
    (20, 64, 'main.tex', 9),
    (100, 70, 'main.tex', 10),
]:
    result = synctex.inverse_search(data, 1, x, y)
    assert result == {'file': file, 'line': line}, (x, y, result)
    point = synctex.forward_search(data, file, line)
    assert point['page'] == 1
    assert abs(point['y'] - y) < 10, (line, point)
    # Move inside the row to avoid rounding at the baseline and left edge.
    assert synctex.inverse_search(data, 1, point['x'] + 1, point['y'] - 1) == result
assert synctex.forward_search(data, 'ignored.sty', 20) is None
print('PASS SyncTeX text runs, wrapped rows, project inputs and column gaps')
