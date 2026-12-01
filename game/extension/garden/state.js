export const COURTYARD_KEY = 'nailong:garden:h4:v1';
export const H4_POINTS = 10;
export const ITEMS = [
  { id: 'bench', name: '长椅', en: 'BENCH', positions: [38, 62], width: 38, bottom: 19 },
  { id: 'planter', name: '盆栽', en: 'FLOWERS', positions: [22, 78], width: 15, bottom: 15 },
  { id: 'lamp', name: '灯具', en: 'LANTERN', positions: [12, 88], width: 13, bottom: 20 },
];

export function normalizeLayout(layout) {
  return Object.fromEntries(ITEMS.map(({ id }) => [id, layout?.[id] === 1 ? 1 : 0]));
}

export function parseCourtyard(text) {
  try {
    const record = JSON.parse(text);
    if (record?.version === 1) {
      const completed = record.completed === true;
      return { version: 1, layout: normalizeLayout(record.layout), completed, points: completed ? H4_POINTS : 0 };
    }
  } catch { /* A damaged or old draft starts with the default layout. */ }
  return { version: 1, layout: { bench: 0, planter: 1, lamp: 0 }, completed: false, points: 0 };
}

export function loadCourtyard(storage) {
  try { return parseCourtyard(storage.getItem(COURTYARD_KEY)); }
  catch { return parseCourtyard(null); }
}

export function saveCourtyard(storage, layout) {
  // Persist before reporting completion, so a failed write never awards points.
  const previous = parseCourtyard(storage.getItem(COURTYARD_KEY));
  const state = { version: 1, layout: normalizeLayout(layout), completed: true, points: H4_POINTS };
  storage.setItem(COURTYARD_KEY, JSON.stringify(state));
  return { state, firstCompletion: !previous.completed };
}
