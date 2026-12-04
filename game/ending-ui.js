import { playEndingTheme, stopEndingTheme } from './ending-audio.js';

const types = {
  exploration: {
    label: 'Exploration', zhLabel: '探索', zh: '好奇的探索家', en: 'Curious Explorer', sentence: 'You are a Curious Explorer.',
    story: '未知总能吸引你。你喜欢自由探索，亲手发现藏在世界里的惊喜。',
    translation: 'You’re drawn to the unknown, finding joy in exploring freely and uncovering hidden surprises.',
    meme: '贝尔·格里尔斯观察手中的幼虫 / Bear Grylls holds up a grub',
  },
  narrative: {
    label: 'Narrative', zhLabel: '叙事', zh: '沉浸的梦想家', en: 'Imaginative Dreamer', sentence: 'You are an Imaginative Dreamer.',
    story: '你容易被故事打动，喜欢走进角色的世界，让想象带你远行。',
    translation: 'Stories draw you in. You love stepping into characters’ lives and letting your imagination wander.',
    meme: '《堂吉诃德》书封 / Don Quixote book cover',
  },
  challenge: {
    label: 'Challenge', zhLabel: '挑战', zh: '坚定的挑战者', en: 'Determined Challenger', sentence: 'You are a Determined Challenger.',
    story: '挑战让你充满动力。你享受寻找方法，在一次次尝试中突破自己。',
    translation: 'Challenges motivate you. You enjoy finding solutions and pushing your limits with every attempt.',
    meme: '肯尼迪与登月火箭 / Kennedy and the Moon mission',
  },
  collection: {
    label: 'Collection', zhLabel: '收藏', zh: '目标明确的收藏家', en: 'Goal-Driven Collector', sentence: 'You are a Goal-Driven Collector.',
    story: '你喜欢看得见的进步，享受积累收获、补齐收藏和达成目标的满足。',
    translation: 'You love visible progress and the satisfaction of gathering rewards, completing collections, and reaching goals.',
    meme: '收藏者展示成排的杯子 / A collector shows off rows of cups',
  },
  brotherhood: {
    label: 'Brotherhood', zhLabel: '互助', zh: '朋友的好帮手', en: 'Caring Companion', sentence: 'You are a Caring Companion.',
    story: '你在意旅途中遇见的人，愿意伸出援手，也珍惜陪伴与联结。',
    translation: 'You care about those you meet, readily offering help and finding meaning in companionship.',
    meme: '《速度与激情》的伙伴并肩而立 / The Fast & Furious crew together',
  },
  competition: {
    label: 'Competition', zhLabel: '竞技', zh: '热情的竞争者', en: 'Spirited Competitor', sentence: 'You are a Spirited Competitor.',
    story: '竞争能点燃你的热情。你愿意登场较量，争取名次，让努力被看见。',
    translation: 'Competition sparks your energy. You welcome a contest and strive to earn your place and recognition.',
    meme: '车手们面对面准备较量 / Racers face off',
  },
  sensation: {
    label: 'Sensation', zhLabel: '体验', zh: '活力的体验派', en: 'Seeker of Fresh Experiences', sentence: 'You are a Seeker of fresh experiences.',
    story: '你追随刺激与新鲜感，享受动作、声音和光影带来的即时快乐。',
    translation: 'You’re drawn to excitement, enjoying the immediate rush of movement, sound, and light.',
    meme: '汤姆猫露出兴奋的笑容 / Tom grinning',
  },
  leisure: {
    label: 'Leisure', zhLabel: '闲趣', zh: '悠然的生活家', en: 'Peaceful Soul', sentence: 'You are a Peaceful Soul.',
    story: '你珍惜自己的节奏，善于从照料、整理和简单日常中找到快乐。',
    translation: 'You value your own pace, finding joy in caring, tending, and life’s simple routines.',
    meme: 'C罗悠闲地喝饮料 / Ronaldo takes a drink',
  },
};

