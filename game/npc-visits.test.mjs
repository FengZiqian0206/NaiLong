import test from 'node:test';
import assert from 'node:assert/strict';
import {createTeaVisit,createGardenInvitation} from './extension/npc/state.js';
import {getEndingResults,markEndingMilestone,resetEndingScore} from './ending-score.js';

test('the neighbour waits for invitation, pouring and a final acknowledgement before completion',()=>{
  const tea=createTeaVisit();
  for(let i=0;i<100;i++)tea.update(.1);
  assert.equal(tea.state.phase,'idle');assert.equal(tea.pour(),false);assert.equal(tea.finish(),false);
  tea.accept();assert.equal(tea.state.phase,'tea');
  tea.update(20);assert.equal(tea.state.phase,'tea');assert.equal(tea.finish(),false);
  tea.pour();tea.update(.5);assert.equal(tea.state.phase,'pouring');assert.equal(tea.finish(),false);
  tea.update(.7);assert.equal(tea.state.phase,'thanks');assert.equal(tea.state.completed,false);
  assert.equal(tea.finish(),true);assert.equal(tea.state.completed,true);assert.equal(tea.finish(),false);
});

test('tea can be replayed without another reward, while restart begins a new journey',()=>{
  const tea=createTeaVisit();
  for(const first of [true,false]){tea.accept();tea.pour();tea.update(1.2);assert.equal(tea.finish(),first);}
  tea.reset();assert.deepEqual(tea.state,{phase:'idle',elapsed:0,completed:false});
  tea.accept();tea.cancel();assert.equal(tea.state.phase,'idle');assert.equal(tea.state.completed,false);
});

const player=x=>({active:true,x,grounded:true});
function countdown(run,x=1000){for(let i=0;i<50;i++)run.update(.05,player(x));}
function arrive(run){for(let i=0;i<100;i++)run.update(.05,player(1245));}

test('the garden run never begins from proximity or finishes with a stationary player',()=>{
  const run=createGardenInvitation();run.place(1000);
  for(let i=0;i<100;i++)run.update(.1,player(1245));
  assert.equal(run.state.phase,'idle');assert.equal(run.finish(),false);
  assert.equal(run.accept(1000,1245),true);assert.equal(run.finish(),false);
  countdown(run);assert.equal(run.state.phase,'running');
  for(let i=0;i<100;i++)run.update(.1,player(1000));
  assert.ok(run.state.x<=1012);assert.equal(run.state.phase,'running');assert.equal(run.finish(),false);
});

test('both participants must arrive and the player must land before the garden run can complete',()=>{
  const run=createGardenInvitation();run.accept(1000,1245);countdown(run);
  for(let i=0;i<100;i++)run.update(.05,{...player(1245),grounded:false});
  assert.equal(run.state.phase,'running');assert.equal(run.finish(),false);
  run.update(.05,player(1245));assert.equal(run.state.phase,'arrived');assert.equal(run.state.completed,false);
  assert.equal(run.finish(),true);assert.equal(run.finish(),false);
  for(let i=0;i<100;i++)run.update(.05,player(1245));
  assert.equal(run.state.phase,'idle');assert.equal(run.state.x,1000);
  run.accept(1000,1245);countdown(run);arrive(run);assert.equal(run.finish(),false);
});

test('leaving or resetting cancels the invitation run without a reward',()=>{
  const run=createGardenInvitation();run.accept(1000,1245);countdown(run);
  run.update(.1,player(750));assert.equal(run.state.phase,'idle');assert.equal(run.finish(),false);
  run.accept(1000,1245);run.update(.1,{...player(1000),active:false});assert.equal(run.state.phase,'idle');
  run.accept(1000,1245);run.reset();assert.equal(run.state.phase,'idle');assert.equal(run.state.completed,false);
  assert.equal(run.accept(1000,1020),false);
});

test('a traveller who has moved ahead waits when the player turns back instead of teleporting',()=>{
  const run=createGardenInvitation();run.accept(1000,1245);countdown(run);
  run.update(.5,player(1150));const ahead=run.state.x;
  run.update(.05,player(1000));assert.equal(run.state.x,ahead);
  assert.equal(run.state.phase,'running');assert.equal(run.finish(),false);
});

test('only the two new objectives affect their matching result categories, once per journey',()=>{
  resetEndingScore();
  assert.equal(markEndingMilestone('neighborTea'),true);assert.equal(markEndingMilestone('neighborTea'),false);
  assert.equal(markEndingMilestone('gardenRace'),true);assert.equal(markEndingMilestone('gardenRace'),false);
  const {scores}=getEndingResults();assert.equal(scores.brotherhood,5);assert.equal(scores.competition,5);
  for(const [key,value] of Object.entries(scores))if(!['brotherhood','competition'].includes(key))assert.equal(value,0);
  resetEndingScore();assert.ok(Object.values(getEndingResults().scores).every(value=>value===0));
});
