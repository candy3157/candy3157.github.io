import test from 'node:test';
import assert from 'node:assert/strict';
import {render, rich} from './notion-render.mjs';

const part = plain_text => ({plain_text});
const block = (id,type,txt,has_children=false) =>
  ({id,type,has_children,[type]:{rich_text:[part(txt)]}});

test('nested blocks retain images, callouts, formatting and table cells', async () => {
  const stats = {};
  const children = {
    outer: [block('toggle','toggle','open',true)],
    toggle: [block('image','image',''),{id:'table',type:'table',table:{table_width:1,has_column_header:true},has_children:true}],
    table: [{type:'table_row',table_row:{cells:[[part('first')]]}},{type:'table_row',table_row:{cells:[[part('second')]]}}],
  };
  const s = await render([block('outer','callout','note',true),block('h4','heading_4','end')],
    id=>children[id],(_,id,level)=>'nested-'+id+level,stats);
  for(const key of ['note','<details','nested-image2','<th>first</th>','<td>second</td>','#### end'])
    assert.ok(s.includes(key),key);
  assert.equal(stats.rows,2);
  assert.equal(stats.image,1);
  assert.equal(rich([{plain_text:'A & B',annotations:{bold:true},href:'https://example.org/'}]),
    '<a href="https://example.org/"><strong>A &amp; B</strong></a>');
});
test('never quietly drop an unsupported block, a table row or a failed image',async()=>{
  await assert.rejects(render([block('x','future_kind','')],null,null,{}),/Unsupported/);
  await assert.rejects(render([block('t','table','',true)],()=>[],null,{}),/Incomplete/);
  await assert.rejects(render([block('img','image','')],null,()=>{throw Error('download failed')},{}),/download failed/);
});
