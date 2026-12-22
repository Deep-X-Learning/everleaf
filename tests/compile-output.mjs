import assert from 'node:assert/strict';
import { artifacts } from '../payload/fast/tinyleaf/static/js/compile-output.js';

const tree = [
  { path: 'output/100% #1.aux' },
  { path: 'output/100% #1.log' },
  { path: 'output/100% #1.tex' },
  { path: 'output/100% #1.pdf' },
  { path: 'elsewhere/100% #1.log' },
];
const expected = [
  ['output.aux', 'output/100% #1.aux'],
  ['output.log', 'output/100% #1.log'],
];
assert.deepEqual(artifacts(tree, '/api/projects/output/output/output/100%25%20%231.pdf', ''), expected);
assert.deepEqual(artifacts(tree, null, 'output/100% #1.tex'), expected);
