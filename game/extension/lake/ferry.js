import { PANELS } from '../../scenes.js?v=20261127e';

const [westBank,eastBank]=PANELS[2].source.platforms;
export const LEFT=westBank.x2, RIGHT=eastBank.x1;
export const SHORE_Y=westBank.y1-westBank.halfThickness, DECK_Y=SHORE_Y-4, WATER_Y=SHORE_Y+15;
export const BOAT_WIDTH=148;
export const START_X=LEFT+BOAT_WIDTH/2-4, END_X=RIGHT-BOAT_WIDTH/2+4;
export const FERRY_SPEED=167;

// Both collision and rider use the same clamped displacement, including the
// short final step where the bow reaches a pier.
export function createFerry(block,movePlayer){
  let x;
  function place(next,carry=false){
    if(next===x)return;
    const previous=x;
    x=next;
    block('lake-skiff',x-BOAT_WIDTH/2+3,DECK_Y,BOAT_WIDTH-6,13);
    if(carry)movePlayer(x-previous);
  }
  function row(move,dt){
    place(Math.max(START_X,Math.min(END_X,x+move*FERRY_SPEED*dt)),true);
  }
  function returnTo(target,dt){
    const remaining=target-x;
    place(x+Math.sign(remaining)*Math.min(Math.abs(remaining),330*dt));
    return x===target;
  }
  place(START_X);
  return {get x(){return x},row,returnTo,reset(){place(START_X)}};
}
