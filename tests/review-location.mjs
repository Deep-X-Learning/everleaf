import assert from 'node:assert/strict';
import {test} from 'node:test';
import {commentOffset} from '../payload/fast/tinyleaf/static/js/review-panel.js';

function documentOf(text){
 const starts=[0,...Array.from(text.matchAll(/\n/g),m=>m.index+1)];
 return {
  toString:()=>text,
  line:number=>({from:starts[number-1],to:(starts[number]??text.length+1)-1}),
  lineAt:offset=>({number:starts.filter(start=>start<=offset).length})
 };
}

test('a review quote on the recorded line wins over a closer copy on the preceding line',()=>{
 const text='answer\nThe selected answer is here';
 assert.equal(commentOffset(documentOf(text),2,'answer'),text.lastIndexOf('answer'));
});

test('a moved quote falls back to a nearby occurrence and a missing quote has no selection',()=>{
 const doc=documentOf('answer\n\nnew paragraph\nanswer');
 assert.equal(commentOffset(doc,2,'answer'),0);
 assert.equal(commentOffset(doc,2,'deleted'),-1);
});

test('a moved quote is located by line distance even across long paragraphs',()=>{
 const text='answer\n\nnew long paragraph\nanswer';
 assert.equal(commentOffset(documentOf(text),3,'answer'),text.lastIndexOf('answer'));
});

test('multiline quotes may overlap earlier matches',()=>{
 const text='a\na\na';
 assert.equal(commentOffset(documentOf(text),2,'a\na'),2);
});

test('same-line comments distinguish repeated words after Unicode prefixes',()=>{
 const text='first\n📝 foo foo foo';
 const doc=documentOf(text);
 const target=text.lastIndexOf('foo');
 const column=target-doc.line(2).from;
 assert.equal(commentOffset(doc,2,'foo',column),target);
 assert.equal(commentOffset(doc,2,'foo',column+1),target);
 assert.equal(commentOffset(doc,2,'foo',column-1),target);
 assert.equal(commentOffset(doc,2,'foo',null),text.indexOf('foo'));
 assert.equal(commentOffset(doc,2,'foo',0),text.indexOf('foo'));
});
