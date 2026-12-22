import assert from 'node:assert/strict';
import { rewindCode } from '../payload/fast/tinyleaf/static/js/prompt-view.js';
import { configureEdits } from '../payload/fast/tinyleaf/static/js/ai-apply.js?v=syncblank1';
globalThis.document = { documentElement: { dataset: { workspace: 'test' } } };
globalThis.everConfirm = async () => true;
const path = 'paper.tex';
const S = { files: [path], editors: new Map() };
configureEdits({ S });
let text = 'third',
  access = 'edit',
  version = 2,
  saves = 0;
const entry = {
  view: {
    state: { doc: { toString: () => text } },
    dispatch({ changes }) {
      text = changes.insert;
    },
  },
  live: { version: 2 },
};
S.editors.set(path, entry);
const turn = (original, replacement) => ({
  sources: new Map([[path, original]]),
  edits: [{ path, original, replacement, decision: 'applied' }],
});
const turns = [turn('first', 'second'), turn('second', 'third')];
const params = {
  turns,
  S,
  team: {
    room: () => ({ access: 'edit' }),
    tracks: { enabled: () => false },
    flush: async () => {},
    sync: async () => ({ version, access }),
  },
  openFile: async () => {},
  saveCurrentFile: async () => {
    saves++;
  },
  canEdit: () => true,
  checkProject: async () => {},
  valid: () => true,
  persist: async () => {},
  tr: (x) => x,
};
for (const mode of ['edited', 'remote', 'viewer', 'pending', 'changed during check']) {
  text = mode === 'edited' ? 'collaborator' : 'third';
  version = mode === 'remote' ? 3 : 2;
  access = mode === 'viewer' ? 'view' : 'edit';
  entry.live.pending = mode === 'pending';
  let checks = 0;
  await assert.rejects(
    rewindCode({
      ...params,
      checkProject: async () => {
        if (++checks === 2 && mode === 'changed during check') text = 'new';
      },
    }),
    /Cannot rewind/,
  );
  assert.equal(saves, 0);
  assert.equal(turns[0].edits[0].decision, 'applied');
}
text = 'third';
assert(await rewindCode(params));
assert.equal(saves, 1);
assert.equal(text, 'first');
assert.equal(await rewindCode(params), false);
console.log(
  'PASS stale text, remote revision, viewer, pending edits, concurrent change, chained rewind, repeat prevention',
);
const multi = turn('alpha beta', 'A');
multi.edits[0].original = 'alpha';
multi.edits.push({ path, original: 'beta', replacement: 'B', decision: 'applied' });
text = 'A B';
const multiParams = { ...params, turns: [multi] };
multi.edits.push({ path, original: 'missing', replacement: 'C', decision: 'applied' });
await assert.rejects(rewindCode(multiParams), /Cannot rewind/);
assert.equal(text, 'A B');
multi.edits.pop();
assert(await rewindCode(multiParams));
assert.equal(text, 'alpha beta');
assert.equal(await rewindCode(multiParams), false);
assert.equal(saves, 2);
console.log('PASS multiple edits per file, incomplete snapshot, repeated rewind');
for (const original of ['', '  \n']) {
  text = 'draft';
  assert(await rewindCode({ ...params, turns: [turn(original, text)] }));
  assert.equal(text, original);
}
console.log('PASS rewind previously blank files');

for (const failure of ['replaced', 'offline', 'ignored']) {
  const second = 'appendix.tex';
  S.files = [path, second];
  text = 'second';
  let appendix = 'new';
  S.editors.set(second, {
    live: {version:2},
    view: {
      state: {doc:{toString:()=>appendix}},
      dispatch({changes}) { if(failure!=='ignored')appendix=changes.insert },
    },
  });
  const msg=turn('first','second');
  msg.sources.set(second,'old');
  msg.edits.push({path:second,original:'old',replacement:'new',decision:'applied'});
  let recorded;
  await assert.rejects(rewindCode({
    ...params,turns:[msg],
    saveCurrentFile:async (_,file)=>{
      if(file===path)return;
      if(failure==='offline')throw Error('offline');
      return failure!=='replaced';
    },
    persist:async()=>{recorded=msg.edits.map(edit=>edit.decision)},
  }),/Rewind incomplete/);
  assert.deepEqual(recorded,['rewound','applied']);
}
console.log('PASS partial rewind only records confirmed saves');
