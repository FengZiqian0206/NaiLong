import {npcDialog} from '../npc/dialog.js?v=20261204-level56';
export const SCENIC_STEPS=[];
export const SCENIC_DECK={x:910,y:350,width:250,height:8};
export const SCENIC_ENTRY={x:850,feet:474};
export function scenicLiftPose(start,time){const t=Math.max(0,Math.min(1,time/.9)),ease=t*t*(3-2*t);return {x:start.x+(940-start.x)*ease,feet:start.feet+(350-start.feet)*ease,done:t===1};}
// The mirror light lifts the player from the original bridge. No extra stairs
// intersect the painting, and this optional route never obstructs the main path.
export function createScenicPath(h,getStage){
 const layer=h.layer({x:805,y:290,width:375,height:215,effect:true,z:.15});
 let close=null,clock=0,unlocked=false,fade=0,lift=null;
 const atEntry=()=>{const p=h.player();return p.active&&Math.abs(p.x-850)<38&&Math.abs(p.feet-474)<44;};
 const atView=()=>{const p=h.player();return unlocked&&p.active&&p.x>1080&&p.x<1185&&Math.abs(p.feet-350)<30;};
 function dialog(title,text){close=npcDialog(h,{theme:'garden',title,text,choices:[{label:['继续探索 · E','Keep exploring · E'],choose(){close=null;}}],onCancel(){close=null;}});}
 return {
  interact(){
   if(close||lift)return Boolean(lift);
   if(atView()){dialog(['花园深处','A quiet view'],['两束光在这里相遇。你可以沿光桥慢慢走，也可以直接跳回石桥。','Two beams of light meet here. Wander along the light bridge, or jump back to the stone bridge below.']);return true;}
   if(!atEntry())return false;
   if(unlocked){const p=h.player();lift={x:p.x,feet:p.feet,time:0};h.holdMovement(true);return true;}
   dialog(['沿着镜光前行','Follow the mirrors’ light'],getStage()===0?
    ['沿原来的石桥向右走，分别靠近上方和岸边的镜子，按 E 连接它们。光线连通后，回到这束光前按 E，就能被托上观景光桥。','Walk right along the stone bridge. Press E beneath the upper mirror, then beside the shore mirror. Once they connect, return here and press E to rise onto the light bridge.']:
    ['第一面镜子已经亮起。继续沿石桥向右，靠近岸边的镜子按 E。连接完成后，回到这里按 E 登上光桥。','The first mirror is lit. Continue right and press E beside the shore mirror. Then return here and press E to rise onto the light bridge.']);return true;
  },
  update(dt){
   clock+=dt;if(getStage()===2&&!unlocked){unlocked=true;h.block('garden-scenic-deck',SCENIC_DECK.x,SCENIC_DECK.y,SCENIC_DECK.width,SCENIC_DECK.height);}
   if(!h.enabled()){layer.visible(false);if(lift){lift=null;h.holdMovement(false);}return;}
   if(lift){lift.time+=dt;const pose=scenicLiftPose(lift,lift.time);h.place(pose.x,pose.feet);if(pose.done){lift=null;h.holdMovement(false);}}
   fade=Math.min(1,fade+(unlocked?dt/.9:0));layer.visible(true);
   if(!close&&!lift&&(atEntry()||atView()))h.prompt('E',{x:atView()?1140:850,y:atView()?310:423});
   const c=layer.ctx;c.clearRect(0,0,375,215);c.save();c.translate(-805,-290);c.lineCap='round';
   // A pool of light follows the existing stone bridge beneath the E prompt.
   // It marks the potential boarding point without revealing a solid bridge.
   c.save();c.translate(SCENIC_ENTRY.x,SCENIC_ENTRY.feet);c.rotate(-.43);
   c.globalAlpha=(atEntry()?1:.18)*(.78+.12*Math.sin(clock*2));
   const pool=c.createLinearGradient(-43,0,43,0);pool.addColorStop(0,'#f0c5f000');pool.addColorStop(.32,'#edc9ee88');pool.addColorStop(.5,'#fff0bddd');pool.addColorStop(.68,'#edc9ee88');pool.addColorStop(1,'#f0c5f000');
   c.fillStyle=pool;c.shadowColor='#ffe3aa';c.shadowBlur=15;c.beginPath();c.ellipse(0,0,43,11,0,0,Math.PI*2);c.fill();
   c.strokeStyle='#fff0c8bb';c.lineWidth=1.3;c.beginPath();c.ellipse(0,0,27,5,0,0,Math.PI*2);c.stroke();c.restore();
   const g=c.createLinearGradient(830,0,870,0);g.addColorStop(0,'#d7c1ef00');g.addColorStop(.5,unlocked?'#ffdda97a':'#d6b6f25a');g.addColorStop(1,'#d7c1ef00');c.fillStyle=g;c.fillRect(830,398,40,77);
   c.strokeStyle=unlocked?'#ffe6b9aa':'#ebd1ef77';c.lineWidth=1.2;
   for(let i=0;i<4;i++){const x=837+i*8;c.beginPath();c.moveTo(x,474);c.bezierCurveTo(x+5,451,x-4,430,x+2,402);c.stroke();}
   for(let i=0;i<10;i++){const y=402+(i*7+clock*16)%70;c.fillStyle=unlocked?'#fff0c9':'#eddbf8';c.globalAlpha=.3+.4*Math.sin(clock+i)**2;c.fillRect(834+Math.sin(i*3.5+clock)*14+14,y,1.5,1.5);}c.globalAlpha=1;
   if(fade>0){c.globalAlpha=fade;c.strokeStyle='#ffdda184';c.lineWidth=5;c.shadowColor='#ffe2a5';c.shadowBlur=12;c.beginPath();c.moveTo(850,474);c.quadraticCurveTo(870,368,940,350);c.stroke();c.strokeStyle='#ffe3a2';c.lineWidth=7;c.beginPath();c.moveTo(910,350);c.lineTo(1160,350);c.stroke();c.lineWidth=1.6;c.strokeStyle='#fff8db';c.stroke();c.shadowBlur=0;c.fillStyle='#ffedc5';c.beginPath();c.arc(1140,337,4+Math.sin(clock*2),0,Math.PI*2);c.fill();c.globalAlpha=1;}
   c.restore();layer.dirty();
  },
  reset(){close?.();close=null;unlocked=false;fade=0;lift=null;h.holdMovement(false);h.unblock('garden-scenic-deck');},
  dispose(){close?.();lift=null;h.holdMovement(false);h.unblock('garden-scenic-deck');layer.visible(false);},
 };
}
