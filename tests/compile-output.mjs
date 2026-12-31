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

const diagnosticFiles=['main.tex','章节/实验 part.tex','part.tex'];
const classified=messages([
  './章节/实验 part.tex:7: Package hyperref Warning: Token not allowed',
  '(hyperref) removing a command.',
  'part.tex:4: LaTeX Warning: Reference missing.',
  './main.tex:9: Overfull \\hbox (1.0pt too wide)',
  './main.tex:10: Undefined control sequence.',
], 'main.tex', diagnosticFiles);
assert.deepEqual(classified.map(x=>[x.kind,x.file,x.line]),[
  ['error','main.tex',10],['warning','章节/实验 part.tex',7],
  ['warning','part.tex',4],['info','main.tex',9],
]);
assert.match(classified[1].text,/removing a command/);
console.log('PASS file-line diagnostics keep their severity and source locations');

import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {resolveLogPath} from '../payload/fast/tinyleaf/static/js/compile-output.js';
const app=readFileSync(new URL('../payload/fast/tinyleaf/static/js/projects.js',import.meta.url),'utf8');
const rawLine=runInNewContext(app.slice(app.indexOf('function buildLogLineHTML('),app.indexOf('function appendLog('))+'\nbuildLogLineHTML',{
  S:{mainFile:'main.tex',files:diagnosticFiles},resolveLogPath,escapeHtml:s=>s.replaceAll('<','&lt;'),
});
assert.match(rawLine('  ./章节/实验 part.tex:7: <test>'),/data-file="章节\/实验 part.tex" data-line="7".*&lt;test>/);
assert.doesNotMatch(rawLine('missing part.tex:3: error'),/log-link/);
assert.match(rawLine('/workspace/part.tex:5: error'),/data-file="part.tex"/);
console.log('PASS raw log navigation respects full paths and never links a filename suffix');

const consecutive=messages([
  'LaTeX Warning: '+ 'a'.repeat(74),
  'Class memoir Warning: Missing option.',
  'Package hyperref Warning: '+ 'b'.repeat(74),
  'pdfTeX warning: Duplicate destination.',
  'LaTeX Font Warning: '+ 'c'.repeat(74),
  'Compilation failed',
], 'main.tex', diagnosticFiles);
assert.equal(consecutive.length,6);
assert.equal(consecutive.filter(row=>row.kind==='error').length,1);
console.log('PASS consecutive compiler diagnostics are not swallowed by wrapped warnings');
