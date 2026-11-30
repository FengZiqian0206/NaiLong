import {addSceneList} from './editor-list.js';
import * as THREE from '../../vendor/three.module.min.js';
import { PANELS, worldAt, setCustomColliders, SPAWN } from '../scenes.js?v=20261127e';
import { WORLD } from '../world.js?v=20261123b';
import { createMirrors } from './mirrors/index.js';
import { createCircus } from './circus/index.js';
import { createLake } from './lake/lake.js';
import { startRace } from './race/race.js';
import { createDistrict } from './district/district.js';

const activities = [
  [2, 308, 532, '镜后小门'], [2, 457, 532, '探照灯'], [2, 588, 532, '镜中钥匙'],
  [2, 906, 532, '木偶剧场'], [2, 1198, 532, '卡丁车'], [2, 1689, 532, '烟花台'],
  [2, 1816, 527, '湖畔渡口'], [3, 85, 621.5, '工作装备'], [3, 300, 621.5, '无编号工作室'],
  [3, 568, 432, '银色公共标志'], [3, 1051, 621.5, '快递员'], [3, 1258, 621.5, '运输桥'],
  [3, 1604, 621.5, '街边弹球'], [3, 1928, 621.5, '共鸣桶']
];

function paintLayer(scene, panel, bounds) {
  const {x, y, width, height, z=0} = bounds;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.minFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  const segments = Math.max(1, Math.ceil(width / 14));
  const vertices = [], uv = [], indices = [];
  for (let i=0; i<=segments; i++) {
    const t=i/segments, s=panel.start+(x+t*width)*panel.pixelScale;
    for (const v of [0,1]) {
      const pos=worldAt(s,(panel.baseline-y-(1-v)*height)*panel.pixelScale);
      vertices.push(pos.x,pos.y,-1);
      uv.push(t,v);
    }
    if(i<segments) indices.push(2*i,2*i+2,2*i+1,2*i+1,2*i+2,2*i+3);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,side:THREE.DoubleSide,depthWrite:false,toneMapped:false});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.renderOrder=1.15 + Math.max(-.1,Math.min(.9,z));
  scene.add(mesh);
  return {canvas,ctx,dirty(){map.needsUpdate=true},visible(value){mesh.visible=value}};
}

function createKart(h) {
  let close=null;
  const inReach=()=>{const p=h.player();return p.active && Math.abs(p.x-1197)<72 && Math.abs(p.feet-532)<44;};
  const leave=()=>{close=null;h.modal(false)};
  return {
    update(){if(!close && inReach())h.prompt('E  进入卡丁车赛道 · Race')},
    interact(){
      if(close || !inReach())return false;
      h.modal(true);
      close=startRace({onExit:leave,onFinish:result=>h.complete('kart-race',result)});
      return true;
    },
    reset(){if(close){close();leave()}}
  };
}

