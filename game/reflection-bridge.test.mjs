import test from 'node:test';
import assert from 'node:assert/strict';
import { REFLECTION_KEY, createReflectionRun, loadReflection } from './extension/garden/reflection-state.js';

function storage() {
  const data=new Map();
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}

const unlit={version:1,stage:0,points:0};

test('C4 starts unlit even with a completed legacy save, and waits for both manual steps',()=>{
  const data=storage();
  data.setItem(REFLECTION_KEY,JSON.stringify({version:1,stage:2,points:10}));
  let writes=0;
  const tracked={getItem:data.getItem,setItem(){writes++;}};
  const run=createReflectionRun(tracked);
  assert.deepEqual(run.state,unlit);
  assert.equal(run.activate('shore').advanced,false);
  assert.deepEqual(run.state,unlit);
  assert.deepEqual(run.activate('upper'),{state:{version:1,stage:1,points:5},advanced:true,awarded:0});
  assert.deepEqual(run.activate('shore'),{state:{version:1,stage:2,points:10},advanced:true,awarded:0});
  assert.equal(writes,0,'restoring or replaying never overwrites an earned score');
});

test('C4 requires upper then shore, gives five points per new step, and cannot farm repeats',()=>{
  const data=storage(),run=createReflectionRun(data);
  assert.equal(run.activate('shore').advanced,false);
  assert.equal(run.activate('upper').awarded,5);
  assert.equal(run.activate('upper').advanced,false);
  assert.equal(run.activate('shore').awarded,5);
  for(const mirror of ['upper','shore','upper','shore'])assert.equal(run.activate(mirror).advanced,false);
  assert.equal(loadReflection(data).points,10);
});

test('refresh after a partial save waits for the upper mirror again and awards only the missing step',()=>{
  const data=storage(),previous=createReflectionRun(data);
  previous.activate('upper');
  const reloaded=createReflectionRun(data);
  assert.deepEqual(reloaded.state,unlit);
  assert.equal(reloaded.activate('shore').advanced,false);
  assert.equal(reloaded.activate('upper').awarded,0);
  assert.equal(reloaded.activate('shore').awarded,5);
  assert.deepEqual(loadReflection(data),{version:1,stage:2,points:10});
});

test('restart clears this run after either step, preserves rewards, and permits a manual replay',()=>{
  const data=storage(),run=createReflectionRun(data);
  run.activate('upper');
  assert.deepEqual(run.reset(),unlit);
  assert.equal(loadReflection(data).points,5);
  assert.equal(run.activate('upper').awarded,0);
  assert.equal(run.activate('shore').awarded,5);
  assert.deepEqual(run.reset(),unlit);
  assert.equal(loadReflection(data).points,10);
  assert.equal(run.activate('upper').awarded,0);
  assert.equal(run.activate('shore').awarded,0);
});

test('C4 rejects unknown targets, including null after completion, without changing this run',()=>{
  const data=storage(),run=createReflectionRun(data);
  for(const value of [null,undefined,'','bridge',{}])assert.equal(run.activate(value).advanced,false);
  assert.deepEqual(run.state,unlit);
  run.activate('upper');run.activate('shore');
  for(const value of [null,undefined,'','bridge',{}])assert.equal(run.activate(value).advanced,false);
  assert.equal(run.state.stage,2);assert.equal(loadReflection(data).points,10);
});

test('corrupt saves cannot light the bridge and saved totals cannot invent reward points',()=>{
  const data=storage();
  for(const text of ['broken','null','{"version":3,"stage":2}','{"version":1,"stage":12}','{"version":1,"stage":1.5}']){
    data.setItem(REFLECTION_KEY,text);
    assert.equal(loadReflection(data).stage,0);
    assert.deepEqual(createReflectionRun(data).state,unlit);
  }
  data.setItem(REFLECTION_KEY,'{"version":1,"stage":1,"points":9999}');
  assert.equal(loadReflection(data).points,5);
  const run=createReflectionRun(data);
  assert.deepEqual(run.state,unlit);
  run.activate('upper');assert.equal(run.activate('shore').awarded,5);
});

test('failed persistence cannot advance the run or report newly earned points',()=>{
  const data={getItem:()=>null,setItem(){throw new Error('Storage full');}};
  const run=createReflectionRun(data);
  assert.throws(()=>run.activate('upper'),/Storage full/);
  assert.deepEqual(run.state,unlit);
  assert.equal(loadReflection(data).stage,0);
  const unavailable={getItem(){throw new Error('Disabled');}};
  const disabled=createReflectionRun(unavailable);
  assert.deepEqual(disabled.state,unlit);
  assert.throws(()=>disabled.activate('upper'),/Disabled/);
  assert.deepEqual(disabled.state,unlit);
  assert.equal(loadReflection(unavailable).stage,0);
});
