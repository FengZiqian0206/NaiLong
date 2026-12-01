import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newVolleyRound,advanceVolley,createStreetVolley} from './extension/district/volley.js';

test('street ball crosses each paddle face, rebounds off a rail, and scores a miss only once', () => {
  const round=newVolleyRound();
  Object.assign(round,{wait:0,x:66,y:113.7,vx:0,vy:110,lowerX:66});
  advanceVolley(round,.015);
  assert.ok(round.vy<0); assert.equal(round.rallies,1);
  Object.assign(round,{x:66,y:10.5,vx:0,vy:-110,upperX:66});
  advanceVolley(round,.015);
  assert.ok(round.vy>0);
  Object.assign(round,{x:5.8,y:72,vx:-80,vy:80});
  advanceVolley(round,.012);
  assert.ok(round.vx>0);
  Object.assign(round,{x:9,y:125,vx:0,vy:150,lowerX:97});
  advanceVolley(round,.10);
  assert.equal(round.cpu,1); assert.equal(round.player,0);
  advanceVolley(round,.10);
  assert.equal(round.cpu,1);
  Object.assign(round,{wait:0,x:120,y:-4,vx:0,vy:-150,upperX:30});
  advanceVolley(round,.06);
  assert.equal(round.player,1);
});

test('lower paddle obeys A/D at both bounds, CPU pursues returns, and play lasts twenty seconds', () => {
  const round=newVolleyRound();
  advanceVolley(round,.6,-1); assert.equal(round.lowerX,18);
  advanceVolley(round,.8,1); assert.equal(round.lowerX,114);
  const before=round.upperX;
  Object.assign(round,{wait:0,x:108,y:87,vx:0,vy:-112,upperX:42});
  advanceVolley(round,.16);
  assert.ok(round.upperX>42 && round.upperX<before+18);
  assert.equal(advanceVolley(round,18.43),false);
  assert.equal(advanceVolley(round,.02),true);
  assert.equal(round.time,20);
});

test('a match follows its board, clears the projected field, and releases every visual on exit', () => {
  const bounds=[],moves=[],calls=[],images=[],samples=[];
  let now=0,attached=null;
  const canvas=Object.assign(new EventTarget(),{clientHeight:720});
  const win=Object.assign(new EventTarget(),{performance:{now:()=>now},Image:class { constructor(){images.push(this);} }});
  const doc=Object.assign(new EventTarget(),{defaultView:win,createElement:()=>({
    style:{},setAttribute(){},remove(){attached=null;}
  })});
  const classes=new Set();
  const root={ownerDocument:doc,appendChild(el){attached=el;},querySelector:()=>canvas,
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}};
  const ctx=new Proxy({}, {get(_,k){return k==='drawImage'?(image,...a)=>samples.push([image.src.split('/').at(-1),...a]):()=>{};}});
  const h={root,modal:on=>calls.push(on),screenPoint:(x,y)=>({x:x*.6,y:y*.6}),
    layer(shape){bounds.push(shape);return {ctx,dirty(){},visible(){},moveTo(x,y){moves.push([x,y]);}};}};
  const match=createStreetVolley(h,data=>calls.push(data),()=>calls.push('quit'));

  match.start();
  assert.equal(match.active,true);
  assert.equal(bounds.length,4);
  assert.deepEqual([bounds[3].width,bounds[3].height],[12,12]);
  assert.ok(classes.has('street-volley-active'));
  assert.match(attached.style.clipPath,/polygon\(evenodd/);
  const initialClip=attached.style.clipPath;
  images.forEach(image=>image.onload());
  assert.deepEqual(samples,[['volley-paddle.webp',0,0,36,7],['volley-paddle.webp',0,0,36,7],['volley-ball.webp',0,0,12,12]]);
  const escape=Object.assign(new Event('keydown',{cancelable:true}),{code:'Escape'});
  win.dispatchEvent(escape);
  assert.deepEqual(calls,[true,false,'quit']);
  assert.equal(match.active,false); assert.equal(attached,null); assert.equal(classes.size,0);

  match.start({x:1737.5,y:592});
  assert.equal(bounds.length,4);
  assert.notEqual(attached.style.clipPath,initialClip);
  assert.ok(moves.some(([x,y])=>x===1693.5&&y===430));
  for(let i=0;i<200;i++) { now+=100; match.update(.1); }
  assert.equal(match.active,false); assert.equal(typeof calls.at(-1).rallies,'number');
  assert.equal(attached,null); assert.equal(classes.size,0);
  match.start();match.dispose();
  assert.equal(attached,null); assert.equal(classes.size,0);
  assert.ok(images.every(image=>image.onload===null));
});
