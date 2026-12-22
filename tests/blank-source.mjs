import assert from 'node:assert/strict';
import {
  configureEdits,
  appliedSnapshot,
} from '../payload/fast/tinyleaf/static/js/ai-apply.js?v=syncblank1';
import { runHarness } from '../payload/fast/tinyleaf/static/js/harness.js';
import { parseReply } from '../payload/fast/tinyleaf/static/js/ai-context.js';

const originals = { 'paper.tex': '', 'blank.tex': ' \n' };
const changes = { 'paper.tex': 'intro', 'blank.tex': 'body', 'new.tex': 'end' };
const S = {
  projectName: 'example',
  files: Object.keys(originals),
  editors: new Map(
    Object.entries(originals).map(([path, text]) => [
      path,
      { view: { state: { doc: { toString: () => text } } } },
    ]),
  ),
};
configureEdits({ S });
globalThis.fetch = async (_, options) => {
  assert.deepEqual(JSON.parse(options.body).files, originals);
  return Response.json({ type: 'done', content: 'Done', changes, removed: [] });
};
for (const id of ['claude', 'codex']) {
  const result = await runHarness({
    id,
    S,
    signal: new AbortController().signal,
    tr: (x) => x,
    authorize: async () => {},
    report: () => {},
  });
  assert.deepEqual(result.created, [{ path: 'new.tex', text: 'end' }]);
  assert.equal(result.edits.length, 2);
  for (const edit of result.edits) {
    assert.equal(edit.original, originals[edit.path]);
    const content = '~~~edits\n' + JSON.stringify([edit]) + '\n~~~';
    const batch = [{ path: edit.path, text: edit.original }];
    batch.sources = result.sources;
    assert.deepEqual(parseReply(content.replaceAll('~', '\x60'), batch).edits, [edit]);
    edit.decision = 'applied';
    const stale = new Map([[edit.path, 'newer content']]);
    assert.equal(appliedSnapshot([edit], stale).expected.get(edit.path), 'newer content');
  }
  assert.deepEqual(Object.fromEntries(appliedSnapshot(result.edits, result.sources).expected), {
    'paper.tex': 'intro',
    'blank.tex': 'body',
  });
}
console.log('PASS blank sources vs new files, stale snapshots and direct replies');

for(const id of ['claude','codex']){
  S.mainFile='excluded.tex';
  S.activeTab='paper.tex';
  globalThis.fetch=async(_,options)=>{
    const packet=JSON.parse(options.body);
    assert.deepEqual(Object.keys(packet.files),['paper.tex']);
    const context=JSON.parse(packet.prompt.split('\n').at(-1));
    assert.equal(context.active,'paper.tex');
    assert.ok(!Object.hasOwn(context,'main'));
    assert.ok(!packet.prompt.includes('excluded.tex'));
    return Response.json({type:'done',content:'Done',changes:{},removed:[]});
  };
  await runHarness({id,S,paths:['paper.tex'],signal:new AbortController().signal,
    tr:x=>x,authorize:async()=>{},report:()=>{S.activeTab='excluded.tex'}});
}
