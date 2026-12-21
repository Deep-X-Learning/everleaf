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
