const WIDTH = 900;
const HEIGHT = 500;
const DURATION = 30;
const GOLD = '#ffc660';
const VIOLET = '#b586e2';
const POINTS = [
  [170, 375], [98, 295], [126, 175], [225, 105], [340, 125], [405, 205],
  [525, 220], [628, 123], [742, 105], [814, 173], [795, 268], [697, 313],
  [648, 396], [532, 417], [429, 351], [319, 345], [243, 392]
];

function makeTrack() {
  const points = [];
  let length = 0;
  for (let i = 0; i < POINTS.length; i++) {
    const control = [-1, 0, 1, 2].map(offset => POINTS[(i + offset + POINTS.length) % POINTS.length]);
    for (let j = 0; j < 32; j++) {
      const t = j / 32;
      const [x, y] = [0, 1].map(axis => {
        const [a, b, c, d] = control.map(p => p[axis]);
        return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
      });
      const prev = points.at(-1);
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      points.push({x, y, length});
    }
  }
  length += Math.hypot(points[0].x - points.at(-1).x, points[0].y - points.at(-1).y);
  points.push({...points[0], length});
  function at(distance) {
    const s = ((distance % length) + length) % length;
    let low = 0;
    let high = points.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (points[mid].length <= s) low = mid;
      else high = mid;
    }
    const a = points[low];
    const b = points[high];
    const f = (s - a.length) / (b.length - a.length);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    return {x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle, nx: -Math.sin(angle), ny: Math.cos(angle)};
  }
  function bend(distance) {
    const arc = at(distance + 34).angle - at(distance - 12).angle;
    return Math.atan2(Math.sin(arc), Math.cos(arc));
  }
  return {at, bend, points, length};
}

