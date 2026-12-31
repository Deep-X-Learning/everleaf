import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

const worker=readFileSync(new URL('../payload/fast/tinyleaf/static/js/project-search-worker.js',import.meta.url),'utf8');
function search(text,source){
  const self={};
  let reply;
  runInNewContext(worker,{self,postMessage:message=>{reply=structuredClone(message)}});
  self.onmessage({data:{files:[['paper.tex',text]],source,flags:'gu'}});
  return reply;
}

test('Unicode snippet boundaries and full hit offsets match the editor',()=>{
  for(const padding of [0,1,49,50,249,250,251,299,300,301,599]){
    const text='X'+' '.repeat(padding)+'😀'.repeat(500)+'X'.repeat(410)+'😀X';
    const rows=search(text,'X+').results['paper.tex'];
    const hits=[];
    for(const {text:preview,ranges,offset} of rows){
      assert.ok(preview.length<=300);
      assert.doesNotMatch(preview,/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/);
      for(const [start,end,full] of ranges){
        assert.ok(start<end);
        hits.push([offset+start,full??preview.slice(start,end)]);
      }
    }
    assert.deepEqual(hits,Array.from(text.matchAll(/X+/gu),m=>[m.index,m[0]]));
  }
});

test('search handles mixed line endings and only reports truncation for omitted rows',()=>{
  assert.deepEqual(search('x\rx\r\nx\nx','x').results['paper.tex'].map(r=>r.line),[1,2,3,4]);
  assert.equal(!!search('x\n'.repeat(500),'x').truncated,false);
  const overflow=search(('x'+' '.repeat(400)).repeat(501),'x');
  assert.equal(overflow.total,500);
  assert.equal(overflow.truncated,true);
});

test('a non-JSON binary file rejection does not cancel the remaining search',async()=>{
  const app=readFileSync(new URL('../payload/fast/tinyleaf/static/js/projects.js',import.meta.url),'utf8');
  const api=app.slice(app.indexOf('async function api('),app.indexOf('function enc('));
  const searchCode=app.slice(app.indexOf('async function advancedSearch('),app.indexOf('async function projectSearch('));
  const S={editors:new Map()};
  const files=['figure.bin','removed.tex','other.tex'];
  const run=runInNewContext(api+'\n'+searchCode+'\nadvancedSearch',{
    S,enc:encodeURIComponent,setTimeout,clearTimeout,
    workspaceFetch:async path=>{
      if(path.endsWith('figure.bin'))return new Response('Binary file',{status:400});
      if(path.endsWith('removed.tex'))return new Response('Missing',{status:404});
      return new Response(JSON.stringify({content:'x'.repeat(400)}),{headers:{'Content-Type':'application/json'}});
    },
    Worker:class{
      postMessage({files}){this.onmessage({data:files})}
      terminate(){}
    }
  });
  const hits=await run('demo','x{400}','gu',new AbortController().signal,files);
  assert.deepEqual(structuredClone(hits),[['other.tex','x'.repeat(400)]]);
});
