import assert from 'node:assert/strict';
import test from 'node:test';
import { PlaypenWorld } from '../src/engine/playpenWorld.ts';

function collect(world, ticks) {
  const events = [];
  for (let i = 0; i < ticks; i++) {
    world.step();
    events.push(...world.consumeAudioEvents());
  }
  return events;
}

test('throwing the ball emits a throw event', () => {
  const world = new PlaypenWorld({ seed: 12 });
  world.consumeAudioEvents();
  world.throwBall(65, 60);
  assert.ok(world.consumeAudioEvents().includes('throw'));
});

test('a carried pet squirms: wiggle while held, silence after release', () => {
  const world = new PlaypenWorld({ seed: 12 });
  world.consumeAudioEvents();
  world.startGrab();
  assert.ok(world.consumeAudioEvents().includes('grab'));

  const held = collect(world, 30);
  assert.ok(held.includes('wiggle'), 'expected squirm wiggles while carried');

  world.endGrab();
  world.consumeAudioEvents();
  const released = collect(world, 30);
  assert.ok(!released.includes('wiggle'), 'wiggles should stop once put down');
});
