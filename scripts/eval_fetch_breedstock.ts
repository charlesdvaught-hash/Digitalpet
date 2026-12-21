/**
 * Fetch Breedstock — cross-lifetime selection over v5 genomes.
 *
 * DigitalOrganoid RESULTS.md finding: single-lifetime reward-STDP caps far
 * below reflex/oracle performance; what cleared the ceiling was SELECTION
 * across lifetimes over a scaffolded-but-functionally-blank network. This
 * script applies the same lever to ReservoirBrain: a small GA where the
 * genome is the serialized brain (topology + init weights + config params —
 * motorExploreNoise/readoutLearningRate/learningRate/fepBurstGain are already
 * heritable traits in serialize().genome).
 *
 * Honesty notes carried over from the research repo:
 * - fetch count alone is a "lucky wanderer" trap metric; fitness is a
 *   composite (fetches + pickups + benchDiode slope gain + wall reduction).
 * - Mutation preserves Dale's law sign; topology stays fixed per lineage so
 *   lineages keep distinct identities (uniqueness by construction).
 */

import * as fs from 'node:fs';
import { ReservoirBrain, type SerializedReservoirBrain } from '../src/engine/reservoirBrain';
import type { SensoryInput } from '../src/engine/organoidBrain';
import { PEN_BOUNDS, PEN_HEIGHT, PEN_WIDTH, TRAINER_FEET } from '../src/engine/playpenWorld';
import { SeededRng } from '../src/engine/playProtocol';

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const EMPTY_INPUT: SensoryInput = {
  ballLeft: 0, ballRight: 0, ballNear: 0, holding: 0,
  feetLeft: 0, feetRight: 0, feetNear: 0, wall: 0,
  thermalLeft: 0, thermalRight: 0, thermalStress: 0, propNear: 0,
  treatLeft: 0, treatRight: 0, fepUnpredictability: 0,
};

