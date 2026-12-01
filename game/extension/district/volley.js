const width = 132, height = 124, radius = 6, halfPaddle = 18, duration = 20;
const upper = 4, lower = height - 4;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function serve(round, towardPlayer) {
  const points = round.player + round.cpu;
  const angle = Math.sin(1.55 + points * 1.9) * .55;
  round.x = width / 2;
  round.y = height / 2;
  round.vx = 108 * Math.sin(angle);
  round.vy = 108 * Math.cos(angle) * (towardPlayer ? 1 : -1);
  round.wait = .6;
}

export function newVolleyRound() {
  const round = { time: 0, player: 0, cpu: 0, rallies: 0, lowerX: width / 2, upperX: width / 2 };
  serve(round, true);
  return round;
}

function step(round, dt, move, pointerTarget) {
  const distance = pointerTarget == null ? move * 158 * dt
    : clamp(pointerTarget - round.lowerX, -195 * dt, 195 * dt);
  round.lowerX = clamp(round.lowerX + distance, halfPaddle, width - halfPaddle);
  const target = round.vy < 0 ? round.x + 9 * Math.sin(3 * round.time)
    : width / 2 + 12 * Math.sin(1.8 * round.time);
  round.upperX = clamp(round.upperX + clamp(target - round.upperX, -67 * dt, 67 * dt), halfPaddle, width - halfPaddle);

  if (round.wait > 0) { round.wait = Math.max(0, round.wait - dt); return; }
  const oldY = round.y;
  round.x += round.vx * dt;
  round.y += round.vy * dt;
  if (round.x < radius || round.x > width - radius) {
    round.x = clamp(round.x, radius, width - radius);
    round.vx *= -1;
  }

  const bottom = round.vy > 0, face = bottom ? lower - radius : upper + radius;
  const center = bottom ? round.lowerX : round.upperX;
  const crosses = bottom ? oldY <= face && round.y >= face : oldY >= face && round.y <= face;
  if (crosses && Math.abs(round.x - center) <= halfPaddle + radius) {
    const aim = clamp((round.x - center) / halfPaddle, -1, 1);
    const speed = Math.min(187, Math.hypot(round.vx, round.vy) + 10);
    round.vx = speed * Math.sin(aim * 1.05);
    round.vy = speed * Math.cos(aim * 1.05) * (bottom ? -1 : 1);
    round.y = face;
    if (bottom) round.rallies++;
  } else if (round.y > height + radius) {
    round.cpu++;
    serve(round, false);
  } else if (round.y < -radius) {
    round.player++;
    serve(round, true);
  }
}

export function advanceVolley(round, dt, move = 0, pointerTarget = null) {
  const elapsed = clamp(dt, 0, duration - round.time);
  const steps = Math.ceil(elapsed * 120);
  for (let i = 0; i < steps; i++) {
    const increment = elapsed / steps;
    round.time += increment;
    step(round, increment, move, pointerTarget);
  }
  if (duration - round.time < .000001) round.time = duration;
  return round.time >= duration;
}

// Anchor the court to the top of its P-editor board. The opposite board
// appears only during play and uses the same paint as the lower one.
const boardBase = { x: 1637.5, y: 582 };
const court = { x: boardBase.x-width/2, y: boardBase.y-lower };
const clock = { x: boardBase.x-44, y: 420, width: 88, height: 35 };
const paddleWidth = halfPaddle * 2, paddleHeight = 7, ballSize = radius*2;
const leftKeys = ['KeyA', 'ArrowLeft'], rightKeys = ['KeyD', 'ArrowRight'];

