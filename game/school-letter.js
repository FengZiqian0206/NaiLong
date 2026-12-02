export function createSchoolLetter(root, { clearInput, focusGame, onComplete }) {
  const doc = root.ownerDocument;
  let dialog, imageURL, complete = false;

  function show(blob) {
    if (dialog?.open) return;
    if (!doc.querySelector('link[data-school-letter]')) {
      const style = doc.createElement('link');
      style.rel = 'stylesheet';
      style.dataset.schoolLetter = '';
      style.href = new URL('./school-letter.css', import.meta.url).href;
      doc.head.append(style);
    }
    const order = [2, 0, 1];
    let selected = null, ready = false;
    dialog = doc.createElement('dialog');
    dialog.className = 'school-letter';
    dialog.setAttribute('aria-labelledby', 'school-letter-title');
    dialog.innerHTML = `<h2 id="school-letter-title">一封未寄出的信 <i>An unsent letter</i></h2>
      <p aria-live="polite">依次点选两片交换位置，拼回这封信。<br>Choose two pieces to swap their places.</p>
      <div class="school-letter-pieces"></div>
      <button type="button" class="school-letter-close">放回信件 · Put it back</button>`;
    root.append(dialog);
    const board = dialog.querySelector('.school-letter-pieces');
    const message = dialog.querySelector('p');
    const closeButton = dialog.querySelector('.school-letter-close');
    imageURL = URL.createObjectURL(blob);
    const img = new Image();
    img.src = imageURL;
    board.style.setProperty('--letter-image', 'url("' + imageURL + '")');
    const parts = order.map((_, index) => {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.addEventListener('click', () => select(index));
      board.append(btn);
      return btn;
    });

    function update() {
      for (const [i, btn] of parts.entries()) {
        btn.style.backgroundPosition = 'center ' + (order[i] * 50) + '%';
        btn.setAttribute('aria-pressed', String(i === selected));
        const location = ['上段 / Heading', '中段 / Message', '下段 / Envelope seal'][order[i]];
        btn.setAttribute('aria-label', '位置 / Position ' + (i + 1) + ' · ' + location);
        btn.disabled = !ready || complete;
      }
    }
    function select(index) {
      if (!ready || complete) return;
      if (selected === null) selected = index;
      else {
        [order[index], order[selected]] = [order[selected], order[index]];
        selected = null;
        if (order.every((piece, slot) => piece === slot)) {
          complete = true;
          onComplete();
          board.classList.add('is-restored');
          message.textContent = '信件已拼好。 / The letter is whole again.';
          closeButton.focus();
        }
      }
      update();
    }
    dialog.addEventListener('close', () => {
      URL.revokeObjectURL(imageURL);
      dialog.remove();
      dialog = null;
      clearInput();
      focusGame();
    }, { once: true });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    closeButton.addEventListener('click', () => dialog.close());
    update();
    clearInput();
    dialog.showModal();
    img.decode().then(() => {
      if (!dialog?.open || img.src !== imageURL) return;
      board.style.setProperty('--strip-ratio', img.naturalWidth + ' / ' + (img.naturalHeight / parts.length));
      ready = true;
      update();
      parts[0].focus();
    }).catch(() => {
      if (dialog?.open && img.src === imageURL) dialog.close();
    });
  }
  return {
    show,
    get complete() { return complete; },
    get active() { return Boolean(dialog?.open); },
    reset() { complete = false; dialog?.close(); },
  };
}
