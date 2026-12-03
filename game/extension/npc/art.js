// Draw the existing transparent PNGs in world space; source files and editor
// placements stay untouched. The neighbour's sheet has idle and waving poses.
export function createNpcActor(h,id,kind){
  let layer=null, width=0,height=0,last='',target=null;
  return {
    get target(){return target;},
    draw(box,x,feet,wave,bob=0){
      const image=h.image(id);
      if(!box||!image){layer?.visible(false);return;}
      if(!layer){
        width=Math.ceil(box.width);height=Math.ceil(box.height*1.12);
        layer=h.layer({x:box.x,y:box.y-box.height*.12,width,height,movable:true,z:.1});
      }
      const w=image.naturalWidth||image.width,hh=image.naturalHeight||image.height;
      const crop=kind==='neighbor'?(wave?[w*.1,hh*.16,w*.38,hh*.76]:[w*.54,hh*.05,w*.33,hh*.89]):[w*.17,0,w*.64,hh*.99];
      const key=[w,hh,wave,box.width,box.height].join('/');
      if(key!==last){
        last=key;const c=layer.ctx;c.clearRect(0,0,width,height);
        const scale=Math.min(width*.82/crop[2],height*.94/crop[3]);
        const dw=crop[2]*scale,dh=crop[3]*scale;
        c.drawImage(image,...crop,(width-dw)/2,height-dh,dw,dh);layer.dirty();
      }
      layer.moveTo(x-width/2,feet-height+bob);layer.visible(h.enabled());
      target={id:id+'-activity',x:x-width/2,y:feet-height+bob,width,height,version:last,paint(c){c.drawImage(layer.ctx.canvas,0,0);}};
    },
    hide(){layer?.visible(false);},
  };
}

export function nearNpc(player,x,feet,radius=90){
  return player.active&&Math.abs(player.x-x)<=radius&&Math.abs(player.feet-feet)<85;
}

export function floorAt(panel,x){
  const line=panel.source.platforms.find(line=>x>=line.x1&&x<=line.x2);
  return line?line.y1+(line.y2-line.y1)*(x-line.x1)/(line.x2-line.x1)-line.halfThickness:panel.baseline;
}
