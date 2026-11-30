import assert from 'node:assert/strict';
import test from 'node:test';
import { PHYSICS } from './physics.js';
import { floorPoint } from './scenes.js';
import { CLASSROOM_DOOR, STUDENT_START, createSchoolEscort } from './school-student.js';

test('Xiaohe follows in either direction and stops at the classroom after thanking the player once', () => {
  const escort = createSchoolEscort();
  const height = floorPoint(STUDENT_START).h;
  const dt = PHYSICS.fixedDt;
  assert.equal(escort.canTalk(STUDENT_START - 2, height), true);
  assert.equal(escort.canTalk(STUDENT_START, height + 4), false);
  assert.equal(escort.canTalk(STUDENT_START + 6, height), false);
  assert.equal(escort.step(STUDENT_START + 8, height, true, .5), false);
  assert.equal(escort.s, STUDENT_START, 'a refusal leaves the student waiting');

  escort.accept();
  assert.equal(escort.canTalk(STUDENT_START, height), false);
  let player = STUDENT_START;
  let movingLeft = false;
  for (let i = 0; i < 50; i++) {
    player -= PHYSICS.speed * dt;
    escort.step(player, height, true, dt);
    movingLeft ||= escort.direction === -1;
  }
  assert.ok(movingLeft && player < escort.s && escort.s < STUDENT_START);

  let thanks = 0, movingRight = false;
  while (player < CLASSROOM_DOOR + 8) {
    player += PHYSICS.speed * dt;
    thanks += Number(escort.step(player, height, true, dt));
    movingRight ||= escort.direction === 1;
  }
  assert.ok(movingRight);
  assert.equal(thanks, 1, 'normal walking through the doorway triggers one thank-you');
  assert.equal(escort.stage, 'arrived');
  assert.equal(escort.s, CLASSROOM_DOOR);
  assert.equal(escort.direction, 0);
  assert.equal(escort.step(STUDENT_START, height, true, 2), false);
  assert.equal(escort.s, CLASSROOM_DOOR, 'walking away does not move the student');
  escort.reset();
  assert.equal(escort.canTalk(STUDENT_START, height), true);
});

test('passing above the classroom does not complete the escort', () => {
  const escort = createSchoolEscort();
  const height = floorPoint(CLASSROOM_DOOR).h;
  escort.accept();
  for (let i = 0; i < 1200; i++) {
    assert.equal(escort.step(CLASSROOM_DOOR, height + 5, true, PHYSICS.fixedDt), false);
    assert.equal(escort.step(CLASSROOM_DOOR, height, false, PHYSICS.fixedDt), false);
  }
  assert.equal(escort.stage, 'following');
  let thanks = false;
  for (let i = 0; i < 120; i++) {
    thanks ||= escort.step(CLASSROOM_DOOR, height, true, PHYSICS.fixedDt);
  }
  assert.equal(thanks, true);
  assert.equal(escort.s, CLASSROOM_DOOR);
});
