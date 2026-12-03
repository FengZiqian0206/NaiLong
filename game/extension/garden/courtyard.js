import { ITEMS, H4_POINTS, loadCourtyard, saveCourtyard } from './state.js';
import { closedLockIcon } from '../../lock-icon.js';
import { markEndingMilestone } from '../../ending-score.js';

const asset = name => new URL('./assets/' + name, import.meta.url).href;
const styleURL = new URL('./garden.css', import.meta.url).href;

export function createCourtyard({ root = document.body, storage, onOpen = () => {}, onClose = () => {}, onComplete = () => {} } = {}) {
  const doc = root.ownerDocument;
  if (!doc.querySelector('link[data-garden-h4-style]')) {
    const link = doc.createElement('link');
    link.rel = 'stylesheet'; link.href = styleURL; link.dataset.gardenH4Style = '';
    doc.head.append(link);
  }
  const persistence = {
    getItem(key) { return (storage ?? window.localStorage).getItem(key); },
    setItem(key, value) { return (storage ?? window.localStorage).setItem(key, value); },
  };
  const overlay = doc.createElement('div');
  overlay.className = 'garden-h4'; overlay.hidden = true;
  overlay.innerHTML = `
    <section class="garden-h4-panel" role="dialog" aria-modal="true" aria-label="留给自己的小院" tabindex="-1">
      <button type="button" class="garden-h4-close" aria-label="关闭小院">${closedLockIcon}</button>
      <div class="garden-h4-scene" role="img" aria-label="小院布置预览">
        <div class="garden-h4-picture">
          <img class="garden-h4-background" src="${asset('courtyard-background.png')}" alt="" draggable="false">
          ${ITEMS.map(item => `<img class="garden-h4-object" data-object="${item.id}" src="${asset(item.id + '.png')}" alt="" draggable="false" style="--item-width:${item.width}%;--item-bottom:${item.bottom}%">`).join('')}
        </div>
        <div class="garden-h4-frame" aria-hidden="true" style="border-image-source:url('${asset('ui-frame.svg')}')"></div>
      </div>
      <div class="garden-h4-controls" aria-label="选择家具位置">
        ${ITEMS.map(item => `<div class="garden-h4-item" role="group" aria-label="${item.name}位置">
          <span class="garden-h4-item-name">${item.name}位置</span>
          <div class="garden-h4-options">
            <button type="button" data-item="${item.id}" data-step="-1" aria-label="${item.name}上一个方案">‹</button>
            <output data-option="${item.id}" aria-live="polite">方案 1</output>
            <button type="button" data-item="${item.id}" data-step="1" aria-label="${item.name}下一个方案">›</button>
          </div>
        </div>`).join('')}
      </div>
      <div class="garden-h4-feedback" role="status" aria-live="polite" hidden></div>
      <button type="button" class="garden-h4-save">完成布置</button>
    </section>`;
  root.append(overlay);
  const panel = overlay.querySelector('.garden-h4-panel');
  const feedback = overlay.querySelector('.garden-h4-feedback');
  const saveButton = overlay.querySelector('.garden-h4-save');
  const scene = overlay.querySelector('.garden-h4-scene');
  let record = loadCourtyard(persistence), layout = { ...record.layout }, returnFocus = null;
  let open = false, disposed = false;

  function paint() {
    for (const item of ITEMS) {
      const side = layout[item.id];
      overlay.querySelector(`[data-object="${item.id}"]`).style.left = item.positions[side] + '%';
      overlay.querySelector(`[data-option="${item.id}"]`).textContent = `方案 ${side + 1}`;
    }
    scene.setAttribute('aria-label', '小院布置：' + ITEMS.map(item => `${item.name}在${layout[item.id] ? '右' : '左'}侧`).join('，'));
    feedback.hidden = true;
  }

  function close() {
    if (!open) return;
    open = false; overlay.hidden = true;
    doc.removeEventListener('keydown', onKey, true);
    onClose();
    if (returnFocus?.isConnected && !returnFocus.hidden) returnFocus.focus({ preventScroll: true });
  }

  function onKey(event) {
    if (!open) return;
    if (event.code === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation(); close(); return;
    }
    if (event.key === 'Tab') {
      const buttons = [...panel.querySelectorAll('button:not(:disabled)')];
      const first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && (doc.activeElement === first || doc.activeElement === panel)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
    // Keep movement and restart input inside this scene's dialog.
    event.stopPropagation();
  }

  overlay.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (event.target === overlay || button?.classList.contains('garden-h4-close')) { close(); return; }
    if (button?.dataset.item) {
      const id = button.dataset.item;
      layout[id] = (layout[id] + Number(button.dataset.step) + 2) % 2;
      paint();
    }
    if (button === saveButton && !saveButton.disabled) {
      const changed = ITEMS.some(({ id }) => layout[id] !== record.layout[id]);
      let saved;
      try { saved = saveCourtyard(persistence, layout); }
      catch {
        feedback.hidden = false;
        feedback.textContent = '暂时无法保存，请稍后再试。';
        return;
      }
      record = saved.state;
      if (changed) markEndingMilestone('gardenArrange');
      if (saved.firstCompletion) onComplete({ activity: 'H4', dimension: 'H', points: H4_POINTS, layout: { ...layout } });
      close();
    }
  });

  return {
    get active() { return open; },
    get state() { return { ...record, layout: { ...record.layout } }; },
    open() {
      if (disposed || open) return;
      record = loadCourtyard(persistence); layout = { ...record.layout }; paint();
      returnFocus = doc.activeElement;
      onOpen(); open = true; overlay.hidden = false;
      doc.addEventListener('keydown', onKey, true);
      overlay.querySelector('.garden-h4-close').focus({ preventScroll: true });
    },
    close,
    dispose() { close(); disposed = true; overlay.remove(); },
  };
}
