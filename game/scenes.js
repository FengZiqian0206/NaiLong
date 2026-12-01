import LEVELS from './assets/levels.json?v=20261127c' with {type:'json'};
import {WORLD,samplePath,SCENE_COUNT,SCENE_LENGTH,TRANSITION_LENGTH} from './world.js?v=20261123b';

export {SCENE_COUNT,SCENE_LENGTH};
const sectorLength=SCENE_LENGTH+TRANSITION_LENGTH;
const transitionImages=['transition-1-2.jpg','transition-2-3.jpg','transition-3-4.jpg',
  'transition-4-5.jpg','transition-5-6.png',null];
export const LEVEL3_ENTRY_RAMP={length:26,endBefore:.6,rise:.72};

export const PANELS=Array.from({length:SCENE_COUNT},(_,index)=>{
  const source=LEVELS['level'+(index+1)];
  const pixelScale=SCENE_LENGTH/(source.artWidth??source.width);
  const floors=source.platforms.filter(line=>line.x2-line.x1>source.width*.2);
  const baseline=source.baseline??floors.reduce((sum,line)=>sum+line.y1,0)/floors.length;
  return {index,sceneIndex:index,source,baseline,start:sectorLength*index,
    length:source.width*pixelScale,pixelScale,
    image:'level'+(index+1)+'.png'};
});

function heightAt(panel,line,pixelX) {
  const t=(pixelX-line.x1)/(line.x2-line.x1);
  const y=line.y1+(line.y2-line.y1)*t;
  return (panel.baseline-y)*panel.pixelScale;
}

function edgeFloor(panel,atEnd) {
  return panel.source.platforms.filter(line=>atEnd?line.x2>=panel.source.width-16:line.x1<=1)
    .sort((a,b)=>Math.abs(a.y1-panel.baseline)-Math.abs(b.y1-panel.baseline))[0];
}

export const TRANSITIONS=PANELS.map((panel,index)=>{
  const next=PANELS[(index+1)%SCENE_COUNT];
  const exit=edgeFloor(panel,true),entry=edgeFloor(next,false);
  const start=panel.start+panel.length,end=(index+1)*sectorLength;
  const exitTop=heightAt(panel,exit,exit.x2)+exit.halfThickness*panel.pixelScale;
  const entryTop=heightAt(next,entry,entry.x1)+entry.halfThickness*next.pixelScale;
  return {index,start,end,length:end-start,exitTop,entryTop,
    // The connector reaches the original mask stroke if it ends a few pixels early.
    groundStart:Math.min(start,panel.start+(exit.x2+1)*panel.pixelScale),
    image:transitionImages[index]};
});

function wrapDistance(s) {
  if(s>=0 && s<WORLD.totalLength) return s;
  return ((s%WORLD.totalLength)+WORLD.totalLength)%WORLD.totalLength;
}
export function sceneAt(s) {
  return Math.min(SCENE_COUNT-1,Math.floor(wrapDistance(s)/sectorLength));
}
export function panelAt(s) {
  const panel=PANELS[sceneAt(s)];
  return wrapDistance(s)<panel.start+panel.length?panel:null;
}
export function transitionAt(s) {
  return panelAt(s)?null:TRANSITIONS[sceneAt(s)];
}
export function transitionTop(transition,s) {
  const smooth=(value,start,end)=>{
    const x=Math.max(0,Math.min(1,(value-start)/(end-start)));
    return x*x*(3-2*x);
  };
  if(transition.index===1) {
    const {length,endBefore,rise}=LEVEL3_ENTRY_RAMP;
    const end=transition.end-endBefore,start=end-length;
    const low=transition.entryTop-rise;
    if(s>=end) return transition.entryTop;
    if(s>=start) return low+rise*smooth(s,start,end);
    const approach=smooth(s,transition.start+transition.length*.28,start-2);
    return transition.exitTop+(low-transition.exitTop)*approach;
  }
  const t=Math.max(0,Math.min(1,(s-transition.start)/transition.length));
  const ease=smooth(t,0,1);
  const height=transition.exitTop+(transition.entryTop-transition.exitTop)*ease;
  if(transition.index===3) return height-1.1*smooth(t,.04,.65)*(1-smooth(t,.69,1));
  if(transition.index===4) return height-.25*Math.sin(Math.PI*t)**2;
  return height;
}
export function worldAt(s,h=0) {
  const path=samplePath(s/WORLD.totalLength);
  return {...path,x:path.x+path.nx*h,y:path.y+path.ny*h,s,h};
}

export const COLLIDERS=[];
export const CUSTOM_COLLIDERS = [];

