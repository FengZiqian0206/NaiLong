import { LEFT, RIGHT, START_X, END_X, BOAT_WIDTH, DECK_Y } from './lake/ferry.js';

const art = file => new URL(file, import.meta.url).href;
const hullY = DECK_Y - 8;
const dockY = 480;

// Image and trigger rectangles use pixels in the source painting. The editor
// converts both to ring coordinates, so moving a prop also moves its trigger.
export const placements = [
  { id:'park-mirror', name:'Sliding mirror', nameZh:'滑轨镜框',
    x:209,y:250,width:198,height:277,image:art('./mirrors/mirror.webp'),
    path:[[308,388.5],[158,388.5]], reach:{x:20,y:178,width:158,height:104} },
  { id:'park-door', name:'Door behind the mirror', nameZh:'镜后小门',
    x:293,y:439,width:59,height:82,image:art('./mirrors/door.webp'),
    reach:{x:-15,y:12,width:89,height:83} },
  { id:'park-spotlight', name:'Adjustable spotlight', nameZh:'折光探照灯',
    x:394,y:380,width:102,height:119,image:art('./mirrors/lamp.webp'),
    reach:{x:16,y:64,width:93,height:97} },
  { id:'park-key', name:'Golden mirror key', nameZh:'镜中金钥匙',
    x:550,y:388,width:48,height:48,image:art('./mirrors/key.webp'),
    behavior:'disappear', reach:{x:-18,y:0,width:84,height:148} },
  { id:'park-curtain', name:'Moon puppet theatre', nameZh:'月亮木偶剧场',
    x:720,y:270,width:360,height:210,image:art('./circus/curtain.webp'),
    reach:{x:28,y:145,width:304,height:119} },
  { id:'kart-gate', name:'Kart racing gate', nameZh:'卡丁车游乐场门',
    x:1118,y:326,width:168,height:193,image:art('./mirrors/gate.webp'),
    sandFeet:[[10.5,191,10.66],[157.5,191,10.66]],
    reach:{x:24,y:118,width:120,height:88} },
  { id:'park-firework', name:'Firework launcher', nameZh:'烟花发射器',
    x:1640,y:407,width:112,height:119,image:art('./mirrors/launcher.webp'),
    reach:{x:17,y:64,width:54,height:58} },
  { id:'park-skiff', name:'Rowing boat', nameZh:'轨道划艇',
    x:START_X-BOAT_WIDTH/2,y:hullY,width:BOAT_WIDTH,height:25,image:art('./lake/skiff.webp'),
    sandFeet:[], // The moving deck already emits through its walkable collider.
    path:[[START_X,hullY+12.5],[END_X,hullY+12.5]],
    reach:{x:-23,y:-38,width:BOAT_WIDTH+46,height:60} },
  { id:'park-rod', name:'Fishing rod', nameZh:'船上钓竿',
    x:START_X+30,y:hullY-65,width:74,height:80,image:art('./lake/rod.webp'), sandFeet:[[9,75,8.2]],
    reach:{x:0,y:39,width:60,height:35} },
  { id:'park-dock-west', name:'West ferry mooring', nameZh:'西岸召船桩',
    x:LEFT-8,y:dockY,width:21,height:76,image:art('./lake/dock-west.webp') },
  { id:'park-dock-east', name:'East ferry mooring', nameZh:'东岸召船桩',
    x:RIGHT-12,y:dockY,width:21,height:76,image:art('./lake/dock-east.webp') }
];
