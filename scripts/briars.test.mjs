import assert from 'node:assert/strict';
import test from 'node:test';
import { OrganoidBrain } from '../src/engine/organoidBrain.ts';
import { BRIAR_RADIUS, PEN_BOUNDS, PlaypenWorld } from '../src/engine/playpenWorld.ts';
import { YardInput } from '../src/game/yardInput.ts';
import { practiceWarnings, probeBriar } from './briarTrials.ts';

function memory(world) {
  return world.brain.serialize().briarAversion;
}

test('warnings require a nearby approach, credit it once and leave fetch rewards alone', () => {
  const world = new PlaypenWorld({ seed: 17 });
  const input = new YardInput(world, () => {});
  const { x, y } = world.creature;
  world.creature.heading = 0;
  input.begin(1, x + 120, y, 'briar');
  input.release(x + 120, y);
  world.step();
  world.warnBriar();
  assert.deepEqual(memory(world), { left: 0, right: 0 });
  world.placeBriar(x + 40, y - 14);
  world.step();
  const before = structuredClone(world.shaper.serialize());
  world.warnBriar();
  const learned = memory(world);
  assert.ok(learned.left > learned.right);
  world.warnBriar();
  assert.deepEqual(memory(world), learned);
  assert.deepEqual(world.shaper.serialize(), before);
  const saved = JSON.parse(JSON.stringify(world.serialize()));
  const restored = PlaypenWorld.deserialize(saved);
  assert.equal(restored.briar, null);
  assert.deepEqual(memory(restored), learned);
  delete saved.brain.briarAversion;
  const legacy = PlaypenWorld.deserialize(saved);
  assert.deepEqual(memory(legacy), { left: 0, right: 0 });
});

test('a close return after contact still stimulates the brain without a second lesson', () => {
  const world = new PlaypenWorld({ seed: 12 });
  const { x, y } = world.creature;
  world.creature.heading = 0;
  world.placeBriar(x + 18.01, y);
  world.step();
  assert.equal(world.briar.status, 'brushed');
  const learned = memory(world);
  Object.assign(world.creature, { x: x - 20, y, heading: 0 });
  world.step();
  assert.ok(world.brain.sensorInj[world.brain.pools.mTurnLeft[0]] > 0);
  world.warnBriar();
  assert.deepEqual(memory(world), learned);
});

test('the learned cue has no effect on a throw in a clear meadow', () => {
  const trained = new PlaypenWorld({ seed: 14 });
  const baseline = new PlaypenWorld({ seed: 14 });
  trained.brain.associateBriar({ left: 1, right: 1 }, 0.9);
  for (const world of [trained, baseline]) {
    world.throwBall(220, 80);
    for (let tick = 0; tick < 600; tick++) world.step();
  }
  assert.deepEqual(trained.creature, baseline.creature);
  assert.deepEqual(trained.ball, baseline.ball);
  assert.deepEqual(trained.shaper.serialize(), baseline.shaper.serialize());
});

test('dragging a planted patch moves it smoothly and clamps it inside the fence', () => {
  const world = new PlaypenWorld({ seed: 17 });
  const input = new YardInput(world, () => {});
  const { x, y } = world.creature;
  input.begin(1, x + 120, y, 'briar');
  input.move(x + 60, y + 10);
  const patch = world.briar;
  assert.ok(patch);
  assert.equal(patch.x, x + 60);
  assert.equal(patch.y, y + 10);
  input.move(PEN_BOUNDS.left - 100, PEN_BOUNDS.bottom + 100);
  assert.equal(patch.x, PEN_BOUNDS.left + BRIAR_RADIUS);
  assert.equal(patch.y, PEN_BOUNDS.bottom - BRIAR_RADIUS);
  input.release(PEN_BOUNDS.left - 100, PEN_BOUNDS.bottom + 100);
  assert.deepEqual(world.consumeAudioEvents(), ['rustle']);
});

test('a brush teaches once, while a carry and frozen learning teach nothing', () => {
  for (const mode of ['carry', 'frozen', 'normal']) {
    const world = new PlaypenWorld({ seed: 12 });
    const { x, y } = world.creature;
    world.creature.heading = 0;
    world.placeBriar(x + 30, y);
    if (mode === 'carry') {
      world.startGrab();
      world.moveGrab(x + 30, y);
      world.endGrab();
    } else {
      world.creature.x = x + 11.99;
    }
    world.step(mode !== 'frozen');
    const learned = memory(world);
    if (mode === 'normal') assert.ok(learned.left > 0 && learned.right > 0);
    else assert.deepEqual(learned, { left: 0, right: 0 });
    world.step();
    assert.deepEqual(memory(world), learned);
  }
});

// Probe identical brains after reload. Remove just the learned association from
// the control so pose, experience, synapses and random draws match within pairs.
for (const creatureType of ['bug', 'fairy', 'squid']) {
  test(`${creatureType} avoids more briars after warnings on both sides`, () => {
    const control = { brushed: 0, passed: 0, timeout: 0 };
    const trained = { ...control };
    for (let seed = 1; seed <= 24; seed++) {
      const brain = new OrganoidBrain(240, { creatureType }, seed);
      const world = new PlaypenWorld({ seed, brain });
      practiceWarnings(world);
      const saved = brain.serialize();
      const reset = { ...saved, briarAversion: undefined };
      for (const offset of [-12, -8, -5, 0, 5, 8, 12]) {
        const trialSeed = 500 + seed * 30 + offset;
        control[probeBriar(reset, trialSeed, offset).outcome]++;
        trained[probeBriar(saved, trialSeed, offset).outcome]++;
      }
    }
    console.log(creatureType, { control, trained });
    assert.ok(trained.brushed < control.brushed);
    assert.ok(trained.passed > control.passed);
  });
}
