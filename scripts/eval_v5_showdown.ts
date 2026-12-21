/**
 * SHOWDOWN — evolved v5 roster vs original v5 vs v4-unscaffolded.
 *
 * Eval on HELD-OUT seeds (GA was selected on 11/22; this uses 101/202/303)
 * on the identical 18-throw fetch protocol. Then a fixed probe battery
 * fingerprints every v5 brain — pairwise distance = behavioral variance.
 * Variance is reported as a first-class metric, not noise.
 */

import * as fs from 'node:fs';
import { OrganoidBrain, type SensoryInput } from '../src/engine/organoidBrain';
import { ReservoirBrain, type SerializedReservoirBrain } from '../src/engine/reservoirBrain';
import { PEN_BOUNDS, PEN_HEIGHT, PEN_WIDTH, TRAINER_FEET } from '../src/engine/playpenWorld';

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

type BrainHandle =
  | { kind: 'v4'; brain: OrganoidBrain }
  | { kind: 'v5'; brain: ReservoirBrain };

function runFetchEval(handle: BrainHandle, seed: number, numThrows = 18) {
  const v4 = handle.kind === 'v4' ? handle.brain : null;
  const v5 = handle.kind === 'v5' ? handle.brain : null;

  const diodePre = v4 ? v4.benchDiode(300) : v5!.benchDiode(240);
  let x = PEN_WIDTH / 2 - 20;
  let y = PEN_HEIGHT / 2 - 10;
  let heading = 0.4;
  let holding = false;
  let grabCooldown = 0;
  let pickups = 0, fetches = 0, wallBumps = 0;

  for (let t = 0; t < numThrows; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const angle = side * (0.4 + ((t * 0.37 + seed * 0.13) % 0.8));
    const dist = 80 + ((t * 29 + seed * 13) % 60);
    let bx = Math.max(PEN_BOUNDS.left + 20, Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(angle) * dist));
    let by = Math.max(PEN_BOUNDS.top + 20, Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(angle) * dist * 0.7));
    holding = false;
    let prevTargetDist = 999;
    const feetX = TRAINER_FEET.x, feetY = TRAINER_FEET.y - 14;

    for (let k = 0; k < 500; k++) {
      if (grabCooldown > 0) grabCooldown--;
      const dxBall = bx - x, dyBall = by - y;
      const ballDist = Math.hypot(dxBall, dyBall);
      const ballAngleDiff = normalizeAngle(Math.atan2(dyBall, dxBall) - heading);
      const dxFeet = feetX - x, dyFeet = feetY - y;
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

      let turnLeft = 0, turnRight = 0, forward = 0, grab = 0, drop = 0;
      if (v4) {
        v4.setMotorBias({});
        const out = v4.step(inp, true);
        turnLeft = out.turnLeft; turnRight = out.turnRight;
        forward = out.forward + out.towardsTarget;
        grab = out.grab + out.engageTarget * 0.5;
        drop = out.drop;
      } else {
        const out = v5!.step(inp, true);
        turnLeft = out.turnLeft; turnRight = out.turnRight;
        forward = out.forward; grab = out.grab; drop = out.drop;
      }

      if (Math.abs(progress) > 0.05) {
        const r = Math.max(-0.4, Math.min(0.4, progress * 0.28));
        if (v4) v4.applyReward(r); else v5!.applyFeedback(r, r < -0.08);
      }
      if (hitWall) { if (v4) v4.applyReward(-0.2); else v5!.applyFeedback(-0.35, true); }

      const turnDelta = Math.max(-0.22, Math.min(0.22, (turnRight - turnLeft) * 1.8));
      const speed = Math.max(0.25, Math.min(2.2, 0.3 + Math.max(0, forward - 0.02) * 14.0));
      heading = normalizeAngle(heading + turnDelta);
      x += Math.cos(heading) * speed;
      y += Math.sin(heading) * speed;
      x = Math.max(PEN_BOUNDS.left, Math.min(PEN_BOUNDS.right, x));
      y = Math.max(PEN_BOUNDS.top, Math.min(PEN_BOUNDS.bottom, y));

      if (!holding && ballDist < 18 && grabCooldown === 0 && grab > 0.04) {
        holding = true;
        pickups++;
        if (v4) v4.applyReward(0.8); else v5!.applyFeedback(0.9, false);
      } else if (holding) {
        bx = x + Math.cos(heading) * 10;
        by = y + Math.sin(heading) * 10;
        if (feetDist < TRAINER_FEET.catchRadius && drop > 0.045) {
          holding = false;
          grabCooldown = 35;
          fetches++;
          if (v4) v4.applyReward(1.2); else v5!.applyFeedback(1.2, false);
          break;
        }
      }
    }
  }

  const diodePost = v4 ? v4.benchDiode(300) : v5!.benchDiode(240);
  return { pickups, fetches, wallBumps, slopePre: diodePre.slope, slopePost: diodePost.slope, biasPost: diodePost.bias };
}

