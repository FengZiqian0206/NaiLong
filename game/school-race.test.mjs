import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlayer, PHYSICS, stepPlayer, WORLD } from './physics.js';
import { floorPoint } from './scenes.js?v=20261127e';
import { createSchoolRace, SCHOOL_RACE_FINISH, SCHOOL_RACE_START } from './school-race.js';

const dt = PHYSICS.fixedDt;
const start = floorPoint(SCHOOL_RACE_START);

test('the runners start together and holding right wins along the school curb', () => {
  const race = createSchoolRace();
  const player = Object.assign(createPlayer({ bounded: true }), start, { grounded: true });
  const playerS = () => player.progress * WORLD.totalLength;
  assert.ok(race.prompt(playerS(), start.h));
  assert.equal(race.prompt(playerS(), start.h + 5), undefined);
  race.start();
  assert.equal(race.countdown, 3);
  for (let i = 1; i < Math.round(3 / dt); i++) assert.ok(race.waitForStart(dt));
  assert.equal(race.s, SCHOOL_RACE_START);
  assert.equal(playerS(), race.s);
  assert.equal(race.waitForStart(dt), false);

  for (let i = 0; i < 500 && race.active; i++) {
    const before = playerS();
    stepPlayer(player, { move: 1, jump: false }, dt);
    race.step(before, playerS(), dt);
  }
  assert.equal(race.result, 'raceWon');
  assert.ok(playerS() >= SCHOOL_RACE_FINISH);
  assert.ok(race.s < SCHOOL_RACE_FINISH);
  assert.equal(player.grounded, true);

  race.start();
  assert.equal(race.s, SCHOOL_RACE_START);
  race.waitForStart(3);
  for (let i = 0; i < 500 && race.active; i++) {
    race.step(SCHOOL_RACE_START, SCHOOL_RACE_START, dt);
  }
  assert.equal(race.result, 'raceLost');
  assert.equal(race.s, SCHOOL_RACE_FINISH);
  assert.equal(race.step(SCHOOL_RACE_START, SCHOOL_RACE_FINISH, dt), null);
  race.reset();
  assert.ok(race.prompt(SCHOOL_RACE_START, start.h), 'the runner returns after the result is dismissed');
});

test('the first crossing wins even when both finish in the same simulation step', () => {
  const speed = PHYSICS.speed * .88;
  for (const [fraction, result] of [[.25, 'raceWon'], [.5, 'raceTie'], [.75, 'raceLost']]) {
    const race = createSchoolRace();
    race.start();
    race.waitForStart(3);
    race.step(SCHOOL_RACE_START, SCHOOL_RACE_START, (SCHOOL_RACE_FINISH - SCHOOL_RACE_START) / speed - dt / 2);
    const before = SCHOOL_RACE_FINISH - fraction * speed * dt;
    assert.equal(race.step(before, before + speed * dt, dt), result);
  }
});
