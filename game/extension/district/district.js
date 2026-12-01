import * as art from './art.js';
import {districtDialog} from './dialog.js';
import {openVolley} from './volley.js';
import {score as drumScore, syncDrumSurfaces} from './resonance.js';
import {createDistrictFocus} from './focus.js';

const floor=621.5;
const gear=[
  {x:151,y:554,name:'工具包',en:'toolbag'},
  {x:376,y:476,name:'工牌',en:'ID badge'},
  {x:85,y:589,name:'工作外套',en:'work coat'},
];
const raised=[
  ['office-a',58,401,78],['office-b',255,401,196],['office-c',224,501,184],['office-d',432,543,51],['office-e',122,570,74],
  ['assembly-a',868,566,59],['assembly-b',937,533,50],['assembly-c',1002,548,78],['assembly-d',1092,532,48],['assembly-e',1164,578,50],['assembly-f',1259,532,46],
  ['street-a',1590,585,92],
];
const crates=[888,1016,1135], bays=[971,1072,1172];
const freightSpans=[
  {consoleX:1258,x:1244,width:42,stops:1},
  {consoleX:1352,x:1286,width:64,stops:2},
  {consoleX:1451,x:1350,width:86,stops:3},
];
const bridgeY=475;
const no=['先不了','Maybe later'];
const ok=['知道了','Got it'];
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
function fresh() {
  return {collected:new Set(),doorSeen:false,key:false,doorOpen:false,delivery:false,delivered:[false,false,false],crates:[...crates],pushing:null,switches:[0,0,0],bridgeWidths:[0,0,0],bridgeDone:false,volleyBest:null,song:null};
}

