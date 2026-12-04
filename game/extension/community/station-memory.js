import {drawMemoryObjects} from './memory-objects.js?v=20261204-level56';
import {createStationMemory} from './memory-state.js?v=20261204-level56';
import {npcDialog} from '../npc/dialog.js?v=20261204-level56';
import {markEndingMilestone} from '../../ending-score.js';

const IDS=['6a3eba8d-11dc-4f94-9e7e-94161c6c871c','df0e0aba-f4f7-49bd-96d9-bad521a52851'];
const memories=[
  ['那时候，等车也是一天里热闹的时光。','Back then, waiting for the train was part of the neighbourhood’s day.'],
  ['有人带着花回家，有人替邻居留着座位。','Some brought flowers home. Others saved a seat for a neighbour.'],
  ['列车已经远去，街坊间的温暖还留在这里。','The train has gone, but the warmth of the neighbourhood remains.'],
];
export function createStationVisit(h){
  const run=createStationMemory(),layer=h.layer({x:570,y:440,width:290,height:116,effect:true,z:.12});layer.visible(false);
  for(const id of IDS)h.bind(id,{state:()=>({enabled:false})});
  const doc=h.root.ownerDocument,caption=doc.createElement('div');caption.className='station-memory-caption';caption.hidden=true;caption.setAttribute('role','status');
  caption.innerHTML='<p lang="zh-CN"></p><p lang="en"></p><progress max="1" value="0" aria-label="唤醒回忆 / Awaken the memory"></progress>';
  const style=doc.createElement('style');style.textContent='.station-memory-caption{position:absolute;z-index:40;left:50%;bottom:110px;transform:translateX(-50%);width:min(670px,90%);padding:16px 25px;background:#102d39ec;color:#fff0ce;border:1px solid #d4b681;border-radius:10px;text-align:center;pointer-events:none;box-shadow:0 5px 25px #071a29aa}.station-memory-caption[hidden]{display:none}.station-memory-caption p{margin:0;font:18px/1.6 "Microsoft YaHei",sans-serif}.station-memory-caption p[lang=en]{font:15px/1.5 "Segoe UI",sans-serif;color:#d5d9d0;margin-top:5px}.station-memory-caption progress{width:75%;height:7px;margin-top:12px;accent-color:#f1c476}';
  h.root.append(style,caption);
  let close=null,wasPlaying=false,audio=null,voices=[];
  const near=()=>{const p=h.player();return p.active&&Math.abs(p.x-715)<175&&Math.abs(p.feet-552)<85;};
  function bell(){try{const Audio=doc.defaultView.AudioContext||doc.defaultView.webkitAudioContext;if(!Audio)return;audio??=new Audio();void audio.resume();for(const [i,f] of [523.25,659.25,783.99].entries()){const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.16;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+1.4);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+1.5);voices.push(o);o.onended=()=>{o.disconnect();g.disconnect();voices=voices.filter(v=>v!==o);};}}catch{}}
  function stop(){for(const v of voices){try{v.stop();}catch{}}voices=[];}
  function showMemory(){
    const s=run.state,advance=()=>{close=null;run.next();if(run.state.phase==='playing')showMemory();else markEndingMilestone('plate');};
    close=npcDialog(h,{theme:'community',title:['旧站的回声 · '+(s.page+1)+'/3','Echoes of the old station'],text:memories[s.page],drawing:c=>drawMemoryObjects(c,s.page),onAdvance:advance,choices:[{label:s.page===2?['收好回忆 · 鼠标点击','Keep this memory · Click']:['鼠标点击，继续回忆','Click to continue'],choose:advance}],onCancel(){close=null;run.reset();stop();}});
  }
  return {
    interact(){
      if(close||!near())return false;
      if(run.state.phase==='playing')return true;
      if(run.state.phase==='listening')return true;
      close=npcDialog(h,{theme:'community',title:['旧站的回声','Echoes of the old station'],text:['把手停在旧站牌旁，按住 E，让一段旧时光慢慢浮现。','Stay by the old station sign and hold E to bring a memory back to life.'],choices:[{label:['听一听旧时光','Listen to the past'],choose(){close=null;run.begin();}},{label:['再逛一逛','Keep exploring'],choose(){close=null;}}],onCancel(){close=null;}});return true;
    },
    update(dt){
      run.update(dt,close&&run.state.phase==='playing'?{near:true,pressed:false,active:true}:{near:near(),pressed:h.input().e,active:h.enabled()&&!close});const s=run.state;
      const active=near()&&s.phase==='listening';caption.hidden=!active;layer.visible(active||s.phase==='playing'&&Boolean(close)||s.phase==='done'&&near());
      if(s.phase==='playing'&&!wasPlaying){bell();showMemory();}
      if(wasPlaying&&s.phase!=='playing')stop();wasPlaying=s.phase==='playing';
      if(active){const text=s.phase==='listening'?['按住 E，唤醒旧站的回忆。','Hold E to awaken the old station’s memories.']:memories[Math.min(2,Math.floor(s.elapsed/4.1))];caption.querySelector('[lang="zh-CN"]').textContent=text[0];caption.querySelector('[lang=en]').textContent=text[1];const bar=caption.querySelector('progress');bar.hidden=s.phase!=='listening';bar.value=s.progress;}
      if(!close&&near()&&['idle','done'].includes(s.phase)){h.prompt('E',{x:715,y:400});const box=h.object(IDS[0]);if(box)h.highlight({...box,id:'station-memory-sign',paint(c){c.fillRect(0,0,box.width,box.height);}});}
      if(active||s.phase==='playing'||s.phase==='done'){
        const c=layer.ctx;c.clearRect(0,0,290,116);const strength=s.phase==='listening'?s.progress:s.phase==='done'?.13:Math.min(1,s.elapsed/1.2);
        for(let i=0;i<6;i++){if(s.phase==='playing'&&s.elapsed<i*.2)continue;const x=29+i*34;c.fillStyle=`rgba(255,215,143,${strength*.22})`;c.shadowColor='#ffda94';c.shadowBlur=13;c.fillRect(x-4,23,27,43);c.fillStyle=`rgba(255,236,173,${strength*.6})`;c.fillRect(x,28,19,32);}
        c.shadowBlur=0;if(s.phase==='playing'){c.strokeStyle='#efdba17a';c.lineWidth=1;c.beginPath();c.moveTo(20,96);c.lineTo(258,96);c.stroke();}layer.dirty();
      }
    },
    reset(){close?.();close=null;run.reset();stop();wasPlaying=false;caption.hidden=true;layer.visible(false);},
    dispose(){this.reset();for(const id of IDS)h.bind(id,null);caption.remove();style.remove();if(audio)void audio.close();},
  };
}
