const labels = new Map([
  ['镜后小门', 'Hidden door'], ['探照灯', 'Spotlight'], ['镜中钥匙', 'Mirror key'],
  ['木偶剧场', 'Puppet theatre'], ['卡丁车', 'Kart race'], ['烟花台', 'Fireworks'],
  ['湖畔渡口', 'Boat landing'], ['工作装备', 'Work gear'], ['无编号工作室', 'Unnumbered studio'],
  ['银色公共标志', 'Silver figures'], ['快递员', 'Courier'], ['运输桥', 'Freight bridge'],
  ['街边弹球', 'Street volley'], ['共鸣桶', 'Resonance drum']
]);

/** Add preview destinations to the existing P-key editor. */
export function addSceneList(editorElement, activities, onSelect) {
  const installed = editorElement.querySelector('[data-scene-destinations]');
  if (installed) return installed;
  const doc = editorElement.ownerDocument;
  const details = doc.createElement('details');
  details.dataset.sceneDestinations = '';
  details.className = 'prop-editor-requirements';
  function label(element, zh, en) {
    for (const [language, text] of [['zh', zh], ['en', en]]) {
      const span = doc.createElement('span');
      span.dataset.sceneLabel = language;
      span.lang = language;
      span.textContent = text;
      element.append(span);
    }
  }
  const summary = doc.createElement('summary');
  label(summary, '场景互动 · 选择试玩', 'Scene interactions · Playtest');
  details.append(summary);
  const css = doc.createElement('style');
  css.textContent = `
    [data-scene-destinations] [data-scene-label="en"],
    .prop-editor[lang^="en"] [data-scene-destinations] [data-scene-label="zh"] { display:none }
    .prop-editor[lang^="en"] [data-scene-destinations] [data-scene-label="en"] { display:inline }
    [data-scene-destinations] summary { font-weight:600 }
    [data-scene-destinations] summary:focus-visible { outline:2px solid #a34e34; outline-offset:1px }
    [data-scene-destinations] .scene-destinations-group { margin:0 8px 9px }
    [data-scene-destinations] h3 { margin:0 0 4px; color:#4d635e; font-size:11px; font-weight:600; line-height:1.4 }
    [data-scene-destinations] .scene-destinations-buttons { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px }
    .prop-editor [data-scene-destinations] button { min-width:0; white-space:normal; overflow-wrap:anywhere; line-height:1.25; padding:4px }
    @media(max-width:240px){[data-scene-destinations] .scene-destinations-buttons{grid-template-columns:minmax(0,1fr)}}
  `;
  details.append(css);
  for (const [index, zh, en] of [[2,'03 游乐场','03 Amusement park'],[3,'04 工作街区','04 Work district']]) {
    const destinations = activities.filter(activity => activity[0] === index);
    if (!destinations.length) continue;
    const group = doc.createElement('div');
    group.className = 'scene-destinations-group';
    const title = doc.createElement('h3');
    label(title, zh, en);
    const buttons = doc.createElement('div');
    buttons.className = 'scene-destinations-buttons';
    for (const activity of destinations) {
      const button = doc.createElement('button');
      button.type = 'button';
      label(button, activity[3], labels.get(activity[3]) || activity[3]);
      button.addEventListener('click', () => onSelect(...activity));
      buttons.append(button);
    }
    group.append(title, buttons);
    details.append(group);
  }
  const header = editorElement.querySelector('header');
  if (header) header.after(details);
  else editorElement.prepend(details);
  return details;
}
