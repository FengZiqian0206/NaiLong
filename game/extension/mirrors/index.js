import { keyBob, drawRay, makeBurst, paintBurst } from './paint.js?v=20261202-scene-prop-release';

// Firework paths are local to the launch layer, whose muzzle follows the prop.
const muzzle = { x:648, y:411 };
const colors = ['#ffd78a','#ff9d92','#c7b2ff','#9fe6d9'];
const initialAngle = -.80;
const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

function loadImage(name, onLoad) {
  const image = new Image();
  image.onload = onLoad;
  image.src = new URL('./' + name + '.webp', import.meta.url).href;
  return image;
}

function picture(h, name, x, y, width, height, z) {
  const layer = h.layer({x,y,width,height,z});
  const image = loadImage(name, () => {
    layer.ctx.drawImage(image,0,0,width,height);
    layer.dirty();
  });
  return layer;
}

function rocketPoint(flight, elapsed) {
  const t = clamp(elapsed / flight.duration,0,1);
  const dx = flight.reach * t * (1.25 - .25 * t);
  return {x:muzzle.x+dx, y:muzzle.y-.66*dx-20*t*t};
}

function paintRocket(c, flight) {
  const head = rocketPoint(flight,flight.elapsed), tail = rocketPoint(flight,flight.elapsed-.15);
  c.save(); c.globalCompositeOperation='lighter';
  if (flight.elapsed > 0) {
    const trail = c.createLinearGradient(tail.x,tail.y,head.x,head.y);
    trail.addColorStop(0,'transparent'); trail.addColorStop(.64,flight.color); trail.addColorStop(1,'#fff3bb');
    c.strokeStyle=trail; c.lineWidth=2.5; c.lineCap='round';
    c.beginPath(); c.moveTo(tail.x,tail.y); c.lineTo(head.x,head.y); c.stroke();
    for (let i=1;i<=3;i++) {
      if(flight.elapsed<.05*i) continue;
      const ember=rocketPoint(flight,flight.elapsed-.05*i);
      c.fillStyle=flight.color; c.globalAlpha=.8-i*.16;
      c.beginPath(); c.arc(ember.x,ember.y+i*i*.38,1.3-i*.17,0,Math.PI*2); c.fill();
    }
  }
  c.globalAlpha=.25; c.fillStyle=flight.color;
  c.beginPath(); c.arc(head.x,head.y,6,0,Math.PI*2); c.fill();
  c.globalAlpha=1; c.fillStyle='#fff6d7';
  c.beginPath(); c.arc(head.x,head.y,2.4,0,Math.PI*2); c.fill(); c.restore();
}

