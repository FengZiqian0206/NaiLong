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

export function createReflectionRun(storage) {
  // Saved records are a reward ledger, never proof of a gesture in this run.
  // Refreshing or restarting must leave the mirrors waiting for the player.
  let state = parseReflection(null);
  return {
    get state() { return { ...state }; },
    activate(mirror) {
      const expected = state.stage === 0 ? 'upper' : state.stage === 1 ? 'shore' : null;
      if (!expected || mirror !== expected) return { state: { ...state }, advanced: false, awarded: 0 };
      const next = { version: 1, stage: state.stage + 1, points: state.points + 5 };
      const earned = parseReflection(storage.getItem(REFLECTION_KEY));
      const awarded = Math.max(0, next.points - earned.points);
      // Persist new rewards before advancing or reporting a completion. A
      // replay still animates both manual steps, without awarding them again.
      if (awarded) storage.setItem(REFLECTION_KEY, JSON.stringify(next));
      state = next;
      return { state: { ...state }, advanced: true, awarded };
    },
    reset() { state = parseReflection(null); return { ...state }; },
  };
}
