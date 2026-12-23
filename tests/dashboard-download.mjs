import assert from 'node:assert/strict';
import {test} from 'node:test';

globalThis.document={documentElement:{dataset:{workspace:'desk'}}};
globalThis.window={addEventListener(){}};
globalThis.fetch=async path=>{
  assert.equal(path,'/account/preferences');
  return Response.json([]);
};
const {projectFile}=await import('../payload/fast/tinyleaf/static/js/dashboard.js');

test('PDF downloads and copy archives use the active workspace and encode path components',async()=>{
  for(const [pdf,path,mime] of [
    ['build/章 #1.pdf','/output/build/%E7%AB%A0%20%231.pdf','application/pdf'],
    [null,'/export','application/zip']
  ]){
    globalThis.fetch=async(url,options)=>{
      assert.equal(url,'/api/projects/My%20Paper'+path);
      assert.equal(options.headers.get('X-Workspace-Id'),'desk');
      assert.equal(options.redirect,'error');
      assert.equal(options.cache,'no-store');
      return new Response('file',{headers:{'content-type':mime+'; charset=binary'}});
    };
    assert.equal(await (await projectFile('My Paper',pdf,'failed')).text(),'file');
  }
});

test('reject error pages, partial files and unexpected download formats',async()=>{
  for(const [pdf,status,type] of [
    ['main.pdf',200,'text/html'],['main.pdf',403,'application/pdf'],
    ['main.pdf',206,'application/pdf'],[null,206,'application/zip'],[null,200,'application/pdf']
  ]){
    globalThis.fetch=async()=>new Response('failure',{status,headers:{'content-type':type}});
    await assert.rejects(projectFile('Paper',pdf,'failed'),/failed/);
  }
});
