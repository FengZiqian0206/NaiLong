import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createStationMemory} from './extension/community/memory-state.js';
import {FURNITURE,LAYOUT_KEY,canPlace,normalizedPlacement,loadPlacement,savePlacement} from './extension/garden/layout-state.js';
import {createScenicPath,SCENIC_STEPS,SCENIC_DECK} from './extension/garden/scenic-path.js';
import {PANELS} from './scenes.js';
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};};

test('all saved valid furniture arrangements restore exactly, including swapped places',()=>{
 let checked=0;
 for(const bench of FURNITURE[0].slots)for(const planter of FURNITURE[1].slots)for(const lamp of FURNITURE[2].slots){
  const layout={bench,planter,lamp};if(!FURNITURE.every(item=>canPlace(layout,item.id,layout[item.id])))continue;
  const data=storage();assert.equal(savePlacement(data,layout).firstCompletion,true);assert.deepEqual(loadPlacement(data).layout,layout);assert.equal(savePlacement(data,layout).firstCompletion,false);checked++;
 }
 assert.ok(checked>30);
});
test('furniture cannot overlap; old completed courtyards migrate without awarding again; storage failures do not complete',()=>{
 const data=storage();data.setItem('nailong:garden:h4:v1',JSON.stringify({version:1,completed:true,layout:{bench:1,planter:0,lamp:1}}));
 assert.equal(loadPlacement(data).completed,true);const migrated=loadPlacement(data).layout;assert.equal(savePlacement(data,migrated).firstCompletion,false);
 assert.throws(()=>savePlacement(data,{bench:0,planter:0,lamp:2}),/overlap/);
 assert.throws(()=>savePlacement({getItem:()=>null,setItem(){throw Error('full');}},migrated),/full/);
 data.setItem(LAYOUT_KEY,'broken');assert.ok(loadPlacement(data).layout);
 assert.equal(canPlace(migrated,'bench',-1),false);assert.ok(normalizedPlacement({bench:99}));
});
test('station memory requires opt-in and a continuous hold, cancels on leaving, and replays',()=>{
 const run=createStationMemory(),input={near:true,pressed:true};run.update(5,input);assert.equal(run.state.phase,'idle');
 run.begin();run.update(1,input);run.update(.1,{...input,pressed:false});assert.equal(run.state.progress,0);
 run.update(1,input);assert.equal(run.state.phase,'listening');run.update(.81,input);assert.equal(run.state.phase,'playing');
 run.update(20,input);assert.equal(run.state.phase,'playing');assert.equal(run.state.page,0);run.next();assert.equal(run.state.page,1);run.next();run.next();assert.equal(run.state.phase,'done');run.begin();assert.equal(run.state.progress,0);
 run.update(3,{near:false,pressed:true});assert.equal(run.state.phase,'idle');run.reset();assert.equal(run.state.phase,'idle');
});
test('raised scenic route keeps the complete original stone bridge clear; platforms appear only after two mirror gestures',()=>{
 const source=PANELS[5].source,blocks=new Map();let stage=0;const h={root:{ownerDocument:{}},holdMovement(){},block:(id,x,y,width,height)=>blocks.set(id,{x,y,width,height}),unblock:id=>blocks.delete(id),player:()=>({active:false}),enabled:()=>false,layer:()=>({visible(){}})};
 const path=createScenicPath(h,()=>stage);assert.equal(blocks.size,0);assert.equal(blocks.has('garden-scenic-deck'),false);
 for(const b of [...SCENIC_STEPS,SCENIC_DECK]){
  for(let x=b.x;x<=b.x+b.width;x+=2){const line=source.platforms.find(p=>x>=p.x1&&x<=p.x2);const floor=line.y1+(line.y2-line.y1)*(x-line.x1)/(line.x2-line.x1)-line.halfThickness;assert.ok(b.y+b.height<floor-32,'main-route headroom at '+x);}
 }
 path.update(.1);stage=1;path.update(.1);assert.equal(blocks.has('garden-scenic-deck'),false);
 stage=2;path.update(.1);assert.equal(blocks.has('garden-scenic-deck'),true);
 path.reset();assert.equal(blocks.has('garden-scenic-deck'),false);assert.equal(blocks.has('garden-scenic-deck'),false);
 path.dispose();assert.equal(blocks.size,0);
});
test('NPCs and music retain bilingual text; NPC conversations use the padded content area without a corner close button',()=>{
 for(const name of ['neighbor','traveler']){const text=fs.readFileSync(new URL('./extension/npc/'+name+'.js',import.meta.url),'utf8');assert.match(text,/title:\[/);assert.match(text,/label:\[/);}
 const dialog=fs.readFileSync(new URL('./extension/npc/dialog.js',import.meta.url),'utf8');assert.doesNotMatch(dialog,/closedLockIcon/);assert.doesNotMatch(dialog,/npc-conversation-close/);assert.match(dialog,/npc-conversation-content/);
 const music=fs.readFileSync(new URL('./extension/community/music-performance.js',import.meta.url),'utf8');assert.match(music,/Click the notes to play your own melody/);
});
