// A journey starts on entry and resets with the game's restart action.
// We keep completed objectives so retries and re-opening a prop cannot add points.
const objectives = {
  exploration: ['door1', 'door2', 'door3'],
  narrative: ['photo', 'letter', 'puppet', 'plate'],
  challenge: ['books', 'mirror', 'transport', 'waterBridge'],
  collection: ['clothes', 'medals', 'workSet', 'gardenSet'],
  brotherhood: ['bell', 'student', 'courier', 'neighborTea'],
  competition: ['footRace', 'carRace', 'pinball', 'gardenRace'],
  sensation: ['fireworks', 'barrels', 'stairs', 'finalBridge'],
  leisure: ['flowers', 'fish', 'gardenTidy', 'gardenArrange'],
};

const knownObjectives = new Set(Object.values(objectives).flat());
const completed = new Set();
const counts = new Map();

export function markEndingMilestone(id) {
  if (!knownObjectives.has(id) || completed.has(id)) return false;
  completed.add(id);
  return true;
}

export function countEndingInteraction(id, threshold) {
  if (!knownObjectives.has(id) || completed.has(id) || !Number.isInteger(threshold) || threshold < 1) return false;
  const next = (counts.get(id) || 0) + 1;
  counts.set(id, next);
  return next >= threshold && markEndingMilestone(id);
}

export function getEndingResults() {
  // Whole objectives are counted first, so all 3/3 and 4/4 totals tie at exactly 20.
  const scores = {};
  for (const [category, ids] of Object.entries(objectives)) {
    const earned = ids.filter(id => completed.has(id)).length;
    scores[category] = 20 * earned / ids.length;
  }
  const high = Math.max(...Object.values(scores));
  const winners = Object.keys(scores).filter(key => scores[key] === high);
  return { scores, winners };
}

export function resetEndingScore() {
  completed.clear();
  counts.clear();
}
