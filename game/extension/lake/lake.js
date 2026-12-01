import { LEFT, RIGHT, SHORE_Y, DECK_Y, WATER_Y, BOAT_WIDTH, START_X } from './ferry.js';

const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

function imageFile(name,ready) {
  const image=new Image();
  image.onload=ready;
  image.src=new URL(name,import.meta.url).href;
  return image;
}

export function createLake(h) {
  const patchX=LEFT-46,patchWidth=RIGHT-LEFT+87;
  const patch=h.layer({x:patchX,y:0,width:patchWidth,height:724,z:.016,background:true});
  const water=h.layer({x:LEFT,y:WATER_Y,width:RIGHT-LEFT+32,height:25,z:.052,movable:true,effect:true});
  const splash=h.layer({x:LEFT,y:WATER_Y-16,width:52,height:24,z:.15,movable:true,effect:true});
  const reflection=h.layer({x:START_X-BOAT_WIDTH/2,y:WATER_Y-2,width:148,height:16,z:.048,movable:true});
  const tackle=h.layer({x:START_X+30,y:DECK_Y-73,width:96,height:122,z:.16,movable:true});
  const catchArt=h.layer({x:START_X,y:WATER_Y-118,width:207,height:147,z:.18,movable:true});
  const hullId='park-skiff',rodId='park-rod';
  let clock=0,phase='idle',deadline=0,catchTime=-10,splashTime=-10,splashX=0,showSplash=false;
  let recall=0,lastDraw=-1,wasCasting=false,lastDrop=NaN,disposed=false,hasFish=false;
  let westMooring,eastMooring;

  function paintBanks(){
    if (disposed) return;
    const c=patch.ctx;
    c.clearRect(0,0,patchWidth,724);
    if(bank.naturalWidth){
      c.drawImage(bank,0,0,66,360,0,325,66,360);
      c.drawImage(bank,66,0,241,360,66,325,patchWidth-136,360);
      c.drawImage(bank,307,0,70,360,patchWidth-70,325,70,360);
      // Sample the planks and water right next to each post to restore the
      // empty landing under its editable cutout.
      c.drawImage(bank,60,153,5,81,37,478,23,81);
      c.drawImage(bank,346,153,5,81,patchWidth-54,478,23,81);
      // The tip of the old painted launcher is repaired by its own backplate.
      c.clearRect(0,400,54,73);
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

  const skiff=imageFile('./skiff.webp',()=>{
    const c=reflection.ctx;
    c.save();c.translate(0,16);c.scale(1,-1);c.globalAlpha=.19;
    c.drawImage(skiff,0,0,148,16);c.restore();reflection.dirty();
  });
  const carp=imageFile('./carp.webp',()=>{lastDraw=-1;});
  function standing(p,hull) {
    if (!hull || hull.visible===false || !p.grounded) return false;
    const deck=hull.y+hull.height*8/25;
    return Math.abs(p.x-hull.cx)<=hull.width/2+4 && Math.abs(p.feet-deck)<=11;
  }
  function offshore(hull) {
    return hull && hull.cx-hull.width/2>LEFT+14 && RIGHT-hull.cx-hull.width/2>14;
  }
  function release() {
    if(phase!=='idle')h.holdMovement(false);
    phase='idle';
  }
  function fish() {
    if(phase==='bite'){
      release();catchTime=clock;
      if(!hasFish){hasFish=true;h.complete('lake-fish',{species:'lantern-carp'});}
      h.say('钓到了灯鲤！','You caught a lantern carp!');
    }else if(phase==='waiting'){
      release();h.say('收早了，鱼还没咬钩。','Too soon. Wait for the float to dip.');
    }else{
      phase='waiting';deadline=clock+1.8+Math.random()*1.8;
      h.holdMovement(true);
    }
  }
  h.bind(hullId,{
    ride(active){
      if(!active)return;
      recall=0;
      const boat=h.object(hullId),p=h.player();
      if(boat && !standing(p,boat)) {
        const inset=Math.min(12,boat.width/4);
        h.place(clamp(p.x,boat.x+inset,boat.x+boat.width-inset),boat.y+boat.height*8/25-1);
      }
    }
  });
  h.bind(rodId,{
    state() {
      const boat=h.object(hullId);
      if(!boat || boat.visible===false)return {visible:false};
      return {dx:boat.cx-START_X,dy:boat.y-(DECK_Y-8),
        blocked:!offshore(boat)||!standing(h.player(),boat)||h.isRiding(hullId)};
    },
    interact:fish
  });
  function mooring(id,direction){
    h.bind(id,{
      state(){
        const hull=h.object(hullId);
        if(!hull || hull.visible===false)return {blocked:true};
        const post=direction<0?westMooring:eastMooring;
        // The boat itself takes focus when its bow meets the landing.
        return {enabled:!post || Math.abs(hull.cx-post.cx)>hull.width/2+13};
      },
      interact(){recall=direction;}
    });
  }
  mooring('park-dock-west',-1);mooring('park-dock-east',1);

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

  function paintTackle(rod,boat) {
    if(!rod || rod.visible===false){tackle.visible(false);catchArt.visible(false);return;}
    const sx=rod.width/74,sy=rod.height/80;
    const wet=phase!=='idle';
    const dip=phase==='bite'?3+Math.sin(clock*15)*4:Math.sin(clock*2.2)*.9;
    const floatY=wet?(WATER_Y+dip-rod.y)/sy:30;
    const height=Math.max(96,floatY+12);
    tackle.setBounds(rod.x,rod.y,96*sx,height*sy); tackle.visible(true);
    const animated=wet || clock-catchTime<2.35 || showSplash;
    if (clock<lastDraw+1/22 && animated===wasCasting) return;
    if(wet||wasCasting!==animated||lastDrop!==height){
      const c=tackle.ctx;
      c.clearRect(0,0,96,122);c.save();c.scale(1,122/height);
      const fx=wet?50+Math.sin(clock*2):65;
      c.beginPath();c.moveTo(57,10);c.quadraticCurveTo(60,(10+floatY)*.5,fx,floatY);
      c.strokeStyle='#e8caafc5';c.lineWidth=.95;c.stroke();
      c.beginPath();c.ellipse(fx,floatY,2.4,3.4,0,0,Math.PI*2);
      c.fillStyle=phase==='bite'?'#ffe897':'#f38864';c.fill();
      if(phase==='bite'){const t=clock*2.6%1;ellipse(c,fx,floatY+2,3+t*13,1+t*2,'rgba(255,213,148,'+(1-t)+')');}
      c.restore();tackle.dirty();lastDrop=height;
    }
    const elapsed=clock-catchTime;
    catchArt.visible(elapsed>=0 && elapsed<2.35 && !!boat);
    if(boat && elapsed>=0 && elapsed<2.35 && carp.naturalWidth){
      catchArt.moveTo(boat.cx-89,WATER_Y-118);
      const c=catchArt.ctx,t=Math.min(elapsed/.72,1);
      c.clearRect(0,0,207,147);c.save();
      c.translate(167-139*t,118-86*t-32*Math.sin(t*Math.PI));
      c.rotate(-.15+Math.cos(elapsed*7)*.12);c.globalAlpha=Math.min(1,(2.35-elapsed)/.5);
      c.drawImage(carp,-27,-12,54,24);c.restore();catchArt.dirty();
    }
    if(showSplash||clock-splashTime<.65)renderSplash();
    wasCasting=animated; lastDraw=clock;
  }
  function update(dt) {
    const p=h.player();
    if(!p.active){release();return;}
    clock+=dt;
    let hull=h.object(hullId);
    westMooring=h.object('park-dock-west');eastMooring=h.object('park-dock-east');
    if(hull && recall) {
      const dock=recall<0?westMooring:eastMooring;
      if(!dock || standing(p,hull) || Math.abs(hull.cx-dock.cx)<=hull.width/2+8){recall=0;}
      else {
        const before=hull;
        h.moveTrack(hullId,recall,dt*1.8);hull=h.object(hullId);
        if(!hull || (Math.abs(hull.cx-before.cx)<.001 && Math.abs(hull.cy-before.cy)<.001))recall=0;
      }
    }
    if(hull && hull.visible!==false){
      h.block('lake-skiff',hull.x+3,hull.y+hull.height*8/25,Math.max(1,hull.width-6),13);
      reflection.setBounds(hull.x,hull.y+hull.height+1,hull.width,hull.height*.64);reflection.visible(true);
    }else{h.unblock('lake-skiff');reflection.visible(false);recall=0;}
    if(phase!=='idle'){
      if(!standing(p,hull)||!offshore(hull))release();
      else if(clock>=deadline){
        if(phase==='waiting'){phase='bite';deadline=clock+1.25;}
        else {release();h.say('鱼溜走了。','The fish slipped away.');}
      }
    }
    if(p.x>LEFT && p.x<RIGHT && p.feet>=WATER_Y-1 && !standing(p,hull) && !h.isRiding(hullId)){
      release();splashTime=clock;splashX=p.x;
      h.place(p.x-LEFT<=RIGHT-p.x?LEFT-25:RIGHT+25,SHORE_Y-1);
      h.say('落水了，已回到岸边。','Back on the nearest bank.');
    }
    if(p.x>=LEFT-540 && p.x<=RIGHT+540){
      water.moveTo(LEFT+4.5*Math.sin(clock*.48),WATER_Y+.75*Math.sin(clock*1.3));
      paintTackle(h.object(rodId),hull);
      if(!hull && (showSplash||clock-splashTime<.65))renderSplash();
    } else if(showSplash){splash.visible(false);showSplash=false;}
  }
  function reset(){
    release();recall=0;clock=0;catchTime=-10;splashTime=-10;showSplash=false;
    lastDraw=-1;lastDrop=NaN;wasCasting=false;hasFish=false;
    splash.visible(false);catchArt.visible(false);tackle.visible(false);reflection.visible(false);
  }
  function dispose() {
    disposed=true;release();
    for(const id of ['lake-skiff','lake-left-pier','lake-right-pier'])h.unblock(id);
    for(const layer of [patch,water,splash,reflection,tackle,catchArt])layer.visible(false);
  }
  h.block('lake-left-pier',LEFT-5,SHORE_Y,28,14);
  h.block('lake-right-pier',RIGHT-24,SHORE_Y,29,14);
  reset();paintRipples();
  return {update,reset,dispose};
}
