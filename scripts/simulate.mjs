import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CREATURE_TYPE_PRESETS } from '../src/engine/organoidBrain.ts';
import { challenges, simulate } from './balanceTrials.ts';
import { assess, floors, summarize } from './balanceReport.ts';

const types = Object.keys(CREATURE_TYPE_PRESETS);

function options() {
  const { values } = parseArgs({
    options: {
      count: { type: 'string', default: '4' },
      start: { type: 'string', default: '1' },
      trials: { type: 'string', default: '8' },
      workers: { type: 'string', default: String(Math.min(6, availableParallelism())) },
      out: { type: 'string', default: 'build/balance.json' },
      strict: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log('npm run simulate -- [--count 4] [--start 1] [--trials 8] [--workers 6] [--out build/balance.json] [--strict]');
    console.log('Count is seeds per starter. Strict exits 1 on flagged pets or similar/insufficient routes.');
    process.exit(0);
  }
  for (const key of ['count', 'start', 'trials', 'workers']) {
    const n = Number(values[key]);
    if (!/^\d+$/.test(values[key]) || !Number.isSafeInteger(n) || n < (key === 'start' ? 0 : 1)) {
      throw new Error('Invalid --' + key + ' (see --help)');
    }
    values[key] = n;
  }
  if (values.start + values.count > 2 ** 32) throw new Error('Seeds must fit in 32 bits');
  if (values.trials > 10000) throw new Error('Use at most 10000 trials per pet');
  values.workers = Math.min(values.workers, availableParallelism(), values.count * types.length);
  return values;
}

async function run(config) {
  const total = config.count * types.length;
  const pets = [];
  const workers = [];
  function startWorker(index) {
    const worker = new Worker(new URL(import.meta.url), {
      workerData: { index, total, start: config.start, trials: config.trials, stride: config.workers },
    });
    workers.push(worker);
    return new Promise((resolve, reject) => {
      worker.on('message', pet => {
        pets.push(pet);
        if (pets.length % 10 === 0 || pets.length === total) {
          console.error(`Simulated ${pets.length}/${total} pets`);
        }
      });
      worker.on('error', reject);
      worker.on('exit', code => code ? reject(new Error('Worker exited with ' + code)) : resolve());
    });
  }
  try {
    await Promise.all(Array.from({ length: config.workers }, (_, i) => startWorker(i)));
  } finally {
    await Promise.all(workers.map(worker => worker.terminate()));
  }
  if (pets.length !== total) throw new Error('Incomplete batch');
  return pets.sort((a, b) => a.seed - b.seed || types.indexOf(a.creatureType) - types.indexOf(b.creatureType));
}

async function main() {
  const config = options();
  const pets = await run(config);
  const summaries = {};
  const rows = [];
  for (const type of types) {
    const summary = summarize(pets.filter(p => p.creatureType === type));
    summaries[type] = summary;
    const rates = skill => [skill.fresh, skill.control, skill.early, skill.trained].map(n => Math.round(n * 100)).join('/');
    const variety = routes => routes.verdict + (routes.rate === null ? '' : ' ' + Math.round(routes.rate * 100) + '%');
    rows.push({
      type, flagged: summary.flagged + '/' + summary.count,
      fetch: rates(summary.fetch), briars: rates(summary.briars),
      fetchRoutes: variety(summary.fetchRoutes), briarRoutes: variety(summary.briarRoutes),
    });
  }
  const passed = Object.values(summaries).every(s => s.passed);
  const models = pets.map(pet => ({ ...pet, scores: assess(pet) }));
  const report = {
    passed, start: config.start, count: config.count, trials: config.trials,
    floors, layouts: challenges(config.trials), summaries, models,
  };
  mkdirSync(dirname(config.out), { recursive: true });
  writeFileSync(config.out, JSON.stringify(report, null, 2) + '\n');
  console.log('Success % fresh/control/early/trained. Route % is disagreement on shared successes.');
  console.table(rows);
  const flagged = models.filter(m => m.scores.flags.length);
  for (const model of flagged.slice(0, 10)) {
    console.log(model.creatureType, model.seed, model.scores.flags.join(', '));
  }
  console.log(passed ? 'PASS' : 'REVIEW', config.out);
  if (config.strict && !passed) process.exitCode = 1;
}

if (isMainThread) {
  try {
    await main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
} else {
  const { index, total, start, trials, stride } = workerData;
  for (let i = index; i < total; i += stride) {
    const type = types[i % types.length];
    const seed = start + Math.floor(i / types.length);
    parentPort.postMessage(simulate(type, seed, trials));
  }
}
