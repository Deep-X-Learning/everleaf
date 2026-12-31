import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Text} from '../payload/config/vendor/cm-state.js'
import {sourcePosition} from '../payload/fast/tinyleaf/static/js/pdf-navigation.js'

test('inverse search maps normalized PDF words to original CodeMirror offsets',()=>{
  const doc=Text.of(['🧪 ﬁrst paragraph','e\u0301 ﬀ cafe\u0301 and office','following line'])
  const start=doc.line(2).from
  assert.equal(sourcePosition(doc,3,'café'),start+'e\u0301 ﬀ '.length)
  assert.equal(sourcePosition(doc,3,'oﬃce'),start+'e\u0301 ﬀ cafe\u0301 and '.length)
  assert.equal(sourcePosition(doc,3,'first'),doc.line(1).from+'🧪 '.length)
})

test('equivalent spellings and overlapping matches retain the SyncTeX line',()=>{
  const doc=Text.of(['office café','oﬃce cafe\u0301','aaaa','anchor'])
  for(const word of ['office','oﬃce','café','aaa']){
    assert.equal(sourcePosition(doc,4,word),doc.line(4).from)
  }
})

test('phrase refinement handles normalized source lines and ambiguous runs',()=>{
  const doc=Text.of(['ﬃ','one two ﬁve','six seven eight','anchor'])
  assert.equal(sourcePosition(doc,4,'one two five-'),doc.line(2).from)
  assert.equal(sourcePosition(doc,4,'one two five six seven eight'),doc.line(4).from)
})

test('click context disambiguates repeated short words across shifted source rows',()=>{
  const run='The first item and the second item in this study'
  const doc=Text.of(['The first item and','    the second item in this study',...Array(12).fill('in this study')])
  const offset=run.indexOf('in this')
  assert.equal(sourcePosition(doc,12,{run,offset,word:'in'}),doc.line(2).from+doc.line(2).text.indexOf('in this'))
  const repeated=Text.of([run,'anchor',run])
  assert.equal(sourcePosition(repeated,2,{run,offset,word:'in'}),repeated.line(2).from)
})

test('weak matches in a comment, command name or substring do not redirect a jump',()=>{
  const doc=Text.of(['% result','\\section{Title}','constraint','anchor'])
  for(const word of ['result','section','train']){
    assert.equal(sourcePosition(doc,4,word),doc.line(4).from)
  }
})
