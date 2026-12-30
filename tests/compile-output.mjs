import assert from 'node:assert/strict';
import { artifacts, messages } from '../payload/fast/tinyleaf/static/js/compile-output.js';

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

const outputs = [
  {path:'src/main.log'},
  {path:'src/work/main.log'},
  {path:'src/work/main.aux'},
  {path:'build/tinyleaf/work/main.log'},
];
assert.deepEqual(artifacts(outputs,null,'src/main.tex'),[['output.log','src/main.log']]);
assert.deepEqual(artifacts(outputs,'/api/projects/Test/output/build/tinyleaf/main.pdf','main.tex'),
  [['output.log','build/tinyleaf/work/main.log']]);

const sources=['chapter.tex','src/main.tex','src/chapter.tex','refs/common.tex'];
const issues=messages([
  './chapter.tex:12: Undefined control sequence.',
  '../refs/common.tex:4: Missing $ inserted.',
  '/workspace/chapter.tex:7: Missing $ inserted.',
  'Package test Warning: '+ 'x'.repeat(60),
  './main.tex:9: Missing } inserted.',
], 'src/main.tex', sources);
assert.deepEqual(issues.filter(x=>x.kind==='error').map(x=>[x.file,x.line]),[
  ['src/chapter.tex',12],['refs/common.tex',4],['chapter.tex',7],['src/main.tex',9],
]);
console.log('PASS nested logs resolve from the compiler directory and avoid unrelated work files');
