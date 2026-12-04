
import {FURNITURE,SLOTS,canPlace,loadPlacement,savePlacement} from './layout-state.js?v=20261204-level56';
import {markEndingMilestone} from '../../ending-score.js';
const asset=name=>new URL('./assets/'+name,import.meta.url).href;
export function createCourtyard({root=document.body,storage,onOpen=()=>{},onClose=()=>{},onComplete=()=>{}}={}){
 const doc=root.ownerDocument,win=doc.defaultView;
 if(!doc.querySelector('link[data-garden-h4-style]')){const l=doc.createElement('link');l.rel='stylesheet';l.href=new URL('./garden.css?v=20261204-courtyard-frame',import.meta.url).href;l.dataset.gardenH4Style='';doc.head.append(l);}
 const persistence={getItem:key=>(storage??win.localStorage).getItem(key),setItem:(key,value)=>(storage??win.localStorage).setItem(key,value)};
 const overlay=doc.createElement('div');overlay.className='garden-h4';overlay.hidden=true;
 overlay.innerHTML=`<section class="garden-h4-panel" role="dialog" aria-modal="true" aria-label="留给自己的小院 / A garden of your own" tabindex="-1">
 <button class="garden-h4-close" aria-label="关闭 / Close · Esc">×</button>
 <header class="garden-h4-title"><strong>留给自己的小院</strong><span lang="en">A garden of your own</span></header>
 <div class="garden-h4-scene"><div class="garden-h4-picture">
 <img class="garden-h4-background" src="${asset('courtyard-background.png')}" alt="粉紫色花园 / A quiet pastel garden" draggable="false">
 ${FURNITURE.map(item=>`<button class="garden-h4-object" data-object="${item.id}" aria-label="移动${item.zh} / Move ${item.en}"><img src="${asset(item.id+'.png')}" alt="" draggable="false"></button>`).join('')}
 <img class="garden-h4-ghost" alt="放置预览 / Placement preview" hidden>
 ${SLOTS.map((slot,i)=>`<button class="garden-h4-slot" data-slot="${i}" style="left:${slot.x}%;bottom:${slot.bottom}%" aria-label="${slot.zh} / ${slot.en}"><span>${slot.zh}<small lang="en">${slot.en}</small></span></button>`).join('')}
 <div class="garden-h4-lamplight" hidden></div>
 </div><div class="garden-h4-frame" aria-hidden="true" style="border-image-source:url('${asset('ui-frame.svg')}')"></div></div>
 <div class="garden-h4-instruction"><span lang="zh-CN">选一件物品，再选院中的落点。没有标准答案，留下你喜欢的样子。</span><span lang="en">Choose an item, then a place in the garden. Make it feel like home.</span></div>
 <div class="garden-h4-tools">${FURNITURE.map(item=>`<button data-select="${item.id}" aria-pressed="false"><img src="${asset(item.id+'.png')}" alt=""><span>${item.zh}<small lang="en">${item.en}</small></span></button>`).join('')}</div>
 <div class="garden-h4-placement"><p class="garden-h4-feedback" role="status" aria-live="polite"></p><button class="garden-h4-place">放在这里<span lang="en">Place here</span></button></div>
 <div class="garden-h4-bottom"><button class="garden-h4-save">留下这座小院<span lang="en">Save my garden</span></button><button class="garden-h4-rest" hidden>坐一会儿<span lang="en">Stay a while</span></button></div>
 <p class="garden-h4-rest-note" hidden>你可以在这里，慢一点。<span lang="en">There is no hurry. Stay as long as you like.</span></p>
 </section>`;
 root.append(overlay);
 const q=s=>overlay.querySelector(s),all=s=>[...overlay.querySelectorAll(s)];
 let record=loadPlacement(persistence),layout={...record.layout},selected='bench',candidate=null,opened=false,resting=false,returnFocus=null;
 function message(zh,en){q('.garden-h4-feedback').textContent=zh+' / '+en;}
 function position(node,item,slot){const at=SLOTS[slot];node.style.left=at.x+'%';node.style.bottom=at.bottom+'%';node.style.width=item.width+'%';node.style.zIndex=String(10+Math.round(40-at.bottom));}
 function paint(){
  overlay.classList.toggle('is-resting',resting);q('.garden-h4-rest-note').hidden=!resting;
  q('.garden-h4-rest').innerHTML=resting?'继续布置<span lang="en">Keep arranging</span>':'坐一会儿<span lang="en">Stay a while</span>';
  q('.garden-h4-rest').hidden=!record.completed;
  for(const item of FURNITURE){position(q('[data-object="'+item.id+'"]'),item,layout[item.id]);q('[data-object="'+item.id+'"]').classList.toggle('selected',item.id===selected&&!resting);q('[data-select="'+item.id+'"]').setAttribute('aria-pressed',String(item.id===selected));}
  for(const node of all('[data-slot]')){const slot=Number(node.dataset.slot);node.hidden=resting||!FURNITURE.find(x=>x.id===selected).slots.includes(slot);node.disabled=!canPlace(layout,selected,slot);node.classList.toggle('chosen',candidate===slot);}
  const ghost=q('.garden-h4-ghost');ghost.hidden=candidate===null||resting;
  if(candidate!==null){const item=FURNITURE.find(x=>x.id===selected);ghost.src=asset(item.id+'.png');position(ghost,item,candidate);}
  q('.garden-h4-place').disabled=candidate===null||resting;
  const glow=q('.garden-h4-lamplight');position(glow,{width:27},layout.lamp);glow.hidden=!resting;
 }
 function choose(id){selected=id;candidate=null;resting=false;message('请选择一个亮起的落点','Choose a highlighted place');paint();}
 function close(){if(!opened)return;opened=false;overlay.hidden=true;doc.removeEventListener('keydown',key,true);onClose();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});}
 function key(e){e.stopPropagation();if(e.code==='Escape'){e.preventDefault();close();}if(e.code==='KeyE')e.preventDefault();if(e.code==='Tab'){const buttons=all('button').filter(b=>!b.disabled&&!b.hidden&&b.offsetParent!==null),i=buttons.indexOf(doc.activeElement);if((e.shiftKey&&i<=0)||(!e.shiftKey&&i===buttons.length-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0]?.focus();}}}
 overlay.addEventListener('click',e=>{const button=e.target.closest('button');if(e.target===overlay||button===q('.garden-h4-close')){close();return;}if(!button)return;
  if(button.dataset.select||button.dataset.object){choose(button.dataset.select||button.dataset.object);return;}
  if(button.dataset.slot!==undefined){candidate=Number(button.dataset.slot);const slot=SLOTS[candidate];message(slot.zh+' · 点击“放在这里”确认',slot.en+' · Select “Place here” to confirm');paint();return;}
  if(button===q('.garden-h4-place')&&candidate!==null&&canPlace(layout,selected,candidate)){layout[selected]=candidate;candidate=null;message('已放好，可以继续调整','Placed. You can still move it.');paint();return;}
  if(button===q('.garden-h4-rest')){resting=!resting;candidate=null;paint();return;}
  if(button===q('.garden-h4-save')){
   if(candidate!==null){message('请先确认或重新选择物品','Confirm the placement or choose an item first.');return;}
   try{const result=savePlacement(persistence,layout);record=result.state;markEndingMilestone('gardenArrange');if(result.firstCompletion)onComplete({activity:'H4',dimension:'H',points:result.points,layout:{...layout}});message('小院已经记住你的布置','Your garden will remember this arrangement.');paint();}
   catch{message('暂时无法保存，请稍后再试','Could not save. Please try again.');}
  }
 });
 return {get active(){return opened;},get state(){return {...record,layout:{...record.layout}};},open(){if(opened)return;record=loadPlacement(persistence);layout={...record.layout};candidate=null;resting=false;returnFocus=doc.activeElement;onOpen();opened=true;overlay.hidden=false;message('选一件物品，开始布置','Choose an item to begin');paint();doc.addEventListener('keydown',key,true);q('[data-select="bench"]').focus({preventScroll:true});},close,dispose(){close();overlay.remove();}};
}
