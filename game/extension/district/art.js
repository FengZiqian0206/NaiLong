import levels from '../../assets/levels.json?v=20261127c' with {type:'json'};

const steel='#284455', edge='#91a39a', red='#fc644b', amber='#ffbe75', ink='#091d2a';
function path(c,points,fill,stroke) {
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke();}
}
function line(c,x,y,X,Y,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function circle(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();}
function gradient(c,x,y,w,h,stops){const g=c.createLinearGradient(x,y,x+w,y+h);for(const [a,b] of stops)g.addColorStop(a,b);return g;}
function dot(c,x,y,on){circle(c,x,y,3,ink);circle(c,x,y,1.7,on?'#b6f2c9':amber);}
function plate(c,x,y,w,h,title) {
  path(c,[[x+2,y],[x+w-3,y],[x+w,y+3],[x+w,y+h],[x,y+h],[x,y+2]],steel,ink);
  line(c,x+2,y+1,x+w-4,y+1,'#8d9690');c.fillStyle='#f7ce9a';c.textAlign='center';c.font='bold 8px monospace';c.fillText(title,x+w/2,y+h-3);
}
export function glint(c,x,y,done) {
  if(done){circle(c,x,y,6,'#153a36');line(c,x-3,y,x-1,y+2,'#9bdcb6',1.8);line(c,x-1,y+2,x+3,y-2,'#9bdcb6',1.8);return;}
  const g=c.createRadialGradient(x,y,0,x,y,10);g.addColorStop(0,'#ffd49799');g.addColorStop(1,'#ff965700');circle(c,x,y,10,g);
  path(c,[[x,y-6],[x+1.5,y-1],[x+5,y],[x+1.5,y+1.3],[x,y+5],[x-1.1,y+1.1],[x-4,y],[x-1,y-1]],'#ffe3a6');
}
export function jacket(c,x,y) {
  c.save();c.translate(x,y);
  line(c,-16,-23,16,-23,steel,4);line(c,0,-23,0,-19,edge);
  path(c,[[-9,-17],[-3,-20],[0,-16],[4,-20],[11,-17],[18,-5],[12,1],[8,-5],[9,17],[-9,17],[-8,-5],[-12,1],[-18,-4]],gradient(c,-15,-10,35,21,[[0,'#ef8666'],[.4,'#aa483f'],[.75,'#8a4541'],[1,'#482e33']]),ink);
  line(c,0,-15,0,14,'#583640',1.6);line(c,-8,1,-1,1,amber,2);line(c,2,1,9,1,amber,2);line(c,-7,8,-3,7,'#432c34');line(c,3,7,7,8,'#432c34');c.restore();
}
export function locker(c,x,y,open) {
  const fill=gradient(c,x,y,34,50,[[0,'#42606b'],[.4,'#233d4b'],[1,'#102634']]);
  path(c,[[x+2,y],[x+34,y],[x+36,y+3],[x+36,y+55],[x,y+55],[x,y+3]],fill,ink);
  line(c,x+3,y+1,x+33,y+1,'#c88a72',1.5);
  if(open){
    box(c,x+5,y+5,23,46,ink);path(c,[[x+26,y+5],[x+38,y+9],[x+38,y+49],[x+26,y+52]],steel,edge);
  }else{
    c.strokeStyle='#526b70';c.strokeRect(x+3.5,y+4,28,46);
    for(let i=0;i<3;i++) line(c,x+8,y+10+i*3,x+22,y+10+i*3,'#091f2d',1.5);
    box(c,x+25,y+27,2,8,amber);
  }
}
export function doorBadge(c,x,y,opened) {
  plate(c,x-19,y-4,38,11,opened?'LAB 01':'— —');
  if(opened){const g=c.createRadialGradient(x,y+22,1,x,y+22,39);g.addColorStop(0,'#f7bc6e66');g.addColorStop(1,'#f7bc6e00');circle(c,x,y+22,39,g);}
}
export const signOrigin = {x:507, y:403};
const signProfiles = Object.groupBy(levels.level4.platforms.filter(line => line.signPart), line => line.signPart);

function metalWedge(c, lines, img) {
  // The visible upper bevel follows the same rail and round shoulder as the collision mask.
  const [ramp, crown, end] = lines;
  const x = ramp.x1, y = ramp.y1 - ramp.halfThickness, wide = end.x2;
  const top = ramp.y2 - ramp.halfThickness, corner = end.y2 - end.halfThickness;
  const body = new Path2D();
  body.moveTo(x,y);
  body.lineTo(ramp.x2,top);
  body.bezierCurveTo(crown.x2 + 1,top - 1,wide,corner - 3,wide,corner);
  body.lineTo(wide,2*y-corner);
  body.bezierCurveTo(wide,2*y-corner+3,crown.x2+1,2*y-top+1,ramp.x2,2*y-top);
  body.closePath();

  c.save();
  c.translate(0.9,2);
  c.fillStyle='#263035';
  c.shadowColor='#05141dc9';c.shadowBlur=3;c.shadowOffsetY=1;
  c.fill(body);
  c.restore();

  const w=wide-x, h=(y-top)*2;
  c.save();
  c.clip(body);
  c.fillStyle=gradient(c,x,top,w*.25,h,[[0,'#8f9491'],[.28,'#d4cbbd'],[.58,'#8e9191'],[1,'#b8b5ae']]);
  c.fillRect(x,top-1,w+1,h+2);
  // Use the original sign's uninterrupted brushed-steel torso as the material for the new cutout.
  if(img) c.drawImage(img,112,79,45,69,x,top-1,w+1,h+2);
  c.fillStyle=gradient(c,x,top,w,h,[[0,'#b9e2ed40'],[.44,'#b6b8bc00'],[1,'#ec795642']]);
  c.fillRect(x,top-1,w+1,h+2);
  c.strokeStyle=gradient(c,x,top,w*.22,h,[[0,'#ffe4c6'],[.25,'#b7bcba'],[.57,'#5c696b'],[1,'#5e4846']]);
  c.lineWidth=2.7;c.stroke(body);
  c.restore();
}

function metalDisc(c, lines, img) {
  const left=lines[0], right=lines.at(-1);
  const r=(right.x2-left.x1)/2, x=left.x1+r, y=left.y1-left.halfThickness;
  c.save();
  c.shadowColor='#05141dcc';c.shadowBlur=2;c.shadowOffsetY=2;
  circle(c,x,y,r,'#748282');
  c.shadowBlur=0;c.shadowOffsetY=0;
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.clip();
  if(img) c.drawImage(img,106,5,59,58,x-r,y-r,2*r,2*r);
  else circle(c,x,y,r,gradient(c,x-r,y-r,2*r,2*r,[[0,'#799198'],[.45,'#d1cdc3'],[1,'#966f61']]));
  c.restore();
}

export function signBoard(c,img) {
  const w=226,h=216;
  const bg=gradient(c,0,0,w,h,[[0,'#122d39'],[.38,'#0c2432'],[.76,'#102936'],[1,'#172e37']]);
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  // Shallow seams and fine brushed marks keep the metal panel in the painted wall.
  for(let i=0;i<57;i++){const x=(i*97)%221,y=(i*71)%212;line(c,x,y,Math.min(x+3+(i%11),224),y-1,'#6a74721a');}
  line(c,1,0,1,215,'#935748',2);line(c,223,0,223,215,'#743e39',2);
  for(const x of [5,219])for(const y of [5,208])dot(c,x,y,false);
  c.save();
  c.translate(-signOrigin.x,-signOrigin.y);
  metalDisc(c,signProfiles.upperDisc,img);
  metalWedge(c,signProfiles.upperWedge,img);
  metalWedge(c,signProfiles.lowerWedge,img);
  metalDisc(c,signProfiles.lowerDisc,img);
  c.restore();
}
export function courier(c,x,y,done,showGlint=true) {
  c.save();c.translate(x,y);
  // Courier with a dispatch satchel and a tilted orange cap.
  path(c,[[-10,-27],[-14,-5],[-8,-2],[0,-18],[4,-3],[10,-2],[9,-27]],'#192e3c',ink);
  path(c,[[-10,-46],[-2,-48],[6,-44],[11,-28],[6,-22],[-9,-25],[-14,-30]],gradient(c,-12,-48,20,25,[[0,'#c2694e'],[1,'#6e4546']]),ink);
  line(c,-8,-43,7,-27,'#d39d71',3);path(c,[[2,-35],[14,-32],[13,-21],[1,-22]],'#815541',ink);
  circle(c,0,-53,6,'#c39175');path(c,[[-7,-54],[-5,-60],[4,-61],[7,-56],[12,-55],[10,-53]],'#a7473d',ink);
  line(c,-10,-4,-14,-3,edge,3);line(c,5,-4,12,-3,edge,3);
  if(showGlint)glint(c,14,-66,done);
  c.restore();
}
export const parcelColors=['#f2bb72','#83c6c2','#ef8d78'];
export function parcel(c,x,y,index) {
  const tint=parcelColors[index],w=24,h=19; x-=w/2;y-=h;
  path(c,[[x,y+4],[x+5,y],[x+w,y],[x+w+2,y+3],[x+w+2,y+h],[x,y+h]],gradient(c,x,y,w,h,[[0,'#b57e50'],[.55,'#865e47'],[1,'#4d4140']]),ink);
  path(c,[[x,y+4],[x+6,y],[x+24,y],[x+21,y+4]],'#c69662');
  line(c,x+9,y+2,x+9,y+17,tint,2);box(c,x+13,y+7,9,8,'#25373a');
  for(let i=0;i<=index;i++)line(c,x+15+i*2,y+8,x+15+i*2,y+13,tint);
}
export function rack(c,x,y,index,done) {
  const tint=parcelColors[index];
  line(c,x-18,y-31,x-18,y-1,steel,3);line(c,x+18,y-31,x+18,y-1,steel,3);line(c,x-18,y-30,x+18,y-30,'#697b7b',3);
  line(c,x-18,y-1,x+18,y-1,tint,2);box(c,x-7,y-35,14,9,ink);
  for(let i=0;i<=index;i++)line(c,x-3+i*3,y-34,x-3+i*3,y-28,tint,1.5);
  if(done)dot(c,x+13,y-33,true);
}
export function switchBox(c,x,y,current,target) {
  const locked=current===target;
  c.save();c.translate(x,y);
  box(c,-3,5,7,24,'#192c35');box(c,-2,7,2,22,'#657074');
  path(c,[[-10,28],[8,28],[11,31],[-12,31]],'#28373d',ink);
  path(c,[[-17,-15],[12,-15],[17,-10],[17,9],[14,12],[-17,12]],gradient(c,-15,-15,30,29,[[0,'#667174'],[.34,'#374b55'],[1,'#142b37']]),ink);
  line(c,-15,-13,11,-13,'#c39777',1.3);
  box(c,-14,-10,10,14,'#172b36');box(c,-13,-9,8,12,'#253d47');
  c.fillStyle='#edc99b';c.textAlign='center';c.font='bold 9px monospace';c.fillText(String(target),-9,1);
  circle(c,6,0,4,'#101e29');line(c,6,0,locked?11:4,locked?-5:-8,'#cc9b77',2.7);
  circle(c,locked?11:4,locked?-5:-8,2.1,locked?'#a5c5aa':'#f88057');
  // Hollow lamp windows show exactly how many strokes this particular jack needs.
  for(let k=0;k<target;k++){
    const u=-8+(k-(target-1)/2)*6;
    box(c,u-2.4,5,5,4,'#101e28');
    c.strokeStyle='#a98768';c.lineWidth=.65;c.strokeRect(u-2.4,5,5,4);
    if(k<current)box(c,u-1.7,5.7,3.5,2.6,locked?'#b2dbb9':'#ffbd77');
  }
  circle(c,13.5,8,1,'#8c786a');c.restore();
}
export function bridgeMounts(c,y,seated) {
  // Fixed wall shoes carry the two ends. The hydraulic cartridges remain visible when retracted.
  if(seated){
    const x=1201,step=y+50;
    path(c,[[x,step],[x+23,step],[x+23,step+4],[x+20,step+6],[x+2,step+5]],'#a45e49',ink);
    line(c,x+1,step,x+22,step,'#ffc089',1.6);
    line(c,x+4,step+5,x+17,step+13,'#795e57',2.5);
    circle(c,x+18,step+13,2.3,'#596069');
  }
  for(const [x,dir,w] of [[1231,1,13],[1454,-1,18]]){
    c.save();c.translate(x,y);c.scale(dir,1);
    path(c,[[-2,-2],[4,-3],[5,25],[-2,25],[-4,21],[-4,2]],'#243842','#122532');
    line(c,0,20,w-2,5,'#172a35',5);line(c,0,17,w-2,4,'#8d6959',2.4);
    path(c,[[0,0],[w,0],[w,5],[w-5,9],[0,9]],gradient(c,0,0,2,9,[[0,'#a66d54'],[.3,'#64524d'],[1,'#293b44']]),ink);
    line(c,0,0,w,0,'#edaa76',1.6);
    for(let u=3;u<w-3;u+=4)line(c,u,6,u+3,2,'#c6865a',1.2);
    for(const h of [3,20]){circle(c,-.5,h,1.5,'#101f29');circle(c,-.8,h-.4,.7,'#d2a080');}
    c.restore();
  }
  for(const x of [1244,1286,1350]){
    path(c,[[x-7,y+8],[x+5,y+8],[x+6,y+13],[x+1,y+17],[x-6,y+16]],'#293e48','#162835');
    circle(c,x-1,y+12,3.0,'#8b6958');circle(c,x-1,y+12,1.5,'#293d47');
  }
  const last=1439;
  line(c,last,y-1,last,y-13,'#1b2e38',3);
  const bulb=seated?'#d0e4b8':'#e4a46a';
  const glow=c.createRadialGradient(last,y-14,1,last,y-14,7);
  glow.addColorStop(0,seated?'#f2d28580':'#d0764530');glow.addColorStop(1,'#ed995900');
  circle(c,last,y-14,7,glow);circle(c,last,y-14,3.2,'#403d3a');circle(c,last,y-14,1.9,bulb);
}
export function bridge(c,x,y,width,seated) {
  if(width<.5)return;
  c.save();c.translate(x,y);
  // Clip the moving tip instead of stretching its steel sections as the span extends.
  c.beginPath();c.rect(0,-17,width,35);c.clip();
  const shadow='#172b37',iron='#86594f',light='#cf9270';
  const end=Math.ceil(width/18)*18;
  for(let u=0;u<end;u+=18){
    line(c,u+1,-14,u+1,0,shadow,3);line(c,u+1,-13,u+1,0,'#947465',1.1);
    line(c,u+1,-8,u+18,-8,'#805852',1.25);
    line(c,u+1,-14,u+19,-14,'#25343a',2.8);line(c,u+1,-14.6,u+19,-14.6,'#b77a62',1);
    path(c,[[u,3],[u+18,3],[u+18,5],[u+9,13],[u+7,13],[u,6]],shadow);
    line(c,u+1,5,u+8,12,iron,2.4);line(c,u+8,12,u+17,5,'#9a7968',2.4);
    line(c,u+8,11,u+17,4.3,light,.7);line(c,u,12,u+18,12,shadow,2.8);
    line(c,u,11.3,u+18,11.3,'#956452',1);
  }
  box(c,0,0,width,5.5,gradient(c,0,0,0,6,[[0,'#b0795e'],[.35,'#876153'],[.65,'#44515a'],[1,shadow]]));
  box(c,0,-.5,width,1.65,seated?'#f4ba84':'#d09b79');
  for(let u=4;u<width-2;u+=11){line(c,u,.5,u+1.5,2,'#735148',.7);circle(c,u,4, .65,'#cab395');}
  // The copper splice plate and its pair of pins outline each real deck joint.
  box(c,0,1,4,6.2,'#553f3c');box(c,.5,1.3,3,4.9,'#a97056');
  circle(c,2,2.5,.65,'#e1b888');circle(c,2,5,.65,'#d5a87f');
  if(seated){
    // A warm inspection lamp sits behind each locked splice, inset below the walking surface.
    const lampX=width/2;
    path(c,[[lampX-5,3],[lampX+5,3],[lampX+4,8],[lampX-3,8]],'#182933',iron);
    const glow=c.createRadialGradient(lampX,6,0,lampX,6,7);
    glow.addColorStop(0,'#ff9e5185');glow.addColorStop(1,'#ff934700');circle(c,lampX,6,7,glow);
    box(c,lampX-2.6,4.9,5,1.8,'#ffd7a0');
  }
  if(!seated)box(c,Math.max(0,width-2),0,2,5,'#de895f');
  c.restore();
}
export function drum(c,x,y,active) {
  const g=gradient(c,x-16,y-24,30,24,[[0,'#354957'],[.25,'#a76b56'],[.65,'#642f39'],[1,'#1a3442']]);
  path(c,[[x-17,y-23],[x+17,y-23],[x+14,y-3],[x-13,y-3]],g,ink);
  for(let i=-12;i<=12;i+=8){line(c,x+i,y-20,x+i+3,y-5,'#d39b77',1);}
  c.fillStyle=active?'#ffd38a':'#d3ae8d';c.beginPath();c.ellipse(x,y-23,17,5,0,0,Math.PI*2);c.fill();c.strokeStyle='#624656';c.stroke();
  line(c,x-14,y-4,x+14,y-4,'#a36457',2);line(c,x-12,y-3,x-15,y+1,steel,2);line(c,x+12,y-3,x+15,y+1,steel,2);
}
export function flag(c,x,y,best) {
  line(c,x,y,x,y-42,'#7f9090',3);box(c,x-8,y-2,17,3,ink);box(c,x+1,y-42,24,15,red);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)if((i+j)%2===0)box(c,x+1+i*6,y-42+j*5,6,5,'#e7d5b4');
  if(best)plate(c,x+4,y-23,27,12,best);
}
export function note(c,x,y,phase,hit) {
  const a=hit?'#abe3ba':'#ffce8e',yy=y-42-Math.sin(phase*Math.PI*2)*3;
  const g=c.createRadialGradient(x,yy,1,x,yy,18);g.addColorStop(0,hit?'#adf8c160':'#ffc48b66');g.addColorStop(1,'#ffb66e00');circle(c,x,yy,18,g);
  c.fillStyle=a;c.beginPath();c.ellipse(x-2,yy+3,4.4,3,-.4,0,7);c.fill();line(c,x+2,yy+3,x+2,yy-9,a,2);
  path(c,[[x+2,yy-9],[x+10,yy-5],[x+9,yy-2],[x+3,yy-5]],a);
  line(c,x-11,y-1,x+11,y-1,a,2);path(c,[[x-3,y-12],[x+3,y-12],[x,y-8]],a);
}
export function inventorRoom(c) {
  const x=261,y=552,w=77,h=67;
  box(c,x,y,w,h,gradient(c,x,y,w,h,[[0,'#264351'],[.55,'#273d43'],[1,'#75524a']]));
  box(c,x+2,y+2,8,h-2,'#132b38');box(c,x+w-7,y+4,5,h-4,'#152f3d');
  const gold='#d9a267';line(c,x+12,y+39,x+68,y+39,'#a97859',4);
  box(c,x+17,y+42,3,20,steel);box(c,x+62,y+42,4,20,steel);
  box(c,x+38,y+11,16,1,gold);line(c,x+50,y+12,x+50,y+32,gold);
  box(c,x+42,y+33,16,2,gold);c.fillStyle='#b9b5a0';c.beginPath();c.ellipse(x+49,y+28,4,2.5,0,0,Math.PI);c.fill();
  for(const [dx,dy,r] of [[23,33,4],[30,29,3]]){c.strokeStyle=gold;c.lineWidth=1.3;c.beginPath();c.arc(x+dx,y+dy,r,0,7);c.stroke();for(let k=0;k<6;k++){const a=k*Math.PI/3;line(c,x+dx+Math.cos(a)*r,y+dy+Math.sin(a)*r,x+dx+Math.cos(a)*(r+2),y+dy+Math.sin(a)*(r+2),gold,1.5);}}
  line(c,x+15,y+5,x+62,y+5,'#ffcf99',2);box(c,x,y+h-3,w,3,'#925846');
}
export function showKit(c) {
  c.save();c.scale(2,2);
  const tint='#e1b887';c.shadowColor='#050f1c';c.shadowBlur=1.5;
  // Three distinct silhouettes: a handled toolbag, a clipped badge and a jacket.
  path(c,[[10,18],[17,15],[39,15],[43,18],[42,34],[10,34]],tint);
  c.strokeStyle=tint;c.lineWidth=2;c.strokeRect(20,11,12,5);line(c,10,21,43,21,'#5c5654');box(c,24,20,5,5,'#53616a');
  path(c,[[63,13],[81,13],[81,34],[62,34]],tint);line(c,71,7,71,15,tint,3);circle(c,72,21,2.2,'#50606a');path(c,[[67,29],[68,25],[72,24],[75,25],[77,29]],'#50606a');
  path(c,[[108,11],[116,7],[121,11],[125,7],[133,11],[141,22],[136,26],[131,20],[132,34],[109,34],[110,20],[104,26],[99,22]],tint);line(c,121,12,121,33,'#6c6863');line(c,109,20,131,20,'#6c6863');
  c.restore();
}
export function kitRack(c,x,y,full) {
  line(c,x-22,y-51,x+22,y-51,'#9a8175',2);line(c,x-21,y-51,x-21,y-2,'#526978',2);line(c,x+21,y-51,x+21,y-2,'#526978',2);
  line(c,x-24,y-2,x+24,y-2,'#6b6867',3);
  path(c,[[x-18,y-46],[x+18,y-46],[x+18,y-13],[x-18,y-13]],gradient(c,x,y-45,25,29,[[0,'#31414b'],[1,'#18303d']]),'#52616a');
  if(full){c.save();c.translate(x-18,y-35);c.scale(.12,.18);showKit(c);c.restore();glint(c,x+16,y-47,false);}
  else {line(c,x-10,y-32,x+10,y-32,'#506372');}
  plate(c,x-11,y-13,22,9,'KIT');
}
