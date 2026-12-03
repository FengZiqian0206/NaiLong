import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {npcPoseRegions,opaqueBounds,containPose} from './extension/npc/sprite-bounds.js';
import {createNpcActor} from './extension/npc/art.js';

test('complete pose regions preserve edge-to-edge heads, hearts, arms and feet',()=>{
  const width=40,height=50,data=new Uint8ClampedArray(width*height*4);
  for(const [x,y] of [[0,0],[19,49],[20,0],[39,49],[4,23],[35,27]])data[(y*width+x)*4+3]=255;
  const regions=npcPoseRegions(width,height,'neighbor');
  for(const region of regions)assert.deepEqual(opaqueBounds(data,width,height,region),region);
  const full=npcPoseRegions(width,height,'traveler')[0];
  assert.deepEqual(opaqueBounds(data,width,height,full),{x:0,y:0,width,height});
  for(const frame of [...regions,full]){
    const dest=containPose(frame,73,61);
    assert.ok(dest.x>=3&&dest.y>=3);assert.ok(dest.x+dest.width<=70.000001);assert.ok(dest.y+dest.height<=58.000001);
    assert.ok(Math.abs(dest.width/dest.height-frame.width/frame.height)<1e-10,'preserve the original aspect ratio');
  }
});

test('NPC rendering disables background depth clipping, uses complete fallback frames and resizes its canvas and mesh together',()=>{
  const calls=[],layers=[];
  const host={image:()=>image,root:{ownerDocument:{createElement(){throw Error('Pixel scan unavailable');}}},enabled:()=>true,
    layer(bounds){
      const canvas={width:bounds.width,height:bounds.height};
      const layer={bounds,ctx:{canvas,clearRect(){},drawImage(...args){calls.push(args);}},dirty(){},visible(){},moveTo(){},
        setBounds(x,y,width,height){this.size={width,height};}};
      layers.push(layer);return layer;
    }};
  const image={width:1774,height:887},box={x:0,y:0,width:88,height:54};
  const actor=createNpcActor(host,'neighbor','neighbor');actor.draw(box,44,60,false);
  assert.equal(layers[0].bounds.depthTest,false,'a coplanar world background must not clip the body');
  assert.deepEqual(calls.at(-1).slice(1,5),[887,0,887,887]);
  actor.draw(box,44,60,true);assert.deepEqual(calls.at(-1).slice(1,5),[0,0,887,887]);
  actor.draw({...box,width:40,height:90},44,60,true);
  assert.deepEqual(layers[0].size,{width:40,height:101});
  assert.equal(layers[0].ctx.canvas.width,40);assert.equal(layers[0].ctx.canvas.height,101);
  assert.ok(calls.at(-1)[5]>=3&&calls.at(-1)[6]>=3);
});

test('both original character PNGs remain attached and the old comic popups are removed',()=>{
  const data=JSON.parse(fs.readFileSync(new URL('./assets/shared-props.json',import.meta.url),'utf8'));
  for(const [id,chunk] of [['26aa4546-3664-47e6-b14c-db725d41090b','577f2e3521e0c9a9ca10d02f6a0731f783c54569'],['862108fb-43bc-4f57-9b14-75c3dd1a8bec','1290beda75ef20b563b1472586b72d97ba6693bc']]){
    const prop=data.props.find(prop=>prop.id===id);assert.equal(prop.behavior,'scene');assert.equal(prop.interactive,true);
    assert.deepEqual(prop.sprite.chunks,[chunk]);assert.equal(prop.popup,undefined);assert.equal(prop.popupName,undefined);
  }
});
