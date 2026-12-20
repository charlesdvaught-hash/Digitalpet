import {
  CREATURE_TYPE_PRESETS,
  OrganoidBrain,
  type CreatureTypeId,
} from '../src/engine/organoidBrain';
import {
  PEN_BOUNDS,
  PlaypenWorld,
  TRAINER_FEET,
} from '../src/engine/playpenWorld';

interface EvalSessionResult {
  throws: number;
  pickups: number;
  fetchesCompleted: number;
  avgTicksPerFetch: number;
  meanFatigue: number;
  daleViolations: number;
}

function checkDaleIntegrity(world: PlaypenWorld): number {
  let violations = 0;
  for (let i = 0; i < world.brain.N; i++) {
    for (const syn of world.brain.inc[i]) {
      if (world.brain.types[syn.pre] > 0 && syn.weight < 0) violations++;
      if (world.brain.types[syn.pre] < 0 && syn.weight > 0) violations++;
      if (Number.isNaN(syn.weight)) violations++;
    }
  }
  return violations;
}

export type Feedback = 'praise' | 'snack' | 'mat';

export function giveFeedback(world: PlaypenWorld, action: Feedback) {
  if (action === 'praise') world.praise();
  else if (action === 'snack') world.tossTreat(world.creature.x, world.creature.y);
  else {
    const { x, y } = world.trainerFeet;
    world.tossTreat(x, y > PEN_BOUNDS.bottom - 20 ? y - 14 : y);
  }
}

export function runThrows(
  world: PlaypenWorld,
  mode: 'unrewarded' | 'stage1_approach_pickup' | 'stage2_carry' | 'stage3_full_fetch',
  throwsList: Array<{ tx: number; ty: number }>,
  learningEnabled = true,
  record?: Feedback[]
): EvalSessionResult {
  function reward(action: Feedback) {
    record?.push(action);
    giveFeedback(world, action);
  }

  let pickups = 0;
  let fetchesCompleted = 0;
  let totalFetchTicks = 0;

  for (const { tx, ty } of throwsList) {
    world.throwBall(tx, ty);
    let sawPickup = false;
    let sawCarry = false;
    let sawFetch = false;
    let startFeetDist = 999;

    for (let k = 0; k < 600; k++) {
      const beforeHolding = world.creature.holdingBall;
      const beforeBallDist = Math.hypot(
        world.ball.x - world.creature.x,
        world.ball.y - world.creature.y
      );

      const { completedFetchThisTick } = world.step(learningEnabled);

      const afterBallDist = Math.hypot(
        world.ball.x - world.creature.x,
        world.ball.y - world.creature.y
      );
      const feetY =
        world.trainerFeet.y > PEN_BOUNDS.bottom - 20
          ? world.trainerFeet.y - 14
          : world.trainerFeet.y;
      const afterFeetDist = Math.hypot(
        world.trainerFeet.x - world.creature.x,
        feetY - world.creature.y
      );

      if (
        mode === 'stage1_approach_pickup' &&
        !world.creature.holdingBall &&
        beforeBallDist - afterBallDist > 0.6 &&
        afterBallDist < 85 &&
        k % 90 === 15
      ) {
        reward('praise');
      }

      if (!beforeHolding && world.creature.holdingBall && !sawPickup) {
        sawPickup = true;
        pickups++;
        startFeetDist = afterFeetDist;
        if (mode === 'stage1_approach_pickup') {
          reward('snack');
        } else if (mode === 'stage2_carry') {
          reward('praise');
        }
      }

      if (world.creature.holdingBall && !sawCarry && startFeetDist - afterFeetDist > 14) {
        sawCarry = true;
        if (mode === 'stage2_carry') {
          reward('snack');
        } else if (mode === 'stage3_full_fetch') {
          reward('praise');
        }
      }

      if (completedFetchThisTick && !sawFetch) {
        sawFetch = true;
        fetchesCompleted++;
        totalFetchTicks += k + 1;
        if (mode === 'stage2_carry' || mode === 'stage3_full_fetch') {
          reward('mat');
        }
        for (let r = 0; r < 40; r++) world.step(learningEnabled);
        break;
      }
    }

    if (world.creature.meanFatigue > 0.55) {
      world.toggleRest();
      for (let r = 0; r < 120; r++) world.step(learningEnabled);
      if (world.creature.resting) world.toggleRest();
    }
  }

  return {
    throws: throwsList.length,
    pickups,
    fetchesCompleted,
    avgTicksPerFetch:
      fetchesCompleted > 0 ? Math.round(totalFetchTicks / fetchesCompleted) : 600,
    meanFatigue: Number(world.creature.meanFatigue.toFixed(3)),
    daleViolations: checkDaleIntegrity(world),
  };
}

