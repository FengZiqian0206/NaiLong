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
  raceInvite: [
    '要和我来一场竞速赛吗？前面的格子旗就是终点！',
    'Want to race? The checkered flag ahead is the finish!',
  ],
  raceWon: ['你先冲线，赢啦！', 'You crossed first. You win!'],
  raceLost: ['我先到啦，再来一场吗？', 'I crossed first. Want a rematch?'],
  raceTie: ['同时到达，平局！', 'We crossed together. It’s a tie!'],
};
const rematchChoices = [['再比一次', 'Race again'], ['继续探索', 'Keep exploring']];
const choiceLabels = {
  intro: [['好呀，一起走', 'Sure, let’s go.'], ['我现在有点事', 'Maybe later.']],
  raceInvite: [['开始比赛', 'Let’s race.'], ['下次再比', 'Maybe later.']],
  raceWon: rematchChoices,
  raceLost: rematchChoices,
  raceTie: rematchChoices,
};

export function createSchoolDialogue(root, { clearInput, focusGame }) {
  const doc = root.ownerDocument;
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./school-dialogue.css?v=20261130-race', import.meta.url).href;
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
        <span lang="zh-CN"></span>
        <span lang="en"></span>
      </button>
      <button type="button" class="school-dialogue-button" data-school-choice="decline">
        <span lang="zh-CN"></span>
        <span lang="en"></span>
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
  const agreeLabels = agree.querySelectorAll('span');
  const declineLabels = decline.querySelectorAll('span');
  let currentPage, accept, afterDismiss;

  function close() {
    if (!dialog.open) return;
    dialog.close();
    currentPage = accept = afterDismiss = null;
    clearInput();
    focusGame();
  }

  function dismiss() {
    const callback = afterDismiss;
    close();
    callback?.();
  }

  function show(page, onAccept, onDismiss) {
    const labels = choiceLabels[page];
    currentPage = page;
    accept = onAccept;
    afterDismiss = onDismiss;
    [chinese.textContent, english.textContent] = lines[page];
    if (labels) {
      [agreeLabels[0].textContent, agreeLabels[1].textContent] = labels[0];
      [declineLabels[0].textContent, declineLabels[1].textContent] = labels[1];
    }
    choices.hidden = !labels;
    next.hidden = Boolean(labels);
    clearInput();
    if (!dialog.open) dialog.showModal();
    (labels ? agree : next).focus({ preventScroll: true });
  }

  agree.addEventListener('click', () => {
    const callback = accept;
    if (currentPage === 'intro') {
      callback();
      show('accepted');
    } else {
      close();
      callback?.();
    }
  });
  decline.addEventListener('click', dismiss);
  next.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.code === 'Escape' || (choices.hidden && event.code === 'KeyE' && !event.repeat)) {
      event.preventDefault();
      dismiss();
    }
  });

  return { get active() { return dialog.open; }, show };
}
