const lines = {
  'zh-CN': {
    name: '小禾', intro: '我是今天新来的，有点不敢自己进教室。你能陪我走到前面的蓝色双开门吗？',
    accept: '好呀，我们一起走。', decline: '我现在有点事。', next: '继续',
    accepted: '谢谢你。我已经在这里站了好久。', arrived: '就是这里了。谢谢你陪我，我可以自己进去了。',
  },
  en: {
    name: 'Xiaohe', intro: 'I’m new here, and I’m nervous about going to class alone. Could you walk me to the blue double doors?',
    accept: 'Of course. Let’s go.', decline: 'I’m busy right now.', next: 'Continue',
    accepted: 'Thank you. I’ve been standing here for a while.', arrived: 'This is it. Thanks for walking with me. I can go in now.',
  },
};

export function createSchoolDialogue(root, { clearInput, focusGame, locale }) {
  const doc = root.ownerDocument;
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./school-dialogue.css?v=20261130', import.meta.url).href;
  doc.head.append(stylesheet);

  const dialog = doc.createElement('dialog');
  dialog.className = 'school-dialogue';
  dialog.setAttribute('aria-labelledby', 'school-speaker');
  dialog.setAttribute('aria-describedby', 'school-line');
  dialog.innerHTML = `<div class="school-dialogue-content">
    <h2 id="school-speaker"></h2>
    <p id="school-line" aria-live="polite"></p>
    <div class="school-dialogue-choices">
      <button type="button" data-school-choice="accept"></button>
      <button type="button" data-school-choice="decline"></button>
    </div>
  </div>`;
  root.append(dialog);
  const speaker = dialog.querySelector('#school-speaker');
  const line = dialog.querySelector('#school-line');
  const primary = dialog.querySelector('[data-school-choice=accept]');
  const decline = dialog.querySelector('[data-school-choice=decline]');
  let accept, choosing;

  function close() {
    if (!dialog.open) return;
    dialog.close();
    clearInput();
    focusGame();
  }

  function show(page, onAccept) {
    const language = locale() === 'en' ? 'en' : 'zh-CN';
    const text = lines[language];
    choosing = page === 'intro';
    accept = onAccept;
    dialog.lang = language;
    speaker.textContent = text.name;
    line.textContent = text[page];
    primary.textContent = choosing ? text.accept : text.next;
    decline.textContent = text.decline;
    decline.hidden = !choosing;
    clearInput();
    if (!dialog.open) dialog.showModal();
    primary.focus({ preventScroll: true });
  }

  primary.addEventListener('click', () => {
    if (choosing) {
      accept();
      show('accepted');
    } else close();
  });
  decline.addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.code === 'Escape' || (!choosing && event.code === 'KeyE' && !event.repeat)) {
      event.preventDefault();
      close();
    }
  });

  return { get active() { return dialog.open; }, show };
}
