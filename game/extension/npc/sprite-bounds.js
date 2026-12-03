// One neighbour PNG contains two full poses; the traveller PNG contains one.
// Scan complete pose regions instead of guessing a smaller percentage crop.
export function npcPoseRegions(width,height,kind){
  if(kind!=='neighbor')return [{x:0,y:0,width,height}];
  const middle=Math.floor(width/2);
  return [{x:0,y:0,width:middle,height},{x:middle,y:0,width:width-middle,height}];
}

export function opaqueBounds(data,width,height,region){
  let left=region.x+region.width,top=height,right=-1,bottom=-1;
  for(let y=region.y;y<region.y+region.height;y++)for(let x=region.x;x<region.x+region.width;x++){
    // Ignore near-invisible background residue, with a margin for soft edges.
    if(data[(y*width+x)*4+3]<8)continue;
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  if(right<left)return {...region};
  left=Math.max(region.x,left-12);top=Math.max(region.y,top-12);
  right=Math.min(region.x+region.width-1,right+12);bottom=Math.min(region.y+region.height-1,bottom+12);
  return {x:left,y:top,width:right-left+1,height:bottom-top+1};
}

export function containPose(frame,width,height){
  const pad=Math.max(3,Math.min(width,height)*.06);
  const scale=Math.min((width-2*pad)/frame.width,(height-2*pad)/frame.height);
  const drawWidth=frame.width*scale,drawHeight=frame.height*scale;
  return {x:(width-drawWidth)/2,y:height-pad-drawHeight,width:drawWidth,height:drawHeight};
}