// Same fetch protocol as eval_true_reservoir.ts experiment 1 (v5 path),
// specialized: brain arrives via its serialized genome, per-tick FEP feedback on.
function runFetchEval(genome: SerializedReservoirBrain, throwSeed: number, numThrows = 18, natalTicks = 2400) {
  const brain = ReservoirBrain.deserialize(genome);
  if (natalTicks > 0) brain.natalDevelopment(natalTicks);

  const diodePre = brain.benchDiode(240);
  let x = PEN_WIDTH / 2 - 20;
  let y = PEN_HEIGHT / 2 - 10;
  let heading = 0.4;
  let holding = false;
  let grabCooldown = 0;
  let pickups = 0;
  let fetches = 0;
  let wallBumps = 0;

  for (let t = 0; t < numThrows; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const angle = side * (0.4 + ((t * 0.37 + throwSeed * 0.13) % 0.8));
    const dist = 80 + ((t * 29 + throwSeed * 13) % 60);
    let bx = Math.max(PEN_BOUNDS.left + 20, Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(angle) * dist));
    let by = Math.max(PEN_BOUNDS.top + 20, Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(angle) * dist * 0.7));
    holding = false;
    let prevTargetDist = 999;

    const feetX = TRAINER_FEET.x;
    const feetY = TRAINER_FEET.y - 14;

    for (let k = 0; k < 500; k++) {
      if (grabCooldown > 0) grabCooldown--;

      const dxBall = bx - x;
      const dyBall = by - y;
      const ballDist = Math.hypot(dxBall, dyBall);
      const ballAngleDiff = normalizeAngle(Math.atan2(dyBall, dxBall) - heading);
      const dxFeet = feetX - x;
      const dyFeet = feetY - y;
      const feetDist = Math.hypot(dxFeet, dyFeet);
      const feetAngleDiff = normalizeAngle(Math.atan2(dyFeet, dxFeet) - heading);

      const rawWallDist = Math.min(x - PEN_BOUNDS.left, PEN_BOUNDS.right - x, y - PEN_BOUNDS.top, PEN_BOUNDS.bottom - y);
      const wallSense = Math.max(0, 1 - rawWallDist / 24);
      const ballVis = Math.max(0.35, 1 - ballDist / 360);
      const feetVis = Math.max(0.35, 1 - feetDist / 360);
      const curTargetDist = holding ? feetDist : ballDist;
      const progress = prevTargetDist < 900 ? prevTargetDist - curTargetDist : 0;
      prevTargetDist = curTargetDist;
      const hitWall = rawWallDist < 2;
      if (hitWall) wallBumps++;
      const fepUnpred = hitWall ? 0.9 : progress < -0.2 ? 0.35 : 0;

      const inp: SensoryInput = {
        ...EMPTY_INPUT,
        ballLeft: ballAngleDiff < -0.06 ? ballVis * Math.min(1, 0.3 + Math.abs(ballAngleDiff) * 0.9) : 0,
        ballRight: ballAngleDiff > 0.06 ? ballVis * Math.min(1, 0.3 + Math.abs(ballAngleDiff) * 0.9) : 0,
        ballNear: holding ? 0 : Math.max(0, 1 - ballDist / 70),
        holding: holding ? 1 : 0,
        feetLeft: feetAngleDiff < -0.06 ? feetVis * Math.min(1, 0.3 + Math.abs(feetAngleDiff) * 0.9) : 0,
        feetRight: feetAngleDiff > 0.06 ? feetVis * Math.min(1, 0.3 + Math.abs(feetAngleDiff) * 0.9) : 0,
        feetNear: Math.max(0, 1 - feetDist / 90),
        wall: wallSense,
        fepUnpredictability: fepUnpred,
      };

      const out = brain.step(inp, true);

      if (Math.abs(progress) > 0.05) {
        const r = Math.max(-0.4, Math.min(0.4, progress * 0.28));
        brain.applyFeedback(r, r < -0.08);
      }
      if (hitWall) brain.applyFeedback(-0.35, true);

      const turnDelta = Math.max(-0.22, Math.min(0.22, (out.turnRight - out.turnLeft) * 1.8));
      const speed = Math.max(0.25, Math.min(2.2, 0.3 + Math.max(0, out.forward - 0.02) * 14.0));
      heading = normalizeAngle(heading + turnDelta);
      x += Math.cos(heading) * speed;
      y += Math.sin(heading) * speed;
      x = Math.max(PEN_BOUNDS.left, Math.min(PEN_BOUNDS.right, x));
      y = Math.max(PEN_BOUNDS.top, Math.min(PEN_BOUNDS.bottom, y));

      if (!holding && ballDist < 18 && grabCooldown === 0 && out.grab > 0.04) {
        holding = true;
        pickups++;
        brain.applyFeedback(0.9, false);
      } else if (holding) {
        bx = x + Math.cos(heading) * 10;
        by = y + Math.sin(heading) * 10;
        if (feetDist < TRAINER_FEET.catchRadius && out.drop > 0.045) {
          holding = false;
          grabCooldown = 35;
          fetches++;
          brain.applyFeedback(1.2, false);
          break;
        }
      }
    }
  }

  const diodePost = brain.benchDiode(240);
  const slopeGain = diodePost.slope - diodePre.slope;
  const grabGain = diodePost.grabResponse - diodePre.grabResponse;

  return {
    fetches,
    pickups,
    wallBumps,
    slopeGain,
    grabGain,
    biasPost: diodePost.bias,
    // Composite — fetch count is a lucky-wanderer trap alone; learning signals dominate.
    fitness:
      fetches * 3.0 +
      pickups * 1.0 +
      Math.max(0, slopeGain) * 4.0 +
      Math.max(0, grabGain) * 1.5 -
      wallBumps * 0.0004,
  };
}

const PARAM_RANGES = {
  learningRate: [0.004, 0.04],
  readoutLearningRate: [0.03, 0.4],
  motorExploreNoise: [0.8, 5.5],
  fepBurstGain: [0.2, 2.0],
  motorTonic: [4.0, 14.0],
  motorCoupling: [16.0, 40.0],
  motorWeightBudget: [4.0, 10.0],
  sensoryGain: [30.0, 70.0],
  innateValence: [0.0, 2.5],
} as const;