const TRACK = makeTrack();
const style = `
  :host{all:initial;position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(18,9,28,.86);font-family:"Trebuchet MS","Microsoft YaHei",Arial,sans-serif;color:#f6e8d8;isolation:isolate;overscroll-behavior:contain}
  *,*:before,*:after{box-sizing:border-box}button{font:inherit;cursor:pointer;touch-action:manipulation}
  section{width:min(94vw,980px,calc((100dvh - 173px)*1.8));min-width:min(94vw,340px);max-height:96dvh;overflow:auto;background:#24192f;border:1px solid #946c6c;border-radius:14px;box-shadow:0 16px 80px #0b0616;outline:none}
  header,.foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 18px}header{border-bottom:1px solid #6c4f68}.name{margin:0;font-size:clamp(15px,2.2vw,23px);font-weight:700;letter-spacing:.045em}.en{font-size:.6em;color:#d2b4bc;letter-spacing:.09em;margin-left:.55em;white-space:nowrap}
  .close{color:#f1dad5;background:#35293e;border:1px solid #7d617b;border-radius:25px;padding:6px 12px;line-height:1.2}.close:focus-visible,.primary:focus-visible{outline:3px solid #fff1b3;outline-offset:2px}
  .field{position:relative;background:#251c32;line-height:0;overflow:hidden}.field canvas{display:block;width:100%;aspect-ratio:1.8;height:auto;touch-action:none;user-select:none;cursor:grab}.field canvas:active{cursor:grabbing}
  .panel{position:absolute;inset:0;display:grid;place-items:center;background:rgba(22,12,31,.46);line-height:1.35}.sheet{padding:clamp(12px,3vw,30px);width:min(80%,450px);background:#2b1d37f5;border:1px solid #9f747b;border-radius:10px;box-shadow:0 4px 30px #170f20;text-align:center}.sheet h3{font-size:clamp(20px,3vw,32px);margin:0 0 .32em;color:#ffd188}.sheet p{font-size:clamp(11px,1.8vw,15px);margin:.45em 0;line-height:1.5}.sheet small{display:block;font-size:.82em;color:#ddc4d3}.primary{margin-top:.6em;border-radius:22px;border:1px solid #e3a646;background:#f5bf66;color:#342133;padding:7px 22px;font-weight:700}
  [hidden]{display:none!important}.foot{background:#251c32;flex-wrap:wrap;font-size:13px;line-height:1.4}.readout{display:flex;align-items:center;gap:14px;font-weight:bold;color:#f9ca85;font-variant-numeric:tabular-nums}.tip{color:#e6d5de}.tip small{margin-left:.5em;color:#c5abba}.gold{color:#ffcb70}.violet{color:#cba6ee}
  @media(max-width:640px),(max-height:560px){header,.foot{padding:6px 10px;gap:4px}.sheet{padding:9px;width:min(87%,410px)}.sheet h3{font-size:18px;margin:0}.sheet p{margin:.2em}.foot{font-size:11px}.readout{gap:8px}.close{font-size:11px}.primary{margin-top:.3em;padding:4px 16px}section{width:min(96vw,calc((100dvh - 95px)*1.8));min-width:min(96vw,320px)}}
  @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;

function line(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disk(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#38263e');
  sky.addColorStop(1, '#191726');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Repeating fairground lamps and pennants surround the track.
  for (let i = 0; i < 3; i++) {
    const x = 20 + i * 300;
    ctx.strokeStyle = '#856374';
    ctx.beginPath(); ctx.moveTo(x, 1); ctx.quadraticCurveTo(x + 150, 48, x + 290, 1); ctx.stroke();
    for (let j = 1; j < 15; j++) {
      const t = j / 15;
      const y = 1 + 88 * t * (1 - t);
      ctx.fillStyle = j % 3 === 0 ? '#c79760' : (j % 2 ? '#946379' : '#704a69');
      ctx.beginPath(); ctx.moveTo(x + 290 * t - 4, y); ctx.lineTo(x + 290 * t + 4, y); ctx.lineTo(x + 290 * t, y + 7); ctx.fill();
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = ((i * 137) + Math.sin(i * 2.9) * 18 + WIDTH) % WIDTH;
    const y = 43 + ((i * 67) % 420);
    disk(ctx, x, y, i % 5 === 0 ? 1.5 : .7, i % 2 ? '#694058' : '#4f394c');
  }
  const path = new Path2D();
  path.moveTo(TRACK.points[0].x, TRACK.points[0].y);
  TRACK.points.forEach(p => path.lineTo(p.x, p.y));
  path.closePath();
  ctx.lineJoin = 'round';
  for (const [width, color, dash] of [[85,'#201724',[]],[78,'#52384e',[]],[70,'#af796c',[]],[69,'#eacfa6',[10,13]],[61,'#3b3345',[]],[53,'#3d3548',[]],[1,'#907887',[9,12]]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(path);
  }
  ctx.setLineDash([]);
  for (let s = 55; s < TRACK.length; s += 86) {
    const p = TRACK.at(s);
    const x = p.x - p.nx * 42, y = p.y - p.ny * 42;
    disk(ctx, x, y, 3.4, '#654657'); disk(ctx, x, y, 1.7, '#e8ae85');
  }
  const start = TRACK.at(0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  for (let x = 0; x < 2; x++) for (let y = 0; y < 10; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#372c3c' : '#e6cfac'; ctx.fillRect(x * 6 - 5, y * 6 - 30, 6, 6);
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.fillStyle = '#a87e8b'; ctx.font = 'italic bold 17px Georgia, serif';
  ctx.fillText('Carousel Circuit', 475, 286);
  line(ctx,418,296,532,296,'#705464',1);
  ctx.font = '11px sans-serif'; ctx.fillStyle = '#c6a0a4'; ctx.fillText('旋 灯 赛 道',475,313);
  ctx.textAlign = 'left';
}

function kart(ctx, pose, color, player, boosted) {
  ctx.save(); ctx.translate(pose.x, pose.y); ctx.rotate(pose.angle);
  if (boosted) {
    ctx.fillStyle = '#ffca60'; ctx.beginPath(); ctx.moveTo(-11,-4); ctx.lineTo(-26,0); ctx.lineTo(-11,4); ctx.fill();
  }
  ctx.fillStyle = '#1c1623'; ctx.fillRect(-10,-8,6,4); ctx.fillRect(-10,4,6,4); ctx.fillRect(5,-8,6,4); ctx.fillRect(5,4,6,4);
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(-12,-5.4,24,10.8,3); ctx.fill();
  ctx.fillStyle = '#54414f'; ctx.fillRect(4,-4.5,2,9);
  disk(ctx,-2,0,4.5,'#33233a'); disk(ctx,-2,-.6,3,player?'#fff0be':'#f0d9f6');
  ctx.fillStyle='#fcdfa4'; ctx.fillRect(9,-4,2,2); ctx.fillRect(9,2,2,2);
  if (player) { ctx.strokeStyle='#fff0bb'; ctx.lineWidth=2; ctx.beginPath(); ctx.arc(-11,0,4.5,0,Math.PI*2); ctx.stroke(); }
  ctx.restore();
}

function carPose(car) {
  const p = TRACK.at(car.distance);
  return {x: p.x + p.nx * car.lane, y: p.y + p.ny * car.lane, angle: p.angle + (car.yaw || 0), nx:p.nx, ny:p.ny};
}

let currentClose;

/** Start a timed head-to-head race. Closing early never awards a completion. */
export function startRace({onExit = () => {}, onFinish = () => {}} = {}) {
  currentClose?.();
  const host = document.createElement('div');
  host.setAttribute('data-nailong-kart', '');
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>${style}</style><section role="dialog" aria-modal="true" aria-label="旋灯卡丁车 Carousel Karts" tabindex="-1">
    <header><h2 class="name">旋灯卡丁车<span class="en">CAROUSEL KARTS</span></h2><button class="close" type="button">退出 · Esc</button></header>
    <div class="field"><canvas aria-label="赛道。A 或 D 漂移，松开触发加速。Track. Hold A or D to drift, release to boost."></canvas>
    <div class="panel"><div class="sheet"><h3></h3><p class="description"></p><p class="details"></p><button class="primary" type="button"></button></div></div></div>
    <div class="foot"><div class="readout"><span class="clock">30.0 s</span><span class="rank">1 / 2</span></div><span class="tip" role="status"></span></div></section>`;
  const $ = selector => root.querySelector(selector);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const panel = $('.panel'), button = $('.primary'), tip = $('.tip');
  const previous = document.activeElement;
  (document.fullscreenElement || document.getElementById('game') || document.body).append(host);
  const abort = new AbortController();
  const {signal} = abort;
  const background = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const layer of [canvas,background]) {
    layer.width = Math.round(WIDTH * dpr);
    layer.height = Math.round(HEIGHT * dpr);
    layer.getContext('2d').setTransform(layer.width / WIDTH,0,0,layer.height / HEIGHT,0,0);
  }
  drawTrack(background.getContext('2d'));
  const racer = {distance:0, speed:110, lane:-8, yaw:0};
  const rival = {distance:0, speed:110, lane:8};
  const tracks = [];
  let phase = 'ready', remaining = DURATION, countdown = 0, raceTime = 0;
  let frame, reference = performance.now(), alive = true, position = 1;
  let grip = null, key = '', charge = 0, boost = 0, driftCount = 0, pull = 0, textState = '';
  let result;

  function close() {
    if (!alive) return;
    alive = false; abort.abort(); cancelAnimationFrame(frame); host.remove();
    if (currentClose === close) currentClose = undefined;
    if (previous?.isConnected) previous.focus?.({preventScroll:true});
    onExit();
  }
  currentClose = close;
  $('.close').addEventListener('click',close,{signal});
  function message(zh,en) {
    if (textState === zh) return;
    tip.replaceChildren(document.createTextNode(zh),Object.assign(document.createElement('small'),{textContent:en}));
    textState=zh;
  }
  function showCard(title, description, details, label) {
    $('.sheet h3').textContent = title;
    $('.description').innerHTML = description;
    $('.details').innerHTML = details;
    button.textContent = label;
    panel.hidden = false;
    button.focus({preventScroll:true});
  }
  function begin() {
    panel.hidden = true; phase='countdown'; countdown=2;
    $('section').focus({preventScroll:true});
    message('等候发车灯','Watch the lights');
  }
  function finish() {
    phase='finished'; grip=null; key=''; pull=0;
    const won = racer.distance >= rival.distance;
    const gap = Math.round(Math.abs(racer.distance-rival.distance)/5);
    result = {won, place:won?1:2, time:DURATION, playerDistance:racer.distance/5, cpuDistance:rival.distance/5, drifts:driftCount};
    $('.clock').textContent='0.0 s'; $('.rank').textContent= result.place + ' / 2';
    message('比赛结束','Finish');
    showCard(won?'第一名 · 1st':'第二名 · 2nd',
      (won?'领先对手 ':'落后对手 ') + gap + ' m<small>' + (won?'Ahead by ':'Behind by ') + gap + ' m</small>',
      '有效漂移 ' + driftCount + ' 次<small>' + driftCount + ' drift boosts</small>','返回游乐场 · Return');
    onFinish(result);
  }
  button.addEventListener('click',()=>phase==='ready'?begin():close(),{signal});
  showCard('旋灯赛道','你开金色车，与紫色对手竞速 30 秒。<small>Drive the gold kart. Cover more ground than Violet in 30 seconds.</small>',
    '赛车自动前进。入弯按住车尾白环，沿箭头向弯外拖，蓄满半环后松手加速。也可按住 A / D。<small>Grab the tail ring and drag out of the turn, or hold the indicated A / D key. Release after half charge to boost.</small>','发车 · Race');
  message('金色是你，紫色是对手','Gold vs. Violet');

  function release() {
    if (phase === 'running' && charge >= .5) { boost = .65 + charge * .8; driftCount++; }
    grip=null; key=''; charge=0; pull=0;
  }
  function cancelGrip() { grip=null; key=''; charge=0; pull=0; }
  function local(e) {
    const rect=canvas.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*WIDTH/rect.width,y:(e.clientY-rect.top)*HEIGHT/rect.height};
  }
  canvas.addEventListener('pointerdown',e=>{
    if (phase!=='running' || grip || (e.pointerType==='mouse'&&e.button!==0)) return;
    const p=local(e), kart=carPose(racer);
    const tail={x:kart.x-10*Math.cos(kart.angle),y:kart.y-10*Math.sin(kart.angle)};
    const hit = Math.max(34, 23 * WIDTH / Math.max(1,canvas.getBoundingClientRect().width));
    if (Math.hypot(p.x-tail.x,p.y-tail.y)>hit) return;
    grip={id:e.pointerId,point:p,nx:kart.nx,ny:kart.ny}; key=''; charge=0;
    canvas.setPointerCapture(e.pointerId); e.preventDefault();
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    if (!grip||e.pointerId!==grip.id) return;
    const p=local(e);
    pull=Math.max(-1,Math.min(1,((p.x-grip.point.x)*grip.nx+(p.y-grip.point.y)*grip.ny)/24));
  },{signal});
  canvas.addEventListener('pointerup',e=>{if(grip?.id===e.pointerId) release();},{signal});
  canvas.addEventListener('pointercancel',e=>{if(grip?.id===e.pointerId) cancelGrip();},{signal});
  canvas.addEventListener('lostpointercapture',e=>{if(grip?.id===e.pointerId) cancelGrip();},{signal});
  window.addEventListener('blur',cancelGrip,{signal});
  document.addEventListener('visibilitychange',()=>{reference=performance.now();if(document.hidden) cancelGrip();},{signal});
  const gameKeys = new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','KeyE','KeyP','Space','Escape','Enter','Tab']);
  function handleKey(e) {
    if (!gameKeys.has(e.code)) return;
    e.stopImmediatePropagation();
    if (e.code==='Tab') {
      e.preventDefault();
      if (e.type==='keydown') {const next=panel.hidden||root.activeElement===button?$('.close'):button;next.focus();}
      return;
    }
    if (e.type==='keydown'&&e.code==='Escape') { e.preventDefault();close();return; }
    if (e.code==='Enter'||e.code==='Space') {
      e.preventDefault();
      if (e.type==='keydown'&&!e.repeat) {
        if(root.activeElement===$('.close'))close();
        else if(phase==='ready')begin();
        else if(phase==='finished')close();
      }
      return;
    }
    e.preventDefault();
    if (phase!=='running'||grip||!['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code)) return;
    if (e.type==='keydown'&&!e.repeat) { if(key&&key!==e.code)release(); key=e.code;pull=(key==='KeyA'||key==='ArrowLeft')?-1:1; }
    if (e.type==='keyup'&&e.code===key) release();
  }
  window.addEventListener('keydown',handleKey,{capture:true,signal});
  window.addEventListener('keyup',handleKey,{capture:true,signal});

  function update(dt) {
    const step=Math.min(dt,remaining);
    raceTime+=step; remaining=Math.max(0,DURATION-raceTime);
    const curve=TRACK.bend(racer.distance), cpuCurve=TRACK.bend(rival.distance);
    const demand=Math.min(1,Math.abs(curve)*1.8);
    const isBend=Math.abs(curve)>.16;
    const drifting=(grip||key)&&isBend&&-Math.sign(curve)*pull>.42;
    if(drifting) charge=Math.min(1,charge+step*1.45);
    else if(grip||key) charge=Math.max(0,charge-step*.32);
    boost=Math.max(0,boost-step);
    const speedTarget=118-20*demand+(drifting?10:0)+(boost>0?39:0);
    racer.speed+=(speedTarget-racer.speed)*Math.min(1,step*4);
    racer.lane+=((-8+pull*(drifting?9:4))-racer.lane)*Math.min(1,step*6);
    racer.yaw+=((drifting?pull*.44:0)-racer.yaw)*Math.min(1,step*8);
    racer.distance+=racer.speed*step;
    // The opponent has a repeatable pace. Several well-timed boosts make it beatable.
    const cpuTarget=124-17*Math.min(1,Math.abs(cpuCurve)*1.8)+2.3*Math.sin(raceTime*1.3);
    rival.speed+=(cpuTarget-rival.speed)*Math.min(1,step*4);
    rival.distance+=rival.speed*step;
    position=racer.distance>=rival.distance?1:2;
    $('.rank').textContent=position+' / 2';
    $('.clock').textContent=remaining.toFixed(1)+' s';
    if(boost>0) message('出弯加速！','Drift boost!');
    else if(charge>=.5) message('松手加速','Release to boost');
    else if(drifting) message('正在蓄力','Charging drift');
    else if(isBend) message('沿箭头拖车尾 · '+(curve>0?'A':'D'),'Pull out of the turn');
    else message('直道 · 准备入弯','Straight · prepare to drift');
    for (const segment of tracks) segment.life-=step;
    while (tracks[0]?.life<=0) tracks.shift();
    if(drifting) {const p=carPose(racer); const last=tracks.at(-1); if(!last || Math.hypot(p.x-last.x,p.y-last.y)>4)tracks.push({x:p.x,y:p.y,angle:p.angle,life:.85});}
    if(remaining<.00001) finish();
  }

  function draw() {
    ctx.drawImage(background,0,0,WIDTH,HEIGHT);
    for (const p of tracks) {
      ctx.save(); ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=p.life;
      line(ctx,-12,-4,-17,-4,'#d8a773',1.5);line(ctx,-12,4,-17,4,'#d8a773',1.5);ctx.restore();
    }
    const player=carPose(racer), cpu=carPose(rival);
    kart(ctx,cpu,VIOLET,false,false); kart(ctx,player,GOLD,true,boost>0);
    if(phase==='running') {
      const curve=TRACK.bend(racer.distance);
      const tx=player.x-11*Math.cos(player.angle),ty=player.y-11*Math.sin(player.angle);
      if(Math.abs(curve)>.16&&!boost) {
        const side=-Math.sign(curve),dx=player.nx*side,dy=player.ny*side,ex=tx+dx*31,ey=ty+dy*31;
        ctx.save();ctx.lineCap='round';
        line(ctx,tx+dx*8,ty+dy*8,ex,ey,'#ffdf96',2);
        line(ctx,ex,ey,ex-dx*6-dy*4,ey-dy*6+dx*4,'#ffdf96',2);
        line(ctx,ex,ey,ex-dx*6+dy*4,ey-dy*6-dx*4,'#ffdf96',2);
        ctx.restore();
      }
      if(grip||key) {
        ctx.lineWidth=3;ctx.strokeStyle='#5d4858';ctx.beginPath();ctx.arc(player.x,player.y,17,0,Math.PI*2);ctx.stroke();
        ctx.strokeStyle=charge>=.5?'#ffdf89':'#d9a8cd';ctx.beginPath();ctx.arc(player.x,player.y,17,-Math.PI/2,-Math.PI/2+Math.PI*2*charge);ctx.stroke();
      }
    }
    if(phase==='countdown') {
      ctx.fillStyle='#251a32ee';ctx.beginPath();ctx.roundRect(384,259,132,38,15);ctx.fill();
      for(let i=0;i<3;i++) disk(ctx,410+i*40,278,9,countdown<(2-i*.65)?(i===2?'#c9dfa2':'#ffd083'):'#6c5367');
    }
  }
  function animate(now) {
    if(!alive) return;
    const elapsed=document.hidden?0:Math.min(.25,Math.max(0,(now-reference)/1000));
    reference=now;
    if(phase==='countdown') {countdown-=elapsed;if(countdown<=0) phase='running';}
    else if(phase==='running') {let left=elapsed;while(left>.000001&&phase==='running'){const dt=Math.min(1/60,left);update(dt);left-=dt;}}
    if (!alive) return;
    draw();frame=requestAnimationFrame(animate);
  }
  draw();frame=requestAnimationFrame(animate);
  return close;
}
