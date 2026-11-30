import * as art from './art.js';
import {districtDialog} from './dialog.js';
import {openVolley} from './volley.js';

const floor=621.5;
const gear=[
  {x:151,y:554,name:'工具包',en:'toolbag'},
  {x:376,y:476,name:'工牌',en:'ID badge'},
  {x:85,y:589,name:'工作外套',en:'work coat'},
];
const raised=[
  ['office-a',58,401,78],['office-b',255,401,196],['office-c',224,501,184],['office-d',432,543,51],['office-e',122,570,74],
  ['assembly-a',868,566,59],['assembly-b',937,533,50],['assembly-c',1002,548,78],['assembly-d',1092,532,48],['assembly-e',1164,578,50],['assembly-f',1259,532,46],
  ['street-a',1590,585,92],['street-b',1723,504,49],['street-c',1784,464,52],['street-d',1906,440,43],['street-e',2007,461,56],['street-f',2082,505,56],
  ['rhythm-0',1799,562,87],['rhythm-1',1909,581,42],['rhythm-2',1972,562,87],
  ['sign-plinth',510,590,212],['sign-shoulder-m',538,473,70],['sign-shoulder-f',638,473,55],['sign-head-m',557,433,29],['sign-head-f',654,433,28],
];
const crates=[888,1016,1135], bays=[971,1072,1172];
const switchX=[1258,1352,1451], bridgeX=[1244,1286,1350], lengths=[0,42,64,86];
const targets=[{x:1842,y:562},{x:1930,y:581},{x:2015,y:562}];
const melody=[0,1,2,1,0,2,1,2];
const no=['先不了','Maybe later'];
const ok=['知道了','Got it'];
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
function fresh() {
  return {collected:new Set(),doorSeen:false,key:false,doorOpen:false,delivery:false,delivered:[false,false,false],crates:[...crates],pushing:null,switches:[0,0,0],bridgeDone:false,volleyBest:null,song:null};
}