export function setCustomColliders(blocks = []) {
  CUSTOM_COLLIDERS.length = 0;
  for (const block of blocks) {
    const { id, s, h, width, height } = block ?? {};
    const minimumRadius = WORLD.ringRadius + h - height / 2;
    if (!id || ![s, h, width, height].every(Number.isFinite) ||
      width < .10 || width > 48 || height < .08 || height > 20 || minimumRadius <= 1) continue;
    const center = wrapDistance(s);
    CUSTOM_COLLIDERS.push({ platformId: `custom:${id}`, s: center, width, h, height,
      angle: center / WORLD.ringRadius, halfAngle: width / (2 * WORLD.ringRadius),
      minimumRadius, maximumRadius: minimumRadius + height });
  }
}
function addCollider(start,end,height,radius,metadata) {
  const add=(s0,s1,depth=0)=>{
    const a=worldAt(s0,height(s0)),b=worldAt(s1,height(s1)),mid=(s0+s1)/2;
    const m=worldAt(mid,height(mid));
    if(depth<10 && (Math.hypot(b.x-a.x,b.y-a.y)>.3 || Math.hypot(m.x-(a.x+b.x)/2,m.y-(a.y+b.y)/2)>.02)) {
      add(s0,mid,depth+1);
      add(mid,s1,depth+1);
      return;
    }
    COLLIDERS.push({ax:a.x,ay:a.y,bx:b.x,by:b.y,radius,s0,s1,...metadata,id:metadata.platformId+':'+s0});
  };
  const steps=Math.max(1,Math.ceil((end-start)/.25));
  for(let j=0;j<steps;j++) add(start+(end-start)*j/steps,start+(end-start)*(j+1)/steps);
}
for(const panel of PANELS) for(const [platformIndex,line] of panel.source.platforms.entries()) {
  const start=panel.start+line.x1*panel.pixelScale,end=panel.start+line.x2*panel.pixelScale;
  addCollider(start,end,s=>heightAt(panel,line,(s-panel.start)/panel.pixelScale),line.halfThickness*panel.pixelScale,
    {platformId:panel.index+':'+platformIndex,sceneIndex:panel.index,tileIndex:panel.index,platformIndex});
}
for(const transition of TRANSITIONS) {
  addCollider(transition.groundStart,transition.end,s=>transitionTop(transition,s)-.15,.15,
    {platformId:'transition:'+transition.index,sceneIndex:transition.index,tileIndex:-1,platformIndex:-1});
}

function standAboveGround(s, top) {
  let low = top + WORLD.radius;
  const nearby = COLLIDERS.filter(segment => {
    const delta = s - (segment.s0 + segment.s1) / 2;
    return Math.abs(delta - WORLD.totalLength * Math.round(delta / WORLD.totalLength)) < 3;
  });
  function overlaps(point) {
    return nearby.some(({ ax, ay, bx, by, radius }) => {
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((point.x - ax) * dx + (point.y - ay) * dy) / (dx * dx + dy * dy)));
      return (point.x - ax - t * dx) ** 2 + (point.y - ay - t * dy) ** 2 < (WORLD.radius + radius - 1e-9) ** 2;
    });
  }
  const point = worldAt(s, low);
  if (!overlaps(point)) return point;
  // At a grade, a player centered directly above the floor needs additional
  // radial clearance to touch it along the slope's normal.
  let high = low + 2;
  for (let i = 0; i < 22; i++) {
    const mid = (low + high) / 2;
    if (overlaps(worldAt(s, mid))) low = mid;
    else high = mid;
  }
  return worldAt(s, high);
}

export function floorPoint(s) {
  s=wrapDistance(s);
  const transition=transitionAt(s);
  if(transition) return standAboveGround(s, transitionTop(transition,s));
  const panel=panelAt(s);
  const px=(s-panel.start)/panel.pixelScale;
  const floor=panel.source.platforms.filter(line=>line.x1-1e-8<=px && line.x2+1e-8>=px)
    .sort((a,b)=>Math.abs(heightAt(panel,a,px))-Math.abs(heightAt(panel,b,px)))[0];
  if(floor) return standAboveGround(s, heightAt(panel,floor,px)+floor.halfThickness*panel.pixelScale);
  const connector=TRANSITIONS[panel.index];
  if(s>=connector.groundStart) return standAboveGround(s, connector.exitTop);
  throw new RangeError('The requested route position is in a mask gap.');
}
export const SPAWN=floorPoint(.8);
const finalPanel = PANELS.at(-1);
export const GOAL=floorPoint(finalPanel.start + finalPanel.length - .8);