const soundPreference = 'nailong-ending-sound';
const innerRadius = 20;
const keys = Object.keys(types);
const asset = (folder, key) => new URL(`./assets/ending/${folder}/${key}.webp`, import.meta.url).href;
const compass = '<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false"><circle cx="40" cy="40" r="15" fill="none" stroke="currentColor" stroke-width=".8"/><g fill="currentColor"><path d="m40 1 4.5 32L59 21 47 36l32 4-32 4L59 59 44.5 47 40 79l-4.5-32L21 59l12-15L1 40l32-4-12-15 14.5 12z"/><path fill="#fff6de" d="m40 9 0 31 3.4-6.2zm0 31 30 0-23.6-3.1zm0 0v30l-3.4-23.6zm0 0H10l23 3z"/></g></svg>';
const edge = '<svg class="ending-border" viewBox="0 0 1000 640" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M61 14H939Q947 39 982 56V584Q947 601 939 626H61Q53 601 18 584V56Q53 39 61 14Z"/><path d="M66 20H934Q947 46 976 60V580Q947 594 934 620H66Q53 594 24 580V60Q53 46 66 20Z"/></svg>';
const frame = `${edge}<span class="ending-compass ending-compass-north">${compass}</span>`;
const closeButton = '<button class="ending-x" type="button" data-dismiss aria-label="关闭 / Close" title="关闭 / Close"><span aria-hidden="true">×</span></button>';

function formatScore(value) {
  return Number(value.toFixed(2)).toString();
}

// Reserve the center for the portrait. The inner octagon is zero and each
// concentric step adds five points, up to the outer twenty-point octagon.
function chartPoint(index, radius) {
  const angle = Math.PI * (index / 4 - .5);
  return [
    Number((50 + Math.cos(angle) * radius).toFixed(3)),
    Number((50 + Math.sin(angle) * radius).toFixed(3)),
  ];
}

function scoreChart(scores) {
  const inner = innerRadius;
  const outer = 35;
  const axes = keys.map((key, index) => {
    const score = Math.max(0, Math.min(20, Number(scores[key]) || 0));
    return {
      key, index, score,
      start: chartPoint(index, inner),
      end: chartPoint(index, outer),
      point: chartPoint(index, inner + score / 20 * (outer - inner)),
      label: chartPoint(index, 42),
    };
  });
  const grid = [0, 5, 10, 15, 20].map(level => {
    const radius = inner + level / 20 * (outer - inner);
    return `<polygon class="ending-radar-grid" points="${axes.map(axis => chartPoint(axis.index, radius)).join(' ')}"/>`;
  }).join('');
  const spokes = axes.map(({ key, start, end }) =>
    `<line class="ending-radar-spoke" data-axis="${key}" x1="${start[0]}" y1="${start[1]}" x2="${end[0]}" y2="${end[1]}"/>`
  ).join('');
  const outline = axes.map(axis => axis.point).join(' ');
  const hole = axes.map(axis => axis.start).join(' ');
  const stars = axes.map(({ key, point }) =>
    `<path class="ending-radar-point" data-axis="${key}" transform="translate(${point.join(' ')})" d="M0 -1.15 Q.18 -.2 1.12 0 Q.18 .2 0 1.15 Q-.18 .2 -1.12 0 Q-.18 -.2 0 -1.15Z"/>`
  ).join('');
  const labels = axes.map(({ key, score, label }) => {
    const type = types[key];
    return `<button type="button" class="ending-axis ending-score-row" data-type="${key}" style="left:${label[0]}%;top:${label[1]}%" aria-haspopup="dialog" aria-label="${type.label}, ${formatScore(score)} / 20, ${type.zh}"><span class="ending-axis-zh" lang="zh-Hans">${type.zhLabel}</span><i lang="en">${type.label}</i></button>`;
  }).join('');
  return `<svg class="ending-radar" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <circle class="ending-radar-rim" cx="50" cy="50" r="48" fill="none" stroke="currentColor" stroke-width=".09" opacity=".5"/>
    <circle class="ending-radar-ticks" cx="50" cy="50" r="47.35" pathLength="96" fill="none" stroke="currentColor" stroke-width=".6" stroke-dasharray=".05 .95" opacity=".5"/>
    ${grid}${spokes}
    <path class="ending-radar-field" fill-rule="evenodd" d="M${outline}Z M${hole}Z"/>
    <polygon class="ending-radar-outline" points="${outline}"/>
    ${stars}
  </svg><div class="ending-scores">${labels}</div>`;
}

