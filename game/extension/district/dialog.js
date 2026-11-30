export function districtDialog(root, zh, en, choices, cancel, drawing=null) {
  const shade=document.createElement('div');shade.className='wd-cover';
  const sheet=document.createElement('section');sheet.className='wd-sheet';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label',zh);
  const plate=document.createElement('div');plate.className='wd-plate';
  const rim=document.createElement('div');rim.className='wd-rim';
  const area=document.createElement('div');area.className='wd-text';
  if(drawing){const canvas=document.createElement('canvas');canvas.width=300;canvas.height=78;canvas.setAttribute('aria-label','工作装备 / Complete work kit');canvas.style.cssText='display:block;width:150px;height:39px;margin-bottom:10px';drawing(canvas.getContext('2d'));area.append(canvas);}
  for(const [lang,text] of [['zh-CN',zh],['en',en]]) {
    const line=document.createElement('p');line.lang=lang;line.textContent=text;area.append(line);
  }
  const actions=document.createElement('div');actions.className='wd-actions';area.append(actions);
  let closed=false;
  function close() {
    if(closed) return;
    closed=true;document.removeEventListener('keydown',key,true);shade.remove();cancel?.();
  }
  function key(event) {
    if(event.code==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
    if(event.code==='KeyE'||event.code==='Space'){event.stopImmediatePropagation();if(event.code==='KeyE')event.preventDefault();}
    if(event.code==='ArrowRight'||event.code==='ArrowLeft'){event.preventDefault();event.stopImmediatePropagation();const buttons=[...actions.children],i=buttons.indexOf(document.activeElement);buttons[(i+(event.code==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus();}
    if(event.code==='Tab'){event.preventDefault();event.stopImmediatePropagation();const buttons=[...actions.children],i=buttons.indexOf(document.activeElement);buttons[(i+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}
  }
  for(const [label,translation,choose] of choices) {
    const button=document.createElement('button');button.type='button';button.textContent=label;
    const small=document.createElement('span');small.lang='en';small.textContent=translation;button.append(small);
    button.onclick=()=>{close();choose?.();};actions.append(button);
  }
  rim.append(area);plate.append(rim);sheet.append(plate);shade.append(sheet);root.append(shade);
  document.addEventListener('keydown',key,true);actions.firstElementChild.focus({preventScroll:true});
  return close;
}
