import {PANELS} from '../../scenes.js?v=20261127e';
import {createGardenInvitation} from './state.js';
import {npcDialog} from './dialog.js?v=20261204-level56';
import {createNpcActor,nearNpc,floorAt} from './art.js';

export const TRAVELER_ID='862108fb-43bc-4f57-9b14-75c3dd1a8bec';
export function createGardenInvitationRun(h){
  const panel=PANELS[5],run=createGardenInvitation(),actor=createNpcActor(h,TRAVELER_ID,'traveler');
  h.bind(TRAVELER_ID,{state:()=>({visible:false})});
  let close=null,clock=0,announced=false,marker=null,markerX=0;
  const params=new URLSearchParams(location.search);let preview=params.has('debug')&&params.get('traveler')==='entrance';
  function dialog(text,choices){close=npcDialog(h,{theme:'garden',title:['爱心旅人','Heart traveller'],text,choices,onCancel(){close=null;}});}
  function invite(box){
    dialog(['要不要一起沿草坪跑一小段？前面的丝带就是终点，我们一起到就好。','Shall we run along the lawn? The ribbon ahead is the finish. We can get there together.'],[
      {label:['好呀，一起出发','Let’s go together.'],choose(){close=null;announced=false;run.accept(box.cx,Math.min(1460,box.cx+245));}},
      {label:['我想先逛逛','I’ll explore first.'],choose(){close=null;}},
    ]);
  }
  function arrived(){
    dialog(['一起到了！花园的风真舒服，谢谢你陪我跑这一段。','We made it! The garden breeze feels lovely. Thanks for running with me.'],[
      {label:['继续散步 · E','Keep wandering · E'],choose(){close=null;if(run.finish())h.complete('garden.invitation-run',{activity:'F4',dimension:'F',points:10});}},
    ]);
  }
  return {
    interact(){
      const box=h.object(TRAVELER_ID),p=h.player();if(close||!box?.interactive)return false;
      const state=run.state,x=state.phase==='idle'?box.cx:state.x;
      if(!nearNpc(p,x,floorAt(panel,x),56))return false;
      if(state.phase==='idle'){invite(box);return true;}
      if(state.phase==='arrived'){arrived();return true;}
      h.say(state.phase==='returning'?'我先回起点，等你下一次。':'向右跑到丝带旁，我们一起到。',state.phase==='returning'?'I’ll head back to the start and wait for you.':'Run right towards the ribbon. We’ll finish together.');return true;
    },
    update(dt){
      clock+=dt;const box=h.object(TRAVELER_ID),p=h.player();
      if(preview&&box&&h.enabled()){preview=false;h.place(box.cx,floorAt(panel,box.cx));}
      if(!box||!h.enabled()){
        actor.hide();marker?.visible(false);if(!close)run.cancel();return;
      }
      run.place(box.cx);run.update(dt,p);const state=run.state;
      const x=state.phase==='idle'?box.cx:state.x;
      const feet=floorAt(panel,x)+(box.y+box.height-floorAt(panel,box.cx));
      actor.draw(box,x,feet,false,['running','returning'].includes(state.phase)?Math.sin(clock*15)*1.4:Math.sin(clock*2)*.7);
      if(state.phase==='arrived'&&!announced){announced=true;arrived();}
      const active=['countdown','running','arrived'].includes(state.phase);
      if(active){
        if(!marker){marker=h.layer({x:state.finish-24,y:floorAt(panel,state.finish)-70,width:72,height:82,z:.11,effect:true,movable:true});}
        if(markerX!==state.finish){markerX=state.finish;marker.moveTo(state.finish-24,floorAt(panel,state.finish)-70);}
        const c=marker.ctx;c.clearRect(0,0,72,82);c.strokeStyle='#ffe2b0';c.lineWidth=2;c.beginPath();c.moveTo(24,70);c.lineTo(24,19);c.stroke();
        c.fillStyle='#e5b6d9';c.beginPath();c.moveTo(25,20);c.lineTo(58,26);c.lineTo(25,38);c.closePath();c.fill();
        c.fillStyle='#fff0c8';c.font='12px sans-serif';c.fillText('终点 / FINISH',1,12);marker.dirty();
      }
      marker?.visible(active);
      if(state.phase==='countdown')h.status('准备出发 / Ready · '+Math.max(1,3-Math.floor(state.elapsed/.8)));
      else if(state.phase==='running')h.status('D 向右跑到丝带旁 / Run right to the ribbon together');
      if(!close&&state.phase==='idle'&&nearNpc(p,x,feet,56)){h.highlight(actor.target);h.prompt('E',{x,y:box.y-10});}
    },
    reset(){close?.();close=null;run.reset();announced=false;actor.hide();marker?.visible(false);},
    dispose(){this.reset();h.bind(TRAVELER_ID,null);},
  };
}
