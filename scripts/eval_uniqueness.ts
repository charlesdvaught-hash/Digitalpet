/**
 * Uniqueness probe: do identical training runs carve distinct personalities?
 *
 * Train K ReservoirBrains on the SAME rule-flip curriculum, then fingerprint
 * each on a fixed probe battery with learning off. Pairwise distance between
 * trained fingerprints vs frozen-init controls = how much experience amplified
 * individuality. Frozen brains differ only by random init noise; trained brains
 * should diverge further (structured, learned style differences).
 */

import { ReservoirBrain } from '../src/engine/reservoirBrain';
import type { SensoryInput } from '../src/engine/organoidBrain';

const EMPTY_INPUT: SensoryInput = {
  ballLeft: 0,
  ballRight: 0,
  ballNear: 0,
  holding: 0,
  feetLeft: 0,
  feetRight: 0,
  feetNear: 0,
  wall: 0,
  thermalLeft: 0,
  thermalRight: 0,
  thermalStress: 0,
  propNear: 0,
  treatLeft: 0,
  treatRight: 0,
  fepUnpredictability: 0,
};

function trainRuleFlip(seed: number, learning: boolean): ReservoirBrain {
  const brain = new ReservoirBrain({
    seed,
    reservoirPlasticity: true,
    fepBurstGain: 1.0,
    readoutLearningRate: 0.16,
    learningRate: 0.012,
    motorExploreNoise: 4.2,
  });
  const preTrials = 80;
  const total = 180;
  for (let t = 0; t < total; t++) {
    const rule = t >= preTrials ? -1 : 1;
    const cueLeft = t % 2 === 0;
    let netTurn = 0;
    for (let k = 0; k < 28; k++) {
      const out = brain.step(
        { ...EMPTY_INPUT, ballLeft: cueLeft ? 1 : 0, ballRight: cueLeft ? 0 : 1 },
        learning
      );
      if (k >= 8) netTurn += out.turnRight - out.turnLeft;
    }
    const choseLeft = netTurn < 0;
    const wantLeft = rule === 1 ? cueLeft : !cueLeft;
    const correct = choseLeft === wantLeft;
    if (learning) {
      brain.applyFeedback(correct ? 1.0 : -1.0, !correct);
      for (let s = 0; s < 10; s++) {
        brain.step({ ...EMPTY_INPUT, fepUnpredictability: correct ? 0 : 0.9 }, true);
      }
    }
  }
  return brain;
}

// Fixed probe battery: 16 trials covering cue L, cue R, both, neither, plus
// unpredictable-burst trials — fingerprint = net motor response per trial.
function fingerprint(brain: ReservoirBrain): number[] {
  const vec: number[] = [];
  const patterns: Array<{ l: number; r: number; fep: number }> = [
    { l: 1, r: 0, fep: 0 }, { l: 0, r: 1, fep: 0 },
    { l: 1, r: 0, fep: 0 }, { l: 0, r: 1, fep: 0 },
    { l: 1, r: 1, fep: 0 }, { l: 0, r: 0, fep: 0 },
    { l: 1, r: 0, fep: 0.9 }, { l: 0, r: 1, fep: 0.9 },
    { l: 0, r: 0, fep: 0.9 }, { l: 1, r: 1, fep: 0.9 },
    { l: 1, r: 0, fep: 0 }, { l: 0, r: 1, fep: 0 },
    { l: 0.5, r: 0.5, fep: 0 }, { l: 0.8, r: 0.2, fep: 0 },
    { l: 0.2, r: 0.8, fep: 0 }, { l: 0, r: 0, fep: 0 },
  ];
  for (const p of patterns) {
    let net = 0;
    for (let k = 0; k < 20; k++) {
      const out = brain.step(
        { ...EMPTY_INPUT, ballLeft: p.l, ballRight: p.r, fepUnpredictability: p.fep },
        false // learning OFF — probe only
      );
      if (k >= 6) net += out.turnRight - out.turnLeft;
    }
    vec.push(net);
  }
  return vec;
}

function pairwiseDistances(vecs: number[][]): number[] {
  const d: number[] = [];
  for (let i = 0; i < vecs.length; i++)
    for (let j = i + 1; j < vecs.length; j++) {
      let s = 0;
      for (let k = 0; k < vecs[i].length; k++) s += (vecs[i][k] - vecs[j][k]) ** 2;
      d.push(Math.sqrt(s));
    }
  return d;
}

const seeds = [101, 202, 303, 404, 505];
const trainedFp: number[][] = [];
const frozenFp: number[][] = [];

for (const seed of seeds) {
  const trained = trainRuleFlip(seed, true);
  trainedFp.push(fingerprint(trained));
  const frozen = trainRuleFlip(seed, false);
  frozenFp.push(fingerprint(frozen));
}

const stats = (d: number[]) => ({
  mean: d.reduce((a, b) => a + b, 0) / d.length,
  min: Math.min(...d),
  max: Math.max(...d),
});

const tD = pairwiseDistances(trainedFp);
const fD = pairwiseDistances(frozenFp);
const ts = stats(tD);
const fs = stats(fD);

console.log('Pairwise fingerprint distance (Euclidean over 16 probe trials)');
console.log(`  frozen controls : mean=${fs.mean.toFixed(3)} min=${fs.min.toFixed(3)} max=${fs.max.toFixed(3)}`);
console.log(`  trained brains  : mean=${ts.mean.toFixed(3)} min=${ts.min.toFixed(3)} max=${ts.max.toFixed(3)}`);
console.log(`  amplification   : ${(ts.mean / fs.mean).toFixed(2)}x`);

// Per-seed fingerprint digest so individual style is visible
seeds.forEach((seed, i) => {
  const v = trainedFp[i];
  const mag = Math.sqrt(v.reduce((a, b) => a + b * b, 0));
  console.log(`  seed ${seed}: fingerprint norm=${mag.toFixed(2)}  [${v.map((x) => x.toFixed(1)).join(', ')}]`);
});
