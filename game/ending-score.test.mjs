import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { countEndingInteraction, getEndingResults, markEndingMilestone, resetEndingScore } from './ending-score.js';

beforeEach(resetEndingScore);

test('three-door and four-activity categories tie at exactly 20, independent of repeats', () => {
  for (const id of ['door1', 'door2', 'bell', 'student']) markEndingMilestone(id);
  assert.equal(getEndingResults().scores.exploration, 40 / 3);
  assert.equal(getEndingResults().scores.brotherhood, 10);
  assert.deepEqual(getEndingResults().winners, ['exploration']);
  for (const id of ['door3', 'door3', 'photo', 'letter', 'puppet', 'plate']) markEndingMilestone(id);
  assert.equal(getEndingResults().scores.exploration, 20);
  assert.equal(getEndingResults().scores.narrative, 20);
  assert.deepEqual(getEndingResults().winners, ['exploration', 'narrative']);
});

test('the eighth note earns five points once and restart clears partial counts', () => {
  for (let i = 0; i < 7; i++) countEndingInteraction('stairs', 8);
  assert.equal(getEndingResults().scores.sensation, 0);
  resetEndingScore();
  countEndingInteraction('stairs', 8);
  assert.equal(getEndingResults().scores.sensation, 0);
  for (let i = 0; i < 10; i++) countEndingInteraction('stairs', 8);
  assert.equal(getEndingResults().scores.sensation, 5);
});

test('all eight classes can reach full score; an empty journey retains all tied names', () => {
  assert.equal(getEndingResults().winners.length, 8);
  const ids = 'door1 door2 door3 photo letter puppet plate books mirror transport waterBridge clothes medals workSet gardenSet bell student courier neighborTea footRace carRace pinball gardenRace fireworks barrels stairs finalBridge flowers fish gardenTidy gardenArrange';
  for (const id of ids.split(' ')) {
    assert.equal(markEndingMilestone(id), true, id);
    assert.equal(markEndingMilestone(id), false, id);
  }
  const result = getEndingResults();
  assert.deepEqual(Object.values(result.scores), Array(8).fill(20));
  assert.equal(result.winners.length, 8);
  assert.equal(markEndingMilestone('unknownObjective'), false);
  resetEndingScore();
  assert.deepEqual(Object.values(getEndingResults().scores), Array(8).fill(0));
});
