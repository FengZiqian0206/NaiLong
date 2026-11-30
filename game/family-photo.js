const frontURL = new URL('./assets/home/family-photo-front.webp', import.meta.url).href;

export function createFamilyPhoto(root, { clearInput, focusGame }) {
  const doc = root.ownerDocument;
  const stylesheet = doc.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./family-photo.css?v=20261201-note', import.meta.url).href;
  doc.head.append(stylesheet);

  const dialog = doc.createElement('dialog');
  dialog.className = 'family-photo-dialog';
  dialog.setAttribute('aria-label', '全家福 / Family photo');
  dialog.innerHTML = `<div class="family-photo-shell">
    <div class="family-photo-card">
      <div class="family-photo-sides" id="family-photo-sides">
        <div class="family-photo-front">
          <img alt="三个小精灵的全家福 / A family portrait of three spirits" width="1090" height="747" draggable="false">
        </div>
        <blockquote class="family-photo-note" aria-hidden="true">
          <p lang="zh-Hans">拍照前说好，<wbr>三个都要看镜头。<wbr>刚数到三，<wbr>小家伙就往前一凑，<wbr>把脸挤到了正中间。<wbr>我们一看照片，<wbr>都说就留这张！</p>
          <p lang="en">We all agreed to look at the camera. On three, our little one leaned in and stole the show. The moment we saw the photo, we knew it was a keeper!</p>
        </blockquote>
      </div>
    </div>
    <div class="family-photo-actions">
      <button type="button" data-photo-action="flip" aria-controls="family-photo-sides">
        <span lang="zh-Hans">翻到背面，看看写了什么</span>
        <span lang="en">Turn the photo over</span>
      </button>
      <button type="button" data-photo-action="continue">
        <span lang="zh-Hans">放好照片，继续出发</span>
        <span lang="en">Put it back and continue</span>
      </button>
    </div>
  </div>`;
  root.append(dialog);

  const front = dialog.querySelector('.family-photo-front');
  const note = dialog.querySelector('.family-photo-note');
  const image = front.querySelector('img');
  const flip = dialog.querySelector('[data-photo-action=flip]');
  const [flipZh, flipEn] = flip.querySelectorAll('span');

  function showSide(back) {
    dialog.dataset.side = back ? 'back' : 'front';
    front.setAttribute('aria-hidden', String(back));
    note.setAttribute('aria-hidden', String(!back));
    flipZh.textContent = back ? '翻回正面' : '翻到背面，看看写了什么';
    flipEn.textContent = back ? 'Back to the front' : 'Turn the photo over';
  }

  function close() {
    if (!dialog.open) return;
    dialog.close();
    clearInput();
    focusGame();
  }

  flip.addEventListener('click', () => showSide(dialog.dataset.side !== 'back'));
  dialog.querySelector('[data-photo-action=continue]').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.code === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  return {
    get active() { return dialog.open; },
    show() {
      if (dialog.open) return;
      if (!image.hasAttribute('src')) image.src = frontURL;
      showSide(false);
      clearInput();
      dialog.showModal();
      flip.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    },
  };
}
