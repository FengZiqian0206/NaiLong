const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function openVolley(root, finish, exit) {
  const sheet = document.createElement('section');
  sheet.className = 'wd-volley';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', '街边弹球挑战 Street volley');
  sheet.innerHTML = `<div class="wd-cabinet"><header><div><small>04 / WORK DISTRICT</small><h2>街边弹球 <em>Street Volley</em></h2></div><button type="button" aria-label="退出 Close">×</button></header>
    <canvas width="720" height="350" aria-label="左侧为玩家挡板，右侧为电脑"></canvas>
    <div class="wd-controls">上下方向键或拖动移动挡板，20 秒内比拼得分。<br><span>Use ↑ ↓ or drag to move. Most goals in 20 seconds wins.</span></div></div>`;
  root.appendChild(sheet);
  const canvas = sheet.querySelector('canvas'), ctx = canvas.getContext('2d');
  const keys = new Set(), W = 720, H = 350, half = 36;
  let player = H/2, cpu = H/2, aim = null, x, y, vx, vy, delay, tick = 0, score = [0,0], raf, ended = false, last, rallies = 0;
  function serve(direction) {
    x = W/2; y = H/2;
    const a = Math.sin(1 + (score[0]+score[1])*1.92)*.42;
    vx = direction*254*Math.cos(a); vy = 254*Math.sin(a);
    delay = .65;
  }
  function close(completed) {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', down, true);
    window.removeEventListener('keyup', up, true);
    document.removeEventListener('visibilitychange',resetClock);
    sheet.remove();
    if (completed) finish({player:score[0],cpu:score[1],rallies}); else exit();
  }
  function down(e) {
    if (['Escape','ArrowUp','ArrowDown','KeyW','KeyS','Space','KeyE'].includes(e.code)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code==='Escape') close(false);
      else keys.add(e.code);
    }
  }
  function up(e) {keys.delete(e.code);}
  function point(e) {
    const rect = canvas.getBoundingClientRect();
    aim = (e.clientY-rect.top)/rect.height*H;
  }
  canvas.onpointerdown = e => {canvas.setPointerCapture(e.pointerId);point(e);};
  canvas.onpointermove = e => {if(e.pointerType === 'mouse' || e.buttons) point(e);};
  sheet.querySelector('button').onclick = () => close(false);
  window.addEventListener('keydown',down,true); window.addEventListener('keyup',up,true);
  function resetClock(){last=undefined;}
  document.addEventListener('visibilitychange',resetClock);
  serve(-1);
  function paddleHit(side) {
    const center = side===1 ? player : cpu;
    if(Math.abs(y-center)>half+6) return false;
    const f = clamp((y-center)/half,-1,1), speed = Math.min(470,Math.hypot(vx,vy)+19);
    vx=side*speed*Math.cos(f*.92); vy=speed*Math.sin(f*.92);
    x=side===1?36:W-36;
    if(side===1) rallies++;
    return true;
  }
  function frame(now) {
    if(ended) return;
    const elapsed = last ? Math.max(0,(now-last)/1000):0;
    const dt = Math.min(.045,elapsed);
    last=now; tick+=elapsed;
    const move = Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));
    if(move) {player+=move*405*dt; aim=null;}
    else if(aim!==null) player+=clamp(aim-player,-500*dt,500*dt);
    player=clamp(player,half+5,H-half-5);
    const desired= vx>0 ? y+Math.sin(tick*5.1)*16:H*.5 + Math.sin(tick*2)*32;
    cpu=clamp(cpu+clamp(desired-cpu,-168*dt,168*dt),half+5,H-half-5);
    if(delay > 0) delay-=dt;
    else {
      const before=x; x+=vx*dt; y+=vy*dt;
      if(y<7 || y>H-7) {y=clamp(y,7,H-7);vy=-vy;}
      if(vx<0 && before>=36 && x<=36) paddleHit(1);
      if(vx>0 && before<=W-36 && x>=W-36) paddleHit(-1);
      if(x<0) {score[1]++;serve(1);}
      if(x>W) {score[0]++;serve(-1);}
    }
    ctx.fillStyle='#102835';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#284454';ctx.lineWidth=1;
    for(let i=0;i<W;i+=36){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,H);ctx.stroke();}
    for(let i=0;i<H;i+=36){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(W,i);ctx.stroke();}
    ctx.setLineDash([5,7]);ctx.strokeStyle='#adc6c1';ctx.beginPath();ctx.moveTo(W/2,10);ctx.lineTo(W/2,H-10);ctx.stroke();ctx.setLineDash([]);
    ctx.font='bold 29px system-ui,sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#d1e4d5';ctx.fillText(String(score[0]),W*.4,43);ctx.fillStyle='#ff6b51';ctx.fillText(String(score[1]),W*.6,43);
    ctx.font='bold 13px monospace';ctx.fillStyle='#f6cc7e';ctx.fillText(Math.max(0,Math.ceil(20-tick))+' s',W/2,27);
    ctx.fillStyle='#abd6c4';ctx.fillRect(19,player-half,12,half*2);ctx.fillStyle='#fa7258';ctx.fillRect(W-31,cpu-half,12,half*2);
    ctx.fillStyle='#ffe3a4';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    if(tick>=20) close(true); else raf=requestAnimationFrame(frame);
  }
  raf=requestAnimationFrame(frame);
  return ()=>close(false);
}
