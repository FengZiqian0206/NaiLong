const stylesheet=new URL('./npc.css?v=20261204-level56',import.meta.url).href;

export function npcDialog(h,{theme,title,text,choices,onCancel=()=>{},drawing=null,onAdvance=null}){
  const doc=h.root.ownerDocument;
  if(!doc.querySelector('link[data-npc-style]')){
    const link=doc.createElement('link');link.rel='stylesheet';link.href=stylesheet;link.dataset.npcStyle='';doc.head.append(link);
  }
  const shade=doc.createElement('div');shade.className='npc-conversation';shade.dataset.theme=theme;
  const panel=doc.createElement('section');panel.className='npc-conversation-panel';
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);
  function bilingual(node,value){
    for(const [i,part] of (Array.isArray(value)?value:[value]).entries()){
      const span=doc.createElement('span');span.lang=i?'en':'zh-CN';span.textContent=part;node.append(span);
    }
  }
  const name=doc.createElement('strong');name.className='npc-conversation-name';bilingual(name,title);
  const line=doc.createElement('p');bilingual(line,text);
  const actions=doc.createElement('div');actions.className='npc-conversation-actions';
  const exit=doc.createElement('button');exit.type='button';exit.className='npc-conversation-close';exit.textContent='×';exit.setAttribute('aria-label','关闭 / Close · Esc');
  panel.append(name,line,actions,exit);shade.append(panel);h.root.append(shade);
  if(drawing){const canvas=doc.createElement('canvas');canvas.width=480;canvas.height=220;canvas.className='npc-memory-object';canvas.setAttribute('aria-label','回忆中的小物件 / Objects from a memory');panel.insertBefore(canvas,line);drawing(canvas.getContext('2d'));}
  let closed=false;
  const siblings=[...h.root.children].filter(node=>node!==shade&&!node.inert);
  function close(cancelled=true){
    if(closed)return;closed=true;
    doc.removeEventListener('keydown',key,true);doc.removeEventListener('keyup',contain,true);
    for(const node of siblings)if(node.isConnected)node.inert=false;
    shade.remove();h.modal(false);if(cancelled)onCancel();
  }
  function contain(event){event.stopPropagation();}
  function key(event){
    event.stopPropagation();
    if(event.code==='Escape'){event.preventDefault();close();return;}
    if(event.code==='KeyE'){
      event.preventDefault();if(!event.repeat&&choices.length===1)actions.firstElementChild.click();return;
    }
    if(event.code==='Tab'){
      const buttons=[...actions.children,exit],i=buttons.indexOf(doc.activeElement);
      if(event.shiftKey&&i<=0||!event.shiftKey&&i===buttons.length-1){event.preventDefault();buttons[event.shiftKey?buttons.length-1:0].focus();}
    }else if(!['Enter','Space'].includes(event.code))event.preventDefault();
  }
  for(const choice of choices){
    const button=doc.createElement('button');button.type='button';bilingual(button,choice.label);
    button.addEventListener('click',()=>{close(false);choice.choose?.();});actions.append(button);
  }
  exit.addEventListener('click',()=>close());shade.addEventListener('click',event=>{if(event.target===shade)close();});
  if(onAdvance)panel.addEventListener('click',event=>{if(!event.target.closest('button')){close(false);onAdvance();}});
  h.modal(true);for(const node of siblings)node.inert=true;
  doc.addEventListener('keydown',key,true);doc.addEventListener('keyup',contain,true);
  actions.firstElementChild.focus({preventScroll:true});
  return close;
}
