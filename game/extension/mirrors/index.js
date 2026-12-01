import {keyBob, paintKeyMask, paintKey, drawRay, makeBurst, paintBurst} from './paint.js';

// Geometry is in the native level-3 painting, not browser or camera pixels.
const mirror = {x:209,y:250,w:198,h:277,cx:305,travel:150};
const lamp = {x:394,y:380,w:102,h:119,pivot:[457,473],glow:[445,425]};
const lock = {x:574,y:412};
const door = {x:293,y:439,w:59,h:82};
const launcher = {x:1686, muzzleX:1738, muzzleY:425};
const sparkColors = ['#ffd78a','#ff9d92','#c7b2ff','#9fe6d9'];
const initialAngle = -.80;
const targetAngle = Math.atan2(lock.y-lamp.glow[1],lock.x-lamp.glow[0]);
const limit = (value,min,max)=>Math.max(min,Math.min(max,value));
const labels = {
  mirror:'按住 E + A/D 推拉镜子 · Hold E + A/D to move the mirror',
  door:'E 轻推小门 · Open the little door',
  lamp:'E 调整探照灯 · Aim the spotlight',
  key:'E 取下金钥匙 · Take the golden key',
  rocket:'E 点烟花 · Light a firework',
};

// The launcher is part of the panorama. Trace its painted muzzle, barrel and plinth.
const launcherMask = {
  id:'park-firework',x:1640,y:407,width:112,height:119,
  paint(c) {
    c.save(); c.translate(-1640,-407);
    c.beginPath(); c.moveTo(1727,413);
    c.quadraticCurveTo(1728,403,1739,418); c.quadraticCurveTo(1756,443,1744,440);
    c.lineTo(1707,470); c.quadraticCurveTo(1715,480,1701,487);
    c.lineTo(1706,509); c.lineTo(1710,510); c.lineTo(1710,521);
    c.lineTo(1656,521); c.lineTo(1656,512); c.lineTo(1662,511);
    c.lineTo(1664,505); c.lineTo(1670,505); c.lineTo(1671,492);
    c.quadraticCurveTo(1659,489,1655,477); c.quadraticCurveTo(1647,477,1645,487);
    c.lineTo(1644,482); c.quadraticCurveTo(1647,477,1653,476);
    c.quadraticCurveTo(1646,467,1657,459); c.lineTo(1659,462);
    c.lineTo(1690,440); c.quadraticCurveTo(1691,431,1695,439);
    c.closePath(); c.fill(); c.restore();
  }
};

function image(name) {
  const img = new Image();
  img.src = new URL('./'+name+'.webp',import.meta.url).href;
  return img;
}

// The first few pixels follow the painted barrel. The head then bends slightly
// upward, leaving a short trail along its actual flight path.
function rocketPoint(flight, elapsed) {
  const t = limit(elapsed / flight.duration, 0, 1);
  const dx = flight.reach * t * (1.25 - .25 * t);
  return {x:launcher.muzzleX + dx, y:launcher.muzzleY - .66 * dx - 20 * t * t};
}

function paintRocket(c, flight) {
  const head = rocketPoint(flight, flight.elapsed);
  const tail = rocketPoint(flight, flight.elapsed - .15);
  c.save();
  c.globalCompositeOperation = 'lighter';
  if (flight.elapsed > 0) {
    const trail = c.createLinearGradient(tail.x,tail.y,head.x,head.y);
    trail.addColorStop(0,'transparent');
    trail.addColorStop(.64,flight.color);
    trail.addColorStop(1,'#fff3bb');
    c.strokeStyle = trail;
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(tail.x,tail.y); c.lineTo(head.x,head.y); c.stroke();
    for (let i=1;i<=3;i++) {
      if (flight.elapsed < .05*i) continue;
      const ember = rocketPoint(flight, flight.elapsed - .05*i);
      c.fillStyle = flight.color;
      c.globalAlpha = .8 - i*.16;
      c.beginPath(); c.arc(ember.x,ember.y+i*i*.38,1.3-i*.17,0,Math.PI*2); c.fill();
    }
  }
  c.globalAlpha = .25;
  c.fillStyle = flight.color;
  c.beginPath(); c.arc(head.x,head.y,6,0,Math.PI*2); c.fill();
  c.globalAlpha = 1;
  c.fillStyle = '#fff6d7';
  c.beginPath(); c.arc(head.x,head.y,2.4,0,Math.PI*2); c.fill();
  c.restore();
}

