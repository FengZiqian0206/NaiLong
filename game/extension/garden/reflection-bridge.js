import {createScenicPath} from './scenic-path.js?v=20261204-level56-polish';
import * as THREE from '../../../vendor/three.module.min.js';
import { PANELS, worldAt } from '../../scenes.js?v=20261127e';
import { createReflectionRun } from './reflection-state.js?v=20261202-c4-manual-run';
import { markEndingMilestone } from '../../ending-score.js';

// Coordinates trace the two mirrors already painted into level6.png.
const mirrors = [
  { key:'upper', id:'garden-c4-upper', name:'点亮上方倒挂镜子', x:917, y:140, width:82, height:96,
    points:[[31,4],[77,24],[48,92],[2,72]], center:[956,188] },
  { key:'shore', id:'garden-c4-shore', name:'连接岸边镜子', x:1038, y:346, width:73, height:101,
    points:[[3,12],[44,2],[69,84],[28,98]], center:[1074,395] },
];
const bounds = { x:710, y:110, width:470, height:480, z:.08, effect:true };

function outline(c, mirror) {
  c.beginPath();
  mirror.points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
}

export function createReflectionBridge(h) {
  const panel = PANELS[5];
  const storage = {
    getItem(key) { return window.localStorage.getItem(key); },
    setItem(key,value) { window.localStorage.setItem(key,value); },
  };
  const run=createReflectionRun(storage);
  let record=run.state;
  const scenic=createScenicPath(h,()=>record.stage);
  let first=0, second=0, bridge=0;
  let dirty=true, drawTime=0, successPending=false, audio=null, disposed=false;
  const layer=h.layer(bounds);
  layer.visible(false);
  const projected=new THREE.Vector3();
  const floors=panel.source.platforms;
  const deck=floors.filter(line=>line.x1>=730 && line.x2<=1145);
  const floorY=x=>{
    const line=floors.find(line=>x>=line.x1 && x<=line.x2);
    return line?line.y1+(line.y2-line.y1)*(x-line.x1)/(line.x2-line.x1)-line.halfThickness:548;
  };
  const deckPoints=[[730,floorY(730)],...deck.map(line=>[line.x2,line.y2-line.halfThickness])];
  const masks=mirrors.map(mirror=>({...mirror,paint(c){outline(c,mirror);c.fill();}}));
  const buttons=mirrors.map(mirror=>{
    const button=document.createElement('button');
    button.type='button';button.hidden=true;button.className='reflection-bridge-hit';
    button.setAttribute('aria-label',mirror.name+'（倒影之桥）');
    Object.assign(button.style,{position:'absolute',zIndex:'2',padding:'0',border:'0',background:'transparent',cursor:'pointer'});
    button.addEventListener('click',()=>{if(available())activate(mirror);});
    h.root.append(button);
    return button;
  });
  const available=()=>{
    const p=h.player();
    return !disposed && p.active && p.x>=650 && p.x<=1250;
  };
  const inReach=mirror=>{
    const p=h.player();
    // The hanging mirror is operated from the deck beneath it.
    return available() && Math.abs(p.x-mirror.center[0])<=105 && Math.abs(p.feet-floorY(p.x))<85;
  };

  function unlockSound() {
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(Audio && !audio)audio=new Audio();
      if(audio?.state==='suspended')void audio.resume().catch(()=>{});
    } catch { /* Audio permission never blocks the optional interaction. */ }
  }
  function successSound() {
    if(!audio || audio.state!=='running')return;
    const now=audio.currentTime;
    for(const [index,frequency] of [392,493.88,659.25].entries()){
      const oscillator=audio.createOscillator(),gain=audio.createGain(),start=now+index*.11;
      oscillator.type='sine';oscillator.frequency.value=frequency;
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(.045,start+.018);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.52);
      oscillator.connect(gain);gain.connect(audio.destination);
      oscillator.start(start);oscillator.stop(start+.55);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    }
  }
  function activate(mirror) {
    let result;
    try { result=run.activate(mirror.key); }
    catch { h.say('暂时无法保存，请稍后再试。','Could not save. Please try again.');return; }
    const previous=record.stage;
    record=result.state;
    if(!result.advanced)return;
    unlockSound();
    if(previous===0)first=0;
    if(record.stage===2){
      second=0;bridge=0;successPending=true;
      markEndingMilestone('waterBridge');
      markEndingMilestone('finalBridge');
    }
    dirty=true;
    if(result.awarded)h.complete(record.stage===1?'garden.reflection.first-mirror':'garden.reflection.bridge',{
      activity:'C4',dimension:'C',points:result.awarded,totalPoints:record.points,stage:record.stage,
    });
  }

  function strokeLine(c,a,b,amount) {
    if(amount<=0)return;
    const end=[a[0]+(b[0]-a[0])*amount,a[1]+(b[1]-a[1])*amount];
    for(const [width,alpha,blur] of [[17,.10,9],[6,.22,4],[1.8,.84,1]]){
      c.beginPath();c.moveTo(...a);c.lineTo(...end);
      c.lineWidth=width;c.strokeStyle=`rgba(255,222,150,${alpha})`;
      c.shadowColor='#ffe2a8';c.shadowBlur=blur;c.stroke();
    }
    c.shadowBlur=0;
    c.beginPath();c.moveTo(...a);c.lineTo(...end);c.strokeStyle='#fff8de';c.lineWidth=.7;c.stroke();
  }
  function paintMirror(c,mirror,amount) {
    if(amount<=0)return;
    c.save();c.translate(mirror.x,mirror.y);
    outline(c,mirror);c.lineWidth=3;c.strokeStyle=`rgba(255,226,164,${amount*.65})`;
    c.shadowColor='#ffe4a9';c.shadowBlur=12;c.stroke();c.restore();
  }
  function deckPath(c,offset=0) {
    c.beginPath();deckPoints.forEach(([x,y],i)=>i?c.lineTo(x,y+offset):c.moveTo(x,y+offset));
  }
  function paintBridge(c,amount) {
    if(amount<=0)return;
    c.save();c.globalAlpha=amount;
    const glow=c.createLinearGradient(0,420,0,578);
    glow.addColorStop(0,'rgba(255,226,158,.06)');
    glow.addColorStop(.5,'rgba(255,223,151,.28)');
    glow.addColorStop(1,'rgba(255,215,142,.04)');
    c.beginPath();deckPoints.forEach(([x,y],i)=>i?c.lineTo(x,y-7):c.moveTo(x,y-7));
    for(const [x,y] of [...deckPoints].reverse())c.lineTo(x,y+22);
    c.closePath();c.fillStyle=glow;c.shadowColor='#ffe2a2';c.shadowBlur=20;c.fill();
    deckPath(c);c.lineWidth=12;c.strokeStyle='rgba(255,220,144,.24)';c.shadowBlur=14;c.stroke();
    deckPath(c);c.lineWidth=2.1;c.strokeStyle='rgba(255,243,199,.9)';c.shadowBlur=5;c.stroke();
    deckPath(c,-31);c.lineWidth=2;c.strokeStyle='rgba(255,226,163,.34)';c.shadowBlur=9;c.stroke();
    c.restore();
  }
  function draw() {
    const c=layer.ctx;c.clearRect(0,0,bounds.width,bounds.height);
    c.save();c.translate(-bounds.x,-bounds.y);c.lineCap='round';c.lineJoin='round';
    paintBridge(c,bridge);
    strokeLine(c,mirrors[0].center,mirrors[1].center,first);
    strokeLine(c,mirrors[1].center,[956,floorY(956)],second);
    paintMirror(c,mirrors[0],first);paintMirror(c,mirrors[1],second);
    c.restore();layer.dirty();dirty=false;
  }
  function placeHitTarget(button,mirror,camera) {
    const root=h.root.getBoundingClientRect(),canvas=h.root.querySelector('canvas').getBoundingClientRect();
    const corners=mirror.points.map(([x,y])=>{
      const point=worldAt(panel.start+(mirror.x+x)*panel.pixelScale,(panel.baseline-mirror.y-y)*panel.pixelScale);
      projected.set(point.x,point.y,-1).project(camera);
      return {x:canvas.left-root.left+(projected.x+1)*canvas.width/2,y:canvas.top-root.top+(1-projected.y)*canvas.height/2};
    });
    const left=Math.min(...corners.map(p=>p.x)),right=Math.max(...corners.map(p=>p.x));
    const top=Math.min(...corners.map(p=>p.y)),bottom=Math.max(...corners.map(p=>p.y));
    if(right<=left || bottom<=top){button.hidden=true;return;}
    Object.assign(button.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px',
      clipPath:'polygon('+corners.map(p=>`${100*(p.x-left)/(right-left)}% ${100*(p.y-top)/(bottom-top)}%`).join(',')+')'});
    button.hidden=right<0 || left>root.width || bottom<0 || top>root.height;
  }

  const params=new URLSearchParams(location.search);
  let preview=params.has('debug') && params.get('reflection')==='entrance';
  return {
    sandTargets:masks,
    interact() {
      if(scenic.interact())return true;
      const mirror=mirrors[record.stage];
      if(!mirror || !inReach(mirror))return false;
      activate(mirror);return true;
    },
    update(dt,camera) {
      scenic.update(dt);
      if(preview && h.enabled()){preview=false;h.place(956,floorY(956));}
      const visible=available();
      layer.visible(visible && record.stage>0);
      for(let i=0;i<buttons.length;i++){
        buttons[i].hidden=!visible || i!==record.stage;
        if(!buttons[i].hidden && camera)placeHitTarget(buttons[i],mirrors[i],camera);
      }
      const mirror=mirrors[record.stage];
      if(visible && mirror && inReach(mirror)){
        h.highlight(masks[record.stage]);h.prompt('E',{x:mirror.center[0],y:mirror.y});
      }
      if(!visible)return;
      const oldFirst=first,oldSecond=second,oldBridge=bridge;
      if(record.stage>0)first=Math.min(1,first+dt/.65);
      if(record.stage>1){second=Math.min(1,second+dt/.55);if(second>=.55)bridge=Math.min(1,bridge+dt/.85);}
      dirty=dirty || first!==oldFirst || second!==oldSecond || bridge!==oldBridge;
      drawTime+=dt;
      if(dirty && drawTime>=1/30){draw();drawTime=0;}
      if(successPending && bridge>=1){successPending=false;successSound();}
    },
    reset() {
      scenic.reset();
      record=run.reset();first=0;second=0;bridge=0;drawTime=0;
      layer.ctx.clearRect(0,0,bounds.width,bounds.height);layer.dirty();
      dirty=true;successPending=false;layer.visible(false);for(const button of buttons)button.hidden=true;
    },
    dispose() {
      scenic.dispose();
      disposed=true;layer.visible(false);for(const button of buttons)button.remove();
      if(audio)void audio.close().catch(()=>{});
    },
  };
}
