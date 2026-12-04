import {createTeaVisit} from './state.js';
import {npcDialog} from './dialog.js?v=20261204-level56';
import {createNpcActor,nearNpc} from './art.js';

export const NEIGHBOR_ID='26aa4546-3664-47e6-b14c-db725d41090b';
export function createNeighborTea(h){
  const visit=createTeaVisit(),actor=createNpcActor(h,NEIGHBOR_ID,'neighbor');
  const steam=h.layer({x:220,y:438,width:170,height:105,z:.12,effect:true});steam.visible(false);
  h.bind(NEIGHBOR_ID,{state:()=>({visible:false})});
  let close=null,clock=0,announced=false;
  const params=new URLSearchParams(location.search);let preview=params.has('debug')&&params.get('neighbor')==='entrance';
  function dialog(text,choices){
    close=npcDialog(h,{theme:'community',title:['老邻居','Old neighbour'],text,choices,onCancel(){close=null;}});
  }
  function invite(){
    dialog(['茶刚泡好，要不要陪我喝一杯？','The tea is ready. Would you like to share a cup?'],[
      {label:['好啊，陪您喝一杯','I’d love to.'],choose(){close=null;visit.accept();h.say('走到桌边，按 E 倒一杯茶。','Walk to the table and press E to pour some tea.');}},
      {label:['晚点再来','Maybe later.'],choose(){close=null;}},
    ]);
  }
  function thanks(){
    dialog(['以前总觉得这条街太安静。有人一起喝茶，就热闹多了。','This street used to feel so quiet. Sharing tea makes it feel alive again.'],[
      {label:['结束对话 · E','Until next time · E'],choose(){close=null;if(visit.finish())h.complete('community.neighbor.tea',{activity:'E4',dimension:'E',points:10});}},
    ]);
  }
  return {
    interact(){
      if(close)return false;
      const box=h.object(NEIGHBOR_ID),p=h.player();if(!box?.interactive)return false;
      if(visit.state.phase==='tea'&&nearNpc(p,302,552,80)){
        visit.pour();h.holdMovement(true);announced=false;return true;
      }
      if(!nearNpc(p,box.cx,box.y+box.height))return false;
      if(visit.state.phase==='thanks'){thanks();return true;}
      if(['idle','done'].includes(visit.state.phase)){invite();return true;}
      return visit.state.phase==='pouring';
    },
    update(dt){
      clock+=dt;const box=h.object(NEIGHBOR_ID),p=h.player();
      if(preview&&box&&h.enabled()){preview=false;h.place(box.cx,552);}
      if(!box||!h.enabled()){
        actor.hide();steam.visible(false);h.holdMovement(false);
        if(!h.enabled()&&!close&&['tea','pouring','thanks'].includes(visit.state.phase))visit.cancel();
        return;
      }
      if(!close&&Math.abs(p.x-box.cx)>300){visit.cancel();h.holdMovement(false);}
      visit.update(dt);const state=visit.state;
      actor.draw(box,box.cx,box.y+box.height,['tea','pouring','thanks'].includes(state.phase),Math.sin(clock*2)*.6);
      if(state.phase==='thanks'&&!announced){announced=true;h.holdMovement(false);thanks();}
      const pouring=state.phase==='pouring'||state.phase==='thanks'||state.phase==='done'&&state.elapsed<2.5;
      steam.visible(pouring);
      if(pouring){
        const c=steam.ctx;c.clearRect(0,0,170,105);const fade=state.phase==='done'?Math.max(0,1-state.elapsed/2.5):1;
        c.save();c.globalAlpha=fade;
        c.fillStyle='rgba(255,210,128,.10)';c.beginPath();c.ellipse(86,84,63,17,0,0,Math.PI*2);c.fill();
        c.strokeStyle='rgba(255,238,201,.7)';c.lineWidth=1.2;
        for(let i=0;i<3;i++){const y=75-((clock*13+i*15)%48);c.beginPath();c.moveTo(72+i*12,y+13);c.bezierCurveTo(64+i*12,y+4,83+i*12,y+2,75+i*12,y-10);c.stroke();}
        if(state.phase==='pouring'){c.strokeStyle='rgba(255,221,158,.85)';c.beginPath();c.moveTo(88,59);c.quadraticCurveTo(104,64,106,80);c.stroke();}
        c.restore();steam.dirty();
      }
      if(close)return;
      if(state.phase==='tea'&&nearNpc(p,302,552,80))h.prompt('E',{x:302,y:487});
      else if(nearNpc(p,box.cx,box.y+box.height)){h.highlight(actor.target);h.prompt('E',{x:box.cx,y:box.y-9});}
    },
    reset(){close?.();close=null;visit.reset();announced=false;h.holdMovement(false);actor.hide();steam.visible(false);},
    dispose(){this.reset();h.bind(NEIGHBOR_ID,null);},
  };
}
