import test from 'node:test';
import assert from 'node:assert/strict';
import {PANELS,floorPoint,setCustomColliders,worldAt} from './scenes.js?v=20261127e';
import {WORLD} from './world.js?v=20261123b';
import {createPlayer,stepPlayer,PHYSICS} from './physics.js';
import {createScenicPath,SCENIC_STEPS,SCENIC_DECK} from './extension/garden/scenic-path.js';
const panel=PANELS[5],at=x=>panel.start+x*panel.pixelScale;
function block(id,x,y,width,height){return {id,s:at(x+width/2),h:(panel.baseline-y-height/2)*panel.pixelScale,width:width*panel.pixelScale,height:height*panel.pixelScale};}
test('main route stays clear and an explicit E lifts the real player onto the opened light bridge without stairs',t=>{
 setCustomColliders([]);t.after(()=>setCustomColliders([]));assert.equal(SCENIC_STEPS.length,0);
 const player=Object.assign(createPlayer(),floorPoint(at(740)),{grounded:true,bounded:false});
 const x=()=> (player.progress*WORLD.totalLength-panel.start)/panel.pixelScale;
 for(let i=0;i<500&&x()<1190;i++)stepPlayer(player,{move:1,jump:false},PHYSICS.fixedDt);
 assert.ok(x()>1180);
 let stage=0,held=false;const blocks=new Map();
 const ctx=new Proxy({},{get:(target,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
 const h={root:{ownerDocument:{}},player:()=>({x:x(),feet:panel.baseline-(Math.hypot(player.x,player.y)-WORLD.ringRadius-WORLD.radius)/panel.pixelScale,active:true}),enabled:()=>true,prompt(){},holdMovement(value){held=value;},
  layer:()=>({ctx,visible(){},dirty(){}}),block(id,...args){blocks.set(id,block(id,...args));setCustomColliders([...blocks.values()]);},unblock(id){blocks.delete(id);setCustomColliders([...blocks.values()]);},
  place(px,feet){Object.assign(player,worldAt(at(px),(panel.baseline-feet)*panel.pixelScale+WORLD.radius),{vx:0,vy:0,grounded:true,groundId:null,airJumpUsed:false});}};
 const path=createScenicPath(h,()=>stage);path.update(.1);assert.equal(blocks.size,0);stage=1;path.update(.1);assert.equal(blocks.size,0);
 stage=2;h.place(850,474);path.update(.1);assert.ok(blocks.has('garden-scenic-deck'));assert.ok(Math.abs(x()-850)<.001,'connecting mirrors never moves the player automatically');
 assert.equal(path.interact(),true);assert.equal(held,true);
 for(let i=0;i<120;i++)path.update(PHYSICS.fixedDt);
 assert.equal(held,false);assert.ok(Math.abs(x()-940)<.01);
 for(let i=0;i<120;i++)stepPlayer(player,{move:0,jump:false},PHYSICS.fixedDt);
 assert.equal(player.groundId,'custom:garden-scenic-deck');
 for(let i=0;i<120;i++)stepPlayer(player,{move:x()<1137?1:0,jump:false},PHYSICS.fixedDt);
 assert.equal(player.groundId,'custom:garden-scenic-deck');assert.ok(x()>1100);
 path.reset();assert.equal(blocks.size,0);assert.equal(held,false);
});
