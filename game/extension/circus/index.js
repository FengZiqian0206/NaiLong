import {createOrgan} from './organ.js?v=20261203-bgm';
import {createStage} from './stage.js?v=20261202-scene-prop-release';

const duration = 9.0;
const intro = '一个嘈杂的马戏团，里面似乎在进行仪式般的表演';
const gloss = 'A racket rises from the circus. The show inside sounds almost like a ritual.';

export function createCircus(h) {
  const doc = h.root.ownerDocument, win = doc.defaultView;
  const stage = createStage(h), organ = createOrgan(doc);
  const css = doc.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./circus.css', import.meta.url).href;
  doc.head.append(css);
  const dialogue = doc.createElement('dialog');
  dialogue.className = 'school-dialogue circus-choice';
  dialogue.setAttribute('aria-label', '月亮木偶剧场 / Moon Puppet Theatre');
  dialogue.setAttribute('aria-describedby', 'circus-intro');
  dialogue.innerHTML = `<div class="school-dialogue-content">
    <div id="circus-intro" class="school-dialogue-lines"><p lang="zh-CN">${intro}</p><p lang="en">${gloss}</p></div>
    <div class="school-dialogue-choices">
      <button type="button" class="school-dialogue-button"><span lang="zh-CN">还是算了，看着怪瘆人的</span><span lang="en">I’ll pass. This place gives me the creeps.</span></button>
      <button type="button" class="school-dialogue-button"><span lang="zh-CN">我倒要看看马戏团会有怎样的表演</span><span lang="en">Let’s see what this circus has in store.</span></button>
    </div></div>`;
  const [decline, watch] = dialogue.querySelectorAll('button');
  const leave = doc.createElement('button');
  leave.type = 'button'; leave.className = 'circus-leave'; leave.hidden = true;
  leave.innerHTML = '<span lang="zh-CN">离开剧场</span><span lang="en">Leave  ·  Esc</span>';
  h.root.append(dialogue, leave);
  let state = 'idle', elapsed = 0, curtain = 0, frame = -1;
  let animation = 0, last = null, disposed = false;
  const resumeClock = () => { last = null; };
  doc.addEventListener('visibilitychange', resumeClock);

  function stopShow(completed = false) {
    if (state === 'idle') return;
    const played = state === 'show';
    state = 'idle';
    if (dialogue.open) dialogue.close();
    leave.hidden = true;
    win.cancelAnimationFrame(animation);
    frame = -1;
    if (played && curtain > 0) {
      // Close over the last cel before returning to the original painted stage.
      state = 'closing';
      last = null;
      animation = win.requestAnimationFrame(run);
    } else {
      curtain = 0;
      stage.paint(-1, 0);
    }
    h.modal(false);
    if (completed) {
      h.complete('circus-show', {seconds: duration, frames: 12});
    }
    if (completed) h.say('幕落。飞蛾在月亮手心合起了翅膀。', 'Curtain. The moth folds its wings in the moon’s palm.');
  }

  function run(time) {
    if (disposed || state === 'idle') return;
    const dt = doc.hidden || last === null ? 0 : Math.max(0, (time - last) / 1000);
    last = time;
    if (state === 'choice') {
      organ.update(1);
    } else if (state === 'closing') {
      curtain = Math.max(0, curtain - dt / 0.5);
      const eased = curtain * curtain * (3 - 2 * curtain);
      stage.paint(Math.max(0, Math.min(11, Math.floor(elapsed * 12 / duration))), eased);
      if (curtain === 0) { state = 'idle'; stage.paint(-1, 0); return; }
    } else {
      elapsed += dt;
      const t = Math.min(1, elapsed / 0.6);
      const next = Math.min(11, Math.floor(elapsed * 12 / duration));
      if (next !== frame || t !== curtain) {
        frame = next; curtain = t;
        stage.paint(frame, t * t * (3 - 2 * t));
      }
      organ.update(1);
      if (elapsed >= duration) { stopShow(true); return; }
    }
    animation = win.requestAnimationFrame(run);
  }

  function beginShow() {
    if (state !== 'choice') return;
    if (!stage.ready()) {
      stopShow();
      h.say('舞台正在换景，请稍后再看看。', 'The stage is being set. Try again in a moment.');
      return;
    }
    win.cancelAnimationFrame(animation);
    dialogue.close();
    state = 'show'; elapsed = 0; curtain = 0; frame = -1; last = null;
    leave.hidden = false; leave.focus({preventScroll: true});
    animation = win.requestAnimationFrame(run);
  }
  decline.addEventListener('click', () => stopShow());
  watch.addEventListener('click', beginShow);
  leave.addEventListener('click', () => stopShow());
  dialogue.addEventListener('cancel', e => { e.preventDefault(); stopShow(); });
  function onKey(e) {
    if (state !== 'choice' && state !== 'show') return;
    const key = e.code;
    if (['Escape','Digit1','Digit2','ArrowRight','ArrowLeft','ArrowDown','ArrowUp','KeyE'].includes(key)) {
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.repeat) return;
      if (key === 'Escape') { stopShow(); return; }
      if (state === 'show') { if (key === 'KeyE') stopShow(); return; }
      if (key === 'Digit1') { stopShow(); return; }
      if (key === 'Digit2') { beginShow(); return; }
      if (key === 'KeyE') { doc.activeElement === watch ? beginShow() : stopShow(); return; }
      (doc.activeElement === watch ? decline : watch).focus({preventScroll: true});
    }
  }
  win.addEventListener('keydown', onKey, true);
  function reset() {
    if (state === 'choice' || state === 'show') h.modal(false);
    win.cancelAnimationFrame(animation);
    if (dialogue.open) dialogue.close();
    state = 'idle'; frame = -1; curtain = 0; last = null;
    leave.hidden = true; stage.paint(-1, 0); organ.update(0);
  }
  h.bind('park-curtain', {
    state:() => ({visible:state !== 'show' && state !== 'closing'}),
    interact() {
      if (state !== 'idle') return;
      organ.unlock(); h.modal(true); state = 'choice';
      dialogue.showModal(); decline.focus({preventScroll: true});
      last = null;
      animation = win.requestAnimationFrame(run);
    }
  });
  return {
    update() {
      const curtain=h.object('park-curtain');
      if (curtain) stage.setBounds(curtain);
      if (state === 'show' || state === 'choice') return;
      const p=h.player();
      const distance=curtain ? Math.max(0,Math.abs(p.x-curtain.cx)-curtain.width/2) : Infinity;
      const fade=curtain ? Math.max(0,1-distance/(curtain.width*1.11)) : 0;
      organ.update(p.active && curtain?.visible!==false ? fade*fade*(3-2*fade) : 0);
    },
    reset,
    dispose() {
      reset(); disposed = true;
      win.removeEventListener('keydown', onKey, true);
      doc.removeEventListener('visibilitychange', resumeClock);
      organ.dispose(); stage.dispose();
      dialogue.remove(); leave.remove(); css.remove();
    }
  };
}
