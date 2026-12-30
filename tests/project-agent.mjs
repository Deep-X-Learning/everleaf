import assert from 'node:assert/strict';
import { projectTurn } from '../payload/fast/tinyleaf/static/js/project-agent.js';
const docs = new Map([
  ['src/main.tex', '% \\input{wrong}\n\\include{chapter}'],
  ['src/chapter.tex', '\\section*{Introduction}\nReal intro\n\\section{Methods}\nOnly in methods'],
  ['wrong.tex', '\\section{Introduction} Wrong document'],
  ['notes.txt', 'Keyword elsewhere'],
]);
let previous;
async function run(question, enabled, send, history = []) {
  return projectTurn({
    S: { mainFile: 'src/main.tex', activeTab: 'notes.txt' },
    question,
    enabled,
    history,
    paths: () => [...docs.keys()],
    read: (path) => docs.get(path),
    signal: new AbortController().signal,
    valid: () => true,
    report: () => {},
    send: (prompt, tools) => send(JSON.parse(prompt.split('\n').at(-1)), tools),
  });
}
previous = await run(
  '你能否看看这篇论文的introduction，看看在讲什么',
  true,
  async (input, agent) => {
    assert.equal(input.attachments[0].path, 'src/chapter.tex');
    assert.match(input.attachments[0].text, /Real intro/);
    assert.doesNotMatch(input.attachments[0].text, /Only in methods|Wrong document/);
    assert.equal((await agent.execute('list_files', { filter: 'notes' })).total, 1);
    assert.equal((await agent.execute('read_file', { path: 'src/chapter.tex', line: 3 })).line, 3);
    assert.equal(
      (await agent.execute('search_project', { query: 'keyword' })).hits[0].path,
      'notes.txt',
    );
    assert((await agent.execute('read_file', { path: '../main.tex' })).error);
    return {
      reply:
        'Suggested\n```edits\n[{"path":"src/chapter.tex","original":"Real intro","replacement":"New intro"}]\n```',
    };
  },
);
assert.equal(previous.edits.length, 1);
docs.set('src/chapter.tex', '\\section{Introduction}\nRevised after polling');
await run(
  '润色这段',
  true,
  (input) => {
    assert.match(input.attachments[0].text, /Revised after polling/);
    return { reply: 'OK' };
  },
  [previous],
);
await run('introduction', false, (input, tools) => {
  assert(!input.project && !tools && !input.attachments.length);
  return { reply: 'OK' };
});
console.log(
  'PASS project source selection, multiple ranges, fresh follow-up, no tools when disabled',
);
docs.set('blank.tex', '');
const blank = await run('write a draft', true, async (_, agent) => {
  assert.equal((await agent.execute('read_file', { path: 'blank.tex' })).text, '');
  const fence = '\x60'.repeat(3);
  return {
    reply: fence + 'edits\n[{"path":"blank.tex","original":"","replacement":"Draft"}]\n' + fence,
  };
});
assert.equal(blank.edits[0].replacement, 'Draft');

// latexmk -cd resolves ordinary inputs from the main document's directory.
// A root-level draft with the same name must not displace a chapter.
docs.clear();
docs.set('chapter.tex', '\\section{Introduction} Wrong old draft');
docs.set('src/chapter.tex', '\\section{Introduction} Current paper');
docs.set('src/other.LTX', '\\section{Introduction} Current paper');
docs.set('src/with spaces.tex', '\\section{Introduction} Current paper');
for (const [command, file] of [
  ['\\input{chapter}', 'src/chapter.tex'],
  ['\\input chapter.tex\n', 'src/chapter.tex'],
  ['\\input{other.LTX}', 'src/other.LTX'],
  ['\\input{"with spaces.tex"}', 'src/with spaces.tex'],
]) {
  docs.set('src/main.tex', command);
  await run('看看引言', true, ({attachments}) => {
    assert.equal(attachments[0]?.path, file);
    assert.match(attachments[0].text, /Current paper/);
    return { reply: 'OK' };
  });
}
console.log('PASS nested TeX inputs use main document directory, case and spaces');

docs.clear();
docs.set('src/main.tex',Array.from({length:21},(_,i)=>'Result '+(i+1)).join('\n'));
docs.set('src/appendix.tex','Result 22');
await run('list the results',true,async (_,agent)=>{
  const search=async (page={})=>agent.execute('search_project',{
    query:'result',offset:page.nextFileOffset,line:page.nextLine,
  });
  const first=await search();
  assert.equal(first.nextFileOffset,0);
  assert.equal(first.nextLine,11);
  const second=await search(first);
  const last=await search(second);
  const all=[...first.hits,...second.hits,...last.hits];
  assert.deepEqual(all.map(h=>h.text),Array.from({length:22},(_,i)=>'Result '+(i+1)));
  assert.equal(all.at(-1).line,1);
  assert.equal(last.nextFileOffset,undefined);
  return {reply:'OK'};
});
console.log('PASS project search resumes at the next line and continues into later files');
