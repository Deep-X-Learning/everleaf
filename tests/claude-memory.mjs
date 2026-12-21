import assert from 'node:assert/strict';
import { memoryPlan } from '../payload/fast/tinyleaf/static/js/claude-memory.js';
const pair = (name, n) => [
  { role: 'user', content: name, steps: ['private-tool'] },
  {
    role: 'agent',
    content: '📝'.repeat(n) + 'tail',
    sources: ['private-source'],
    edits: ['private-edit'],
  },
];
const messages = [...pair('first', 17000), ...pair('recent', 4800)];
const plan = memoryPlan(messages);
assert.equal(plan.input.messages.length, 2);
assert.doesNotMatch(JSON.stringify(plan.input), /private-/);
assert.equal(plan.finish(null), null);
assert.match(plan.history[0].content, /first/);
assert.equal(plan.history[1].content, 'recent');
assert(!!plan.history[0].content.isWellFormed?.() || !String.prototype.isWellFormed);
const { checkpoint, history } = plan.finish('retain this');
assert.deepEqual(memoryPlan(messages, checkpoint).history, history);
const more = memoryPlan([...messages, ...pair('third', 17000), ...pair('last', 3000)], checkpoint);
assert.equal(more.input.previous, 'retain this');
assert.equal(more.input.messages[0].content, 'recent');
assert.equal(more.finish('new').checkpoint.count, 6);
assert.equal(more.history[1].content, 'last');
assert.deepEqual(memoryPlan([], checkpoint).history, []);
const huge = memoryPlan(pair('huge', 100000));
assert(huge.input.messages[1].content.endsWith('tail'));
assert(huge.input.messages[1].content.length <= 48000);
assert.equal(huge.finish('📝'.repeat(4000)).checkpoint.text.length <= 6000, true);
const many = Array.from({ length: 60 }, (_, i) => pair('turn' + i, 2)).flat();
assert.equal(memoryPlan(many).input.messages.length, 70);
console.log(
  'PASS rolling summaries, excerpts, stale checkpoint, privacy, oversized and high-count history',
);
const cited = pair('review', 25000);
cited[1].citations = [{ path: 'src/paper.tex', line: 99 }];
const full = memoryPlan(cited);
assert(!JSON.stringify(full.input).includes('paper.tex'));
const compact = full.finish('reviewed');
assert.deepEqual(compact.history[0].citations, cited[1].citations);
assert.deepEqual(memoryPlan(cited, compact.checkpoint).history, compact.history);
