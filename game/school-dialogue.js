const lines = {
  intro: [
    '我是今天新来的，有点不敢自己进教室。你能陪我走到前面的蓝色双开门吗？',
    'I’m new here, and I’m nervous about going to class alone. Could you walk me to the blue double doors?',
  ],
  accepted: [
    '谢谢你。我已经在这里站了好久。',
    'Thank you. I’ve been standing here for a while.',
  ],
  arrived: [
    '就是这里了。谢谢你陪我，我可以自己进去了。',
    'This is it. Thanks for walking with me. I can go in now.',
  ],
};

export function createSchoolDialogue(root, { clearInput, focusGame }) {
  const doc = root.ownerDocument;
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./school-dialogue.css?v=20261130-school-ui', import.meta.url).href;
  doc.head.append(stylesheet);

  const dialog = doc.createElement('dialog');
  dialog.className = 'school-dialogue';
  dialog.setAttribute('aria-label', '学校对话 / School dialogue');
  dialog.setAttribute('aria-describedby', 'school-line');
  dialog.innerHTML = `<div class="school-dialogue-content">
    <div id="school-line" class="school-dialogue-lines" aria-live="polite">
      <p lang="zh-CN"></p>
      <p lang="en"></p>
    </div>
    <div class="school-dialogue-choices">
      <button type="button" class="school-dialogue-button" data-school-choice="accept">
        <span lang="zh-CN">好呀，一起走</span>
        <span lang="en">Sure, let’s go.</span>
      </button>
      <button type="button" class="school-dialogue-button" data-school-choice="decline">
        <span lang="zh-CN">我现在有点事</span>
        <span lang="en">Maybe later.</span>
      </button>
    </div>
    <button type="button" class="school-dialogue-button school-dialogue-next" aria-label="继续 / Continue" data-school-choice="continue" hidden>
      <span class="school-dialogue-arrow" aria-hidden="true"></span>
    </button>
  </div>`;
  root.append(dialog);
  const [chinese, english] = dialog.querySelectorAll('#school-line p');
  const choices = dialog.querySelector('.school-dialogue-choices');
  const agree = dialog.querySelector('[data-school-choice=accept]');
  const decline = dialog.querySelector('[data-school-choice=decline]');
  const next = dialog.querySelector('[data-school-choice=continue]');
  let accept, choosing;

  function close() {
    if (!dialog.open) return;
    dialog.close();
    clearInput();
    focusGame();
  }

  function show(page, onAccept) {
    choosing = page === 'intro';
    accept = onAccept;
    [chinese.textContent, english.textContent] = lines[page];
    choices.hidden = !choosing;
    next.hidden = choosing;
    clearInput();
    if (!dialog.open) dialog.showModal();
    (choosing ? agree : next).focus({ preventScroll: true });
  }

  agree.addEventListener('click', () => {
    accept();
    show('accepted');
  });
  decline.addEventListener('click', close);
  next.addEventListener('click', close);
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