function spotlight(root, screenPoint) {
  const element = root.ownerDocument.createElement('div');
  element.className = 'street-volley-spotlight';
  element.setAttribute('aria-hidden', 'true');
  element.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3;background:rgba(4,12,22,.78)';
  // A DOM clip updates only while the camera moves. Ring curvature and
  // camera rotation mean the four projected corners need not form a rectangle.
  let oldClip = '';
  return {
    show() { root.appendChild(element); },
    update(dx, dy) {
      const left = court.x+dx-11, right = court.x+dx+width+11;
      const top = clock.y+dy-6, bottom = court.y+dy+height+14;
      const corners = [screenPoint(left,top),screenPoint(right,top),screenPoint(right,bottom),screenPoint(left,bottom)];
      if (corners.some(p=>!p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        element.hidden = true; return;
      }
      const points = corners.map(p=>p.x.toFixed(1)+'px '+p.y.toFixed(1)+'px');
      const clip = 'polygon(evenodd, 0 0,100% 0,100% 100%,0 100%,0 0,' + points.join(',') + ',' + points[0]+')';
      element.hidden = false;
      if (clip !== oldClip) { element.style.clipPath = clip; oldClip = clip; }
    },
    hide() { element.remove(); }
  };
}

function drawClock(ctx, round) {
  // This small clock is attached to the wall above the top paddle.
  ctx.clearRect(0, 0, 88, 35);
  ctx.fillStyle = '#13262e';
  ctx.beginPath(); ctx.roundRect(0, 0, 88, 35, 4); ctx.fill();
  ctx.strokeStyle = '#79675b'; ctx.lineWidth = 1; ctx.strokeRect(2.5, 2.5, 83, 29);
  ctx.fillStyle = '#253740'; ctx.fillRect(5, 5, 78, 11);
  ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = '#a6d5c8'; ctx.fillText('YOU', 18, 13);
  ctx.fillStyle = '#edd6aa'; ctx.fillText('TIME', 44, 13);
  ctx.fillStyle = '#f49c7b'; ctx.fillText('CPU', 70, 13);
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = '#cdeddb'; ctx.fillText(String(round.player), 18, 27);
  ctx.fillStyle = '#f3d7a5'; ctx.fillText(String(Math.ceil(duration - round.time)).padStart(2, '0'), 44, 27);
  ctx.fillStyle = '#ffab83'; ctx.fillText(String(round.cpu), 70, 27);
}

export function createStreetVolley(h, onFinish, onExit) {
  const doc = h.root.ownerDocument, win = doc.defaultView;
  let round = null, layers = null, shade = null, anchor = boardBase, lastClock = '';
  const textures = [];
  let pointer = null, pointerX = 0, pointerTarget = null, lastFrame = null;
  const pressed = new Set();
  const canvas = h.root.querySelector('#world');

  function resetInput() {
    pressed.clear();
    if (pointer != null && canvas?.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = null; pointerTarget = null; lastFrame = null;
  }
  function key(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Escape' || leftKeys.includes(event.code) || rightKeys.includes(event.code)) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (event.type === 'keyup') { pressed.delete(event.code); return; }
      if (event.code === 'Escape') { if (!event.repeat) close(false); return; }
      pressed.add(event.code); pointerTarget = null;
    }
  }
  function pointerDown(event) {
    if (pointer != null || event.button !== 0) return;
    pointer = event.pointerId; pointerX = event.clientX; pointerTarget = round.lowerX;
    canvas.setPointerCapture(pointer);
  }
  function pointerMove(event) {
    if (event.pointerId !== pointer) return;
    const scale = 420 / Math.max(1, canvas.clientHeight);
    pointerTarget = clamp((pointerTarget ?? round.lowerX) + (event.clientX - pointerX) * scale, halfPaddle, width - halfPaddle);
    pointerX = event.clientX;
  }
  function pointerUp(event) { if (event.pointerId === pointer) { pointer = null; pointerTarget = null; } }
  const bindings = [
    [win,'keydown',key], [win,'keyup',key], [win,'blur',resetInput], [doc,'visibilitychange',resetInput],
    [canvas,'pointerdown',pointerDown], [canvas,'pointermove',pointerMove],
    [canvas,'pointerup',pointerUp], [canvas,'pointercancel',pointerUp], [canvas,'lostpointercapture',pointerUp]
  ];

  function createLayers() {
    const make = (x,y,w,hh,z) => h.layer({ x, y, width:w, height:hh, z, movable:true });
    layers = {
      board:make(clock.x,clock.y,clock.width,clock.height,.34),
      upper:make(court.x,court.y,paddleWidth,paddleHeight,.36),
      lower:make(court.x,court.y+height,paddleWidth,paddleHeight,.36),
      ball:make(court.x,court.y,ballSize,ballSize,.40)
    };
    shade = spotlight(h.root,h.screenPoint);

    function texture(file, targets, w, height) {
      const image = new win.Image();
      textures.push(image);
      image.onload = () => {
        for (const target of targets) {
          target.ctx.clearRect(0,0,w,height);
          target.ctx.drawImage(image,0,0,w,height);
          target.dirty();
        }
      };
      image.src = new URL(file, import.meta.url).href;
    }
    texture('./volley-paddle.webp',[layers.upper,layers.lower],paddleWidth,paddleHeight);
    texture('./volley-ball.webp',[layers.ball],ballSize,ballSize);
  }

  function paint() {
    const dx = anchor.x-boardBase.x, dy = anchor.y-boardBase.y;
    layers.upper.moveTo(court.x+dx+round.upperX-halfPaddle,court.y+dy+upper-paddleHeight+1);
    layers.lower.moveTo(court.x+dx+round.lowerX-halfPaddle,court.y+dy+lower-1);
    // On the first serve the striped ball falls in from its resting bracket.
    const entry = 443-court.y;
    const y = round.player+round.cpu === 0 && round.wait > 0
      ? round.y+(entry-round.y)*(round.wait/.6)**2 : round.y;
    const x = round.x + (round.player+round.cpu===0 ? (1640-boardBase.x)*(round.wait/.6)**2 : 0);
    layers.ball.moveTo(court.x+dx+x-radius,court.y+dy+y-radius);
    const display = [Math.ceil(duration-round.time),round.player,round.cpu].join('/');
    if (display !== lastClock) {
      drawClock(layers.board.ctx,round);
      layers.board.dirty(); lastClock = display;
    }
    shade.update(dx,dy);
  }
  function close(completed) {
    if (!round) return;
    const { player, cpu, rallies } = round;
    for (const [target,type,handle] of bindings) target?.removeEventListener(type,handle,true);
    resetInput(); round = null;
    for (const layer of Object.values(layers)) layer.visible(false);
    shade.hide(); h.root.classList.remove('street-volley-active');
    h.modal(false);
    if (completed) onFinish?.({player,cpu,rallies});
    else onExit?.();
  }

  return {
    get active() { return round !== null; },
    start(position = boardBase) {
      if (round) return;
      anchor = position; round = newVolleyRound(); lastClock = '';
      if (!layers) createLayers();
      h.modal(true); h.root.classList.add('street-volley-active');
      shade.show();
      for (const [target,type,handle] of bindings) target?.addEventListener(type,handle,true);
      for (const layer of Object.values(layers)) layer.visible(true);
      layers.board.moveTo(clock.x+anchor.x-boardBase.x,clock.y+anchor.y-boardBase.y);
      resetInput(); paint();
    },
    update(dt) {
      if (!round) return;
      const now = win.performance.now();
      const elapsed = lastFrame == null ? dt : Math.max(0,(now-lastFrame)/1000);
      lastFrame = now;
      const move = Number(rightKeys.some(k=>pressed.has(k))) - Number(leftKeys.some(k=>pressed.has(k)));
      if (advanceVolley(round,elapsed,move,pointerTarget)) close(true);
      else paint();
    },
    stop() { close(false); },
    dispose() { close(false); for (const image of textures) image.onload = null; }
  };
}