export function createDistrict(h) {
  const document=h.root.ownerDocument;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('./district.css',import.meta.url);document.head.append(css);
  let s=fresh(),modalClose=null,prevGround='',toneContext=null,dead=false;
  const blocks=new Set();
  function block(id,x,y,w,height=3){const name='wd-'+id;h.block(name,x,y,w,height);blocks.add(name);}
  function removeBlock(id){const name='wd-'+id;if(blocks.delete(name))h.unblock(name);}
  function addPlatformColliders(){for(const [id,x,y,w] of raised)block(id,x,y,w);}
  function createLayer(x,y,width,height) {
    const l=h.layer({x,y,width,height});
    return (paint)=>{const c=l.ctx;c.clearRect(0,0,width,height);c.save();c.translate(-x,-y);paint(c);c.restore();l.dirty();};
  }
  const office=createLayer(53,412,351,208), sign=createLayer(507,403,226,218), storage=createLayer(730,554,115,69);
  const wardrobe=createLayer(390,557,60,65);
  const delivery=createLayer(848,545,370,78), bridgeLayer=createLayer(1217,455,259,168), street=createLayer(1540,548,446,75), notes=createLayer(1775,489,310,98);
  let silverImage=null;
  function drawOffice(){
    wardrobe(c=>art.kitRack(c,420,floor,s.collected.size===3));
    office(c=>{
      if(!s.collected.has(2))art.jacket(c,gear[2].x,gear[2].y);
      gear.forEach(({x,y},i)=>art.glint(c,x+14,y-21,s.collected.has(i)));
      if(s.doorOpen)art.inventorRoom(c);art.doorBadge(c,300,549,s.doorOpen);
    });
    storage(c=>{art.locker(c,780,565,s.key);if(s.doorSeen&&!s.key)art.glint(c,807,560,false);});
  }
  function drawDelivery(){
    delivery(c=>{
      art.courier(c,s.delivered.every(Boolean)?1188:1051,floor,s.delivered.every(Boolean));
      if(s.delivery){bays.forEach((x,i)=>art.rack(c,x,floor,i,s.delivered[i]));s.crates.forEach((x,i)=>art.parcel(c,x,floor,i));}
    });
  }
  function drawBridge() {
    bridgeLayer(c=>{switchX.forEach((x,i)=>{
      art.switchBox(c,x,590,s.switches[i],i+1,s.bridgeDone);
      art.bridge(c,bridgeX[i],475,lengths[s.switches[i]],s.bridgeDone);
    });});
    for(let i=0;i<3;i++){
      const width=lengths[s.switches[i]];
      removeBlock('bridge-'+i);
      if(width)block('bridge-'+i,bridgeX[i],475,width,5);
    }
  }
  function drawStreet(){
    street(c=>{art.flag(c,1604,floor,s.volleyBest?`${s.volleyBest.player}:${s.volleyBest.cpu}`:'');art.drum(c,1928,floor,!!s.song);});
  }
  function drawNotes(){
    notes(c=>{if(s.song){const song=s.song,t=targets[melody[song.step]];art.note(c,t.x,t.y,(song.time%2.5)/2.5,song.hit);}});
  }
  function drawSign(){
    sign(c=>{c.save();c.translate(507,403);art.signBoard(c,silverImage);c.restore();});
  }
  const image=new Image();image.onload=()=>{if(!dead){silverImage=image;drawSign();}};image.src=new URL('./silver-sign.webp',import.meta.url).href;
  function redraw(){drawOffice();drawDelivery();drawBridge();drawStreet();drawNotes();if(silverImage)drawSign();}
  function speak(zh,en,choices=[ok],drawing=null){
    h.modal(true);
    modalClose=districtDialog(h.root,zh,en,choices,()=>{modalClose=null;h.modal(false);},drawing);
  }
  function chime(i) {
    if(!toneContext||toneContext.state!=='running')return;
    const now=toneContext.currentTime,osc=toneContext.createOscillator(),gain=toneContext.createGain();
    osc.type='sine';osc.frequency.setValueAtTime([261.63,329.63,392,523.25][i],now);gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.10,now+.02);gain.gain.exponentialRampToValueAtTime(.001,now+.52);
    osc.connect(gain).connect(toneContext.destination);osc.start(now);osc.stop(now+.53);
  }
  function startSong(){
    if(!toneContext){const Audio=window.AudioContext||window.webkitAudioContext;if(Audio)toneContext=new Audio();}
    toneContext?.resume().then(()=>{if(s.song&&!dead)chime(melody[0]);}).catch(()=>{});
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
  function options(){
    const p=h.player(),actions=[];
    function add(x,y,r,yr,label,run){
      const dx=Math.abs(p.x-x),dy=Math.abs(p.feet-y);
      if(dx<=r&&dy<=yr)actions.push({cost:dx+dy*.32,label,run});
    }
    if(s.song) {
      add(1928,598,43,55,'E · 结束演奏 / Stop tune',()=>stopSong(false));return actions;
    }
    gear.forEach((item,i)=>{
      if(!s.collected.has(i))add(item.x,item.y+13,39,56,'E · 拾取'+item.name+' / Collect '+item.en,()=>{
        s.collected.add(i);drawOffice();chime(i);
        if(s.collected.size===3){h.complete('district-work-kit',{items:3});speak('三件装备齐了。在办公室装备架按 E 试穿天花板重力套装。','The set is complete. Press E at the office gear rack to try the ceiling-gravity suit.',[ok],art.showKit);}
        else h.say(`收好${item.name} · ${s.collected.size}/3`,`Collected ${item.en} · ${s.collected.size}/3`);
      });
    });
    if(s.collected.size===3)add(420,floor,39,51,'E · 试穿重力套装 / Try ceiling suit',()=>h.ceiling?.());
    add(300,615,44,63,'E · 查看工作室 / Inspect door',()=>{
      if(s.doorOpen){speak('手绘齿轮稿旁，那座袖珍电梯还在运转。','A tiny lift hums beside the inventor’s hand-drawn gears.');return;}
      if(!s.key){s.doorSeen=true;drawOffice();speak('这间工作室没有编号。门上画着一把钥匙，旁边的小字指向金属标志右边的储物柜。','An unnumbered door. A pencilled key points to a locker just beyond the metal figures.');return;}
      s.doorOpen=true;h.complete('district-unnumbered-studio');drawOffice();speak('钥匙转了一圈。袖珍电梯正托着一只茶杯升起，门外的发明室招牌也亮了。','The key turns. A miniature lift raises a teacup, and the workshop sign flickers on.');
    });
    add(797,615,43,50,'E · 打开储物柜 / Open locker',()=>{
      if(!s.doorSeen){speak('柜门上刻着一把钥匙。是谁落在这里的？','A key is etched into this locker. Which door could it fit?');return;}
      if(!s.key){s.key=true;drawOffice();h.say('找到铜钥匙！回到没有编号的工作室。','A brass key! Return to the unnumbered workshop.');}
      else h.say('柜子空了。','The locker is empty.');
    });
    add(s.delivered.every(Boolean)?1188:1051,floor,38,51,'E · 快递员 / Courier',()=>{
      if(!s.delivery)speak('三件包裹掉错了位置。能把它们推到同号货架下吗？','Three parcels missed their bays. Can you push each one to the matching number?',[
        ['我来帮你','I’ll help',()=>{s.delivery=true;drawDelivery();h.say('在包裹旁按 E，A / D 推动，再按 E 松开。','Press E at a parcel, move with A/D, then E to release.');}],no]);
      else if(s.delivered.every(Boolean))speak('末班车赶得上了。谢谢！','I can still make the last dispatch. Thank you!');
      else h.say(`已送达 ${s.delivered.filter(Boolean).length}/3。按 E 抓住包裹，送到同号架。`,`Delivered ${s.delivered.filter(Boolean).length}/3. E to grab, then match the bay number.`);
    });
    if(s.delivery)s.crates.forEach((x,i)=>{if(!s.delivered[i])add(x,floor,33,33,'E · 推包裹 / Push parcel',()=>{s.pushing={i,offset:clamp(x-p.x,-27,27)};});});
    switchX.forEach((x,i)=>add(x,615,38,52,'E · 调节桥段 '+(i+1)+' / Bridge switch',()=>{
      if(s.bridgeDone){h.say('运输桥已接通。','The freight bridge is back in service.');return;}
      s.switches[i]=(s.switches[i]+1)%4;s.bridgeDone=s.switches.every((n,k)=>n===k+1);
      drawBridge();if(s.bridgeDone){h.complete('district-freight-bridge');h.say('三块桥板已锁合，可以走上层通道了。','All spans locked. The upper crossing is open.');}
      else h.say(`桥段 ${i+1} · ${s.switches[i]} 格。对齐开关上方的刻痕。`,`Span ${i+1} · ${s.switches[i]} bars. Match the notches above its switch.`);
    }));
    add(1605,609,44,52,'E · 街边弹球 / Street volley',()=>speak('来一场街边弹球？守住左侧，二十秒内进球多的一方获胜。','A round of street volley? Guard the left goal. Most goals in 20 seconds wins.',[['开始','Play',volley],no]));
    add(1928,607,44,50,'E · 敲响共鸣桶 / Strike drum',()=>speak('桶里飞出的音符会指向左、中、右三个踏板。二十秒内依次跳上发光踏板，接住八个音里的六个。','Notes point to the left, middle or right pad. Jump onto each glowing pad and catch six of eight notes in 20 seconds.',[['敲第一拍','Strike the drum',startSong],no]));
    return actions.sort((a,b)=>a.cost-b.cost);
  }
  function release(){s.pushing=null;}
  function interact(){
    if(!h.player().active||modalClose)return false;
    if(s.pushing){release();return true;}
    const candidate=options()[0];if(!candidate)return false;candidate.run();return true;
  }
  function update(dt){
    if(dead)return;
    const p=h.player();
    if(!p.active){if(s.song)stopSong(false);release();prevGround='';return;}
    if(modalClose)return;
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
        if(step!==song.step){song.step=step;song.hit=false;chime(melody[step]);}
        const target=melody[song.step],ground='custom:wd-rhythm-'+target;
        if(!song.hit&&p.grounded&&p.groundId===ground&&prevGround!==ground){song.score++;song.hit=true;chime(3);}
        song.paintTime+=dt;if(song.paintTime>=.1){song.paintTime=0;drawNotes();}
        const exitHint=Math.abs(p.x-1928)<42&&Math.abs(p.feet-608)<50?' · E 退出 / Stop':'';
        h.prompt(`♪ ${song.score}/8 · ${Math.ceil(20-song.time)}s${exitHint}`);
      }
    }else if(s.pushing)h.prompt('A/D · 推动 / Push    E · 松开 / Release');
    else {const next=options()[0];if(next)h.prompt(next.label);}
    prevGround=p.grounded?p.groundId:'';
  }
  function reset(){
    if(modalClose)modalClose();
    s=fresh();prevGround='';addPlatformColliders();redraw();
  }
  function dispose(){
    dead=true;if(modalClose)modalClose();image.onload=null;blocks.forEach(id=>h.unblock(id));toneContext?.close().catch(()=>{});css.remove();
  }
  reset();return {update,interact,reset,dispose};
}
