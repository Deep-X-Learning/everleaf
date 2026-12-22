import assert from 'node:assert/strict';
import { importRecords } from '../payload/fast/tinyleaf/static/js/references-panel.js';

const valid = '@book{a,title={A {nested} title}, year=2026}';
assert.equal(importRecords(valid)[0].title, 'A nested title');
assert.deepEqual(importRecords('@string{j="Journal"}\n'+valid+'\n@article(b,journal=j # " A")').map(r=>r.key), ['a','b']);
for (const broken of ['@book{a,title={Open}', '@book{b,title=}', '@book{b,title={x}year=2026}', '@book{c,title="text" # }', valid+'\0', '@comment{nothing}']) {
  assert.deepEqual(importRecords(broken), []);
}
assert.deepEqual(importRecords(valid+'\n@book{b,title={Open}'), []);
