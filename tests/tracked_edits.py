"""Check tracked change ranges against CodeMirror UTF-16 batch positions."""
from tinyleaf import tracking
from tinyleaf.live import apply

for edits in (
    [[1, 2, 'B'], [2, 3, 'C']],
    [[1, 2, 'B'], [2, 2, 'X']],
    [[1, 2, ''], [2, 3, 'X']],
    [[0, 0, '📝'], [0, 1, 'A'], [1, 3, '📚'], [4, 5, 'E']],
):
    original = 'abcde'
    updated = apply(original, edits)
    rows = tracking.revise([], edits, original, updated, 'Reviewer', True)
    assert len(rows) == (2 if len(edits) == 4 else 1)
    decision = {'action': 'reject', 'ids': [r['id'] for r in rows]}
    remaining, undo = tracking.decide(rows, decision)
    assert not remaining and apply(updated, undo) == original
print('PASS adjacent tracked changes and Unicode batches restore original text on rejection')

# A second reviewer edits an earlier insertion with two adjacent replacements.
# Rejecting the combined suggestion must restore the original, not a draft.
original = 'abcde'
first = [[1, 3, '📝XY']]
second = [[3, 4, '文'], [4, 5, '字']]
draft = apply(original, first)
rows = tracking.revise([], first, original, draft, 'Alice', True)
updated = apply(draft, second)
rows = tracking.revise(rows, second, draft, updated, 'Bob', True)
assert updated == 'a📝文字de'
assert len(rows) == 1 and rows[0]['old'] == 'bc'
_, undo = tracking.decide(rows, {'action': 'reject', 'ids': [rows[0]['id']]})
assert apply(updated, undo) == original
print('PASS adjacent changes inside another reviewer’s insertion preserve the original')

# The inverse operation must keep the identity of unselected suggestions
# when earlier rows restore multiple UTF-16 units and line breaks.
original = '📝\nab'
rows = []
draft = original
for author, edits in [('A', [[3, 4, 'X']]), ('B', [[0, 3, '']])]:
    updated = apply(draft, edits)
    rows = tracking.revise(rows, edits, draft, updated, author, True)
    draft = updated
for first in (0, 1):
    left, undo = tracking.decide(rows, {'action': 'reject', 'ids': [rows[first]['id']]})
    partial = apply(draft, undo)
    tracking.validate_rows(left, partial)
    assert left[0]['author'] == rows[1-first]['author']
    assert left[0]['id'] == rows[1-first]['id']
    assert left[0]['line'] == (2 if first == 0 else 1)
    _, undo = tracking.decide(left, {'action': 'reject', 'ids': [left[0]['id']]})
    assert apply(partial, undo) == original
print('PASS partial rejections preserve IDs, line numbers and UTF-16 positions in either order')

# Direct edits on either side of a pending deletion must survive rejection.
# The zero-width row follows a replacement on its left, including line breaks.
for edits, expected in (
    ([[1, 1, '📝\n']], 'a📝\nbc'),
    ([[0, 1, '📝\n']], '📝\nbc'),
    ([[1, 2, 'C']], 'abC'),
    ([[0, 1, ''], [1, 2, '']], 'b'),
):
    rows = tracking.revise([], [[1, 2, '']], 'abc', 'ac', 'Alice', True)
    pending = rows[0]['id']
    updated = apply('ac', edits)
    rows = tracking.revise(rows, edits, 'ac', updated, 'Bob', False)
    assert len(rows) == 1 and rows[0]['author'] == 'Alice'
    _, undo = tracking.decide(rows, {'action': 'reject', 'ids': [pending]})
    assert apply(updated, undo) == expected

# Directly undoing the deletion should not leave a duplicate pending.
rows = tracking.revise([], [[1, 2, '']], 'abc', 'ac', 'Alice', True)
assert not tracking.revise(rows, [[1, 1, 'b']], 'ac', 'abc', 'Alice', False)

# Three suggestions collapse to the same position. Keep their document order.
rows = tracking.revise([], [[1, 2, 'B']], 'abc', 'aBc', 'Alice', True)
rows = tracking.revise(rows, [[0, 1, ''], [2, 3, '']], 'aBc', 'B', 'Bob', True)
rows = tracking.revise(rows, [[0, 1, '']], 'B', '', 'Carol', False)
assert [r['old'] for r in rows] == ['a', 'b', 'c']
_, undo = tracking.decide(rows, {'action': 'reject', 'ids': [r['id'] for r in rows]})
assert apply('', undo) == 'abc'
print('PASS untracked edits beside deletions preserve authorship, rejection order and direct edits')