function makeThrowsForMap(
  feet: { x: number; y: number },
  count: number,
  seedOffset: number
): Array<{ tx: number; ty: number }> {
  const list: Array<{ tx: number; ty: number }> = [];
  for (let i = 0; i < count; i++) {
    // Spread throws across opposite side / corners away from `feet`
    const cx = feet.x < 192 ? 250 + ((i * 37 + seedOffset * 11) % 85) : 65 + ((i * 37 + seedOffset * 11) % 95);
    const cy = feet.y < 120 ? 120 + ((i * 29 + seedOffset * 7) % 65) : 52 + ((i * 29 + seedOffset * 7) % 85);
    list.push({
      tx: Math.max(PEN_BOUNDS.left + 18, Math.min(PEN_BOUNDS.right - 18, cx)),
      ty: Math.max(PEN_BOUNDS.top + 18, Math.min(PEN_BOUNDS.bottom - 24, cy)),
    });
  }
  return list;
}

export function makeStandardThrows(count: number, seedOffset: number): Array<{ tx: number; ty: number }> {
  const list: Array<{ tx: number; ty: number }> = [];
  for (let t = 0; t < count; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const angle = side * (0.45 + ((t * 0.37 + seedOffset * 0.13) % 0.75));
    const dist = 85 + ((t * 29 + seedOffset * 13) % 65);
    const tx = Math.max(
      PEN_BOUNDS.left + 20,
      Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(angle) * dist)
    );
    const ty = Math.max(
      PEN_BOUNDS.top + 20,
      Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(angle) * dist * 0.7)
    );
    list.push({ tx, ty });
  }
  return list;
}

