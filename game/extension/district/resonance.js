// Top edges in the original 2172 × 724 drawing, from the drum upwards.
export const drumSurfaces = [
  {id:'drumhead', x:1912, y:595, width:32},
  {id:'low-center', x:1906, y:583, width:47},
  {id:'low-left', x:1791, y:562, width:99, noteX:1859},
  {id:'low-right', x:1971, y:562, width:88, noteX:1993},
  {id:'mid-center', x:1906, y:535, width:47},
  {id:'outer-left', x:1717, y:503, width:55},
  {id:'outer-right', x:2079, y:503, width:56},
  {id:'upper-spring-base', x:1910, y:471, width:40},
  {id:'upper-left', x:1784, y:462, width:54},
  {id:'upper-right', x:2006, y:461, width:57},
  {id:'crown', x:1906, y:439, width:47}
];

const route = ['low-left', 'outer-left', 'upper-left', 'crown',
  'upper-right', 'outer-right', 'low-right', 'upper-spring-base'];
const frequencies = [261.63, 293.66, 329.63, 392, 440, 392, 329.63, 523.25];
export const score = route.map((id, i) => ({
  pad:drumSurfaces.find(pad => pad.id === id),
  frequency:frequencies[i]
}));

// The engine's regular solids have colliding undersides. A drum membrane should
// catch descending feet while allowing a jump straight up through a stack.
export function syncDrumSurfaces(feet, blocks, add, remove, drum) {
  for (const pad of drumSurfaces) {
    const key = 'rhythm-' + pad.id;
    const enabled = blocks.has('wd-' + key);
    if (pad.id === 'drumhead' && drum !== undefined) {
      if (!drum || drum.visible === false) { if (enabled) remove(key); continue; }
      const top = drum.y + 3.5 * drum.height / 34;
      if (feet <= top) add(key, drum.x + 3 * drum.width / 38, top, 32 * drum.width / 38);
      else if (enabled && feet > top + 1) remove(key);
    } else if (!enabled && feet <= pad.y) add(key, pad.x, pad.y, pad.width);
    else if (enabled && feet > pad.y + 1) remove(key);
  }
}