function mutate(genome: SerializedReservoirBrain, childRngState: number, rng: SeededRng): SerializedReservoirBrain {
  const child: SerializedReservoirBrain = JSON.parse(JSON.stringify(genome));
  child.rngState = childRngState;
  child.stepCount = 0;

  const g = child.genome;
  const jit = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v * (1 + rng.gauss() * 0.18)));
  g.learningRate = jit(g.learningRate, ...PARAM_RANGES.learningRate);
  g.readoutLearningRate = jit(g.readoutLearningRate, ...PARAM_RANGES.readoutLearningRate);
  g.motorExploreNoise = jit(g.motorExploreNoise, ...PARAM_RANGES.motorExploreNoise);
  g.fepBurstGain = jit(g.fepBurstGain, ...PARAM_RANGES.fepBurstGain);
  g.motorTonic = jit(g.motorTonic, ...PARAM_RANGES.motorTonic);
  g.motorCoupling = jit(g.motorCoupling, ...PARAM_RANGES.motorCoupling);
  g.motorWeightBudget = jit(g.motorWeightBudget, ...PARAM_RANGES.motorWeightBudget);
  g.sensoryGain = jit(g.sensoryGain, ...PARAM_RANGES.sensoryGain);
  g.innateValence = jit(g.innateValence, ...PARAM_RANGES.innateValence);

  // Neuron params: tiny jitter — personality drifts without breaking dynamics.
  for (let i = 0; i < g.N; i++) {
    if (rng.next() < 0.04) g.a[i] = g.a[i] * (1 + rng.gauss() * 0.04);
    if (rng.next() < 0.04) g.b[i] = g.b[i] * (1 + rng.gauss() * 0.04);
    if (rng.next() < 0.04) g.c[i] = g.c[i] + rng.gauss() * 1.2;
    if (rng.next() < 0.04) g.d[i] = g.d[i] * (1 + rng.gauss() * 0.04);
  }

  // Synapse weights: magnitude jitter, Dale sign preserved; rare fresh draw.
  const weights = child.learned.weights;
  for (let i = 0; i < weights.length; i++) {
    for (let k = 0; k < weights[i].length; k++) {
      const w = weights[i][k];
      const sign = w >= 0 ? 1 : -1;
      if (rng.next() < 0.03) {
        weights[i][k] = sign * (0.15 + rng.next() * 0.6);
      } else {
        weights[i][k] = w * (1 + rng.gauss() * 0.08);
      }
      // Re-enforce Dale floor
      if (sign > 0) weights[i][k] = Math.max(0.001, Math.min(2.8, weights[i][k]));
      else weights[i][k] = Math.min(-0.001, Math.max(-2.8, weights[i][k]));
    }
    // Eligibility/age reset for the new lifetime
    child.learned.eligibility[i].fill(0);
    child.learned.eligSlow?.[i]?.fill(0);
    child.learned.age[i].fill(0);
  }
  return child;
}

interface Individual {
  genome: SerializedReservoirBrain;
  fitness: number;
  fetches: number;
  pickups: number;
  wallBumps: number;
  slopeGain: number;
  biasPost: number;
  lineage: number;
}

// Permanent record — append-only, keyed by lineage, best-ever stats per
// lineage across ALL runs. Params recorded (not full genomes — those live
// in build/breedstock_roster.json, which is a working artifact).
interface HallEntry {
  lineage: number;
  bestFitness: number;
  fetches: number;
  pickups: number;
  wallBumps: number;
  slopeGain: number;
  params: { lr: number; rolr: number; noise: number; fep: number; tonic: number; coupling: number; budget: number; sGain: number; valence: number };
  firstSeen: string;
  lastSeen: string;
}
const HOF_PATH = 'data/breedstock_hall_of_fame.json';

function recordHallOfFame(pop: Individual[], gen: number, runId: string): void {
  fs.mkdirSync('data', { recursive: true });
  let hof: { entries: HallEntry[]; runLog: Array<{ runId: string; gen: number; bestLineage: number; bestFitness: number }> } = { entries: [], runLog: [] };
  if (fs.existsSync(HOF_PATH)) {
    try { hof = JSON.parse(fs.readFileSync(HOF_PATH, 'utf8')); } catch { /* fresh */ }
  }
  const now = new Date().toISOString();
  for (const ind of pop) {
    const g = ind.genome.genome;
    const params = {
      lr: g.learningRate, rolr: g.readoutLearningRate, noise: g.motorExploreNoise,
      fep: g.fepBurstGain, tonic: g.motorTonic, coupling: g.motorCoupling,
      budget: g.motorWeightBudget, sGain: g.sensoryGain, valence: g.innateValence,
    };
    const ex = hof.entries.find((e) => e.lineage === ind.lineage);
    if (!ex) {
      hof.entries.push({ lineage: ind.lineage, bestFitness: ind.fitness, fetches: ind.fetches, pickups: ind.pickups, wallBumps: ind.wallBumps, slopeGain: ind.slopeGain, params, firstSeen: now, lastSeen: now });
    } else if (ind.fitness > ex.bestFitness) {
      Object.assign(ex, { bestFitness: ind.fitness, fetches: ind.fetches, pickups: ind.pickups, wallBumps: ind.wallBumps, slopeGain: ind.slopeGain, params, lastSeen: now });
    }
  }
  hof.entries.sort((a, b) => b.bestFitness - a.bestFitness);
  const best = pop.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  hof.runLog.push({ runId, gen, bestLineage: best.lineage, bestFitness: best.fitness });
  fs.writeFileSync(HOF_PATH, JSON.stringify(hof, null, 1));
}

