const LEFT = 1746, RIGHT = 2036;
const SHORE_Y = 532, DECK_Y = 528, WATER_Y = 547;
const BOAT_WIDTH = 148;
const START_X = LEFT + BOAT_WIDTH / 2 - 4;
const END_X = RIGHT - BOAT_WIDTH / 2 + 4;
const BOAT_ID = 'lake-skiff';
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));

function imageFile(name,ready) {
  const image = new Image();
  image.onload = ready;
  image.src = new URL(name,import.meta.url).href;
  return image;
}

export function createLake(h) {
  // Keep the static replacement in its own texture so the small animation
  // layer can redraw without reuploading the shoreline painting each frame.
  const patch = h.layer({x:1700,y:325,width:377,height:360,z:0.016});
  const overlay = h.layer({x:1707,y:394,width:370,height:223,z:0.058});
  const ctx = overlay.ctx;
  let boat = START_X, clock = 0, grip = false, active = false;
  let phase = 'idle', phaseEnd = 0, catchTime = -10, splashTime = -10;
  let splashX = 0, nextDraw = 0, hasFish = false, lastBlockX = NaN;
  let ownsFreeze = false, disposed = false, artReady = false;
  const bank = imageFile('./shore.webp',()=>{
    if (disposed) return;
    patch.ctx.clearRect(0,0,377,360);
    patch.ctx.drawImage(bank,0,0,377,360);
    patch.dirty();
  });
  const skiff = imageFile('./skiff.webp',()=>{artReady = true;});
  const carp = imageFile('./carp.webp',()=>{artReady = true;});

  function freeze(enabled) {
    if (enabled === ownsFreeze) return;
    ownsFreeze = enabled;
    h.holdMovement(enabled);
  }
  function positionBoat() {
    if (boat === lastBlockX) return;
    h.block(BOAT_ID,boat - BOAT_WIDTH / 2 + 3,DECK_Y,BOAT_WIDTH - 6,13);
    lastBlockX = boat;
  }
  function release() {
    grip = false;
    phase = 'idle';
    freeze(false);
  }
  function station(p) {
    const dx = p.x - boat;
    const standing = Math.abs(dx) <= BOAT_WIDTH / 2 + 4
      && p.feet >= DECK_Y - 7 && p.feet <= DECK_Y + 10 && p.grounded;
    const near = Math.abs(dx) < BOAT_WIDTH / 2 + 23
      && Math.abs(p.feet - SHORE_Y) < 24 && p.grounded;
    const offshore = boat - START_X > 18 && END_X - boat > 18;
    return {standing,near,rod:standing && dx > 19,offshore};
  }
  function message(zh,en) { h.say(zh,en); }
  function cast() {
    phase = 'waiting';
    phaseEnd = clock + 1.8 + Math.random() * 1.8;
    freeze(true);
  }
  function interact() {
    const p = h.player();
    if (!p.active) return false;
    if (phase === 'waiting') {
      release();
      message('收早了，鱼还没咬钩。','Too soon. Wait for the float to dip.');
      return true;
    }
    if (phase === 'bite') {
      catchTime = clock;
      release();
      if (!hasFish) {
        hasFish = true;
        h.complete('lake-fish',{species:'lantern-carp'});
      }
      message('钓到了灯鳞鲤！','You caught a lantern carp!');
      return true;
    }
    const s = station(p);
    if (!s.near) return false;
    if (s.rod && s.offshore && !h.input().move) {
      cast();
      return true;
    }
    grip = true;
    freeze(true);
    // At the landing, stepping aboard allows a player on either bank to
    // launch without leaving their character behind on solid ground.
    if (!s.standing) h.place(clamp(p.x,boat-56,boat+56),DECK_Y-1);
    return true;
  }
  function stroke(points,color,width) {
    ctx.beginPath();
    ctx.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function ellipse(x,y,rx,ry,strokeColor) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  function render() {
    // Draw in level coordinates to register the boat's rail with its collider.
    ctx.clearRect(0,0,370,223);
    ctx.save();
    ctx.translate(-1707,-394);
    ctx.lineCap = 'round';
    const bob = 0.7*Math.sin(clock*2.3);
    const y = DECK_Y - 8 + bob;
    const rodX = boat + 38;
    const tipX = boat + 87;
    const tipY = y - 55 + Math.sin(clock * 1.4);
    const castOut = phase !== 'idle';
    const dipping = phase === 'bite';
    const floatX = castOut ? boat + 80 + Math.sin(clock*2) : tipX + 8;
    const floatY = castOut ? WATER_Y + (dipping ? 3 + Math.sin(clock*15)*4 : Math.sin(clock*2.2)*0.9) : y - 35;
    if (skiff.complete && skiff.naturalWidth) {
      ctx.save();
      ctx.translate(boat,WATER_Y+3);
      ctx.scale(1,-0.6);
      ctx.globalAlpha = 0.19;
      ctx.drawImage(skiff,-BOAT_WIDTH/2,0,BOAT_WIDTH,25);
      ctx.restore();
    }
    for (let i=0;i<6;i++) {
      const rx = LEFT + 15 + ((clock*(2.2+i*0.2)+i*46)%252);
      const ry = WATER_Y+3+(i%3)*8+Math.sin(clock+i*1.7)*2;
      stroke([rx,ry,rx+8+i,ry-.8,rx+16+i*2,ry+0.5],i%2?'#d7909944':'#f6b78564',1);
    }
    ctx.beginPath();
    ctx.moveTo(rodX,y+11);
    ctx.quadraticCurveTo(boat+66,y-61,tipX,tipY);
    ctx.strokeStyle = '#302035'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#d69d69'; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tipX,tipY);
    ctx.quadraticCurveTo(tipX+3,(tipY+floatY)*0.5,floatX,floatY);
    ctx.lineWidth = 0.95; ctx.strokeStyle = '#e8caafc5'; ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(floatX,floatY,2.4,3.4,0,0,Math.PI*2);
    ctx.fillStyle = dipping ? '#ffe897' : '#f38864'; ctx.fill();
    if (dipping) {
      const t = (clock*2.6)%1;
      ellipse(floatX,floatY+2,3+t*13,1+t*2,'rgba(255,213,148,'+(1-t)+')');
    }
    if (skiff.complete && skiff.naturalWidth) ctx.drawImage(skiff,boat-BOAT_WIDTH/2,y,BOAT_WIDTH,25);
    stroke([rodX-4,y+9,rodX+1,y+10,rodX+4,y+5],'#563540',2.5);
    const ct = clock-catchTime;
    if (ct >=0 && ct<2.35 && carp.complete && carp.naturalWidth) {
      ctx.save();
      const t = Math.min(ct/0.72,1);
      ctx.translate(boat+78-139*t, WATER_Y-86*t-32*Math.sin(t*Math.PI));
      ctx.rotate(-0.15+Math.cos(ct*7)*0.12);
      ctx.globalAlpha = Math.min(1,(2.35-ct)/0.5);
      ctx.drawImage(carp,-27,-12,54,24); ctx.restore();
    }
    const st = clock-splashTime;
    if (st>=0 && st<0.65) {
      ctx.globalAlpha = 1-st/0.65;
      ellipse(splashX,WATER_Y,4+st*29,1+st*6,'#eac2b0');
      for (let i=0;i<5;i++) {
        const sx=(i-2)*st*17+splashX;
        const sy=WATER_Y-Math.sin(st*Math.PI/0.65)*(7+4*(i%2));
        stroke([sx,sy,sx+0.7,sy-2],'#ffd6ae',1.6);
      }
    }
    ctx.restore(); overlay.dirty(); artReady=false;
  }
  function update(dt) {
    const p = h.player(), input = h.input();
    if (!p.active) {
      if (active) release();
      active = false;
      return;
    }
    active = true; clock += dt;
    const s = station(p);
    if (grip) {
      if (!input.e || !s.near) release();
      else {
        const prev = boat;
        boat = clamp(boat + input.move*93*dt,START_X,END_X);
        if (boat !== prev) {
          positionBoat();
          h.movePlayer(boat-prev);
        }
        h.prompt('A / D 划船 · 松开 E 自由走动  /  Row · Release E to walk');
      }
    }
    if (phase !== 'idle') {
      if (!s.standing || !s.offshore) release();
      else if (phase === 'waiting' && clock>=phaseEnd) {
        phase = 'bite'; phaseEnd=clock+1.25;
      } else if (phase === 'bite' && clock>=phaseEnd) {
        release(); message('鱼溜走了。','The fish slipped away.');
      }
      if (phase === 'waiting') h.prompt('留意浮漂…  /  Watch the float…');
      if (phase === 'bite') h.prompt('浮漂下沉！E 收线  /  Bite! E to reel in');
    } else if (!grip && s.near) {
      if (s.rod && s.offshore) h.prompt('E 抛竿  /  Cast a line');
      else if (s.rod) h.prompt('按住 E + A / D 划离岸再抛竿  /  Row offshore to fish');
      else h.prompt('按住 E + A / D 划船  /  Hold E + A / D to row');
    }
    if (p.x > LEFT && p.x < RIGHT && p.feet >= WATER_Y-1 && !s.standing) {
      release();
      splashTime = clock; splashX = p.x;
      h.place(p.x-LEFT <= RIGHT-p.x ? LEFT-25 : RIGHT+25,SHORE_Y-1);
      message('落水了，已回到岸边。','Back on the nearest bank.');
    }
    // Outside this room the static image can stay loaded without animation.
    if (p.x >= LEFT-540 && p.x <= RIGHT+540 && (clock >= nextDraw || artReady)) {
      render(); nextDraw=clock+1/22;
    }
  }
  function reset() {
    release();
    boat=START_X; lastBlockX=NaN;
    clock=0; catchTime=-10; splashTime=-10; nextDraw=0; hasFish=false;
    positionBoat(); render();
  }
  function dispose() {
    disposed=true; release(); h.unblock(BOAT_ID);
    h.unblock('lake-left-pier'); h.unblock('lake-right-pier');
    patch.visible(false); overlay.visible(false);
  }
  h.block('lake-left-pier',LEFT-5,SHORE_Y,28,14);
  h.block('lake-right-pier',RIGHT-24,SHORE_Y,29,14);
  positionBoat(); render();
  return {interact,update,reset,dispose};
}
