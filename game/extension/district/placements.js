import * as art from './art.js';

// Coordinates refer to the original district painting. The editor converts these
// once to the same world coordinates as any prop placed by hand.
export const floor = 621.5;
export const gear = [
  { id: 'district-bag', name: 'Toolbag', nameZh: '工具包', x: 122, y: 532, width: 65, height: 43, image: new URL('./toolbag.webp', import.meta.url).href },
  { id: 'district-badge', name: 'ID badge', nameZh: '工牌', x: 361, y: 429, width: 29, height: 60, image: new URL('./id-badge.webp', import.meta.url).href },
  { id: 'district-coat', name: 'Work coat', nameZh: '工作外套', x: 65, y: 564, width: 40, height: 46, paint: c => art.jacket(c, 20, 25) },
];
export const freightSpans = [
  { id: 'district-console-0', consoleX: 1258, x: 1244, width: 42, stops: 1 },
  { id: 'district-console-1', consoleX: 1352, x: 1286, width: 64, stops: 2 },
  { id: 'district-console-2', consoleX: 1451, x: 1350, width: 86, stops: 3 },
];
export const deliveries = [
  { box: 'district-parcel-0', bay: 'district-bay-0', x: 888, bayX: 971 },
  { box: 'district-parcel-1', bay: 'district-bay-1', x: 1016, bayX: 1072 },
  { box: 'district-parcel-2', bay: 'district-bay-2', x: 1135, bayX: 1172 },
];
// Drafts from the earlier flag use the same stable interaction ID. Shift their
// authored offsets and path together, then give them the board's canonical name.
function migrateVolleyFlag(saved, asset) {
  if (saved.name !== 'Street pinball flag' && saved.nameZh !== '街边弹珠旗') return saved;
  const scale = asset.panel.pixelScale, base = asset.definition;
  const ds = (asset.x + asset.width / 2 - 1614) * scale;
  const dh = (601 - asset.y - asset.height / 2) * scale;
  const shift = point => ({ s: point.s + ds, h: point.h + dh });
  const updated = { ...saved, ...shift(saved), name: base.name, nameZh: base.nameZh,
    width: Math.min(48, Math.max(.35, saved.width * asset.width / 40)),
    height: Math.min(48, Math.max(.35, (saved.height ?? 47 * scale) * asset.height / 47)) };
  if (saved.motion) updated.motion = { ...saved.motion,
    ...(saved.motion.pivot && { pivot: shift(saved.motion.pivot) }),
    ...(saved.motion.path && { path: saved.motion.path.map(shift) }) };
  return updated;
}

export const volleyPaddle = {
  id: 'district-volley', name: 'Street pinball paddle', nameZh: '街边弹珠球拍',
  x: 1587, y: 580, width: 101, height: 13, image: new URL('./volley-paddle.webp', import.meta.url).href,
  migrate: migrateVolleyFlag,
};
export const placements = [
  ...gear.map(item => ({ ...item, behavior: 'disappear' })),
  { id: 'district-gear-rack', name: 'Work gear rack', nameZh: '工作装备架', x: 394, y: floor - 53, width: 52, height: 56,
    requires: gear.map(item => item.id), paint: c => art.kitRack(c, 26, 53, false),
    variants: { full: c => art.kitRack(c, 26, 53, true) } },
  { id: 'district-workshop', name: 'Unnumbered workshop', nameZh: '无编号工作室', x: 255, y: 529, width: 94, height: 93,
    image: new URL('./workshop-door.webp', import.meta.url).href,
    variants: { open: c => { c.save(); c.translate(-255, -529); art.inventorRoom(c); art.doorBadge(c, 300, 549, true); c.restore(); } } },
  { id: 'district-locker', name: 'Brass-key locker', nameZh: '钥匙储物柜', x: 778, y: 563, width: 42, height: 60,
    paint: c => art.locker(c, 2, 2, false), variants: { open: c => art.locker(c, 2, 2, true) } },
  { id: 'district-courier', name: 'Dispatch courier', nameZh: '快递员', x: 1030.5, y: floor - 65, width: 41, height: 65,
    image: new URL('./courier.webp', import.meta.url).href },
  ...deliveries.flatMap((item, i) => [
    { id: item.box, name: 'Dispatch parcel ' + (i + 1), nameZh: '包裹 ' + (i + 1), x: item.x - 14, y: floor - 21, width: 30, height: 23,
      paint: c => art.parcel(c, 14, 21, i) },
    { id: item.bay, name: 'Delivery bay ' + (i + 1), nameZh: '收件处 ' + (i + 1), x: item.bayX - 13, y: floor - 46, width: 26, height: 18, interactive: false,
      paint: c => art.bayLabel(c, i, false), variants: { done: c => art.bayLabel(c, i, true) } },
  ]),
  ...freightSpans.map((span, i) => ({
    id: span.id, name: 'Freight console ' + (i + 1), nameZh: '运输桥控制台 ' + (i + 1), x: span.consoleX - 19, y: 573, width: 39, height: 50,
    paint: c => art.switchBox(c, 19, 17, 0, span.stops),
    variants: Object.fromEntries(Array.from({ length: span.stops }, (_, k) => [String(k + 1), c => art.switchBox(c, 19, 17, k + 1, span.stops)])),
  })),
  volleyPaddle,
  { id: 'district-drum', name: 'Resonance drum', nameZh: '共鸣桶', x: 1909, y: floor - 30, width: 38, height: 34,
    paint: c => art.drum(c, 19, 30, false), variants: { active: c => art.drum(c, 19, 30, true) } },
];
