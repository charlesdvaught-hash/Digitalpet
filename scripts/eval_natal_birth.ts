/**
 * Does natalDevelopment() produce congenital individuality?
 * For each seed: benchDiode bias/slope BEFORE natal (blank slate)
 * vs AFTER natal (before any world experience). If natal works,
 * post-natal biases should be non-zero AND divergent across seeds.
 */
import { ReservoirBrain } from '../src/engine/reservoirBrain';

const seeds = [101, 202, 303, 404, 505];
const rows: Array<{ seed: number; preBias: number; postBias: number; preSlope: number; postSlope: number }> = [];

for (const seed of seeds) {
  const blank = new ReservoirBrain({ seed });
  const pre = blank.benchDiode(240);

  const natal = new ReservoirBrain({ seed });
  natal.natalDevelopment(2400);
  const post = natal.benchDiode(240);

  rows.push({ seed, preBias: pre.bias, postBias: post.bias, preSlope: pre.slope, postSlope: post.slope });
}

console.log('seed   preBias   postBias   preSlope   postSlope');
for (const r of rows) {
  console.log(
    `${r.seed}  ${r.preBias.toFixed(4).padStart(8)}  ${r.postBias.toFixed(4).padStart(9)}  ` +
    `${r.preSlope.toFixed(4).padStart(8)}  ${r.postSlope.toFixed(4).padStart(9)}`
  );
}

// Congenital individuality = spread of post-natal biases across seeds
const spread = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length);
};
const preSpread = spread(rows.map((r) => r.preBias));
const postSpread = spread(rows.map((r) => r.postBias));
console.log(`\nbias spread across seeds: pre-natal=${preSpread.toFixed(4)}  post-natal=${postSpread.toFixed(4)}  (${(postSpread / Math.max(1e-9, preSpread)).toFixed(1)}x)`);
