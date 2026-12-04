
import {loadCourtyard,H4_POINTS} from './state.js';
export const LAYOUT_KEY='nailong:garden:h4:v2';
export const FURNITURE=[
 {id:'bench',zh:'长椅',en:'Bench',width:31,slots:[0,1,4,5]},
 {id:'planter',zh:'盆栽',en:'Planter',width:12,slots:[0,1,2,3,4,5]},
 {id:'lamp',zh:'路灯',en:'Lamp',width:9,slots:[0,1,2,3,4,5]},
];
export const SLOTS=[
 {x:27,bottom:30,zh:'左侧墙边',en:'Left wall'}, {x:68,bottom:30,zh:'右侧墙边',en:'Right wall'},
 {x:12,bottom:18,zh:'左侧花架旁',en:'Left arch'}, {x:88,bottom:18,zh:'右侧花架旁',en:'Right arch'},
 {x:34,bottom:12,zh:'前院左侧',en:'Front left'}, {x:68,bottom:12,zh:'前院右侧',en:'Front right'},
];
export const DEFAULT_LAYOUT={bench:0,planter:3,lamp:2};
export function canPlace(layout,id,slot){
 const item=FURNITURE.find(item=>item.id===id),point=SLOTS[slot];
 if(!item||!Number.isInteger(slot)||!item.slots.includes(slot))return false;
 return FURNITURE.every(other=>{if(other.id===id)return true;const at=SLOTS[layout[other.id]];if(!at)return false;
  return layout[other.id]!==slot&&(Math.abs(at.bottom-point.bottom)>=7||Math.abs(at.x-point.x)>=(item.width+other.width)*.46);
 });
}
export function normalizedPlacement(value){
 const candidate=Object.fromEntries(FURNITURE.map(item=>[item.id,value?.[item.id]]));
 if(FURNITURE.every(item=>canPlace(candidate,item.id,candidate[item.id])))return candidate;
 const layout={...DEFAULT_LAYOUT};
 for(const item of FURNITURE)if(canPlace(layout,item.id,value?.[item.id]))layout[item.id]=value[item.id];
 return layout;
}
export function loadPlacement(storage){
 try{const value=JSON.parse(storage.getItem(LAYOUT_KEY));if(value?.version===2)return {version:2,layout:normalizedPlacement(value.layout),completed:value.completed===true};}catch{}
 const old=loadCourtyard(storage);return {version:2,completed:old.completed,layout:{bench:old.layout.bench?1:0,planter:old.layout.planter?3:2,lamp:old.layout.lamp?5:4}};
}
export function savePlacement(storage,layout){
 for(const item of FURNITURE)if(!canPlace(layout,item.id,layout[item.id]))throw Error('Furniture overlaps');
 const previous=loadPlacement(storage),state={version:2,layout:{...layout},completed:true};
 storage.setItem(LAYOUT_KEY,JSON.stringify(state));
 return {state,firstCompletion:!previous.completed,points:H4_POINTS};
}
