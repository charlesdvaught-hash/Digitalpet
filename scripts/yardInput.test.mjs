import assert from 'node:assert/strict';
import test from 'node:test';
import { PlaypenWorld } from '../src/engine/playpenWorld.ts';
import { YardInput } from '../src/game/yardInput.ts';

function setup() {
  const world = new PlaypenWorld({ seed: 17 });
  const input = new YardInput(world, () => {});
  const { x, y } = world.creature;
  return { world, input, x, y };
}

test('only one pointer can start an action and a tap fires once', () => {
  const { world, input, x, y } = setup();
  input.begin(1, x, y, 'hand');
  input.begin(2, 80, 80, 'ball');
  assert.equal(input.pointerId, 1);
  input.release(x, y);
  input.release(x, y);
  assert.deepEqual(world.consumeAudioEvents(), ['pet']);
  input.begin(2, 80, 80, 'ball');
  input.release(80, 80);
  input.begin(3, x, y, 'treat');
  input.release(x, y);
  assert.deepEqual(world.consumeAudioEvents(), ['throw', 'treat_toss']);
});

test('pointer-up supplies the last position even when a move event was skipped', () => {
  const { world, input, x, y } = setup();
  input.begin(1, x, y, 'hand');
  input.release(x + 28, y);
  assert.equal(world.creature.x, x + 28);
  input.begin(2, x + 28, y, 'ball');
  input.move(x + 16, y);
  input.release(x, y);
  assert.equal(world.creature.x, x);
  assert.deepEqual(world.consumeAudioEvents(), ['grab', 'grab']);
});

test('interruption cancels the hold timer and never rewards a tap', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { world, input, x, y } = setup();
  input.begin(1, x, y, 'hand');
  t.mock.timers.tick(159);
  input.cancel();
  t.mock.timers.tick(200);
  input.release(x, y);
  assert.deepEqual(world.consumeAudioEvents(), []);
  assert.equal(world.creature.grabbedByHand, false);
});

test('hold or drag picks up with any tool and interruption releases the pet', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { world, input, x, y } = setup();
  input.begin(1, x, y, 'ball');
  t.mock.timers.tick(160);
  assert.equal(world.creature.grabbedByHand, true);
  input.cancel();
  assert.equal(world.creature.grabbedByHand, false);
  input.begin(2, x, y, 'treat');
  input.move(x + 10, y);
  assert.equal(world.creature.x, x + 10);
  t.mock.timers.tick(200);
  input.release(x + 10, y);
  assert.equal(world.creature.grabbedByHand, false);
  assert.deepEqual(world.consumeAudioEvents(), ['grab', 'grab']);
});
