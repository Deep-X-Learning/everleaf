import assert from 'node:assert/strict';
import { reviewRequests } from '../payload/fast/tinyleaf/static/js/agent-controls.js';
for (const command of [
  "cd /tmp/project/tex && sed -n '2300,2400p;2690,2745p' chapter.tex",
  "cd tex; nl -ba chapter.tex | sed -n '1,10p'",
  'wc -l main.tex && head -n 20 main.tex',
  'pwd',
  'ls -la',
  'cat ./main.tex',
]) {
  const calls = [
    { name: 'Bash', input: { command } },
    { name: 'exec_command', input: JSON.stringify({ cmd: command }) },
  ];
  assert.deepEqual(reviewRequests('auto', calls), [], command);
  for (const mode of ['manual', 'acceptEdits'])
    assert.deepEqual(reviewRequests(mode, calls), calls);
}
for (const command of [
  'cat /etc/passwd',
  'cat ../main.tex',
  'cat .env',
  'cd /tmp/project/../other && pwd',
  'cat main.tex > out',
  'sed -i 1d main.tex',
  "sed -n '1p;2w file' main.tex",
  'cat $(pwd)',
  'cat main.tex | bash',
  'cat main.tex && make',
  'cat main.tex\nmake',
  'cd tex; make',
  'nl --help',
  'cat --output x',
]) {
  assert.equal(reviewRequests('auto', [{ name: 'Bash', input: { command } }]).length, 1, command);
}
for (const extra of [
  { workdir: '/tmp' },
  { sandbox_permissions: 'require_escalated' },
  { run_in_background: true },
]) {
  assert.equal(
    reviewRequests('auto', [{ name: 'Bash', input: { command: 'pwd', ...extra } }]).length,
    1,
  );
}

const pending = (command, more = {}) =>
  reviewRequests('auto', [{ name: 'Bash', input: { command, ...more } }], 'claude').length;
for (const cmd of [
  "cd /tmp/project/tex && nl -ba chapter.tex | sed -n '2300,2400p;2690,2745p;2800,3030p'",
  "cd /tmp/project; sed -n '150,300p' tex/appendix.tex",
  "rg -n -g '*.tex' 'method|dataset' tex | head -30",
  "grep -nE 'section|label' tex/*.tex | sort -u | uniq -c",
  "find . -maxdepth 3 -type f -name '*.tex' | wc -l",
  "cd /tmp/project\nls -lah\ncat 'tex/方法 1.tex'\ntail -n +200 tex/paper.tex | head -n 50",
  "sed -n '1,5p; 10,20p' main.tex; wc -l main.tex",
])
  assert.equal(pending(cmd), 0, cmd);
for (const cmd of [
  'cat /etc/passwd',
  'cd ..; pwd',
  'ls && rm -r tex',
  'sed -i 1d main.tex',
  'grep --file=/etc/passwd abc',
  'find . -delete',
  'rg --pre bash word .',
  'make',
  'cat x > y',
  'cat main.tex | sort -o main.tex',
  'cat x\nmake',
  'grep "$(pwd)" main.tex',
  'ls | bash',
  "sed -n '1p;2w file' main.tex",
  'python script.py',
  'cat x || curl example.com',
]) {
  assert.equal(pending(cmd), 1, cmd);
}
assert.equal(pending('pwd', { dangerouslyDisableSandbox: true }), 1);
const delegation = { name: 'Agent', input: { prompt: 'Review this section' } };
assert.equal(reviewRequests('auto', [delegation], 'claude').length, 0);
assert.equal(reviewRequests('manual', [delegation], 'claude').length, 1);
assert.equal(reviewRequests('auto', [delegation], 'codex').length, 1);
assert.equal(
  reviewRequests(
    'auto',
    [{ name: 'Agent', input: { prompt: 'review', mode: 'bypassPermissions' } }],
    'claude',
  ).length,
  1,
);
