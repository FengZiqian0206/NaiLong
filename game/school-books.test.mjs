import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlayer, PHYSICS, stepPlayer, WORLD } from './physics.js';
import { PANELS, floorPoint, setCustomColliders, worldAt } from './scenes.js?v=20261127e';
import { createSchoolBookChallenge, SCHOOL_BOOK_SCENE } from './school-books.js';

const school = PANELS[SCHOOL_BOOK_SCENE];
const atPixel = x => school.start + x * school.pixelScale;
const dt = PHYSICS.fixedDt;
const left = x => ({ ...worldAt(atPixel(x), 9.95), grounded: true });

test('four books start only on the upper approach, then become solid on both bridge platforms', () => {
  let blocks = [];
  const challenge = createSchoolBookChallenge(next => { blocks = next; });
  const platform = left(1595);
  const below = { ...floorPoint(platform.s), grounded: true };
  for (const invalid of [below, { ...platform, grounded: false }, left(1707)]) {
    challenge.step(invalid, invalid, dt);
    assert.equal(challenge.time, null);
  }
  const releaseTimes = new Map();
  for (let i = 0; i < 600; i++) {
    assert.equal(challenge.step(platform, platform, dt), 0);
    for (const [index, book] of challenge.books.entries()) {
      if (book.body && !releaseTimes.has(index)) releaseTimes.set(index, challenge.time);
    }
  }
  assert.equal(new Set(releaseTimes.values()).size, 4);
  assert.equal(challenge.landed, 4);
  assert.equal(blocks.length, 4);
  for (const x of [1700, 1810]) {
    const stack = blocks.filter(block => Math.abs(block.s - atPixel(x)) < 1).sort((a, b) => a.h - b.h);
    assert.equal(stack.length, 2);
    assert.ok(Math.abs(stack[1].h - stack[1].height / 2 - stack[0].h - stack[0].height / 2) < 1e-8);
  }
  challenge.reset();
  assert.deepEqual(blocks, []);
  assert.equal(challenge.time, null);
});

test('one book counts once, and a second different book reaches the restart threshold', () => {
  const challenge = createSchoolBookChallenge(() => {});
  const platform = left(1595);
  challenge.step(platform, platform, dt);
  const under = worldAt(atPixel(1706), 9.6);
  let impacted = 0;
  for (let i = 0; i < 600 && challenge.hits < 2; i++) {
    impacted += challenge.step(under, under, dt);
    if (challenge.books[0].body?.hit && !challenge.books[2].body) assert.equal(challenge.hits, 1);
  }
  assert.equal(impacted, 2);
  assert.equal(challenge.books.filter(book => book.body?.hit).length, 2);
  assert.equal(challenge.step(under, under, dt), 0);
  challenge.reset();
  assert.equal(challenge.hits, 0);
  assert.equal(challenge.landed, 0);
  challenge.step(platform, platform, dt);
  assert.equal(challenge.time, dt, 'the next approach starts a clean attempt');
});

test('a real jump route reaches the trigger and landed books support the player crossing', t => {
  const authored = [
    { id: 'club', s: atPixel(1163.1), h: 6.872, width: 17.13, height: .87 },
    { id: 'left-deck', s: atPixel(1595.1), h: 8.819, width: 6.2, height: 1.01 },
    { id: 'yellow-left', s: atPixel(1699.3), h: 8.562, width: 3.25, height: .71 },
    { id: 'yellow-right', s: atPixel(1808.1), h: 8.500, width: 3.32, height: .75 },
    { id: 'right-deck', s: atPixel(1895.9), h: 8.808, width: 4.72, height: .99 },
  ];
  setCustomColliders(authored);
  t.after(() => setCustomColliders([]));
  let completions = 0;
  const challenge = createSchoolBookChallenge(books => setCustomColliders([...authored, ...books]), () => completions++);
  const player = Object.assign(createPlayer(), floorPoint(atPixel(1370)), { grounded: true });
  const s = () => player.progress * WORLD.totalLength;
  const move = (frames, direction = 0, jump = false) => {
    for (let i = 0; i < frames; i++) {
      const before = { x: player.x, y: player.y };
      stepPlayer(player, { move: direction, jump: jump && i === 0 }, dt);
      challenge.step(before, player, dt);
    }
  };
  move(61, 0, true);
  move(15, 0, true);
  move(105, -1);
  assert.equal(player.groundId, 'custom:club');
  for (let i = 0; i < 48 && s() < 227; i++) move(1, 1);
  move(55, 1, true);
  move(1, 1, true);
  for (let i = 0; i < 168; i++) move(1, s() < 239 ? 1 : 0);
  assert.equal(player.groundId, 'custom:left-deck');
  assert.notEqual(challenge.time, null);
  move(600);
  assert.equal(challenge.landed, 4);
  assert.equal(challenge.hits, 0);
  assert.equal(completions, 0, 'waiting safely on the approach is not a crossing');

  function jumpTo(x) {
    const target = atPixel(x);
    move(1, 1, true);
    for (let i = 0; i < 188; i++) {
      const speed = player.vx * player.ny - player.vy * player.nx;
      const direction = Math.max(-1, Math.min(1, (target - s()) * .72 - speed * .12));
      move(1, direction);
    }
  }
  jumpTo(1697);
  assert.equal(player.groundId, 'custom:school-book-3');
  jumpTo(1813);
  assert.equal(player.groundId, 'custom:school-book-4');
  jumpTo(1875);
  assert.equal(player.groundId, 'custom:right-deck');
  assert.equal(completions, 1);
});
