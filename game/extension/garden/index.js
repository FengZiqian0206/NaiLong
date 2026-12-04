import * as THREE from '../../../vendor/three.module.min.js';
import { PANELS, worldAt } from '../../scenes.js?v=20261127e';
import { createCourtyard } from './courtyard.js?v=20261204-level56';

export function createGarden(h) {
  const panel = PANELS[5];
  const sign = { id:'garden-h4-sign', x:1582, y:364, width:45, height:46,
    paint(c) { c.fillRect(2,2,41,38); } };
  const projected = new THREE.Vector3();
  const button = document.createElement('button');
  button.type='button'; button.className='garden-h4-hit-target'; button.hidden=true;
  button.setAttribute('aria-label','打开留给自己的小院布置界面');
  h.root.append(button);
  const courtyard = createCourtyard({ root:h.root,
    onOpen() { button.hidden=true; h.modal(true); },
    onClose() { h.modal(false); },
    onComplete(detail) { h.complete('garden.courtyard.h4',detail); },
  });
  const inReach = () => {
    const p=h.player();
    const dx=Math.max(0,Math.abs(p.x-1604)-sign.width/2);
    const dy=Math.max(0,sign.y-p.y,p.y-548);
    return p.active && Math.hypot(dx,dy)*panel.pixelScale<=3.25;
  };
  button.addEventListener('click',()=>{if(inReach())courtyard.open();});
  const params=new URLSearchParams(location.search);
  let requested=params.has('debug') ? params.get('courtyard') : null;
  return {
    sandTargets:[sign],
    interact() { if(!inReach() || courtyard.active)return false; courtyard.open(); return true; },
    update(dt,camera) {
      if(requested && h.enabled()){
        const mode=requested; requested=null;
        if(mode==='entrance')h.place(1604,548);
        else if(mode==='preview')courtyard.open();
      }
      const near=inReach() && !courtyard.active;
      button.hidden=!near;
      if(!near)return;
      h.highlight(sign);
      h.prompt('E',{x:1604,y:sign.y});
      if(camera){
        const rootRect=h.root.getBoundingClientRect();
        const canvasRect=h.root.querySelector('canvas').getBoundingClientRect();
        const corners=[];
        for(const x of [sign.x,sign.x+sign.width])for(const y of [sign.y,sign.y+sign.height]){
          const p=worldAt(panel.start+x*panel.pixelScale,(panel.baseline-y)*panel.pixelScale);
          projected.set(p.x,p.y,-1).project(camera);
          corners.push({x:canvasRect.left-rootRect.left+(projected.x+1)*canvasRect.width/2,
            y:canvasRect.top-rootRect.top+(1-projected.y)*canvasRect.height/2});
        }
        const left=Math.min(...corners.map(p=>p.x)),top=Math.min(...corners.map(p=>p.y));
        const right=Math.max(...corners.map(p=>p.x)),bottom=Math.max(...corners.map(p=>p.y));
        Object.assign(button.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
        button.hidden=right<0 || left>rootRect.width || bottom<0 || top>rootRect.height;
      }
    },
    reset() { courtyard.close();button.hidden=true; },
    dispose() { courtyard.dispose();button.remove(); },
  };
}
