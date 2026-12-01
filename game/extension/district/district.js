import * as art from './art.js?v=20261202-scene-prop-release';
import {districtDialog} from './dialog.js';
import {createStreetVolley} from './volley.js?v=20261202-scene-prop-release';
import {score as drumScore, syncDrumSurfaces} from './resonance.js?v=20261202-scene-prop-release';
import {gear,freightSpans,deliveries,volleyPaddle} from './placements.js';

const raised=[
  ['office-a',58,401,78],['office-b',255,401,196],['office-c',224,501,184],['office-d',432,543,51],['office-e',122,570,74],
  ['assembly-a',868,566,59],['assembly-b',937,533,50],['assembly-c',1002,548,78],['assembly-d',1092,532,48],['assembly-e',1164,578,50],['assembly-f',1259,532,46],
];
const bridgeY=475;
const no=['先不了','Maybe later'];
const ok=['知道了','Got it'];
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
function fresh() {
  return {collected:new Set(),doorSeen:false,key:false,doorOpen:false,delivery:false,delivered:[false,false,false],parcelOffsets:[0,0,0],pushing:null,switches:[0,0,0],bridgeWidths:[0,0,0],bridgeDone:false,song:null};
}

export function createDistrict(h) {
  const document=h.root.ownerDocument;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./district.css?v=20261202-scene-prop-release',import.meta.url);document.head.append(css);
  let s=fresh(),modalClose=null,prevGround='',toneContext=null,dead=false;
  const blocks=new Set();
  function block(id,x,y,w,height=3){const name='wd-'+id;h.block(name,x,y,w,height);blocks.add(name);}
  function removeBlock(id){const name='wd-'+id;if(blocks.delete(name))h.unblock(name);}
  function addPlatformColliders(){for(const [id,x,y,w] of raised)block(id,x,y,w);}
  function createLayer(x,y,width,height,effect=false) {
    const l=h.layer({x,y,width,height,effect});
    return (paint)=>{const c=l.ctx;c.clearRect(0,0,width,height);c.save();c.translate(-x,-y);paint(c);c.restore();l.dirty();};
  }
  const sign=createLayer(art.signOrigin.x,art.signOrigin.y,226,218);
  const bridgeLayer=createLayer(1190,455,286,91);
  const notes=createLayer(1700,372,451,217,true);
  const restingBall=h.layer({x:1634,y:437,width:12,height:12,movable:true});
  restingBall.visible(false);
  const ballImage=new Image();
  ballImage.onload=()=>{
    if(dead)return;
    restingBall.ctx.drawImage(ballImage,0,0,12,12);
    restingBall.dirty();
  };
  ballImage.src=new URL('./volley-ball.webp',import.meta.url).href;
  let silverImage=null;
  function drawBridge() {
    const seated=s.bridgeDone&&freightSpans.every((span,i)=>s.bridgeWidths[i]===span.width);
    bridgeLayer(c=>{
      art.bridgeMounts(c,bridgeY,seated);
      freightSpans.forEach((span,i)=>{
        art.bridge(c,span.x,bridgeY,s.bridgeWidths[i],seated);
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
    drawNotes();
  }
  function stopSong(completed) {
    if(!s.song)return;
    const score=s.song.score;s.song=null;drawNotes();
    if(completed){
      if(score>=6){h.complete('district-resonance',{score,total:8});h.say(`共鸣点亮了整条街！ ${score} / 8`,`The street sings back! ${score} / 8`);}
      else h.say(`奏响了 ${score} / 8 个音，随时可以再试。`,`You played ${score} / 8 notes. Try again at the drum.`);
    }
  }
  const volley = createStreetVolley(h,result=>{
    h.complete('district-volley',result);
    syncIdleCourt();
  },syncIdleCourt);
  let boardX,boardY,boardWidth,boardHeight;
  function syncIdleCourt(){
    if(dead)return;
    const board=h.object(volleyPaddle.id);
    if(!board || board.visible===false || volley.active){
      if(boardX!==undefined){
        restingBall.visible(false);
        removeBlock('volley-paddle');
        boardX=undefined;
      }
      return;
    }
    if(board.x===boardX && board.y===boardY && board.width===boardWidth && board.height===boardHeight)return;
    boardX=board.x;boardY=board.y;boardWidth=board.width;boardHeight=board.height;
    const scaleX=board.width/volleyPaddle.width,scaleY=board.height/volleyPaddle.height;
    restingBall.moveTo(board.cx+2.5-6,board.y-143);
    restingBall.visible(true);
    block('volley-paddle',board.x+2*scaleX,board.y+2*scaleY,board.width-4*scaleX,Math.max(2,5*scaleY));
  }

  // A single native prop owns the artwork, editor placement, E/X prompt and action.
  for (const [i, item] of gear.entries()) {
    h.bind(item.id, { interact() {
      if (s.collected.has(i)) return;
      s.collected.add(i);
      chime([261.63,329.63,392][i]);
      if (s.collected.size === gear.length) {
        h.complete('district-work-kit', {items:gear.length});
        speak('整套装备齐了。在办公区装备架按 E 试穿天花板重力套装。', 'The set is complete. Press E at the office gear rack to try the ceiling-gravity suit.', [ok], art.showKit);
      } else h.say(`收好${item.nameZh} · ${s.collected.size}/3`, `Collected ${item.name} · ${s.collected.size}/3`);
    }});
  }
  h.bind('district-gear-rack', {
    state: () => ({ variant: s.collected.size===gear.length ? 'full' : '' }),
    interact: () => h.ceiling?.()
  });
  h.bind('district-workshop', {
    state: () => ({ variant: s.doorOpen?'open':'', blocked: s.doorSeen && !s.key }),
    interact() {
      if (s.doorOpen) {
        speak('手绘齿轮图旁，迷你升降梯还在转。', 'A tiny lift hums beside the inventor’s hand-drawn gears.');
      } else if (!s.key) {
        s.doorSeen = true;
        speak('这间工作室没有编号。门上画着一把钥匙，旁边的小箭头指向金属标志右边的储物柜。', 'An unnumbered door. A pencilled key points to a locker just beyond the metal figures.');
      } else {
        s.doorOpen = true;
        h.complete('district-unnumbered-studio');
        speak('钥匙转过一圈，迷你升降梯举起一只茶杯。', 'The key turns. A miniature lift raises a teacup, and the workshop sign flickers on.');
      }
    }
  });
  h.bind('district-locker', {
    state: () => ({ blocked: !s.doorSeen, variant: s.key?'open':'' }),
    interact() {
      if (s.key) { h.say('柜子空了。', 'The locker is empty.'); return; }
      s.key = true;
      h.say('找到铜钥匙！回到没有编号的工作室。', 'A brass key! Return to the unnumbered workshop.');
    }
  });
  h.bind('district-courier', { interact() {
    if (!s.delivery) {
      speak('三个包裹错过了班车。能把它们推到墙上同号的收件牌下面吗？', 'Three parcels missed the dispatch. Can you push each under the matching number on the wall?', [
        ['我来帮忙', 'I’ll help', () => {
          s.delivery = true;
          h.say('在包裹旁按 E，用 A/D 推动，再按 E 松开。', 'Press E by a parcel, push with A/D, then E to release.');
        }], no]);
    } else if (s.delivered.every(Boolean)) speak('末班车赶得上了。谢谢你！', 'I can still make the last dispatch. Thank you!');
    else h.say(`已送达 ${s.delivered.filter(Boolean).length}/3。把包裹推到同号收件牌下。 `, `Delivered ${s.delivered.filter(Boolean).length}/3. Match each parcel with its sign.`);
  }});
  deliveries.forEach((item,i) => {
    h.bind(item.box, {
      state: () => ({ visible: s.delivery, enabled: !s.delivered[i], control: s.pushing?.i===i, dx: s.parcelOffsets[i] }),
      interact() {
        const p=h.player(), box=h.object(item.box);
        if(box && p.grounded)s.pushing={i,offset:box.cx-p.x};
      }
    });
    h.bind(item.bay, {state: () => ({visible: s.delivery, variant: s.delivered[i]?'done':''})});
  });
  freightSpans.forEach((span,i) => h.bind(span.id, {
    state: () => ({variant: s.switches[i] ? String(s.switches[i]) : ''}),
    interact: () => bridgeSwitch(i)
  }));
  h.bind(volleyPaddle.id, { state:()=>({visible:!volley.active}), interact() {
    speak('参加街边弹珠吗？按 A/D 或 ←/→ 移动下方球拍。20 秒内得分多者获胜，Esc 可退出。', 'Play street pinball? Use A/D or ←/→ to guard the lower rail. Most goals in 20 seconds wins. Esc to leave.', [
      ['参加', 'Play', () => {
        const board=h.object(volleyPaddle.id);
        if(board && board.visible!==false){
          volley.start({x:board.cx,y:board.y+board.height*2/volleyPaddle.height});
          syncIdleCourt();
        }
      }], no]);
  }});
  h.bind('district-drum', {
    state: () => ({ variant: s.song?'active':'' }),
    interact() {
      if(s.song){stopSong(false);return;}
      speak('跟着音符跳上发光的踏板。所有鼓面都能从下方跳穿。二十秒内接住八个音中的六个。', 'Follow each note onto its glowing pad. You can jump through every drum surface from below. Catch six of eight notes in 20 seconds.', [['敲第一拍','Strike the drum',startSong],no]);
    }
  });
  function release(){s.pushing=null;}
  function interact(){
    if(!h.player().active || modalClose)return false;
    if(volley.active)return true;
    if(s.pushing){release();return true;}
    return false;
  }
  function moveParcel(p){
    const {i,offset}=s.pushing, item=deliveries[i];
    const box=h.object(item.box),bay=h.object(item.bay);
    if(!box || box.visible===false || !p.grounded || Math.abs(p.feet-box.y-box.height)>36 || Math.abs(box.cx-p.x)>76){
      release();return;
    }
    const x=clamp(p.x+offset,box.width/2,2172-box.width/2);
    s.parcelOffsets[i]+=x-box.cx;
    if(!bay || bay.visible===false || Math.abs(x-bay.cx)>7 || Math.abs(box.y+box.height-bay.y-bay.height-28)>30)return;
    s.parcelOffsets[i]+=bay.cx-x;
    s.delivered[i]=true;release();
    if(s.delivered.every(Boolean)){
      h.complete('district-courier',{delivered:3});
      h.say('三个包裹全部归位，快递员赶上了末班车。','All three parcels made it. The courier catches the last dispatch.');
    }else h.say(`已归位 · ${s.delivered.filter(Boolean).length}/3`,`Delivered · ${s.delivered.filter(Boolean).length}/3`);
  }
  function update(dt){
    if(dead)return;
    const p=h.player();
    syncIdleCourt();
    if(!p.active){
      if(s.song)stopSong(false);
      if(volley.active)volley.stop();
      release();prevGround='';return;
    }
    syncDrumSurfaces(p.feet,blocks,block,removeBlock,h.object('district-drum'));
    if(modalClose)return;
    if(volley.active){volley.update(dt);return;}
    advanceBridge(dt);
    if(s.pushing)moveParcel(p);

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
      }
    }
    prevGround=p.grounded?p.groundId:'';
  }
  function reset(){
    if(modalClose)modalClose();
    if(volley.active)volley.stop();
    s=fresh();prevGround='';addPlatformColliders();syncIdleCourt();drawBridge();drawNotes();
  }
  function dispose(){
    dead=true;if(modalClose)modalClose();volley.dispose();image.onload=null;ballImage.onload=null;
    blocks.forEach(id=>h.unblock(id));toneContext?.close().catch(()=>{});css.remove();
  }
  reset();return {update,interact,reset,dispose};
}