// Same 16-probe battery as eval_uniqueness.ts — learning OFF.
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
      const out = brain.step({ ...EMPTY_INPUT, ballLeft: p.l, ballRight: p.r, fepUnpredictability: p.fep }, false);
      if (k >= 6) net += out.turnRight - out.turnLeft;
    }
    vec.push(net);
  }
  return vec;
}

const HELD_OUT = [101, 202, 303];

interface Entry { label: string; handle: () => BrainHandle; v5brain?: () => ReservoirBrain }

const rosterPath = 'build/breedstock_roster.json';
const roster = fs.existsSync(rosterPath)
  ? (JSON.parse(fs.readFileSync(rosterPath, 'utf8')) as Array<{ lineage: number; fitness: number; genome: SerializedReservoirBrain }>)
  : [];

const entries: Entry[] = [];
for (const r of roster) {
  entries.push({
    label: `lineage ${r.lineage}`,
    handle: () => {
      const b = ReservoirBrain.deserialize(r.genome);
      b.natalDevelopment(2400);
      return { kind: 'v5', brain: b };
    },
    v5brain: () => { const b = ReservoirBrain.deserialize(r.genome); b.natalDevelopment(2400); return b; },
  });
}
entries.push(
  {
    label: 'v5-original',
    handle: () => ({ kind: 'v5', brain: new ReservoirBrain({ seed: 777 }) }),
    v5brain: () => new ReservoirBrain({ seed: 777 }),
  },
  {
    label: 'v5-orig+natal',
    handle: () => { const b = new ReservoirBrain({ seed: 777 }); b.natalDevelopment(2400); return { kind: 'v5', brain: b }; },
    v5brain: () => { const b = new ReservoirBrain({ seed: 777 }); b.natalDevelopment(2400); return b; },
  },
  {
    label: 'v4-unscaffolded',
    handle: () => ({ kind: 'v4', brain: new OrganoidBrain(240, { creatureType: 'bug' }, 777) }),
  },
);

console.log('=== SHOWDOWN: held-out seeds', HELD_OUT.join('/'), '| 18 throws each ===\n');
console.log('contender            fetch  pick  wall   slope pre->post   biasPost');

const trainedV5: Array<{ label: string; brain: ReservoirBrain }> = [];

for (const e of entries) {
  let f = 0, p = 0, w = 0, sPre = 0, sPost = 0, bias = 0;
  // One brain per contender across all held-out seeds (persistent learning),
  // then fingerprint THAT brain — the individual, not a fresh clone per seed.
  const h = e.handle();
  for (const s of HELD_OUT) {
    const r = runFetchEval(h, s);
    f += r.fetches; p += r.pickups; w += r.wallBumps;
    sPost += r.slopePost; bias += r.biasPost;
  }
  const n = HELD_OUT.length;
  console.log(
    `${e.label.padEnd(20)} ${String(f).padStart(4)}  ${String(p).padStart(4)}  ${String(w).padStart(5)}   ` +
    `${(sPost / n).toFixed(3)}            ${(bias / n).toFixed(3)}`
  );
  if (h.kind === 'v5') trainedV5.push({ label: e.label, brain: h.brain });
}

// Behavioral variance among v5 contenders AFTER identical held-out eval
const fps = trainedV5.map((t) => ({ label: t.label, vec: fingerprint(t.brain) }));
const dists: number[] = [];
for (let i = 0; i < fps.length; i++)
  for (let j = i + 1; j < fps.length; j++) {
    let s = 0;
    for (let k = 0; k < fps[i].vec.length; k++) s += (fps[i].vec[k] - fps[j].vec[k]) ** 2;
    dists.push(Math.sqrt(s));
  }
if (dists.length) {
  const mean = dists.reduce((a, b) => a + b, 0) / dists.length;
  console.log(`\n=== VARIANCE: fingerprint pairwise distance ===`);
  console.log(`v5 contenders (n=${fps.length}): mean=${mean.toFixed(3)} min=${Math.min(...dists).toFixed(3)} max=${Math.max(...dists).toFixed(3)}`);
  for (const f of fps) {
    const mag = Math.sqrt(f.vec.reduce((a, b) => a + b * b, 0));
    console.log(`  ${f.label.padEnd(20)} norm=${mag.toFixed(2)}  [${f.vec.map((x) => x.toFixed(1)).join(', ')}]`);
  }
}
