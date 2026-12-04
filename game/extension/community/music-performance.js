import { createMusicAudio } from './music-audio.js';
import { MUSIC_ART_SIZE, NOTE_REGIONS, traceNote } from './music-layout.js';
import { countEndingInteraction } from '../../ending-score.js';

const artURL = new URL('./assets/music-board.png', import.meta.url).href;
const styleURL = new URL('./music.css?v=20261204-level56', import.meta.url).href;

export function createMusicPerformance(root, { clearInput = () => {}, focusGame = () => {} } = {}) {
  const doc = root.ownerDocument, win = doc.defaultView;
  if (!doc.querySelector('link[data-community-music-style]')) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = styleURL; link.dataset.communityMusicStyle = '';
    doc.head.append(link);
  }
  const overlay = doc.createElement('div');
  overlay.className = 'community-music'; overlay.hidden = true;
  overlay.innerHTML = `
    <section class="community-music-panel" role="dialog" aria-modal="true" aria-label="自由音符演奏 / Play your melody">
      <img class="community-music-art" src="${artURL}" loading="lazy" alt="六个可自由演奏的手绘音符" draggable="false" width="1958" height="803">
      <p class="community-music-hint"><span lang="zh-CN">点击音符，奏出自己的旋律。</span><span lang="en">Click the notes to play your own melody.</span></p>
      <canvas class="community-music-effects" width="1958" height="803" aria-hidden="true"></canvas>
      ${NOTE_REGIONS.map((note, index) => `<button class="community-music-note" type="button" data-note="${index}" aria-label="演奏 ${note.name}" style="left:${100 * note.x / MUSIC_ART_SIZE.width}%;top:${100 * note.y / MUSIC_ART_SIZE.height}%;width:${100 * note.width / MUSIC_ART_SIZE.width}%;height:${100 * note.height / MUSIC_ART_SIZE.height}%;clip-path:polygon(${note.polygon.map(([x, y]) => `${100 * x / note.width}% ${100 * y / note.height}%`).join(',')})"></button>`).join('')}
      <button class="community-music-close" type="button" aria-label="关闭音符演奏 / Close melody · Esc">×</button>
    </section>`;
  root.append(overlay);
  const panel = overlay.querySelector('.community-music-panel');
  const image = overlay.querySelector('.community-music-art');
  const canvas = overlay.querySelector('canvas'), ctx = canvas.getContext('2d');
  const closeButton = overlay.querySelector('.community-music-close');
  const buttons = [...overlay.querySelectorAll('[data-note]')];
  const audio = createMusicAudio();
  const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const debug = new URLSearchParams(win.location.search).has('debug');
  const fragments = [], effects = [];
  let active = false, disposed = false, frame = 0, siblings = [];
  let lastDraw = 0;

  function prepareFragments() {
    if (disposed || fragments.length) return;
    for (const note of NOTE_REGIONS) {
      const cutout = doc.createElement('canvas');
      cutout.width = note.width; cutout.height = note.height;
      const c = cutout.getContext('2d');
      c.save(); traceNote(c, note); c.clip(); c.drawImage(image, -note.x, -note.y); c.restore();
      const pixels = c.getImageData(0, 0, cutout.width, cutout.height);
      // Keep only the original warm chalk pixels. The teal panel and cooler
      // staff lines stay on the untouched source image beneath the effects.
      for (let i = 0; i < pixels.data.length; i += 4) {
        const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2];
        if (r < 150 || r < g + 3 || g < b + 12) pixels.data[i + 3] = 0;
      }
      c.putImageData(pixels, 0, 0); fragments.push(cutout);
    }
  }
  image.addEventListener('load', prepareFragments, { once: true });
  if (image.complete && image.naturalWidth) prepareFragments();

  function star(x, y, size, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ffe8a7'; ctx.shadowColor = '#ffdb8c'; ctx.shadowBlur = 7;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, radius = i % 2 ? size * .22 : size;
      const px = Math.cos(angle) * radius, py = Math.sin(angle) * radius;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function draw(now) {
    frame = 0;
    if (!active || disposed) return;
    if (now - lastDraw < 1000 / 45) { frame = win.requestAnimationFrame(draw); return; }
    lastDraw = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i], t = Math.max(0, (now - effect.started) / (reducedMotion.matches ? 260 : 620));
      if (t >= 1) { effects.splice(i, 1); continue; }
      const note = NOTE_REGIONS[effect.index], fragment = fragments[effect.index];
      const envelope = Math.sin(t * Math.PI), scale = 1 + (reducedMotion.matches ? 0 : .1 * envelope);
      if (fragment) {
        const cx = note.x + note.width / 2, cy = note.y + note.height / 2;
        ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
        ctx.globalAlpha = envelope * .95; ctx.shadowColor = '#ffe5a4'; ctx.shadowBlur = 16 * envelope;
        ctx.drawImage(fragment, -note.width / 2, -note.height / 2);
        ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = envelope * .55;
        ctx.drawImage(fragment, -note.width / 2, -note.height / 2); ctx.restore();
      }
      if (!reducedMotion.matches) for (let j = 0; j < 6; j++) {
        const angle = j * Math.PI / 3 + effect.index * .7, distance = 12 + 45 * t;
        star(effect.x + Math.cos(angle) * distance, effect.y + Math.sin(angle) * distance - 17 * t,
          (3 + j % 3) * (1 - t), envelope * .85);
      }
    }
    if (effects.length) frame = win.requestAnimationFrame(draw);
  }
  function play(index, event) {
    if (!active || disposed) return;
    panel.classList.add('has-played');
    countEndingInteraction('stairs', 8);
    const note = NOTE_REGIONS[index], rect = canvas.getBoundingClientRect();
    const pointer = event.detail > 0 && rect.width > 0;
    effects.push({ index, started: win.performance.now(),
      x: pointer ? (event.clientX - rect.left) * MUSIC_ART_SIZE.width / rect.width : note.head[0],
      y: pointer ? (event.clientY - rect.top) * MUSIC_ART_SIZE.height / rect.height : note.head[1] });
    if (debug) {
      panel.dataset.lastNote = note.name;
      panel.dataset.playCount = String(Number(panel.dataset.playCount || 0) + 1);
    }
    void audio.play(index).then(ok => { if (debug) panel.dataset.lastSound = ok ? 'played' : 'unavailable'; });
    if (!frame) frame = win.requestAnimationFrame(draw);
  }
  buttons.forEach((button, index) => button.addEventListener('click', event => play(index, event)));

  function close() {
    if (!active) return;
    active = false; overlay.hidden = true;
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('keyup', containKey, true);
    win.cancelAnimationFrame(frame); frame = 0; effects.length = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height); audio.stop();
    for (const sibling of siblings) if (sibling.isConnected) sibling.inert = false;
    siblings = []; clearInput(); focusGame();
  }
  function containKey(event) { event.stopPropagation(); }
  function onKey(event) {
    event.stopPropagation();
    if (event.code === 'Escape') { event.preventDefault(); close(); return; }
    if (event.code === 'Tab') {
      const focusables = [...buttons, closeButton], current = focusables.indexOf(doc.activeElement);
      if ((event.shiftKey && current <= 0) || (!event.shiftKey && current === focusables.length - 1)) {
        event.preventDefault(); focusables[event.shiftKey ? focusables.length - 1 : 0].focus();
      }
    } else if (!['Enter', 'Space'].includes(event.code)) event.preventDefault();
  }
  function onFullscreenChange() { if (active && !doc.fullscreenElement) close(); }
  doc.addEventListener('fullscreenchange', onFullscreenChange);
  closeButton.addEventListener('click', close);
  overlay.addEventListener('click', event => { if (event.target === overlay) close(); });

  return {
    get active() { return active; },
    open() {
      if (disposed || active) return;
      clearInput(); active = true; overlay.hidden = false;
      siblings = [...root.children].filter(element => element !== overlay && !element.inert);
      for (const sibling of siblings) sibling.inert = true;
      doc.addEventListener('keydown', onKey, true); doc.addEventListener('keyup', containKey, true);
      buttons[0].focus({ preventScroll: true });
    },
    close,
    dispose() {
      close(); disposed = true; audio.dispose();
      doc.removeEventListener('fullscreenchange', onFullscreenChange); overlay.remove();
    },
  };
}