export function createMirrors(h) {
  const art = Object.fromEntries(['mirror','mirror-back','door','lamp','lamp-back','echo','echo-back'].map(name=>[name,image(name)]));
  const mirrorLayer=h.layer({x:mirror.x-mirror.travel-3,y:mirror.y,width:mirror.w+mirror.travel+4,height:406});
  const beam=h.layer({x:380,y:265,width:290,height:257});
  const pyros=h.layer({x:1090,y:14,width:950,height:445,z:.17,effect:true});
  const layers=[mirrorLayer,beam,pyros];
  let dx,held,lastPlayerX,aiming,angle,time,charge,keyReady,collected,opened,doorAnimation;
  let shots,shotClock,flights,bursts,needsMirror,needsBeam,beamClock,pyroClock,everActive;
  const reset=()=>{
    dx=0;held=false;lastPlayerX=null;aiming=false;angle=initialAngle;
    charge=0;keyReady=false;collected=false;opened=false;doorAnimation=0;
    shots=0;time=0;shotClock=5;flights=[];bursts=[];needsMirror=true;needsBeam=true;beamClock=0;pyroClock=0;everActive=false;
    for(const l of layers)l.visible(false);
    h.holdMovement(false);
  };
  reset();
  for(const img of Object.values(art))img.addEventListener('load',()=>{needsMirror=true;needsBeam=true;});
  const ready=img=>img.complete&&img.naturalWidth>0;
  const targets = {
    mirror:{id:'park-mirror',x:mirror.x,y:mirror.y,width:mirror.w,height:mirror.h,
      paint(c){c.drawImage(art.mirror,0,0);}},
    door:{id:'park-door',x:door.x,y:door.y,width:door.w,height:door.h,
      paint(c){c.drawImage(art.door,0,0,targets.door.version,door.h);}},
    lamp:{id:'park-spotlight',x:367,y:365,width:189,height:143,
      paint(c){
        c.save(); c.translate(lamp.pivot[0]-targets.lamp.x,lamp.pivot[1]-targets.lamp.y);
        c.rotate(targets.lamp.version/40);
        c.drawImage(art.lamp,lamp.x-lamp.pivot[0],lamp.y-lamp.pivot[1]); c.restore();
      }},
    key:{id:'park-key',x:lock.x-24,y:lock.y-24,width:48,height:48,paint:paintKeyMask},
    rocket:launcherMask
  };
  function highlight(id) {
    if(art[id]&&!ready(art[id]))return;
    const target=targets[id];
    if(id==='door')target.version=Math.round(door.w*(1-doorAnimation*.79));
    if(id==='lamp')target.version=Math.round((angle-initialAngle)*.72*40);
    h.highlight(target);
  }
  function drawMirror() {
    const c=mirrorLayer.ctx,ox=mirror.x-mirror.travel-3,oy=mirror.y;
    c.clearRect(0,0,mirrorLayer.canvas.width,mirrorLayer.canvas.height);
    if(Math.abs(dx)<.5){mirrorLayer.dirty();needsMirror=false;return;}
    if(!ready(art.mirror)||!ready(art['mirror-back'])) { mirrorLayer.dirty(); return; }
    c.save();c.translate(-ox,-oy);
    c.drawImage(art['mirror-back'],mirror.x,mirror.y);
    if (ready(art.door)) {
      if (doorAnimation>0) {
        c.save();
        c.beginPath(); c.moveTo(door.x+7,door.y+door.h-3); c.lineTo(door.x+7,door.y+19);
        c.quadraticCurveTo(door.x+door.w*.5,door.y-10,door.x+door.w-7,door.y+19);
        c.lineTo(door.x+door.w-7,door.y+door.h-3); c.closePath();c.clip();
        const light=c.createLinearGradient(door.x,door.y,door.x+door.w,door.y+door.h);
        light.addColorStop(0,'#2c1837');light.addColorStop(.53,'#68405a');light.addColorStop(1,'#e99e60');
        c.fillStyle=light;c.fillRect(door.x,door.y,door.w,door.h);
        for(let i=0;i<9;i++) {
          c.fillStyle=i%3?'#c67a68':'#f2c387';
          c.beginPath();c.arc(door.x+12+(i*23)%(door.w-20),door.y+23+(i*17)%(door.h-32),i%3?.6:1.25,0,Math.PI*2);c.fill();
        }
        c.restore();
      }
      const factor=1-doorAnimation*.79;
      c.drawImage(art.door,door.x,door.y,door.w*factor,door.h);
    }
    c.drawImage(art.mirror,mirror.x+Math.round(dx),mirror.y);
    if(ready(art.echo)&&ready(art['echo-back'])){
      c.drawImage(art['echo-back'],210,532);
      c.drawImage(art.echo,210+Math.round(dx),532);
    }
    c.restore();mirrorLayer.dirty();needsMirror=false;
  }
  function drawLight() {
    const c=beam.ctx;c.clearRect(0,0,beam.canvas.width,beam.canvas.height);
    c.save();c.translate(-380,-265);
    const swing=(angle-initialAngle)*.72;
    const [px,py]=lamp.pivot;
    const [gx,gy]=lamp.glow;
    const sampleX=px+(gx-px)*Math.cos(swing)-(gy-py)*Math.sin(swing);
    const sampleY=py+(gx-px)*Math.sin(swing)+(gy-py)*Math.cos(swing);
    // Paint over the baked head only after the player touches it.
    if(angle!==initialAngle&&ready(art.lamp)&&ready(art['lamp-back'])) {
      c.drawImage(art['lamp-back'],lamp.x,lamp.y);
      c.save();c.translate(px,py); c.rotate(swing);c.drawImage(art.lamp,lamp.x-px,lamp.y-py);c.restore();
    }
    const corrected=Math.atan2(lock.y-sampleY,lock.x-sampleX);
    const aimOffset=angle-targetAngle;
    drawRay(c,[sampleX,sampleY],corrected+aimOffset,Math.hypot(lock.x-sampleX,lock.y-sampleY),aiming?1:.68);
    if(!collected&&(charge>0||keyReady)) {
      const alpha=keyReady?1:Math.min(.5,charge/1.5*.51);
      paintKey(c,lock.x,lock.y,alpha,time);
    }
    c.restore();beam.dirty();needsBeam=false;
  }
  function nearby() {
    const p=h.player();if(!p.active||Math.abs(p.feet-530)>83)return null;
    // Leave the adjacent pier's E interaction available after a water respawn.
    const targets=[['mirror',mirror.cx+dx,79],['lamp',lamp.pivot[0],62],['rocket',launcher.x,33]];
    if(dx<-93)targets.push(['door',door.x+door.w/2,52]);
    if(keyReady&&!collected)targets.push(['key',lock.x,68]);
    return targets.map(([id,x,range])=>({id,d:Math.abs(x-p.x),range})).filter(a=>a.d<=a.range).sort((a,b)=>a.d-b.d)[0];
  }
  function fire() {
    shots++;shotClock=0;
    const flight = {elapsed:0, duration:.62 + (shots%3)*.05, reach:148 + (shots%3)*12,
      color:sparkColors[(shots-1)%sparkColors.length]};
    flights.push(flight);
    const peak = rocketPoint(flight,flight.duration);
    bursts.push(makeBurst(peak.x,peak.y,52,32,flight.duration,shots*793));
    if(shots%8===0) {
      for (let i=0;i<6;i++){
        const x=[1340,1870,1190,1620,1930,1490][i],y=[125,165,90,112,86,75][i];
        bursts.push(makeBurst(x,y,[70,79,53,72,62,84][i],i===5?62:43,.16+i*.27,shots*127+i,i%2));
      }
      h.complete('park.fireworks.finale',{launches:shots});
    }
    h.complete('park.fireworks.launch',{launches:shots});
    paintSky();
    pyroClock=0;
  }
  function paintSky() {
    const c=pyros.ctx;c.clearRect(0,0,pyros.canvas.width,pyros.canvas.height);
    c.save();c.translate(-1090,-14);
    if(shotClock<.24) {
      const t=shotClock/.24, g=c.createRadialGradient(launcher.muzzleX,launcher.muzzleY,1,launcher.muzzleX,launcher.muzzleY,26);
      g.addColorStop(0,'rgba(255,247,197,.9)');g.addColorStop(.4,'rgba(255,166,86,.35)');
      g.addColorStop(1,'rgba(255,110,83,0)');
      c.save();c.globalAlpha=1-t;c.fillStyle=g;c.fillRect(launcher.muzzleX-26,launcher.muzzleY-26,52,52);c.restore();
    }
    for(const flight of flights)paintRocket(c,flight);
    for(const b of bursts)paintBurst(c,b);
    c.restore();pyros.dirty();pyros.visible(bursts.length>0);
  }
  function interact() {
    if(!h.enabled()||!h.player().active)return false;
    if(aiming){aiming=false;h.holdMovement(false);needsBeam=true;return true;}
    const item=nearby();if(!item)return false;
    if(item.id==='mirror'){
      held=true;lastPlayerX=h.player().x;
    } else if(item.id==='door') {
      opened=true;needsMirror=true;h.complete('park.mirror.secret-door');
      h.say('你推开了镜后的小门。门里透出一束暖光。','You open the door behind the glass. Warm light spills out.');
    } else if(item.id==='lamp'){
      aiming=true;h.holdMovement(true);needsBeam=true;
    } else if(item.id==='key'){
      collected=true;h.complete('park.mirror.golden-key');needsBeam=true;
      h.say('获得金钥匙。','Golden key collected.');
    } else if(item.id==='rocket')fire();
    return true;
  }
  function update(dt) {
    const p=h.player(),enabled=h.enabled();
    if(!enabled||!p.active) {
      if(aiming){aiming=false;h.holdMovement(false);}
      held=false;lastPlayerX=null;
      if(!keyReady&&charge) {charge=0;needsBeam=true;}
      return;
    }
    if(!everActive){for(const l of [mirrorLayer,beam])l.visible(true); everActive=true;}
    const input=h.input();
    time+=dt;beamClock+=dt;pyroClock+=dt;shotClock+=dt;
    if(held){
      if(!input.e||!p.grounded||Math.abs(p.x-(mirror.cx+dx))>95)held=false;
      else if(lastPlayerX!==null&&input.move){
        const previous=dx;
        dx=limit(dx+p.x-lastPlayerX,-mirror.travel,0);
        needsMirror=needsMirror||Math.abs(dx-previous)>.005;
      }
      lastPlayerX=p.x;
    }
    if(opened&&doorAnimation<1){doorAnimation=Math.min(1,doorAnimation+dt*2.1);needsMirror=true;}
    if(aiming&&input.move){
      angle=limit(angle+input.move*dt*.65,-1.12,.36);
      needsBeam=true;
    }
    if(!collected&&!keyReady){
      const aligned=Math.abs(angle-targetAngle)<=.075;
      const previous=charge;
      charge=aligned?Math.min(1.5,charge+dt):0;
      if(charge>=1.5){keyReady=true;h.say('镜中有什么闪了一下。','Something glints in the mirror.');}
      if(previous!==charge)needsBeam=true;
    }
    targets.mirror.x=mirror.x+Math.round(dx);
    targets.key.y=lock.y+keyBob(time)-24;
    if(needsMirror)drawMirror();
    if((needsBeam||(keyReady&&!collected))&&beamClock>=1/30){drawLight();beamClock=0;}
    if(bursts.length) {
      for(const flight of flights)flight.elapsed+=dt;
      flights=flights.filter(flight=>flight.elapsed<flight.duration);
      for(const b of bursts)b.t+=dt;
      bursts=bursts.filter(b=>b.t<=1.22);
      if(pyroClock>=1/30||!bursts.length){paintSky();pyroClock=0;}
    }
    if(aiming){
      highlight('lamp');
      h.prompt('A / D 转动灯光 · Aim　 E 松手 · Release',0);
    }else if(held){
      highlight('mirror');
      h.prompt('A / D 推拉　松开 E 放手 · Release E to let go',0);
    }else{
      const item=nearby();
      if(item){highlight(item.id);h.prompt(labels[item.id],item.d);}
    }
  }
  function dispose(){
    if(aiming)h.holdMovement(false);
    for(const l of layers)l.visible(false);
  }
  const sandTargets=[targets.mirror,targets.lamp,targets.rocket];
  return {interact,update,reset,dispose,get sandTargets(){
    sandTargets.length=3;
    targets.mirror.x=mirror.x+Math.round(dx);
    if(dx<-93)sandTargets.push(targets.door);
    if(keyReady&&!collected)sandTargets.push(targets.key);
    return sandTargets;
  }};
}
