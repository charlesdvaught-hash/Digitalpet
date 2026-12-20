import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_PARTICLES, PlaypenWorld } from '../src/engine/playpenWorld.ts';

test('a full pool recycles slots and consumes the same random draws as an empty pool', () => {
  const world = new PlaypenWorld({ seed: 17 });
  const reference = new PlaypenWorld({ seed: 17 });
  for (let i = 0; i < 100; i++) {
    world.praise();
    for (let draw = 0; draw < 8 * 4; draw++) reference.rng();
  }
  assert.equal(world.rng(), reference.rng());
  const slots = new Set(world.particles);
  assert.equal(world.particles.length, MAX_PARTICLES);
  assert.equal(slots.size, MAX_PARTICLES);
  assert.ok(world.particles.every(p => p.kind === 'star'));
  for (let i = 0; i < 32; i++) world.step();
  assert.equal(world.particles.length, 0);
  world.petCreature();
  assert.equal(world.particles.length, 6);
  assert.ok(world.particles.every(p => slots.has(p) && p.kind === 'heart'));
});

test('a floor bounce leaves a stationary mark and effects stay out of saves', () => {
  const world = new PlaypenWorld({ seed: 17 });
  Object.assign(world.ball, { x: 100, y: 100, vx: 2, z: 1, vz: -2 });
  world.step();
  assert.deepEqual(world.bounce, { x: 102, y: 103, tick: 1 });
  world.step();
  assert.notEqual(world.ball.x, world.bounce.x);
  world.praise();
  const saved = world.serialize();
  assert.equal('particles' in saved, false);
  assert.equal('bounce' in saved, false);
});

test('a simultaneous floor and fence impact uses the clamped position', () => {
  const world = new PlaypenWorld({ seed: 17 });
  Object.assign(world.ball, { x: 35, y: 33, vx: -4, vy: -3, z: 1, vz: -2 });
  world.step();
  assert.deepEqual(world.bounce, { x: world.ball.x, y: world.ball.y + 3, tick: 1 });
});