export function createMirrors(h) {
  // These plates repair the painting permanently. Only the editor's sprites
  // represent interactable objects, including after a placement is deleted.
  const plates = [
    picture(h,'mirror-back',209,250,198,277,.03),
    picture(h,'echo-back',210,532,198,122,.03),
    picture(h,'lamp-back',394,380,102,119,.03),
    picture(h,'gate-back',1118,326,168,193,.03),
    picture(h,'launcher-back',1640,407,112,119,.03)
  ];
  const reflection = picture(h,'echo',210,532,198,122,.04);
  const aperture=h.layer({x:293,y:439,width:59,height:82,z:.05});
  const beam=h.layer({x:380,y:265,width:360,height:240,z:.15});
  const sky=h.layer({x:1090,y:14,width:950,height:445,z:.31,effect:true});
  const keyImage=loadImage('key',()=>{ lightDirty=true; });
  const doorImage=loadImage('door',()=>{doorDirty=true;});
  let angle, aiming, charge, ready, collected, opened, clock, lightClock, lightDirty;
  let doorProgress,doorDirty,shots,shotClock,skyClock,bursts,flights;
  let previousLampX=Infinity,previousLampY=Infinity,previousKeyX=Infinity,previousKeyY=Infinity;
  let doorCenterX=322.5,doorCenterY=480;

  function stopAiming() { if (aiming) { aiming=false; h.holdMovement(false); lightDirty=true; } }
  function reset() {
    stopAiming(); angle=initialAngle; aiming=false; charge=0; ready=false; collected=false; opened=false;
    clock=0; lightClock=0; lightDirty=true; doorProgress=0; doorDirty=true;
    shots=0; shotClock=1; skyClock=0; bursts=[]; flights=[];
    aperture.visible(false); sky.visible(false); beam.visible(false); reflection.visible(false);
  }
  reset();

  function exposed() {
    const mirror=h.object('park-mirror');
    return !mirror || mirror.visible===false || doorCenterX < mirror.x || doorCenterX > mirror.x+mirror.width ||
      doorCenterY < mirror.y || doorCenterY > mirror.y+mirror.height;
  }
  h.bind('park-mirror', {});
  h.bind('park-door',{
    state:()=>({visible:!opened && exposed(),blocked:!collected}),
    interact() {
      if (!collected || opened || !exposed()) return;
      opened=true; doorDirty=true;
      h.complete('park.mirror.secret-door');
      h.say('你推开了镜后的小门。门里透出一束暖光。','You open the door behind the glass. Warm light spills out.');
    }
  });
  h.bind('park-spotlight',{
    state:()=>({turn:(angle-initialAngle)*.72,control:aiming}),
    interact() {
      if (aiming) stopAiming();
      else { aiming=true; h.holdMovement(true); lightDirty=true; }
    }
  });
  h.bind('park-key',{
    state:()=>({visible:ready&&!collected,dy:ready?keyBob(clock):0}),
    interact() {
      collected=true; lightDirty=true; h.complete('park.mirror.golden-key');
      h.say('获得金钥匙。','Golden key collected.');
    }
  });
  h.bind('park-firework',{interact:fire});

  function fire() {
    const cannon=h.object('park-firework');
    if(!cannon) return;
    sky.moveTo(cannon.x+cannon.width*98/112-muzzle.x,cannon.y+cannon.height*18/119-muzzle.y);
    shots++; shotClock=0;
    const flight={elapsed:0,duration:.62+(shots%3)*.05,reach:148+(shots%3)*12,color:colors[(shots-1)%colors.length]};
    flights.push(flight);
    const peak=rocketPoint(flight,flight.duration);
    bursts.push(makeBurst(peak.x,peak.y,52,32,flight.duration,shots*793));
    if(shots%8===0) {
      const finale=[[250,111,70],[780,151,79],[100,76,53],[530,98,72],[840,72,62],[400,61,84]];
      finale.forEach(([x,y,r],i)=>bursts.push(makeBurst(x,y,r,i===5?62:43,.16+i*.27,shots*127+i,i%2)));
      h.complete('park.fireworks.finale',{launches:shots});
    }
    h.complete('park.fireworks.launch',{launches:shots});
    paintSky(); skyClock=0;
  }
  function paintSky() {
    const c=sky.ctx;
    c.clearRect(0,0,sky.canvas.width,sky.canvas.height);
    if(shotClock<.24) {
      const {x,y}=muzzle, g=c.createRadialGradient(x,y,1,x,y,26);
      g.addColorStop(0,'rgba(255,247,197,.9)');g.addColorStop(.4,'rgba(255,166,86,.35)');g.addColorStop(1,'rgba(255,110,83,0)');
      c.save();c.globalAlpha=1-shotClock/.24;c.fillStyle=g;c.fillRect(x-26,y-26,52,52);c.restore();
    }
    flights.forEach(f=>paintRocket(c,f)); bursts.forEach(b=>paintBurst(c,b));
    sky.dirty(); sky.visible(bursts.length>0);
  }
  function paintDoor() {
    const c=aperture.ctx;
    c.clearRect(0,0,59,82);
    c.save();c.beginPath();c.moveTo(7,79);c.lineTo(7,19);
    c.quadraticCurveTo(29.5,-10,52,19);c.lineTo(52,79);c.closePath();c.clip();
    const light=c.createLinearGradient(0,0,59,82);
    light.addColorStop(0,'#2c1837');light.addColorStop(.53,'#68405a');light.addColorStop(1,'#e99e60');
    c.fillStyle=light;c.fillRect(0,0,59,82);
    for(let i=0;i<9;i++){
      c.fillStyle=i%3?'#c67a68':'#f2c387'; c.beginPath();
      c.arc(12+(i*23)%39,23+(i*17)%50,i%3?.6:1.25,0,Math.PI*2);c.fill();
    }
    c.restore();
    if(doorImage.naturalWidth)c.drawImage(doorImage,0,0,59*(1-doorProgress*.79),82);
    aperture.dirty();doorDirty=false;
  }
  function illuminate(dt,lamp,key) {
    if(!lamp || lamp.visible===false || !key){
      stopAiming(); beam.visible(false); charge=0; lightDirty=true; return;
    }
    if(aiming){
      const p=h.player();
      if(Math.abs(p.x-lamp.cx)>lamp.width*.85 || Math.abs(p.feet-lamp.y-lamp.height)>lamp.height*.85)stopAiming();
    }
    if(aiming && h.input().move){
      angle=clamp(angle+h.input().move*dt*.65,-Math.PI,Math.PI);lightDirty=true;
    }
    const swing=(angle-initialAngle)*.72;
    const ax=0, ay=-.122*lamp.height;
    const x=lamp.cx+ax*Math.cos(swing)-ay*Math.sin(swing), y=lamp.cy+ax*Math.sin(swing)+ay*Math.cos(swing);
    const kx=key.cx,ky=key.cy-(ready ? keyBob(clock):0);
    const alignment=Math.atan2(ky-y,kx-x);
    const delta=Math.atan2(Math.sin(angle-alignment),Math.cos(angle-alignment));
    const size=Math.hypot(kx-x,ky-y);
    // Match the painted beam's half-width at its far end, plus the key silhouette.
    const reach = 19 + Math.min(key.width,key.height)*.25;
    const overlap = Math.cos(delta)>0 ? clamp(1-Math.abs(Math.sin(delta))*size/reach,0,1) : 0;
    const glint = !ready && !collected ? overlap : 0;
    if(glint>0) lightDirty=true;
    const previous=charge;
    if(!ready && !collected) {
      charge=Math.abs(delta)<=.075?Math.min(1.5,charge+dt):0;
      if(charge>=1.5){ready=true;h.say('镜中有什么闪了一下。','Something glints in the mirror.');}
    }
    if(previous!==charge || Math.abs(x-previousLampX)>.03 || Math.abs(y-previousLampY)>.03 ||
      Math.abs(kx-previousKeyX)>.03 || Math.abs(ky-previousKeyY)>.03)lightDirty=true;
    if(!lightDirty || lightClock<1/30) return;
    previousLampX=x;previousLampY=y;previousKeyX=kx;previousKeyY=ky;
    const ex=x+Math.cos(angle)*size,ey=y+Math.sin(angle)*size;
    const left=Math.min(x,ex,kx)-38, top=Math.min(y,ey,ky)-38;
    const width=Math.max(x,ex,kx)-left+38,height=Math.max(y,ey,ky)-top+38;
    beam.setBounds(left,top,width,height);
    const c=beam.ctx,cw=beam.canvas.width,ch=beam.canvas.height;
    c.clearRect(0,0,cw,ch);c.save();c.scale(cw/width,ch/height);c.translate(-left,-top);
    drawRay(c,[x,y],angle,Math.max(1,size),aiming?1:.68);
    if(glint>0 && !ready && keyImage.naturalWidth) {
      c.save();
      const pulse=.5+.5*Math.cos(clock*8);
      c.globalAlpha=glint*(.43+.38*pulse);
      c.drawImage(keyImage,kx-key.width/2,ky-key.height/2,key.width,key.height);
      c.translate(kx-key.width*.09,ky-key.height*.19);
      const r=Math.min(key.width,key.height)*(.065+.05*pulse);
      c.fillStyle='#fff6cb';
      c.beginPath(); c.moveTo(0,-r); c.lineTo(r*.2,-r*.2);
      c.lineTo(r,0); c.lineTo(r*.2,r*.2); c.lineTo(0,r);
      c.lineTo(-r*.2,r*.2); c.lineTo(-r,0); c.lineTo(-r*.2,-r*.2);
      c.closePath(); c.fill(); c.restore();
    }
    if(!collected && charge>0) {
      const g=c.createRadialGradient(kx,ky,0,kx,ky,31);
      g.addColorStop(0,'#ffe9aa88'); g.addColorStop(.35,'#ffbe7a60'); g.addColorStop(1,'#ffa47600');
      c.globalAlpha=Math.min(1,charge/1.5);c.fillStyle=g;c.fillRect(kx-31,ky-31,62,62);
    }
    c.restore();beam.dirty();beam.visible(true);lightDirty=false;lightClock=0;
  }
  function update(dt) {
    if(!h.enabled()||!h.player().active){stopAiming(); if(!ready)charge=0;return;}
    clock+=dt;lightClock+=dt;skyClock+=dt;shotClock+=dt;
    const mirror=h.object('park-mirror'),door=h.object('park-door');
    if(door){doorCenterX=door.cx;doorCenterY=door.cy;}
    reflection.visible(!!mirror && mirror.visible!==false);
    if(mirror)reflection.setBounds(mirror.x+mirror.width/198,mirror.y+mirror.height*282/277,mirror.width,mirror.height*122/277);
    if (door && !collected && exposed() && h.isFocused('park-door')) {
      h.status('需要镜中的金钥匙才能开门。 / Find the golden key in the mirror to open this door.');
    }
    const doorShown=opened && door && exposed();
    aperture.visible(!!doorShown);
    if(doorShown){
      aperture.setBounds(door.x,door.y,door.width,door.height);
      if(doorProgress<1){doorProgress=Math.min(1,doorProgress+dt*2.1);doorDirty=true;}
      if(doorDirty)paintDoor();
    }
    illuminate(dt,h.object('park-spotlight'),h.object('park-key'));
    if(bursts.length){
      for(const f of flights)f.elapsed+=dt;
      flights=flights.filter(f=>f.elapsed<f.duration);
      for(const b of bursts)b.t+=dt;
      bursts=bursts.filter(b=>b.t<=1.22);
      if(skyClock>=1/30||!bursts.length){ paintSky();skyClock=0; }
    }
  }
  function dispose() {
    stopAiming();
    for(const l of [...plates,reflection,beam,sky,aperture])l.visible(false);
  }
  return {update,reset,dispose};
}
