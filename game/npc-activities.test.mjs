import test from 'node:test';
import assert from 'node:assert/strict';
import {createNeighborTea,NEIGHBOR_ID} from './extension/npc/neighbor.js';
import {createGardenInvitationRun,TRAVELER_ID} from './extension/npc/traveler.js';

function environment(t,id,box){
  const previous=globalThis.location;globalThis.location={search:''};
  t.after(()=>{if(previous===undefined)delete globalThis.location;else globalThis.location=previous;});
  const doc={activeElement:null,listeners:new Map()};
  function element(tag){
    const node={tag,ownerDocument:doc,children:[],dataset:{},listeners:new Map(),inert:false,isConnected:true,textContent:'',
      setAttribute(name,value){this[name]=value;},
      append(...nodes){for(const child of nodes){child.parent=this;this.children.push(child);}},
      remove(){this.isConnected=false;if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this);},
      addEventListener(type,fn){this.listeners.set(type,fn);},
      focus(){doc.activeElement=this;},click(){this.listeners.get('click')?.({target:this});},
      get firstElementChild(){return this.children[0];},
    };return node;
  }
  doc.createElement=element;doc.head=element('head');
  doc.querySelector=()=>doc.head.children.find(node=>'npcStyle' in node.dataset)||null;
  doc.addEventListener=(type,fn)=>doc.listeners.set(type,fn);
  doc.removeEventListener=(type,fn)=>{if(doc.listeners.get(type)===fn)doc.listeners.delete(type);};
  doc.key=(code,repeat=false)=>doc.listeners.get('keydown')?.({code,repeat,preventDefault(){},stopPropagation(){}});
  const root=element('main'),game=element('canvas');root.append(game);
  const completed=[],bindings=new Map(),prompts=[];
  const player={x:box.cx,feet:552,active:true,grounded:true};
  let modal=false,held=false;
  const layers=[];
  const host={root,bind:(key,hooks)=>bindings.set(key,hooks),object:key=>key===id?box:null,
    image:()=>({width:id===NEIGHBOR_ID?1774:1250,height:id===NEIGHBOR_ID?887:1244}),
    player:()=>player,enabled:()=>player.active,highlight(){},status(){},say(){},place(x,feet){Object.assign(player,{x,feet});},
    modal(value){modal=value;},holdMovement(value){held=value;},prompt(value,point){prompts.push({value,point});},
    complete(key,info){completed.push({key,...info});},
    layer(bounds){
      const canvas={width:bounds.width,height:bounds.height};
      const ctx=new Proxy({canvas},{get(target,key){return key in target?target[key]:()=>{};}});
      const layer={ctx,show:false,position:[bounds.x,bounds.y],visible(value){this.show=value;},dirty(){},moveTo(x,y){this.position=[x,y];}};
      layers.push(layer);return layer;
    },
  };
  function flatten(node){return [node,...node.children.flatMap(flatten)];}
  function click(label){const button=flatten(root).find(node=>node.tag==='button'&&(node.textContent===label||node.children.some(child=>child.lang==='zh-CN'&&child.textContent===label)));assert.ok(button,'button '+label);button.click();}
  return {host,player,completed,bindings,prompts,layers,doc,game,click,get modal(){return modal;},get held(){return held;}};
}

test('the revised dialogue has only its choices in the focus loop and Escape cancels without completing',t=>{
  const box={x:230,y:496,width:88,height:54,cx:274,cy:523,interactive:true};
  const env=environment(t,NEIGHBOR_ID,box),tea=createNeighborTea(env.host);
  tea.interact();
  const nodes=node=>[node,...node.children.flatMap(nodes)];
  const controls=nodes(env.host.root).filter(node=>node.tag==='button');
  assert.equal(controls.length,2,'only accept and decline remain, with no corner close button');
  assert.ok(nodes(env.host.root).some(node=>node.className==='npc-conversation-content'));
  controls[1].focus();env.doc.key('Tab');assert.equal(env.doc.activeElement,controls[0]);
  env.doc.key('Escape');assert.equal(env.modal,false);assert.equal(env.game.inert,false);assert.equal(env.completed.length,0);
});

test('the real neighbour controller preserves the original placement and requires invitation, pouring and acknowledgement',t=>{
  const box={x:230,y:496,width:88,height:54,cx:274,cy:523,interactive:true};
  const env=environment(t,NEIGHBOR_ID,box),tea=createNeighborTea(env.host);
  tea.update(.1);assert.equal(env.modal,false);assert.equal(env.completed.length,0);assert.equal(env.prompts.at(-1).value,'E');
  assert.equal(env.bindings.get(NEIGHBOR_ID).state().visible,false);
  tea.interact();assert.equal(env.modal,true);assert.equal(env.game.inert,true);
  env.doc.key('KeyE');assert.equal(env.modal,true,'opening E never also accepts the invitation');
  env.click('晚点再来');tea.update(5);assert.equal(env.completed.length,0);assert.equal(env.game.inert,false);
  tea.interact();env.click('好啊，陪您喝一杯');tea.update(.2);assert.equal(env.completed.length,0);
  tea.interact();assert.equal(env.held,true);tea.update(.6);assert.equal(env.modal,false);
  tea.update(.6);assert.equal(env.modal,true);assert.equal(env.held,false);assert.equal(env.completed.length,0);
  env.doc.key('KeyE',true);assert.equal(env.completed.length,0,'a held key cannot close the final acknowledgement');
  env.doc.key('KeyE');assert.equal(env.modal,false);assert.equal(env.game.inert,false);
  assert.equal(env.completed[0].key,'community.neighbor.tea');assert.equal(env.completed[0].activity,'E4');
  tea.interact();env.click('好啊，陪您喝一杯');tea.interact();tea.update(1.2);env.click('结束对话 · E');
  assert.equal(env.completed.length,1);assert.equal(box.cx,274);assert.equal(box.width,88);
  tea.reset();assert.equal(env.held,false);assert.equal(env.modal,false);
});

test('the real garden controller waits for sign-up, both runners and final acknowledgement; the saved NPC never moves',t=>{
  const box={x:1150,y:478,width:35,height:56,cx:1167.5,cy:506,interactive:true};
  const env=environment(t,TRAVELER_ID,box);env.player.feet=548;
  const garden=createGardenInvitationRun(env.host);garden.update(.1);assert.equal(env.modal,false);assert.equal(env.completed.length,0);
  garden.interact();env.click('我想先逛逛');garden.update(8);assert.equal(env.completed.length,0);
  garden.interact();env.click('好呀，一起出发');garden.update(2.5);
  for(let i=0;i<100;i++)garden.update(.05);
  assert.equal(env.completed.length,0,'standing still never completes the run');assert.equal(env.modal,false);
  env.player.x=1412.5;env.player.grounded=false;
  for(let i=0;i<100;i++)garden.update(.05);
  assert.equal(env.modal,false);assert.equal(env.completed.length,0);
  env.player.grounded=true;garden.update(.05);assert.equal(env.modal,true);assert.equal(env.completed.length,0);
  env.click('继续散步 · E');assert.equal(env.completed[0].key,'garden.invitation-run');
  assert.equal(env.completed[0].activity,'F4');garden.update(3);
  env.player.x=box.cx;garden.update(.1);garden.interact();env.click('好呀，一起出发');garden.update(2.5);
  env.player.x=1412.5;for(let i=0;i<100;i++)garden.update(.05);env.click('继续散步 · E');
  assert.equal(env.completed.length,1);assert.equal(box.cx,1167.5);assert.equal(box.y,478);
  garden.reset();assert.equal(env.modal,false);assert.equal(env.game.inert,false);
});