export function createReview({scene,root,canvas,player,keys,clearInput,snapCamera,interactive,closeEditor,previewRoom}) {
  const instances=[], dynamic=new Map(), complete=new Map(), holds=new Set();
  let rail=null;
  let editorBlocks=[], modalOwner=null, hint='', timer=0, active=true;
  let currentIndex=-1, announce='';
  const hud=document.createElement('div');
  hud.className='route-review';
  hud.innerHTML='<div class="review-hint" hidden></div><div class="review-toast" role="status" hidden><strong></strong><span></span></div>';
  root.append(hud);
  const hintNode=hud.querySelector('.review-hint'),toast=hud.querySelector('.review-toast');
  const status=toast.querySelector('strong'), translation=toast.querySelector('span');
  const sync=()=>setCustomColliders([...editorBlocks,...dynamic.values()]);
  const focus=()=>canvas.focus({preventScroll:true});
  const layerCache=new Map();
  const headPoint=new THREE.Vector3();

  function locate(panel) {
    const s=player.progress*WORLD.totalLength;
    const x=(s-panel.start)/panel.pixelScale;
    const height=Math.hypot(player.x,player.y)-WORLD.ringRadius;
    const y=panel.baseline-height/panel.pixelScale;
    return {x,y,feet:y+WORLD.radius/panel.pixelScale,grounded:player.grounded,
      groundId:player.groundId,active:active && x>=0 && x<=panel.source.width};
  }
  function place(panel,x,feet,carry=false) {
    const s=panel.start+x*panel.pixelScale;
    const pos=worldAt(s,(panel.baseline-feet)*panel.pixelScale+WORLD.radius);
    Object.assign(player,{x:pos.x,y:pos.y,nx:pos.nx,ny:pos.ny,tx:-pos.ny,ty:pos.nx,
      progress:pos.progress,lapProgress:(s-SPAWN.s)/WORLD.totalLength,falling:false});
    if(!carry)Object.assign(player,{vx:0,vy:0,grounded:true,groundId:null,airJumpUsed:false,won:false,respawnScene:panel.index});
  }
  function detach(){
    if(!rail)return;
    rail=null;Object.assign(player,{grounded:false,groundId:null,airJumpUsed:false,vx:0,vy:0});
  }
  function engage(){
    const panel=PANELS[3],p=locate(panel);
    if(!p.active || rail)return;
    clearInput();rail={x:p.x,bodyY:p.y,phase:0};
    player.grounded=false;
  }
  function stepRail(move,dt){
    if(!rail)return false;
    const panel=PANELS[3],radius=WORLD.radius/panel.pixelScale,underside=407;
    const target=underside+radius;
    const old=rail.x;
    rail.bodyY=Math.max(target,rail.bodyY-dt*175);
    if(rail.bodyY===target)rail.x=Math.max(57,Math.min(2140,rail.x+move*dt*190));
    rail.phase=Math.min(1,rail.phase+2.4*dt);
    place(panel,rail.x,rail.bodyY+radius,true);
    const tangent=worldAt(player.progress*WORLD.totalLength);
    const speed=(rail.x-old)*panel.pixelScale/dt;
    Object.assign(player,{vx:tangent.tx*speed,vy:tangent.ty*speed,grounded:rail.bodyY===target,groundId:'district-ceiling-rail'});
    return true;
  }
  function host(index,id) {
    const panel=PANELS[index];
    return {root,ceiling:engage,enabled:()=>locate(panel).active,player:()=>locate(panel),
      input:()=>({move:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),e:keys.has('KeyE')}),
      layer:bounds=>paintLayer(scene,panel,bounds),
      prompt:message=>{if(locate(panel).active && !modalOwner && !hint)hint=message;},
      say(zh,en=''){status.textContent=zh;translation.textContent=en;announce=zh;timer=3.2;toast.hidden=false;},
      complete(key,info={}){
        if(complete.has(key))return false;
        const entry={id:key,scene:index+1,...info};
        complete.set(key,entry);
        root.dispatchEvent(new CustomEvent('realm:interaction-complete',{bubbles:true,detail:entry}));
        return true;
      },
      place:(x,feet)=>place(panel,x,feet),
      movePlayer(dx){const p=locate(panel);place(panel,p.x+dx,p.feet,true);},
      holdMovement(value){if(value)holds.add(id);else holds.delete(id);},
      modal(value){if(value){modalOwner=id;clearInput();hintNode.hidden=true;toast.hidden=true;}else if(modalOwner===id){modalOwner=null;clearInput();focus();}},
      block(key,x,y,width,height){
        const record={id:key,s:panel.start+(x+width/2)*panel.pixelScale,h:(panel.baseline-y-height/2)*panel.pixelScale,width:width*panel.pixelScale,height:height*panel.pixelScale};
        const old=dynamic.get(key);
        if(old && Object.keys(record).every(k=>record[k]===old[k]))return;
        dynamic.set(key,record);sync();
      },
      unblock(key){if(dynamic.delete(key))sync();}
    };
  }

  function install(index) {
    if(layerCache.has(index))return;
    layerCache.set(index,true);
    const factories=index===2?[createMirrors,createCircus,createKart,createLake]:index===3?[createDistrict]:[];
    for(const factory of factories){
      const id=Symbol(), instance=factory(host(index,id));
      instances.push({index,id,instance});
    }
  }

  let select=null;
  const params=new URLSearchParams(location.search);
  function jump(index,x,feet) {
    if(modalOwner)return;
    detach();clearInput();holds.clear();hint='';hintNode.hidden=true;toast.hidden=true;timer=0;
    install(index);
    place(PANELS[index],x,feet);
    snapCamera();focus();
  }
  if(previewRoom){
    const nav=document.createElement('nav');
    nav.className='review-nav'; nav.setAttribute('aria-label','关卡试玩位置');
    nav.innerHTML='<select aria-label="选择试玩位置"><option value="" selected>关卡试玩</option></select>';
    select=nav.querySelector('select');
    for(const idx of [2,3]){
      const group=document.createElement('optgroup');group.label=idx===2?'03 · 游乐场':'04 · 工作街区';
      activities.forEach(([n,x,y,label],i)=>{if(n!==idx)return;const option=new Option(label,String(i));group.append(option);});
      select.append(group);
    }
    select.addEventListener('change',()=>{const item=activities[Number(select.value)];if(item)jump(...item);select.value='';});
    root.append(nav);
  }
  const editor=root.querySelector('.prop-editor');
  if(editor)addSceneList(editor,activities,(index,x,feet)=>{closeEditor();jump(index,x,feet);});
  const requested=Number(params.get('review'));
  if(previewRoom){
    const idx=requested===4?3:2;
    jump(idx,idx===2?201:104,idx===2?532:621.5);
  }
  const api={
    stepRail,detach,get inverted(){return Boolean(rail);}, get roll(){return (rail?.phase??0)*Math.PI;},
    get modal(){return modalOwner!==null;},get hold(){return holds.size>0;},get hasPrompt(){return !!hint;},
    editorBlocks(blocks){editorBlocks=blocks||[];sync();},
    interact(){
      if(!interactive() || modalOwner)return false;
      if(rail){detach();return true;}
      for(const {instance,index} of instances)if(locate(PANELS[index]).active && instance.interact?.())return true;
      return false;
    },
    update(dt,allow,playing,camera){
      active=allow;
      hint='';
      const s=player.progress*WORLD.totalLength;
      for(const idx of [2,3]){
        const panel=PANELS[idx];
        if(s>=panel.start-20 && s<=panel.start+panel.length+20)install(idx);
      }
      const near=PANELS.find(p=>s>=p.start && s<p.start+p.length)?.index??-1;
      if(playing){for(const {index,instance} of instances){if(near===index||index===currentIndex)instance.update?.(dt);}}
      currentIndex=near;
      if(rail && allow)hint='A / D 沿天花板行走 · Walk  　E / Space 松开 · Drop';
      if(select)select.disabled=Boolean(modalOwner)||!allow;
      if(timer>0){timer-=dt;if(timer<=0)toast.hidden=true;}
      if(hint && !modalOwner && allow){
        const head=headPoint.set(player.x+player.nx*2.2,player.y+player.ny*2.2,0).project(camera);
        if(hintNode.textContent!==hint)hintNode.textContent=hint;hintNode.hidden=false;
        const half=Math.min(innerWidth*.49,hintNode.offsetWidth/2+7);
        hintNode.style.left=Math.max(half,Math.min(innerWidth-half,(head.x+1)*innerWidth/2))+'px';
        hintNode.style.top=Math.max(60,Math.min(innerHeight-80,(1-head.y)*innerHeight/2))+'px';
      } else hintNode.hidden=true;
    },
    reset(){detach();for(const {instance} of instances)instance.reset?.();complete.clear();holds.clear();modalOwner=null;timer=0;toast.hidden=true;hintNode.hidden=true;},
    diagnostics(){return {inverted:!!rail,completed:[...complete.keys()],message:announce,prompt:hint,modal:!!modalOwner,held:holds.size>0};}
  };
  if(params.has('debug')){
    window.realmReview={visit:(stage,x,feet)=>jump(stage-1,x,feet??(stage===3?532:621.5)),state:()=>({...api.diagnostics(),...locate(PANELS[currentIndex]??PANELS[2])})};
  }
  return api;
}
