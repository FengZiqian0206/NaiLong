import {npcPoseRegions,opaqueBounds,containPose} from './sprite-bounds.js';

// Read the already imported PNG. Original artwork and editor placement stay
// unchanged, including both full neighbour poses and the traveller's heart/feet.
export function createNpcActor(h,id,kind){
  let layer=null,width=0,height=0,last='',target=null,source=null,frames=[];
  return {
    get target(){return target;},
    draw(box,x,feet,wave,bob=0){
      const image=h.image(id);
      if(!box||!image){layer?.visible(false);return;}
      const nextWidth=Math.max(12,Math.ceil(box.width)),nextHeight=Math.max(12,Math.ceil(box.height*1.12));
      if(!layer){
        width=nextWidth;height=nextHeight;
        // The world artwork also occupies z=-1. Depth testing a coplanar PNG
        // can erase half its silhouette; keep this sprite in the normal draw
        // order, but do not let the background's depth mask cut into it.
        layer=h.layer({x:box.x,y:box.y-box.height*.12,width,height,movable:true,z:.1,depthTest:false});
      }else if(width!==nextWidth||height!==nextHeight){
        width=nextWidth;height=nextHeight;
        layer.ctx.canvas.width=width;layer.ctx.canvas.height=height;
        layer.setBounds(x-width/2,feet-height+bob,width,height);last='';
      }
      const w=image.naturalWidth||image.width,hh=image.naturalHeight||image.height;
      if(!w||!hh){layer.visible(false);return;}
      if(source!==image){
        source=image;last='';frames=npcPoseRegions(w,hh,kind);
        try{
          const scan=h.root.ownerDocument.createElement('canvas');scan.width=w;scan.height=hh;
          const c=scan.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);
          const data=c.getImageData(0,0,w,hh).data;
          frames=frames.map(region=>opaqueBounds(data,w,hh,region));
        }catch{
          // If pixels cannot be read, the complete source pose is still safe.
        }
      }
      const crop=frames[kind==='neighbor'&&!wave?1:0];
      const key=[w,hh,wave,box.width,box.height].join('/');
      if(key!==last){
        last=key;const c=layer.ctx;c.clearRect(0,0,width,height);
        const dest=containPose(crop,width,height);
        c.drawImage(image,crop.x,crop.y,crop.width,crop.height,dest.x,dest.y,dest.width,dest.height);layer.dirty();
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
