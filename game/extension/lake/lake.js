import {LEFT,RIGHT,SHORE_Y,DECK_Y,WATER_Y,BOAT_WIDTH,START_X,END_X,createFerry} from './ferry.js';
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
  const patchX=LEFT-46, patchWidth=RIGHT-LEFT+87;
  const patch = h.layer({x:patchX,y:0,width:patchWidth,height:724,z:0.016,background:true});
  const boatLeft=-92,boatTop=WATER_Y-115;
  const overlay = h.layer({x:START_X+boatLeft,y:boatTop,width:201,height:136,z:0.058,movable:true});
  const water = h.layer({x:LEFT,y:WATER_Y,width:RIGHT-LEFT+32,height:25,z:0.052,movable:true,effect:true});
  const splash = h.layer({x:LEFT,y:WATER_Y-16,width:52,height:24,z:0.06,effect:true});
  splash.visible(false);
  const ctx = overlay.ctx;
  const ferry=createFerry(h.block,h.movePlayer);
  let clock = 0, grip = false, active = false, recallTarget=null;
  let phase = 'idle', phaseEnd = 0, catchTime = -10, splashTime = -10;
  let splashX = 0, nextDraw = 0, showSplash = false, hasFish = false;
  let boatWasAnimated = false;
  let ownsFreeze = false, disposed = false, artReady = false;
  function paintBanks(){
    if (disposed) return;
    const c=patch.ctx;
    c.clearRect(0,0,patchWidth,724);
    if(bank.naturalWidth){
      c.drawImage(bank,0,0,66,360,0,325,66,360);
      c.drawImage(bank,66,0,241,360,66,325,patchWidth-136,360);
      c.drawImage(bank,307,0,70,360,patchWidth-70,325,70,360);
    }
    if(panorama.naturalWidth){
      const margin=58, width=patchWidth-2*margin;
      const strip=document.createElement('canvas');strip.width=width;strip.height=724;
      const brush=strip.getContext('2d');
      const lip=Math.round(panorama.height*.79);
      brush.drawImage(panorama,0,0,panorama.width,lip,0,0,width,WATER_Y);
      brush.drawImage(panorama,0,lip,panorama.width,panorama.height-lip,0,WATER_Y,width,724-WATER_Y);
      const edge=brush.createLinearGradient(0,0,width,0);
      edge.addColorStop(0,'transparent');edge.addColorStop(.12,'black');
      edge.addColorStop(.88,'black');edge.addColorStop(1,'transparent');
      brush.globalCompositeOperation='destination-in';brush.fillStyle=edge;brush.fillRect(0,0,width,724);
      const vertical=brush.createLinearGradient(0,0,0,724);
      vertical.addColorStop(0,'transparent');vertical.addColorStop(.07,'black');
      vertical.addColorStop(.92,'black');vertical.addColorStop(1,'transparent');
      brush.fillStyle=vertical;brush.fillRect(0,0,width,724);
      c.drawImage(strip,margin,0);
    }
    patch.dirty();
  }
  const bank=imageFile('./shore.webp',paintBanks);
  const panorama=imageFile('./river.webp',paintBanks);
  const skiff = imageFile('./skiff.webp',()=>{artReady = true;});
  const carp = imageFile('./carp.webp',()=>{artReady = true;});

  const hullTarget={id:'park-skiff',x:0,y:0,width:BOAT_WIDTH,height:25,
    paint(c){c.drawImage(skiff,0,0,BOAT_WIDTH,25);}};
  const rodTarget={id:'park-rod',x:0,y:0,width:74,height:103,
    paint(c){
      // Origin is 30 pixels to starboard of the boat centre, 65 above the gunwale.
      c.lineCap='round';
      rodPath(c,-30,65,10);
      c.lineWidth=4; c.stroke();
      c.beginPath(); c.moveTo(57,10);
      const cast=rodTarget.version!=='idle';
      const fy=cast ? WATER_Y+Number(rodTarget.version)-DECK_Y+73 : 30;
      const fx=cast ? 50 : 65;
      c.quadraticCurveTo(60,(10+fy)/2,fx,fy);
      c.lineWidth=1; c.stroke();
      c.beginPath(); c.ellipse(fx,fy,2.4,3.4,0,0,Math.PI*2); c.fill();
    }};
  function dockTarget(id,x){
    return {id,x,y:481,width:20,height:65,paint(c){
      c.beginPath(); c.moveTo(1,1.5); c.lineTo(18,0); c.lineTo(19,62);
      c.lineTo(1,64); c.closePath(); c.fill();
    }};
  }
  const westPost=dockTarget('park-dock-west',patchX+38);
  const eastPost=dockTarget('park-dock-east',patchX+patchWidth-70+18);

  const boatBob=()=>0.7*Math.sin(clock*2.3);
  const boatY=()=>DECK_Y-8+boatBob();
  const floatDip=()=>phase==='bite'?3+Math.sin(clock*15)*4:Math.sin(clock*2.2)*.9;
  function highlightHull() {
    if(!skiff.naturalWidth)return;
    hullTarget.x=ferry.x-BOAT_WIDTH/2;hullTarget.y=boatY();
    h.highlight(hullTarget);
  }
  function highlightRod() {
    rodTarget.x=ferry.x+30;rodTarget.y=boatY()-65;
    rodTarget.version=phase==='idle'?'idle':Math.round(floatDip()/2)*2;
    h.highlight(rodTarget);
  }

  function freeze(enabled) {
    if (enabled === ownsFreeze) return;
    ownsFreeze = enabled;
    h.holdMovement(enabled);
  }
  function release() {
    grip = false;
    phase = 'idle';
    freeze(false);
  }
  function station(p) {
    const boat=ferry.x, dx = p.x - boat;
    const standing = Math.abs(dx) <= BOAT_WIDTH / 2 + 4
      && p.feet >= DECK_Y - 7 && p.feet <= DECK_Y + 10 && p.grounded;
    const near = Math.abs(dx) < BOAT_WIDTH / 2 + 23
      && Math.abs(p.feet - SHORE_Y) < 24 && p.grounded;
    const offshore = boat - START_X > 18 && END_X - boat > 18;
    return {standing,near,rod:standing && dx > 19,offshore};
  }
  function dock(p){
    if(!p.grounded||Math.abs(p.feet-SHORE_Y)>22)return null;
    if(p.x>=LEFT-26&&p.x<=LEFT+20)return START_X;
    if(p.x>=RIGHT-20&&p.x<=RIGHT+26)return END_X;
    return null;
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
    if (!s.near) {
      const landing=dock(p);
      if(landing===null)return false;
      recallTarget=landing;
      return true;
    }
    recallTarget=null;
    if (s.rod && s.offshore && !h.input().move) {
      cast();
      return true;
    }
    grip = true;
    freeze(true);
    // At the landing, stepping aboard allows a player on either bank to
    // launch without leaving their character behind on solid ground.
    if (!s.standing) h.place(clamp(p.x,ferry.x-56,ferry.x+56),DECK_Y-1);
    return true;
  }
  function stroke(ctx,points,color,width) {
    ctx.beginPath();
    ctx.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function ellipse(ctx,x,y,rx,ry,strokeColor) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  function rodPath(c,boat,y,tipY) {
    c.beginPath();
    c.moveTo(boat+38,y+11);
    c.quadraticCurveTo(boat+66,y-61,boat+87,tipY);
  }
  function renderBoat() {
    // The texture follows the ferry on the ring; all painting is boat-local.
    const boat=0;
    ctx.clearRect(0,0,overlay.canvas.width,overlay.canvas.height);
    ctx.save();
    ctx.translate(-boatLeft,-boatTop);
    ctx.lineCap = 'round';
    const y = DECK_Y-8;
    const rodX = boat + 38;
    const tipX = boat + 87;
    const castOut = phase !== 'idle';
    const tipY = y - 55 + (castOut ? Math.sin(clock * 1.4) : 0);
    const dipping = phase === 'bite';
    const floatX = castOut ? boat + 80 + Math.sin(clock*2) : tipX + 8;
    const floatY = castOut ? WATER_Y + floatDip() - boatBob() : y - 35;
    if (skiff.complete && skiff.naturalWidth) {
      ctx.save();
      ctx.translate(boat,WATER_Y+3);
      ctx.scale(1,-0.6);
      ctx.globalAlpha = 0.19;
      ctx.drawImage(skiff,-BOAT_WIDTH/2,0,BOAT_WIDTH,25);
      ctx.restore();
    }
    rodPath(ctx,boat,y,tipY);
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
      ellipse(ctx,floatX,floatY+2,3+t*13,1+t*2,'rgba(255,213,148,'+(1-t)+')');
    }
    if (skiff.complete && skiff.naturalWidth) ctx.drawImage(skiff,boat-BOAT_WIDTH/2,y,BOAT_WIDTH,25);
    stroke(ctx,[rodX-4,y+9,rodX+1,y+10,rodX+4,y+5],'#563540',2.5);
    const ct = clock-catchTime;
    if (ct >=0 && ct<2.35 && carp.complete && carp.naturalWidth) {
      ctx.save();
      const t = Math.min(ct/0.72,1);
      ctx.translate(boat+78-139*t, WATER_Y-86*t-32*Math.sin(t*Math.PI));
      ctx.rotate(-0.15+Math.cos(ct*7)*0.12);
      ctx.globalAlpha = Math.min(1,(2.35-ct)/0.5);
      ctx.drawImage(carp,-27,-12,54,24); ctx.restore();
    }
    ctx.restore(); overlay.dirty(); artReady=false;
  }
  function paintRipples() {
    const c=water.ctx;
    c.clearRect(0,0,water.canvas.width,water.canvas.height);
    c.lineCap='round';
    for(let i=0;i<20;i++){
      const x=15+(i*83%(RIGHT-LEFT-50));
      const y=3+(i%3)*8+Math.sin(i*1.7)*2;
      stroke(c,[x,y,x+8+i,y-.8,x+16+i*2,y+.5],i%2?'#d7909944':'#f6b78564',1);
    }
    water.dirty();
  }
  function renderSplash() {
    const t=clock-splashTime;
    if(t<0||t>=.65){
      if(showSplash){splash.visible(false);showSplash=false;}
      return;
    }
    const c=splash.ctx;
    splash.moveTo(splashX-26,WATER_Y-16);
    splash.visible(true);showSplash=true;
    c.clearRect(0,0,52,24);
    c.globalAlpha=1-t/.65;c.lineCap='round';
    ellipse(c,26,16,4+t*29,1+t*6,'#eac2b0');
    for(let i=0;i<5;i++){
      const x=26+(i-2)*t*17;
      const y=16-Math.sin(t*Math.PI/.65)*(7+4*(i%2));
      stroke(c,[x,y,x+.7,y-2],'#ffd6ae',1.6);
    }
    splash.dirty();
  }
  function update(dt) {
    const p = h.player(), input = h.input();
    if (!p.active) {
      if (active) release();
      active = false;
      return;
    }
    active = true; clock += dt;
    if(recallTarget!==null && (p.groundId==='custom:lake-skiff'||ferry.returnTo(recallTarget,dt)))recallTarget=null;
    const s = station(p);
    if (grip) {
      if (!input.e || !s.near) release();
      else {
        ferry.row(input.move,dt);
        highlightHull();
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
      if(phase!=='idle')highlightRod();
      if (phase === 'waiting') h.prompt('留意浮漂…  /  Watch the float…');
      if (phase === 'bite') h.prompt('浮漂下沉！E 收线  /  Bite! E to reel in');
    } else if (!grip && s.near) {
      if (s.rod && s.offshore && !input.move) {
        highlightRod();
        h.prompt('E 抛竿  /  Cast a line');
      } else {
        highlightHull();
        if (s.rod && !s.offshore) h.prompt('按住 E + A / D 划离岸再抛竿  /  Row offshore to fish');
        else h.prompt('按住 E + A / D 划船  /  Hold E + A / D to row');
      }
    } else if (!grip && dock(p)!==null) {
      h.highlight(dock(p)===START_X?westPost:eastPost);
      h.prompt(recallTarget===null?'E 唤回渡船  /  Call the ferry':'渡船正驶向码头  /  Ferry approaching');
    }
    if (p.x > LEFT && p.x < RIGHT && p.feet >= WATER_Y-1 && !s.standing) {
      release();
      splashTime = clock; splashX = p.x;
      h.place(p.x-LEFT <= RIGHT-p.x ? LEFT-25 : RIGHT+25,SHORE_Y-1);
      message('落水了，已回到岸边。','Back on the nearest bank.');
    }
    // Outside this room the static image can stay loaded without animation.
    if (p.x >= LEFT-540 && p.x <= RIGHT+540) {
      overlay.moveTo(ferry.x+boatLeft,boatTop+boatBob());
      water.moveTo(LEFT+4.5*Math.sin(clock*.48),WATER_Y+.75*Math.sin(clock*1.3));
      const movingArt=phase!=='idle'||clock-catchTime<2.35;
      if(artReady||movingArt!==boatWasAnimated||clock>=nextDraw){
        if(artReady||movingArt||boatWasAnimated)renderBoat();
        if(showSplash||clock-splashTime<.65)renderSplash();
        boatWasAnimated=movingArt;
        nextDraw=clock+1/22;
      }
    } else if(showSplash){
      splash.visible(false);showSplash=false;
    }
  }
  function reset() {
    release();
    recallTarget=null;ferry.reset();
    clock=0; catchTime=-10; splashTime=-10; nextDraw=0; hasFish=false; boatWasAnimated=false;
    overlay.moveTo(ferry.x+boatLeft,boatTop);
    water.moveTo(LEFT,WATER_Y);
    renderBoat();renderSplash();
  }
  function dispose() {
    disposed=true; release(); h.unblock('lake-skiff');
    h.unblock('lake-left-pier'); h.unblock('lake-right-pier');
    for(const layer of [patch,overlay,water,splash])layer.visible(false);
  }
  h.block('lake-left-pier',LEFT-5,SHORE_Y,28,14);
  h.block('lake-right-pier',RIGHT-24,SHORE_Y,29,14);
  renderBoat();paintRipples();
  // The hull already emits through its walkable deck collider.
  const rodFoot={id:rodTarget.id,x:0,y:0,width:10,height:5};
  const sandTargets=[rodFoot,westPost,eastPost];
  return {interact,update,reset,dispose,get sandTargets(){
    // The much larger interaction mask also contains the line and bobber.
    rodFoot.x=ferry.x+34;rodFoot.y=boatY()+5;
    return sandTargets;
  }};
}
