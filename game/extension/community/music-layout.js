// Pixel coordinates in the unmodified 1958 × 803 original artwork.
export const MUSIC_ART_SIZE = Object.freeze({ width: 1958, height: 803 });
export const NOTE_REGIONS = Object.freeze([
  { name: 'Do', x: 602, y: 396, width: 88, height: 100, head: [625, 475],
    polygon: [[2,65],[30,60],[45,4],[56,7],[75,28],[80,48],[69,64],[66,38],[53,25],[40,85],[23,96],[5,92]] },
  { name: 'Re', x: 739, y: 298, width: 79, height: 127, head: [765, 405],
    polygon: [[1,94],[26,87],[38,22],[79,9],[79,30],[45,40],[39,106],[25,120],[5,117]] },
  { name: 'Mi', x: 818, y: 288, width: 62, height: 120, head: [842, 382],
    polygon: [[0,19],[53,4],[43,100],[28,110],[7,105],[5,91],[26,82],[39,25],[0,39]] },
  { name: 'Sol', x: 1082, y: 345, width: 89, height: 121, head: [1106, 442],
    polygon: [[1,85],[30,79],[55,5],[64,14],[84,38],[86,57],[75,73],[72,46],[61,31],[43,98],[24,113],[5,108]] },
  { name: 'La', x: 1328, y: 278, width: 75, height: 111, head: [1352, 366],
    polygon: [[1,77],[26,71],[43,13],[75,9],[75,29],[49,33],[39,91],[23,104],[5,100]] },
  { name: '高音 Do', x: 1403, y: 276, width: 52, height: 105, head: [1417, 354],
    polygon: [[0,11],[43,4],[31,84],[14,95],[1,88],[0,74],[18,65],[29,24],[0,31]] },
].map(note => Object.freeze(note)));

export function traceNote(context, note) {
  context.beginPath();
  note.polygon.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  context.closePath();
}