function portrait(key, className = '') {
  const type = types[key];
  return `<img class="${className}" src="${asset('portraits', key)}" alt="${type.zh} / ${type.en}" decoding="async" draggable="false">`;
}

function readSound() {
  try { return localStorage.getItem(soundPreference) !== 'off'; }
  catch { return true; }
}

let stylesReady;
function loadStyles() {
  if (stylesReady) return stylesReady;
  let link = document.getElementById('ending-result-styles');
  stylesReady = new Promise((resolve, reject) => {
    if (link?.sheet) return resolve();
    if (!link) {
      link = document.createElement('link');
      link.id = 'ending-result-styles';
      link.rel = 'stylesheet';
      link.href = new URL('./ending-ui.css?v=20261205-close-controls', import.meta.url).href;
    }
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', () => reject(new Error('Could not load ending styles.')), { once: true });
    if (!link.isConnected) document.head.append(link);
  }).catch(error => {
    link.remove();
    stylesReady = undefined;
    throw error;
  });
  return stylesReady;
}

let dismissPrevious;

export function showEndingResults({ scores, winners, onClose, audio = true }) {
  dismissPrevious?.(false);

  const leaders = [...new Set(winners)].filter(key => keys.includes(key));
  const hybrid = leaders.length > 1;
  let selected = leaders[0];
  let currentDetail;
  let fromGallery = false;
  let soundOn = readSound();
  let opener;
  const wasFocused = document.activeElement;
  const active = new AbortController();
  const results = document.createElement('dialog');
  results.className = 'ending-results';
  results.setAttribute('aria-labelledby', 'ending-results-title');
  const chart = scoreChart(scores);
  results.innerHTML = `<section class="ending-sheet">${chart}
    <h1 id="ending-results-title" class="ending-sr" tabindex="-1">旅程结算 / Journey results</h1>
    <div class="ending-id">
      <div class="ending-hero"></div>
      <div class="ending-names" data-multiple="${hybrid}">
        ${hybrid ? '<button type="button" class="ending-cycle" data-cycle="-1" aria-controls="ending-type-title" aria-label="上一个并列类型 / Previous tied type"><span aria-hidden="true"></span></button>' : ''}
        ${leaders.length ? '<button type="button" id="ending-type-title" class="ending-title" aria-haspopup="dialog"><strong lang="zh-Hans"></strong><i lang="en"></i></button>' : '<div class="ending-title"><strong lang="zh-Hans">未定的旅人</strong><i lang="en">Unwritten Journey</i></div>'}
        ${hybrid ? '<button type="button" class="ending-cycle" data-cycle="1" aria-controls="ending-type-title" aria-label="下一个并列类型 / Next tied type"><span aria-hidden="true"></span></button>' : ''}
      </div>
      ${hybrid ? '<p class="ending-hybrid"><strong lang="zh-Hans">你是复合型玩家</strong><i lang="en">You’re a hybrid player.</i></p><span class="ending-sr" data-type-status aria-live="polite" aria-atomic="true"></span>' : ''}
    <div class="ending-actions"><button type="button" class="ending-action" data-gallery aria-haspopup="dialog"><span aria-hidden="true">✧</span><span lang="zh-Hans">玩家图鉴</span><i lang="en">Player gallery</i></button>
    ${onClose ? '<button type="button" class="ending-action ending-return" data-return><span lang="zh-Hans">再走一次</span><i lang="en">Play again</i></button>' : ''}</div>
    </div>
  </section>`;

  const overlay = document.createElement('dialog');
  overlay.className = 'ending-popup';
  overlay.setAttribute('aria-labelledby', 'ending-popup-title');
  const host = document.fullscreenElement || document.getElementById('game') || document.body;
  host.append(results);
  results.append(overlay);
  const sheet = results.querySelector('.ending-sheet');
  const identity = results.querySelector('.ending-id');
  const hero = results.querySelector('.ending-hero');
  const names = results.querySelector('.ending-names');
  const title = names.querySelector('#ending-type-title');
  const status = results.querySelector('[data-type-status]');
  const scoreRows = results.querySelectorAll('.ending-score-row');
  const markers = results.querySelectorAll('[data-axis]');

  function fitIdentity() {
    const centerX = identity.offsetWidth / 2;
    const centerY = identity.offsetHeight / 2;
    const safeRadius = sheet.clientWidth * innerRadius / 100 - 5;
    const slant = Math.SQRT2 - 1;
    let requiredRadius = 0;
    // Each visible group's four corners must fit inside the first octagon.
    for (const part of identity.children) {
      if (part === status) continue;
      const x = Math.max(centerX - part.offsetLeft, part.offsetLeft + part.offsetWidth - centerX);
      const y = Math.max(centerY - part.offsetTop, part.offsetTop + part.offsetHeight - centerY);
      requiredRadius = Math.max(requiredRadius, x + slant * y, y + slant * x);
    }
    if (safeRadius > 0 && requiredRadius > 0) {
      identity.style.setProperty('--identity-scale', Math.min(1, safeRadius / requiredRadius));
    }
  }
  const identityObserver = new ResizeObserver(fitIdentity);

  function selectHero(key) {
    selected = key;
    hero.innerHTML = key ? portrait(key) : compass;
    if (title) {
      title.dataset.type = key;
      title.querySelector('strong').textContent = types[key].zh;
      title.querySelector('i').textContent = types[key].en;
    }
    if (status) status.textContent = `${types[key].zh} / ${types[key].en} (${leaders.indexOf(key) + 1}/${leaders.length})`;
    for (const marker of markers) marker.toggleAttribute('data-active', marker.dataset.axis === key);
    for (const row of scoreRows) {
      if (row.dataset.type === key) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }
    if (results.open) fitIdentity();
  }
  function cycleHero(step) {
    const index = (leaders.indexOf(selected) + step + leaders.length) % leaders.length;
    selectHero(leaders[index]);
  }
  selectHero(selected);

  function startDetailMusic() {
    if (audio && currentDetail && soundOn && !document.hidden) playEndingTheme(currentDetail);
  }

  function stopDetailMusic() {
    if (audio) stopEndingTheme();
  }

  function closeOverlay() {
    stopDetailMusic();
    currentDetail = undefined;
    if (overlay.open) overlay.close();
    overlay.innerHTML = '';
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  function openOverlay(mode) {
    overlay.dataset.mode = mode;
    if (!overlay.open) overlay.showModal();
    overlay.scrollTop = 0;
    overlay.querySelector('h2').focus({ preventScroll: true });
  }

  function showGallery(returnToKey) {
    stopDetailMusic();
    currentDetail = undefined;
    fromGallery = true;
    const cards = keys.map(key => `<button type="button" class="ending-cat-card" data-card="${key}" aria-haspopup="dialog">${portrait(key)}<strong lang="zh-Hans">${types[key].zh}</strong><i lang="en">${types[key].en}</i></button>`).join('');
    overlay.innerHTML = `<section class="ending-paper ending-popup-paper">${frame}${closeButton}<h2 id="ending-popup-title" class="ending-gallery-title" tabindex="-1"><span lang="zh-Hans">玩家图鉴</span><i lang="en">Player gallery</i></h2><div class="ending-cat-grid">${cards}</div></section>`;
    openOverlay('gallery');
    if (returnToKey) overlay.querySelector(`[data-card="${returnToKey}"]`).focus({ preventScroll: true });
  }

  function soundLabel() {
    const button = overlay.querySelector('[data-sound]');
    button.setAttribute('aria-pressed', String(soundOn));
    button.innerHTML = `<span aria-hidden="true">${soundOn ? '♫' : '♩'}</span><span lang="zh-Hans">配乐${soundOn ? '开' : '关'}</span><i lang="en">Music ${soundOn ? 'on' : 'off'}</i>`;
  }

  function showDetail(key, viaGallery) {
    stopDetailMusic();
    currentDetail = key;
    fromGallery = viaGallery;
    const type = types[key];
    overlay.innerHTML = `<article class="ending-paper ending-popup-paper ending-detail">${frame}
      <div class="ending-detail-copy"><div class="ending-detail-label"><span aria-hidden="true">✧</span> ${type.label}</div>
        <h2 id="ending-popup-title" tabindex="-1"><span lang="zh-Hans">你是${type.zh}</span><i lang="en">${type.sentence}</i></h2>
        <div class="ending-detail-rule" aria-hidden="true"></div><p lang="zh-Hans">${type.story}</p><p lang="en">${type.translation}</p>
      </div><div class="ending-detail-media"><img class="ending-meme" src="${asset('memes', key)}" alt="${type.meme}"></div>
      <div class="ending-detail-actions">
        <button class="ending-action" type="button" data-back><span aria-hidden="true">‹</span><span lang="zh-Hans">${viaGallery ? '返回图鉴' : '返回结算'}</span><i lang="en">${viaGallery ? 'Back to gallery' : 'Back to results'}</i></button>
        ${audio ? '<button class="ending-action" type="button" data-sound></button>' : ''}
      </div>
    </article>`;
    if (audio) soundLabel();
    openOverlay('detail');
    startDetailMusic();
  }

  function dismiss(notify = true) {
    if (active.signal.aborted) return;
    active.abort();
    identityObserver.disconnect();
    stopDetailMusic();
    if (overlay.open) overlay.close();
    if (results.open) results.close();
    results.remove();
    if (dismissPrevious === dismiss) dismissPrevious = undefined;
    if (wasFocused?.isConnected) wasFocused.focus({ preventScroll: true });
    if (notify) onClose?.();
  }
  dismissPrevious = dismiss;

  overlay.addEventListener('click', event => {
    event.stopPropagation();
    const button = event.target.closest('button');
    if (!button) {
      if (event.target === overlay) {
        const r = overlay.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeOverlay();
      }
      return;
    }
    if (button.hasAttribute('data-dismiss')) closeOverlay();
    else if (button.dataset.card) showDetail(button.dataset.card, true);
    else if (button.hasAttribute('data-back')) back();
    else if (button.hasAttribute('data-sound')) {
      soundOn = !soundOn;
      try { localStorage.setItem(soundPreference, soundOn ? 'on' : 'off'); } catch { /* Sound still works with storage disabled. */ }
      soundLabel();
      if (soundOn) startDetailMusic(); else stopDetailMusic();
    }
  });
  results.addEventListener('click', event => {
    event.stopPropagation();
    const button = event.target.closest('button');
    if (!button) return;
    opener = button;
    if (button.dataset.cycle) cycleHero(Number(button.dataset.cycle));
    else if (button.hasAttribute('data-gallery')) showGallery();
    else if (button.hasAttribute('data-return')) dismiss();
    else if (button.dataset.type) {
      if (selected !== button.dataset.type && leaders.includes(button.dataset.type)) selectHero(button.dataset.type);
      showDetail(button.dataset.type, false);
    }
  });
  function back() {
    if (currentDetail && fromGallery) showGallery(currentDetail); else closeOverlay();
  }
  overlay.addEventListener('cancel', event => {
    event.preventDefault();
    back();
  });
  results.addEventListener('cancel', event => event.preventDefault());
  results.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (overlay.open && !event.repeat) back();
    } else if (hybrid && names.contains(event.target) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      cycleHero(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  for (const name of ['keyup', 'pointerdown', 'pointerup', 'wheel']) {
    results.addEventListener(name, event => event.stopPropagation());
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopDetailMusic(); else startDetailMusic();
  }, { signal: active.signal });
  window.addEventListener('pagehide', stopDetailMusic, { signal: active.signal });
  // Keep the dialog closed until its CSS and initial portrait are ready. The
  // first visit must never paint the browser's unstyled default dialog.
  const image = hero.querySelector('img');
  dismiss.ready = Promise.all([loadStyles(), image?.decode().catch(() => {})]).then(() => {
    if (active.signal.aborted) return;
    results.showModal();
    fitIdentity();
    identityObserver.observe(sheet);
    identityObserver.observe(identity);
    results.querySelector('h1').focus({ preventScroll: true });
  }).catch(error => {
    dismiss(false);
    throw error;
  });
  return dismiss;
}