function evaluate(genome: SerializedReservoirBrain, evalSeeds: number[]): Individual {
  let fetches = 0, pickups = 0, wallBumps = 0, fitness = 0, slopeGain = 0, biasPost = 0;
  for (const s of evalSeeds) {
    const r = runFetchEval(genome, s);
    fetches += r.fetches;
    pickups += r.pickups;
    wallBumps += r.wallBumps;
    fitness += r.fitness;
    slopeGain += r.slopeGain;
    biasPost += r.biasPost;
  }
  const n = evalSeeds.length;
  return {
    genome, fitness: fitness / n, fetches, pickups, wallBumps,
    slopeGain: slopeGain / n, biasPost: biasPost / n, lineage: genome.rngState,
  };
}

function main() {
  const POP = 16;
  const GENS = 30;
  const ELITES = 3;
  const IMMIGRANTS = 3;
  const EVAL_SEEDS = [11, 22];
  const RUN_ID = `run-${Date.now().toString(36)}`;
  const rng = new SeededRng(7);

  // Fresh population: distinct topologies (distinct seeds = distinct lineages).
  let pop: Individual[] = [];
  for (let i = 0; i < POP; i++) {
    const seed = 1000 + i * 37;
    pop.push(evaluate(new ReservoirBrain({ seed }).serialize(), EVAL_SEEDS));
  }

  console.log('=== FETCH BREEDSTOCK (GA over serialized v5 genomes) ===');
  console.log(`pop=${POP} gens=${GENS} evalSeeds=[${EVAL_SEEDS}] | fitness = 3*fetch + pick + 4*slopeGain + 1.5*grabGain - 0.0004*wall\n`);

  for (let gen = 0; gen <= GENS; gen++) {
    pop.sort((a, b) => b.fitness - a.fitness);
    const best = pop[0];
    const mean = pop.reduce((a, b) => a + b.fitness, 0) / pop.length;
    const g = best.genome.genome;
    console.log(
      `gen ${String(gen).padStart(2)} | best=${best.fitness.toFixed(2)} mean=${mean.toFixed(2)} | ` +
      `fetch=${best.fetches} pick=${best.pickups} wall=${best.wallBumps} slope+=${best.slopeGain.toFixed(3)} bias=${best.biasPost.toFixed(3)} ` +
      `| params lr=${g.learningRate.toFixed(4)} rolr=${g.readoutLearningRate.toFixed(3)} noise=${g.motorExploreNoise.toFixed(2)} ` +
      `tonic=${g.motorTonic.toFixed(1)} val=${g.innateValence.toFixed(2)} lineage=${best.lineage}`
    );
    recordHallOfFame(pop, gen, RUN_ID);
    if (gen === GENS) break;

    const next: Individual[] = [];
    // Elites pass unchanged
    for (let e = 0; e < ELITES; e++) next.push(pop[e]);
    // Mutants of top half
    let idx = 0;
    while (next.length < POP - IMMIGRANTS) {
      const parent = pop[idx % Math.max(ELITES, POP / 2)];
      const childGenome = mutate(parent.genome, 9000 + gen * 100 + idx, rng);
      next.push({ ...evaluate(childGenome, EVAL_SEEDS), lineage: parent.lineage });
      idx++;
    }
    // Random immigrants keep topology diversity alive
    for (let m = 0; m < IMMIGRANTS; m++) {
      const seed = 5000 + gen * 31 + m * 7;
      next.push(evaluate(new ReservoirBrain({ seed }).serialize(), EVAL_SEEDS));
    }
    pop = next;
  }

  console.log('\n=== FINAL ROSTER (distinct lineages) ===');
  const seen = new Set<number>();
  const roster: Individual[] = [];
  for (const ind of pop) {
    if (!seen.has(ind.lineage) && roster.length < 6) {
      seen.add(ind.lineage);
      roster.push(ind);
      const g = ind.genome.genome;
      console.log(
        `lineage ${ind.lineage}: fit=${ind.fitness.toFixed(2)} fetch=${ind.fetches} pick=${ind.pickups} | ` +
        `lr=${g.learningRate.toFixed(4)} rolr=${g.readoutLearningRate.toFixed(3)} noise=${g.motorExploreNoise.toFixed(2)} ` +
        `tonic=${g.motorTonic.toFixed(1)} val=${g.innateValence.toFixed(2)}`
      );
    }
  }

  // Persist the roster for the showdown eval — keeps every distinct lineage,
  // not just the champion (variance is the product).
  fs.mkdirSync('build', { recursive: true });
  fs.writeFileSync(
    'build/breedstock_roster.json',
    JSON.stringify(roster.map((r) => ({ lineage: r.lineage, fitness: r.fitness, fetches: r.fetches, pickups: r.pickups, genome: r.genome })), null, 1)
  );
  console.log(`\nroster saved -> build/breedstock_roster.json (${roster.length} lineages)`);
}

main();
