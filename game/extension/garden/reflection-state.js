export const REFLECTION_KEY = 'nailong:garden:c4:v1';

export function parseReflection(text) {
  try {
    const value = JSON.parse(text);
    if (value?.version === 1 && Number.isInteger(value.stage) && value.stage >= 0 && value.stage <= 2) {
      return { version: 1, stage: value.stage, points: value.stage * 5 };
    }
  } catch { /* Ignore incompatible or damaged local records. */ }
  return { version: 1, stage: 0, points: 0 };
}

export function loadReflection(storage) {
  try { return parseReflection(storage.getItem(REFLECTION_KEY)); }
  catch { return parseReflection(null); }
}

export function activateReflection(storage, mirror) {
  const previous = parseReflection(storage.getItem(REFLECTION_KEY));
  const expected = previous.stage === 0 ? 'upper' : previous.stage === 1 ? 'shore' : null;
  if (!expected || mirror !== expected) return { state: previous, awarded: 0 };
  const state = { version: 1, stage: previous.stage + 1, points: previous.points + 5 };
  // Completion events are sent only after persistence succeeds.
  storage.setItem(REFLECTION_KEY, JSON.stringify(state));
  return { state, awarded: 5 };
}
