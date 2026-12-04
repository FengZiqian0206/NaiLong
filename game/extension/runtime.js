import {createStationVisit} from './community/station-memory.js?v=20261204-level56-polish';
import * as THREE from '../../vendor/three.module.min.js';
import { PANELS, worldAt, setCustomColliders, SPAWN } from '../scenes.js?v=20261127e';
import { WORLD } from '../world.js?v=20261123b';
import { markEndingMilestone } from '../ending-score.js';
import { createMirrors } from './mirrors/index.js?v=20261202-editor-grain';
import { createCircus } from './circus/index.js?v=20261203-bgm';
import { createLake } from './lake/lake.js?v=20261202-editor-grain';
import { createKart } from './race/kart.js';
import { createDistrict } from './district/district.js?v=20261202-editor-grain';
import { createProximityGlow } from './proximity.js';
import { createGarden } from './garden/index.js?v=20261204-level56';
import { createReflectionBridge } from './garden/reflection-bridge.js?v=20261204-level56-polish';
import { createNeighborTea } from './npc/neighbor.js?v=20261204-level56';
import { createGardenInvitationRun } from './npc/traveler.js?v=20261204-level56';

const endingMilestones = new Map([
  ['park.mirror.secret-door', 'door2'],
  ['district-unnumbered-studio', 'door3'],
  ['circus-show', 'puppet'],
  ['park.mirror.golden-key', 'mirror'],
  ['district-freight-bridge', 'transport'],
  ['district-work-kit', 'workSet'],
  ['district-courier', 'courier'],
  ['park.fireworks.launch', 'fireworks'],
  ['lake-fish', 'fish'],
  ['community.neighbor.tea', 'neighborTea'],
  ['garden.invitation-run', 'gardenRace'],
]);

function scoreCompletion(key, result) {
  const milestone = endingMilestones.get(key);
  if (milestone) markEndingMilestone(milestone);
  if (key === 'kart-race' && result.won) markEndingMilestone('carRace');
  if (key === 'district-volley' && result.player > result.cpu) markEndingMilestone('pinball');
  if (key === 'district-resonance' && result.score === 8) markEndingMilestone('barrels');
}

const activities = [
  [2, 308, 532, '镜后小门'], [2, 457, 532, '探照灯'], [2, 588, 532, '镜中钥匙'],
  [2, 906, 532, '木偶剧场'], [2, 1198, 532, '卡丁车'], [2, 1689, 532, '烟花台'],
  [2, 1816, 527, '湖畔渡口'], [3, 85, 621.5, '工作装备'], [3, 300, 621.5, '无编号工作室'],
  [3, 559, 450, '银色公共标志'], [3, 1051, 621.5, '快递员'], [3, 1258, 621.5, '运输桥'],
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
  const mat=new THREE.MeshBasicMaterial({
    map,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,depthTest:bounds.depthTest ?? !bounds.effect,toneMapped:false,
  });
  const mesh=new THREE.Mesh(geo,mat);
  // The shoreline belongs to the background sampled by the rising particles.
  mesh.renderOrder=bounds.background ? .22 : bounds.effect ? 10.5 + .1*z : 1.15 + Math.max(-.1,Math.min(.9,z));
  scene.add(mesh);
  // A vertical shift in painted pixels follows the local normal around the ring.
  // Keep both rows of vertices on the GPU, including on the bobbing ferry.
  const radialShift={value:0};
  let movable=false, baseRadius=0, layoutWidth=width, layoutHeight=height;
  function enableVerticalMotion(){
    geo.computeBoundingSphere();
    baseRadius=geo.boundingSphere.radius;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.radialShift=radialShift;
      shader.vertexShader='uniform float radialShift;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.xy += normalize(position.xy) * radialShift;');
    };
    mat.needsUpdate=true;
    movable=true;
  }
  if(bounds.movable)enableVerticalMotion();
  return {canvas,ctx,dirty(){map.needsUpdate=true},visible(value){mesh.visible=value},
    setBounds(nextX,nextY,nextWidth,nextHeight){
      if (![nextX,nextY,nextWidth,nextHeight].every(Number.isFinite) || nextWidth<=0 || nextHeight<=0)return;
      if (layoutWidth!==nextWidth || layoutHeight!==nextHeight) {
        layoutWidth=nextWidth; layoutHeight=nextHeight;
        const attr=geo.getAttribute('position');
        for(let i=0;i<=segments;i++){
          const s=panel.start+(x+i/segments*nextWidth)*panel.pixelScale;
          for(const v of [0,1]){
            const h=(panel.baseline-y-(1-v)*nextHeight)*panel.pixelScale;
            const pos=worldAt(s,h);
            attr.setXYZ(i*2+v,pos.x,pos.y,-1);
          }
        }
        attr.needsUpdate=true; geo.computeBoundingSphere(); baseRadius=geo.boundingSphere.radius;
        geo.boundingSphere.radius+=Math.abs(radialShift.value);
      }
      this.moveTo(nextX,nextY);
    },
    moveTo(nextX,nextY=y){
      mesh.rotation.z=-(nextX-x)*panel.pixelScale/WORLD.ringRadius;
      const shift=(y-nextY)*panel.pixelScale;
      if(radialShift.value===shift)return;
      if(!movable)enableVerticalMotion();
      radialShift.value=shift;
      geo.boundingSphere.radius=baseRadius+Math.abs(shift);
    }};
}

