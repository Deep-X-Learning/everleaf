import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const languages =
  'latex python javascript typescript cpp c java bash json yaml xml css markdown diff sql r julia rust matlab'.split(
    ' ',
  );
const out = process.argv[2] || '../../payload/fast/tinyleaf/static/assets/chat';
await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
export {default as MarkdownIt} from 'markdown-it';
import hljs from 'highlight.js/lib/core';
${languages.map((l) => 'import lang_' + l + " from 'highlight.js/lib/languages/" + l + "';hljs.registerLanguage('" + l + "',lang_" + l + ');').join('\n')}
export {hljs};`,
  },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: out + '/format.js',
});
writeFileSync(
  out + '/LICENSES.txt',
  ['markdown-it', 'highlight.js', 'linkify-it', 'mdurl', 'uc.micro', 'entities', 'punycode.js']
    .map(
      (p) =>
        p +
        '\n' +
        readFileSync(
          'node_modules/' +
            p +
            ({ 'uc.micro': '/LICENSE.txt', 'punycode.js': '/LICENSE-MIT.txt' }[p] || '/LICENSE'),
          'utf8',
        ),
    )
    .join('\n'),
);
await build({
  entryPoints: ['node_modules/diff/libesm/index.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: out + '/diff.js',
});
writeFileSync(out + '/diff-LICENSE.txt', readFileSync('node_modules/diff/LICENSE'));