export function createDistrict(h) {
  const document=h.root.ownerDocument;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./district.css',import.meta.url);document.head.append(css);
  let s=fresh(),modalClose=null,prevGround='',toneContext=null,dead=false;
  const focus=createDistrictFocus(gear,floor,crates,freightSpans);
  const blocks=new Set();
  function block(id,x,y,w,height=3){const name='wd-'+id;h.block(name,x,y,w,height);blocks.add(name);}
  function removeBlock(id){const name='wd-'+id;if(blocks.delete(name))h.unblock(name);}
  function addPlatformColliders(){for(const [id,x,y,w] of raised)block(id,x,y,w);}
  function createLayer(x,y,width,height,effect=false) {
    const l=h.layer({x,y,width,height,effect});
    return (paint)=>{const c=l.ctx;c.clearRect(0,0,width,height);c.save();c.translate(-x,-y);paint(c);c.restore();l.dirty();};
  }
  const office=createLayer(53,398,351,222), sign=createLayer(art.signOrigin.x,art.signOrigin.y,226,218), storage=createLayer(730,554,115,69);
  const wardrobe=createLayer(390,557,60,65);
  const officeWall=new Image();
  officeWall.onload=()=>{if(!dead)drawOffice();};
  officeWall.src=new URL('./office-wall.png',import.meta.url).href;
  const bridgeLayer=createLayer(1190,455,286,168);
  const delivery=createLayer(848,545,370,78), street=createLayer(1540,548,446,75), notes=createLayer(1700,372,451,217,true);
  let silverImage=null;
  function drawOffice(){
    wardrobe(c=>art.kitRack(c,420,floor,s.collected.size===3));
    office(c=>{
      if(officeWall.naturalWidth)c.drawImage(officeWall,122,400);
      if(!s.collected.has(2))art.jacket(c,gear[2].x,gear[2].y);
      gear.forEach(({x,y},i)=>art.glint(c,x+14,y-21,s.collected.has(i)));
      if(s.doorOpen)art.inventorRoom(c);art.doorBadge(c,300,549,s.doorOpen);
    });
    storage(c=>{art.locker(c,780,565,s.key);if(s.doorSeen&&!s.key)art.glint(c,807,560,false);});
  }
  function drawDelivery(){
    const courierX=s.delivered.every(Boolean)?1188:1051;
    focus.courier.x=courierX-18;
    s.crates.forEach((x,i)=>{focus.parcels[i].x=x-14;});
    delivery(c=>{
      art.courier(c,courierX,floor,s.delivered.every(Boolean));
      if(s.delivery){bays.forEach((x,i)=>art.rack(c,x,floor,i,s.delivered[i]));s.crates.forEach((x,i)=>art.parcel(c,x,floor,i));}
    });
  }
  function drawBridge() {
    const seated=s.bridgeDone&&freightSpans.every((span,i)=>s.bridgeWidths[i]===span.width);
    bridgeLayer(c=>{
      art.bridgeMounts(c,bridgeY,seated);
      freightSpans.forEach((span,i)=>{
        art.bridge(c,span.x,bridgeY,s.bridgeWidths[i],seated);
        art.switchBox(c,span.consoleX,590,s.switches[i],span.stops);
      });
    });
    // Sills and shoes share the exact top edge of the moving deck.
    block('bridge-left-sill',1231,bridgeY,13,5);
    block('bridge-right-sill',1436,bridgeY,18,5);
    if(seated)block('bridge-entry-step',1201,525,23,4);
    else removeBlock('bridge-entry-step');
    freightSpans.forEach((span,i)=>{
      const width=s.bridgeWidths[i];
      if(width>0)block('bridge-'+i,span.x,bridgeY,width,5);
      else removeBlock('bridge-'+i);
    });
  }
  function advanceBridge(dt){
    let moved=false;
    freightSpans.forEach((span,i)=>{
      const goal=span.width*s.switches[i]/span.stops;
      if(s.bridgeWidths[i]===goal)return;
      s.bridgeWidths[i]=Math.min(goal,s.bridgeWidths[i]+140*dt);
      moved=true;
    });
    if(moved)drawBridge();
  }
  function bridgeSwitch(i){
    const span=freightSpans[i],number=i+1;
    if(s.bridgeDone){
      h.say('桥已接通，从左边的橙色踏板跳上桥面。','Bridge open. Jump onto the deck from the orange step on the left.');
      return;
    }
    s.switches[i]=Math.min(span.stops,s.switches[i]+1);
    const lit=s.switches[i];
    const remaining=freightSpans.findIndex((other,k)=>s.switches[k]<other.stops);
    s.bridgeDone=remaining===-1;
    drawBridge();
    if(s.bridgeDone){
      h.complete('district-freight-bridge');
      h.say('三段桥面已锁合！从左边的橙色踏板跳上桥面。','All three spans are locked! Jump up from the orange step on the left.');
    }else if(lit===span.stops){
      const direction=remaining>i?['右','right']:['左','left'];
      h.say(`${number} 号桥段锁定。往${direction[0]}到 ${remaining+1} 号台，按 E 点满它的灯。`,
        `Span ${number} locked. Go ${direction[1]} to console ${remaining+1} and press E to fill its lights.`);
    }else{
      h.say(`${number} 号桥段伸出 ${lit}/${span.stops} 格。留在这台，再按 E 伸一格。`,
        `Span ${number}: ${lit}/${span.stops}. Press E here again to extend it one more notch.`);
    }
  }
  function drawStreet(){
    street(c=>{art.flag(c,1604,floor,s.volleyBest?`${s.volleyBest.player}:${s.volleyBest.cpu}`:'');art.drum(c,1928,floor,!!s.song);});
  }
  function drawNotes(){
    notes(c=>{
      if(!s.song)return;
      const pad=drumScore[s.song.step].pad;
      art.note(c,pad.noteX??pad.x+pad.width/2,pad.y,(s.song.time%2.5)/2.5,s.song.hit);
    });
  }
  function drawSign(){
    sign(c=>{c.save();c.translate(art.signOrigin.x,art.signOrigin.y);art.signBoard(c,silverImage);c.restore();});
  }
  drawSign();
  const image=new Image();image.onload=()=>{if(!dead){silverImage=image;drawSign();}};image.src=new URL('./silver-sign.webp',import.meta.url).href;
  function redraw(){drawOffice();drawDelivery();drawBridge();drawStreet();drawNotes();if(silverImage)drawSign();}
  function speak(zh,en,choices=[ok],drawing=null){
    h.modal(true);
    modalClose=districtDialog(h.root,zh,en,choices,()=>{modalClose=null;h.modal(false);},drawing);
  }
  function chime(frequency) {
    if(!toneContext||toneContext.state!=='running')return;
    const now=toneContext.currentTime,osc=toneContext.createOscillator(),gain=toneContext.createGain();
    osc.type='sine';osc.frequency.setValueAtTime(frequency,now);gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.10,now+.02);gain.gain.exponentialRampToValueAtTime(.001,now+.52);
    osc.connect(gain).connect(toneContext.destination);osc.start(now);osc.stop(now+.53);
  }
  function startSong(){
    if(!toneContext){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)toneContext=new Audio();}
    toneContext?.resume().then(()=>{if(s.song&&!dead)chime(drumScore[0].frequency);}).catch(()=>{});
    s.song={time:0,step:0,score:0,hit:false,paintTime:0,lastTime:performance.now()};prevGround=h.player().groundId;
    drawStreet();drawNotes();
  }
  function stopSong(completed) {
    if(!s.song)return;
    const score=s.song.score;s.song=null;drawStreet();drawNotes();
    if(completed){
      if(score>=6){h.complete('district-resonance',{score,total:8});h.say(`共鸣点亮了整条街！ ${score} / 8`,`The street sings back! ${score} / 8`);}
      else h.say(`奏响了 ${score} / 8 个音，随时可以再试。`,`You played ${score} / 8 notes. Try again at the drum.`);
    }
  }
  function volley(){
    h.modal(true);modalClose=openVolley(h.root,(result)=>{
      modalClose=null;h.modal(false);
      const diff=result.player-result.cpu;
      if(!s.volleyBest||diff>s.volleyBest.player-s.volleyBest.cpu||(diff===s.volleyBest.player-s.volleyBest.cpu&&result.player>s.volleyBest.player))s.volleyBest=result;
      h.complete('district-volley',result);drawStreet();
      speak(`${diff>0?'你赢了':diff===0?'平局':'电脑获胜'}！比分 ${result.player} 比 ${result.cpu}。本次试玩最佳 ${s.volleyBest.player} 比 ${s.volleyBest.cpu}。`,
        `${diff>0?'You won':diff===0?'A draw':'CPU wins'}! ${result.player}–${result.cpu}. Session best: ${s.volleyBest.player}–${s.volleyBest.cpu}.`);
    },()=>{modalClose=null;h.modal(false);});
  }
  // Build the interaction set once. The same nearest candidate drives E and
  // the edge light, even where two props overlap or a parcel has been moved.
  const actions=[];
  function add(mask,x,y,r,yr,run,enabled) {
    actions.push({mask,dx:x-mask.x,y,r,yr,run,enabled});
  }
  gear.forEach((item,i)=>{
    add(focus.gear[i],item.x,item.y+13,39,56,()=>{
      s.collected.add(i);drawOffice();chime([261.63,329.63,392][i]);
      if(s.collected.size===3){h.complete('district-work-kit',{items:3});speak('三件装备齐了。在办公室装备架按 E 试穿天花板重力套装。','The set is complete. Press E at the office gear rack to try the ceiling-gravity suit.',[ok],art.showKit);}
      else h.say(`收好${item.name} · ${s.collected.size}/3`,`Collected ${item.en} · ${s.collected.size}/3`);
    },()=>!s.collected.has(i));
  });
  add(focus.kit,420,floor,39,51,()=>h.ceiling?.(),()=>s.collected.size===3);
  add(focus.door,300,615,44,63,()=>{
    if(s.doorOpen){speak('手绘齿轮稿旁，那座袖珍电梯还在运转。','A tiny lift hums beside the inventor’s hand-drawn gears.');return;}
    if(!s.key){s.doorSeen=true;drawOffice();speak('这间工作室没有编号。门上画着一把钥匙，旁边的小字指向金属标志右边的储物柜。','An unnumbered door. A pencilled key points to a locker just beyond the metal figures.');return;}
    s.doorOpen=true;h.complete('district-unnumbered-studio');drawOffice();speak('钥匙转了一圈。袖珍电梯正托着一只茶杯升起，门外的发明室招牌也亮了。','The key turns. A miniature lift raises a teacup, and the workshop sign flickers on.');
  });
  add(focus.locker,797,615,43,50,()=>{
    if(!s.doorSeen){speak('柜门上刻着一把钥匙。是谁落在这里的？','A key is etched into this locker. Which door could it fit?');return;}
    if(!s.key){s.key=true;drawOffice();h.say('找到铜钥匙！回到没有编号的工作室。','A brass key! Return to the unnumbered workshop.');}
    else h.say('柜子空了。','The locker is empty.');
  });
  add(focus.courier,1051,floor,38,51,()=>{
    if(!s.delivery)speak('三件包裹掉错了位置。能把它们推到同号货架下吗？','Three parcels missed their bays. Can you push each one to the matching number?',[
      ['我来帮你','I’ll help',()=>{s.delivery=true;drawDelivery();h.say('在包裹旁按 E，A / D 推动，再按 E 松开。','Press E at a parcel, move with A/D, then E to release.');}],no]);
    else if(s.delivered.every(Boolean))speak('末班车赶得上了。谢谢！','I can still make the last dispatch. Thank you!');
    else h.say(`已送达 ${s.delivered.filter(Boolean).length}/3。按 E 抓住包裹，送到同号架。`,`Delivered ${s.delivered.filter(Boolean).length}/3. E to grab, then match the bay number.`);
  });
  crates.forEach((x,i)=>add(focus.parcels[i],x,floor,33,33,p=>{
    s.pushing={i,offset:clamp(s.crates[i]-p.x,-27,27)};
  },()=>s.delivery&&!s.delivered[i]));
  freightSpans.forEach((span,i)=>add(focus.consoles[i],span.consoleX,615,38,52,()=>bridgeSwitch(i)));
  add(focus.flag,1605,609,44,52,()=>speak('来一场街边弹球？守住左侧，二十秒内进球多的一方获胜。','A round of street volley? Guard the left goal. Most goals in 20 seconds wins.',[['开始','Play',volley],no]));
  add(focus.drum,1928,607,44,50,()=>speak('跟着音符跳上发光的踏板。两侧和高处的鼓面都能踩，也能从下方跳穿。二十秒内接住八个音中的六个。','Follow each note onto its glowing pad. You can jump through every drum surface from below. Catch six of eight notes in 20 seconds.',[['敲第一拍','Strike the drum',startSong],no]));
  function nearDrum(p){return Math.abs(p.x-1928)<=43 && Math.abs(p.feet-598)<=55;}
  function nearest(p){
    let best=null, cost=Infinity;
    for(const a of actions){
      const dx=Math.abs(p.x-(a.mask.x+a.dx)),dy=Math.abs(p.feet-a.y);
      if(dx>a.r || dy>a.yr || (a.enabled && !a.enabled()))continue;
      const distance=dx+dy*.32;
      if(distance<cost){best=a;cost=distance;}
    }
    return best;
  }
  function release(){s.pushing=null;}
  function interact(){
    const p=h.player();
    if(!p.active||modalClose)return false;
    if(s.pushing){release();return true;}
    if(s.song){if(!nearDrum(p))return false;stopSong(false);return true;}
    const candidate=nearest(p);if(!candidate)return false;candidate.run(p);return true;
  }
  function update(dt){
    if(dead)return;
    const p=h.player();
    if(!p.active){if(s.song)stopSong(false);release();prevGround='';return;}
    syncDrumSurfaces(p.feet,blocks,block,removeBlock);
    if(modalClose)return;
    advanceBridge(dt);
    if(s.pushing){
      const {i,offset}=s.pushing;
      if(!p.grounded||Math.abs(p.feet-floor)>24||Math.abs(s.crates[i]-p.x)>76){release();}
      else{
        const x=clamp(p.x+offset,855,1198);
        if(Math.abs(x-s.crates[i])>.25){s.crates[i]=x;drawDelivery();}
        if(Math.abs(x-bays[i])<7){s.crates[i]=bays[i];s.delivered[i]=true;release();drawDelivery();
          if(s.delivered.every(Boolean)){h.complete('district-courier',{delivered:3});h.say('三件包裹全部就位，快递员赶上了末班车。','All three parcels made it. The courier catches the last dispatch.');}
          else h.say(`已归位 · ${s.delivered.filter(Boolean).length}/3`,`Delivered · ${s.delivered.filter(Boolean).length}/3`);
        }
      }
    }
    const song=s.song;
    if(song){
      const now=performance.now(), elapsed=(now-song.lastTime)/1000;
      // Use real elapsed play on a low frame-rate device. Ignore time spent in a background tab.
      song.time+=Math.max(dt,elapsed<.5?elapsed:0);song.lastTime=now;
      if(song.time>=20){stopSong(true);}
      else{
        const step=Math.floor(song.time/2.5);
        if(step!==song.step){song.step=step;song.hit=false;chime(drumScore[step].frequency);}
        const ground='custom:wd-rhythm-'+drumScore[step].pad.id;
        if(!song.hit&&p.grounded&&p.groundId===ground&&prevGround!==ground){song.score++;song.hit=true;chime(659.25);}
        song.paintTime+=dt;if(song.paintTime>=.1){song.paintTime=0;drawNotes();}
        h.status(`♪ ${song.score}/8 · ${Math.ceil(20-song.time)}s`);
        if(nearDrum(p))h.highlight(focus.drum);
      }
    }else if(s.pushing)h.highlight(focus.parcels[s.pushing.i]);
    else {
      const next=nearest(p);
      if(next)h.highlight(next.mask===focus.locker && s.key ? focus.openLocker : next.mask);
    }
    prevGround=p.grounded?p.groundId:'';
  }
  function reset(){
    if(modalClose)modalClose();
    s=fresh();prevGround='';addPlatformColliders();redraw();
  }
  function dispose(){
    officeWall.onload=null;
    dead=true;if(modalClose)modalClose();image.onload=null;blocks.forEach(id=>h.unblock(id));toneContext?.close().catch(()=>{});css.remove();
  }
  const sandTargets=[];
  reset();return {update,interact,reset,dispose,get sandTargets(){
    sandTargets.length=0;
    for(const action of actions){
      if(!action.enabled || action.enabled())sandTargets.push(action.mask);
    }
    return sandTargets;
  }};
}
