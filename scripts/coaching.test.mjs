import assert from 'node:assert/strict';
import test from 'node:test';
import { EpisodeShaper } from '../src/engine/episodeShaper.ts';
import { PlaypenWorld } from '../src/engine/playpenWorld.ts';
import { practiceWarnings } from './briarTrials.ts';

test('a move can earn fetch credit once within 36 ticks and never on the next throw', () => {
  const shaper = new EpisodeShaper();
  shaper.recordMilestone('DROP_NEAR_FEET', 100);
  assert.equal(shaper.receiveReward(136, 0.65, true).progressHighlight, 'DROP_NEAR_FEET');
  const learned = { ...shaper.affinities };
  shaper.receiveReward(136, 0.65, true);
  assert.equal(shaper.fetchSuccessCount, 1);
  shaper.recordMilestone('CARRY_TOWARD_FEET', 200);
  shaper.receiveReward(237, 0.65, true);
  shaper.recordMilestone('PICKUP_BALL', 250);
  shaper.beginThrow();
  shaper.receiveReward(251, 0.65, true, 251, 250);
  assert.deepEqual(shaper.affinities, learned);
});

test('a snack credits actions leading up to its toss and leaves later moves for praise', () => {
  const world = new PlaypenWorld({ seed: 12 });
  world.throwBall(65, 60);
  world.step();
  world.shaper.recordMilestone('PICKUP_BALL', world.tick);
  world.tossTreat();
  const before = { ...world.shaper.affinities };
  world.step();
  world.shaper.recordMilestone('CARRY_TOWARD_FEET', world.tick);
  Object.assign(world.treats[0], { x: world.creature.x, y: world.creature.y, z: 0, vx: 0, vy: 0, vz: 0 });
  world.step();
  assert.equal(world.treats.length, 0);
  assert.ok(world.shaper.affinities.pickupBall > before.pickupBall);
  assert.equal(world.shaper.affinities.carryToFeet, before.carryToFeet);
  assert.equal(world.praise().progressHighlight, 'CARRY_TOWARD_FEET');
});

test('a new throw keeps the old treat eligible without giving the old move to new praise', () => {
  const world = new PlaypenWorld({ seed: 12 });
  world.throwBall(65, 60);
  world.step();
  world.shaper.recordMilestone('DROP_NEAR_FEET', world.tick);
  world.tossTreat();
  world.throwBall(200, 90);
  assert.equal(world.praise().progressHighlight, null);
  Object.assign(world.treats[0], { x: world.creature.x, y: world.creature.y, z: 0, vx: 0, vy: 0, vz: 0 });
  world.step();
  assert.equal(world.shaper.fetchSuccessCount, 1);
});

test('praise only consumes the moves it credits while a prior treat is in flight', () => {
  const shaper = new EpisodeShaper();
  shaper.recordMilestone('PICKUP_BALL', 5);
  shaper.recordMilestone('CARRY_TOWARD_FEET', 45);
  assert.deepEqual(shaper.receiveReward(46, 0.65, true).credited, ['CARRY_TOWARD_FEET']);
  assert.deepEqual(shaper.receiveReward(47, 1, true, 15).credited, ['PICKUP_BALL']);
  assert.deepEqual(shaper.receiveReward(48, 1, true, 15).credited, []);
});

test('warning at the yellow marks teaches more than spending the warning at a distance', () => {
  const early = new PlaypenWorld({ seed: 7 });
  const timely = new PlaypenWorld({ seed: 7 });
  practiceWarnings(early, 74);
  practiceWarnings(timely);
  assert.equal(early.briar.status, 'early');
  assert.equal(timely.briar.status, 'warned');
  for (const side of ['left', 'right']) {
    const weak = early.brain.serialize().briarAversion[side];
    assert.ok(weak > 0 && weak < timely.brain.serialize().briarAversion[side]);
  }
});