export function createReview({scene,root,canvas,camera,player,keys,clearInput,snapCamera,interactive,props,previewRoom}) {
  const instances=[], dynamic=new Map(), complete=new Map(), holds=new Set();
  const sandEmitters=[], sandByTarget=new WeakMap();
  const projected = new THREE.Vector3();
  let rail=null;
  let editorBlocks=[], modalOwner=null, hint='', timer=0, active=true;
  let target=null, activityText='', nativePrompt=null;
  const glow=createProximityGlow(scene);
  let currentIndex=-1, announce='';
  const hud=document.createElement('div');
  hud.className='route-review';
  hud.innerHTML='<div class="review-status" hidden></div><div class="review-toast" role="status" hidden><strong></strong><span></span></div>';
  root.append(hud);
  const scoreNode=hud.querySelector('.review-status'),toast=hud.querySelector('.review-toast');
  const status=toast.querySelector('strong'), translation=toast.querySelector('span');
  const sync=()=>setCustomColliders([...editorBlocks,...dynamic.values()]);
  const focus=()=>canvas.focus({preventScroll:true});
  const layerCache=new Map();
  function clearFocus(){
    target=null;hint='';activityText='';nativePrompt=null;glow.clear();
    if(!scoreNode.hidden)scoreNode.hidden=true;
  }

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
    return {root,ceiling:engage,bind:props.bind,object:key=>props.object(key,index),image:props.image,moveTrack:props.moveTrack,
      isFocused:key=>props.activeId===key,isRiding:key=>props.ridingId===key,cancelRide:()=>props.exitRide(),enabled:()=>locate(panel).active,player:()=>locate(panel),
      input:()=>({move:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),e:keys.has('KeyE')}),
      layer:bounds=>paintLayer(scene,panel,bounds),
      screenPoint(x,y){
        const point=worldAt(panel.start+x*panel.pixelScale,(panel.baseline-y)*panel.pixelScale);
        projected.set(point.x,point.y,-1).project(camera);
        return {x:canvas.offsetLeft+(projected.x+1)*canvas.clientWidth/2,
          y:canvas.offsetTop+(1-projected.y)*canvas.clientHeight/2};
      },
      prompt(message,point){
        if(![4,5].includes(index) || !locate(panel).active || modalOwner || hint)return;
        hint=message;
        if(point)nativePrompt={s:panel.start+point.x*panel.pixelScale,h:(panel.baseline-point.y)*panel.pixelScale+.3};
      },
      highlight(value){if([4,5].includes(index) && !target && !rail && !modalOwner && locate(panel).active)target=value;},
      status(value){if(!modalOwner && locate(panel).active)activityText=value;},
      say(zh,en=''){status.textContent=zh;translation.textContent=en;announce=zh;timer=3.2;toast.hidden=false;},
      complete(key,info={}){
        // A completed race or song can be replayed for a better result.
        scoreCompletion(key, info);
        if(complete.has(key))return false;
        const entry={id:key,scene:index+1,...info};
        complete.set(key,entry);
        root.dispatchEvent(new CustomEvent('realm:interaction-complete',{bubbles:true,detail:entry}));
        return true;
      },
      place:(x,feet)=>place(panel,x,feet),
      movePlayer(dx){const p=locate(panel);place(panel,p.x+dx,p.feet,true);},
      holdMovement(value){if(value)holds.add(id);else holds.delete(id);},
      modal(value){if(value){modalOwner=id;clearInput();clearFocus();toast.hidden=true;}else if(modalOwner===id){modalOwner=null;clearInput();focus();}},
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
    const factories=index===2?[createMirrors,createCircus,createKart,createLake]:index===3?[createDistrict]:index===4?[createNeighborTea,createStationVisit]:index===5?[createGarden,createGardenInvitationRun,createReflectionBridge]:[];
    for(const factory of factories){
      const id=Symbol(), instance=factory(host(index,id));
      instances.push({index,id,instance});
    }
  }

  let select=null;
  const params=new URLSearchParams(location.search);
  function jump(index,x,feet) {
    if(modalOwner)return;
    detach();clearInput();holds.clear();clearFocus();toast.hidden=true;timer=0;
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
  const requested=Number(params.get('review'));
  if(previewRoom){
    const idx=requested===4?3:2;
    jump(idx,idx===2?201:104,idx===2?532:621.5);
  }
  const api={
    reveal(prop) {
      const panel=PANELS.find(p=>prop.s>=p.start && prop.s<=p.start+p.length);
      if(panel)jump(panel.index,(prop.s-panel.start)/panel.pixelScale,panel.baseline-(prop.h-prop.height/2)/panel.pixelScale);
    },
    stepRail,detach,get inverted(){return Boolean(rail);}, get roll(){return (rail?.phase??0)*Math.PI;},
    get modal(){return modalOwner!==null;},get hold(){return holds.size>0;},get hasPrompt(){return !!(target||hint||rail);},
    get prompt(){return nativePrompt;},
    get sandEmitters(){
      sandEmitters.length=0;
      for(const {index,instance} of instances){
        const panel=PANELS[index],scale=panel.pixelScale;
        for(const target of instance.sandTargets??[]){
          const s=panel.start+(target.x+target.width/2)*scale;
          const h=(panel.baseline-target.y-target.height)*scale;
          let source=sandByTarget.get(target);
          if(!source || source.s!==s || source.h!==h){
            const width=target.width*scale*(1+h/WORLD.ringRadius);
            source={...worldAt(s,h),id:target.id,width:width*.82,reach:Math.min(6,2.2+.45*width)};
            sandByTarget.set(target,source);
          }
          sandEmitters.push(source);
        }
      }
      return sandEmitters;
    },
    editorBlocks(blocks){editorBlocks=blocks||[];sync();},
    interact(){
      if(!interactive() || modalOwner)return false;
      if(rail){detach();return true;}
      for(const {instance,index} of instances)if(locate(PANELS[index]).active && instance.interact?.())return true;
      return false;
    },
    update(dt,allow,playing,camera){
      active=allow;
      hint='';target=null;activityText='';nativePrompt=null;
      const s=player.progress*WORLD.totalLength;
      for(const idx of [2,3,4,5]){
        const panel=PANELS[idx];
        if(s>=panel.start-20 && s<=panel.start+panel.length+20)install(idx);
      }
      const near=PANELS.find(p=>s>=p.start && s<p.start+p.length)?.index??-1;
      if(playing){for(const {index,instance} of instances){if(near===index||index===currentIndex)instance.update?.(dt,camera);}}
      currentIndex=near;
      const blocked=Boolean(modalOwner)||!allow;
      if(select && select.disabled!==blocked)select.disabled=blocked;
      if(timer>0){timer-=dt;if(timer<=0)toast.hidden=true;}
      if(blocked || !playing || rail)clearFocus();
      else glow.update(PANELS[near],target,dt);
      if(activityText && scoreNode.textContent!==activityText)scoreNode.textContent=activityText;
      if(scoreNode.hidden===Boolean(activityText))scoreNode.hidden=!activityText;
    },
    reset(){detach();for(const {instance} of instances)instance.reset?.();complete.clear();holds.clear();modalOwner=null;timer=0;toast.hidden=true;clearFocus();},
    diagnostics(){return {inverted:!!rail,completed:[...complete.keys()],message:announce,prompt:hint,highlight:target?.id??([2,3].includes(currentIndex)?props.activeId:null),status:activityText,modal:!!modalOwner,held:holds.size>0};}
  };
  if(params.has('debug')){
    window.realmReview={visit:(stage,x,feet)=>jump(stage-1,x,feet??(stage===3?532:621.5)),state:()=>({...api.diagnostics(),...locate(PANELS[currentIndex]??PANELS[2])})};
  }
  return api;
}
