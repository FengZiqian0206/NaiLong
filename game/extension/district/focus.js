import * as art from './art.js';

// Mask bounds are in the original district painting's pixels. Canvas-made props
// reuse their own drawing, so their glow hugs the cutout, including its holes.
function mask(id,x,y,width,height,paint) {
  return {id:'district-'+id,x,y,width,height,paint};
}

function toolbag(c) {
  // Handle and leather case on the painted office shelf.
  c.beginPath();c.roundRect(18.5,1.5,19,9,3.8);
  c.strokeStyle='#fff';c.lineWidth=1.8;c.stroke();
  c.beginPath();c.roundRect(2,8,50,32,[5,5,4,3]);
  c.fill();
}
function badge(c) {
  c.beginPath();c.roundRect(1,7,22,29,1);c.fill();
  c.beginPath();c.arc(12,5,2.4,0,Math.PI*2);c.strokeStyle='#fff';c.lineWidth=1.7;c.stroke();
}
export function createDistrictFocus(gear,floor,crates,spans) {
  return {
    gear:[
      mask('bag',133,533,55,42,toolbag),
      mask('badge',363,450,24,37,badge),
      mask('coat',gear[2].x-20,gear[2].y-25,40,46,c=>art.jacket(c,20,25))
    ],
    kit:mask('gear-rack',394,floor-53,52,56,c=>art.kitRack(c,26,53,false)),
    door:mask('workshop',258,531,88,91,c=>{c.beginPath();c.roundRect(1,1,86,89,[3,2,1,1]);c.fill();}),
    locker:mask('locker',778,563,42,60,c=>art.locker(c,2,2,false)),
    openLocker:mask('open-locker',778,563,42,60,c=>art.locker(c,2,2,true)),
    courier:mask('courier',1051-18,floor-64,36,66,c=>art.courier(c,18,64,false,false)),
    parcels:crates.map((x,i)=>mask('parcel-'+i,x-14,floor-21,30,23,c=>art.parcel(c,14,21,i))),
    consoles:spans.map((span,i)=>mask('console-'+i,span.consoleX-19,573,39,50,c=>art.switchBox(c,19,17,0,span.stops))),
    flag:mask('volley',1594,floor-44,40,47,c=>art.flag(c,10,44,'')),
    drum:mask('drum',1909,floor-30,38,34,c=>art.drum(c,19,30,false))
  };
}
