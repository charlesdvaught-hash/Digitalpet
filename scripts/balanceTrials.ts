import { EpisodeShaper } from '../src/engine/episodeShaper';
import { OrganoidBrain, type CreatureTypeId } from '../src/engine/organoidBrain';
import { PlaypenWorld, TRAINER_FEET, type SerializedWorld } from '../src/engine/playpenWorld';
import { practiceWarnings, probeBriar } from './briarTrials';
import { giveFeedback, makeStandardThrows, runThrows, type Feedback } from './eval_creature_types';

// Every pet gets the same test layouts and noise seeds, independent of batch order.
export function challenges(trials: number) {
  const offsets = [0, -5, 5, -12, 12, -8, 8];
  return makeStandardThrows(trials, 71).map(({ tx, ty }, index) => ({
    tx, ty, seed: 100_000 + index, offset: offsets[index % offsets.length],
  }));
}

function probeFetch(saved: SerializedWorld, trial: ReturnType<typeof challenges>[number]) {
  // Restore only persistent skill state. A training session's final pose, random
  // stream or leftover treat would otherwise influence the next measurement.
  const world = new PlaypenWorld({
    seed: trial.seed,
    brain: OrganoidBrain.deserialize(saved.brain, trial.seed),
    shaper: EpisodeShaper.deserialize(saved.shaper),
  });
  world.throwBall(trial.tx, trial.ty);
  const pet = world.creature;
  let pickup: { x: number; y: number } | null = null;
  let sawPickup = false;
  let bend = 0;
  for (let tick = 1; tick <= 600; tick++) {
    const { completedFetchThisTick } = world.step(false);
    if (pet.holdingBall && !pickup) {
      pickup = { x: pet.x, y: pet.y };
      sawPickup = true;
    }
    if (!pickup) continue;

    // Signed perpendicular excursion from the pickup-to-mat line as a fraction
    // of its length. Very short carries give no meaningful route information.
    const dx = TRAINER_FEET.x - pickup.x;
    const dy = TRAINER_FEET.y - 14 - pickup.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared >= 40 * 40) {
      const deviation = (dx * (pet.y - pickup.y) - dy * (pet.x - pickup.x)) / lengthSquared;
      if (Math.abs(deviation) > Math.abs(bend)) bend = deviation;
    }
    if (completedFetchThisTick) {
      let route: string | null = null;
      if (lengthSquared >= 40 * 40) {
        route = Math.abs(bend) < 0.2 ? 'direct' : bend > 0 ? 'right' : 'left';
      }
      return { outcome: 'returned', tick, route };
    }
    if (!pet.holdingBall) {
      pickup = null;
      bend = 0;
    }
  }
  return { outcome: sawPickup ? 'pickup' : 'miss', tick: 600, route: null };
}

export function simulate(creatureType: CreatureTypeId, seed: number, trials: number) {
  function hatch() {
    return new PlaypenWorld({ seed, brain: new OrganoidBrain(240, { creatureType }, seed) });
  }
  const layouts = challenges(trials);
  const fresh = hatch().serialize();
  const coached = hatch();
  const early = hatch();
  const uncoached = hatch();
  const stages = ['stage1_approach_pickup', 'stage2_carry', 'stage3_full_fetch'] as const;
  const feedback: Feedback[][] = [];
  for (const [index, stage] of stages.entries()) {
    for (const target of makeStandardThrows(4, 10 + index)) {
      // Give both coaches the same reward budget on every throw. The early
      // coach spends it before the toss, regardless of what the pet is doing.
      const rewards: Feedback[] = [];
      runThrows(coached, stage, [target], true, rewards);
      feedback.push(rewards);
      for (const action of rewards) giveFeedback(early, action);
      runThrows(early, 'unrewarded', [target]);
      runThrows(uncoached, 'unrewarded', [target]);
    }
  }
  const practice = uncoached.serialize();
  const mistimed = early.serialize();
  const trained = coached.serialize();
  const lesson = hatch();
  practiceWarnings(lesson);
  const distant = hatch();
  practiceWarnings(distant, 74);
  const earlyWarnings = distant.brain.serialize();
  const warned = lesson.brain.serialize();
  const reset = { ...warned, briarAversion: undefined };
  return {
    creatureType, seed, feedback,
    fetch: {
      fresh: layouts.map(layout => probeFetch(fresh, layout)),
      control: layouts.map(layout => probeFetch(practice, layout)),
      early: layouts.map(layout => probeFetch(mistimed, layout)),
      trained: layouts.map(layout => probeFetch(trained, layout)),
    },
    briars: {
      fresh: layouts.map(layout => probeBriar(fresh.brain, layout.seed, layout.offset)),
      control: layouts.map(layout => probeBriar(reset, layout.seed, layout.offset)),
      early: layouts.map(layout => probeBriar(earlyWarnings, layout.seed, layout.offset)),
      trained: layouts.map(layout => probeBriar(warned, layout.seed, layout.offset)),
    },
  };
}
