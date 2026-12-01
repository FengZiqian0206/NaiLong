import test from 'node:test';
import assert from 'node:assert/strict';
import { REFLECTION_KEY, activateReflection, loadReflection } from './extension/garden/reflection-state.js';

function storage() {
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}

test('C4 requires upper then shore, awards five points per step, and never exceeds ten',()=>{
  const data=storage();
  assert.equal(activateReflection(data,'shore').awarded,0);
  assert.equal(loadReflection(data).stage,0);
  assert.deepEqual(activateReflection(data,'upper'),{state:{version:1,stage:1,points:5},awarded:5});
  assert.equal(activateReflection(data,'upper').awarded,0);
  assert.deepEqual(activateReflection(data,'shore'),{state:{version:1,stage:2,points:10},awarded:5});
  for(const mirror of ['upper','shore','upper','shore'])assert.equal(activateReflection(data,mirror).awarded,0);
  assert.equal(loadReflection(data).points,10);
});

test('C4 restores a partial or completed bridge without awarding earlier steps again',()=>{
  const data=storage();
  activateReflection(data,'upper');
  assert.deepEqual(loadReflection(data),{version:1,stage:1,points:5});
  assert.equal(activateReflection(data,'upper').awarded,0);
  activateReflection(data,'shore');
  assert.deepEqual(loadReflection(data),{version:1,stage:2,points:10});
  assert.equal(activateReflection(data,'shore').awarded,0);
});

test('C4 rejects unknown targets, including null after completion',()=>{
  const data=storage();
  for(const value of [null,undefined,'','bridge',{}])assert.equal(activateReflection(data,value).awarded,0);
  activateReflection(data,'upper');activateReflection(data,'shore');
  for(const value of [null,undefined,'','bridge',{}])assert.equal(activateReflection(data,value).awarded,0);
  assert.equal(loadReflection(data).points,10);
});

test('C4 validates stored stages and derives points instead of trusting stored totals',()=>{
  const data=storage();
  for(const text of ['broken','null','{"version":3,"stage":2}','{"version":1,"stage":12}','{"version":1,"stage":1.5}']){
    data.setItem(REFLECTION_KEY,text);assert.equal(loadReflection(data).stage,0);
  }
  data.setItem(REFLECTION_KEY,'{"version":1,"stage":1,"points":9999}');
  assert.equal(loadReflection(data).points,5);
});

test('C4 does not report completion or points after a failed persistence write',()=>{
  const data={getItem:()=>null,setItem(){throw new Error('Storage full');}};
  assert.throws(()=>activateReflection(data,'upper'),/Storage full/);
  assert.equal(loadReflection(data).stage,0);
  assert.equal(loadReflection({getItem(){throw new Error('Disabled');}}).stage,0);
});