function evaluateCreatureType(creatureType: CreatureTypeId, seeds: number[]) {
  const preset = CREATURE_TYPE_PRESETS[creatureType];
  console.log(`\n============================================================`);
  console.log(`Evaluating ${preset.label} (${creatureType} · rule=${preset.learningRule})`);
  console.log(`============================================================`);

  let totalCtrlMapA = 0;
  let totalProbeMapA = 0;
  let totalCtrlMapB = 0;
  let totalProbeMapB = 0;
  let sumSlope = 0;
  let sumAbsBias = 0;
  let sumSpeed = 0;
  let sumFatigue = 0;
  let typePassed = true;

  const MAP_B1_FEET = { x: 64, y: 58, catchRadius: 40 }; // top-left corner!
  const MAP_B2_FEET = { x: 322, y: 122, catchRadius: 40 }; // far-right edge!

  for (const seed of seeds) {
    // 1. Untrained Control on Map A & Relocated Map B1
    const ctrlBrainA = new OrganoidBrain(240, { creatureType }, seed);
    const ctrlWorldA = new PlaypenWorld({ seed, brain: ctrlBrainA });
    const ctrlResA = runThrows(ctrlWorldA, 'unrewarded', makeStandardThrows(10, seed));

    const ctrlBrainB = new OrganoidBrain(240, { creatureType }, seed + 1);
    const ctrlWorldB = new PlaypenWorld({ seed: seed + 1, brain: ctrlBrainB, trainerFeet: MAP_B1_FEET });
    const ctrlResB = runThrows(ctrlWorldB, 'unrewarded', makeThrowsForMap(MAP_B1_FEET, 10, seed));

    // 2. Progressive Shaping on Map A (bottom-center TRAINER_FEET)
    const trainBrain = new OrganoidBrain(240, { creatureType }, seed);
    const diodePre = trainBrain.benchDiode(600);
    let world = new PlaypenWorld({ seed, brain: trainBrain });

    const s1 = runThrows(world, 'stage1_approach_pickup', makeStandardThrows(12, seed));
    world = PlaypenWorld.deserialize(world.serialize());
    const s2 = runThrows(world, 'stage2_carry', makeStandardThrows(14, seed + 5));
    world = PlaypenWorld.deserialize(world.serialize());
    const s3 = runThrows(world, 'stage3_full_fetch', makeStandardThrows(15, seed + 11));

    const diodePost = world.brain.benchDiode(600);
    const profilePost = world.brain.getBrainProfile();

    // 3. Frozen-weight Probe on Map A
    const probeMapA = runThrows(world, 'unrewarded', makeStandardThrows(8, seed + 19), false);

    // 4. Relocated Map Invariance Probes (frozen weights! Move trainer feet to unseen locations!)
    world.setTrainerFeet(MAP_B1_FEET);
    world.creature.x = 240;
    world.creature.y = 140;
    const probeMapB1 = runThrows(world, 'unrewarded', makeThrowsForMap(MAP_B1_FEET, 5, seed + 23), false);

    world.setTrainerFeet(MAP_B2_FEET);
    world.creature.x = 95;
    world.creature.y = 100;
    const probeMapB2 = runThrows(world, 'unrewarded', makeThrowsForMap(MAP_B2_FEET, 5, seed + 31), false);

    const mapBTrainedFetches = probeMapB1.fetchesCompleted + probeMapB2.fetchesCompleted;

    console.log(
      `  Seed ${seed}: ctrlA=${ctrlResA.fetchesCompleted}/10 ctrlB=${ctrlResB.fetchesCompleted}/10 | ` +
        `probeA=${probeMapA.fetchesCompleted}/8 (${probeMapA.avgTicksPerFetch}t) | ` +
        `mapB=${mapBTrainedFetches}/10 (B1=${probeMapB1.fetchesCompleted}/5, B2=${probeMapB2.fetchesCompleted}/5) | ` +
        `diodePre(bias=${diodePre.bias},slope=${diodePre.slope}) -> diodePost(bias=${diodePost.bias},slope=${diodePost.slope},tgt=${diodePost.towardsTargetResponse},eng=${diodePost.engageResponse}) | ` +
        `skills(tgt=${profilePost.towardsTargetStrength.toFixed(2)},eng=${profilePost.engageTargetStrength.toFixed(2)},spd=${profilePost.responseSpeedStrength.toFixed(2)})`
    );

    totalCtrlMapA += ctrlResA.fetchesCompleted;
    totalProbeMapA += probeMapA.fetchesCompleted;
    totalCtrlMapB += ctrlResB.fetchesCompleted;
    totalProbeMapB += mapBTrainedFetches;
    sumSlope += diodePost.slope;
    sumAbsBias += Math.abs(diodePost.bias);
    sumSpeed += (probeMapA.avgTicksPerFetch + probeMapB1.avgTicksPerFetch + probeMapB2.avgTicksPerFetch) / 3;
    sumFatigue += s3.meanFatigue;

    const seedOk =
      s1.daleViolations === 0 &&
      s2.daleViolations === 0 &&
      s3.daleViolations === 0 &&
      Math.abs(diodePost.bias) < 0.18 &&
      diodePost.slope > 0.04 &&
      probeMapA.fetchesCompleted >= 6 &&
      mapBTrainedFetches >= 7 &&
      mapBTrainedFetches > ctrlResB.fetchesCompleted;

    if (!seedOk) typePassed = false;
  }

  const n = seeds.length;
  console.log(
    `Summary [${preset.label}]: MapA=${totalProbeMapA}/${n * 8} (ctrl ${totalCtrlMapA}/${n * 10}) | ` +
      `Relocated MapB=${totalProbeMapB}/${n * 10} (ctrl ${totalCtrlMapB}/${n * 10}) | ` +
      `meanSlope=${(sumSlope / n).toFixed(4)} | mean|Bias|=${(sumAbsBias / n).toFixed(4)} | ` +
      `avgFetchTicks=${Math.round(sumSpeed / n)} | avgFatigue=${(sumFatigue / n).toFixed(3)} | ` +
      `RESULT=${typePassed ? 'PASS' : 'FAIL'}`
  );

  return typePassed;
}

function main() {
  const seeds = [101, 202, 303];
  const types: CreatureTypeId[] = ['bug', 'fairy', 'squid'];
  let allPassed = true;

  for (const t of types) {
    if (!evaluateCreatureType(t, seeds)) {
      allPassed = false;
    }
  }

  if (!allPassed) {
    console.error('\nCreature type evaluation FAILED one or more action-vs-map invariance checks.');
    process.exit(1);
  }
  console.log('\nALL CREATURE TYPES PASSED BENCH DIODE & RELOCATED MAP-INVARIANCE EVALUATION!');
}

if (import.meta.main) main();
