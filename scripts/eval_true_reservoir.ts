/**
 * Honest Restructuring Benchmark — v4 Ablation vs. v5 True Reservoir
 *
 * Tests 4 questions with zero JS steering cheats:
 * 1. v4 Ablation: How does current OrganoidBrain perform when JS scaffolding
 *    (EpisodeShaper.computeMotorBias + JS fence-turn override) is stripped?
 * 2. v5 Fetch: Can ReservoirBrain (sensory INTO liquid, random init, no L/R copy,
 *    no JS steering) learn fetch purely from closed-loop FEP progress/error?
 * 3. v5 DishBrain Volley (Pong/Keep-Up): Zero reward buttons. Clean bounce = calm,
 *    miss = DishBrain high-entropy noise burst. Plastic vs Readout-Only vs Frozen.
 * 4. v5 Rule-Flip Reversal: Train Left=calm/Right=noise, then FLIP mid-session to
 *    Left=noise/Right=calm. Does the living reservoir actually unlearn & reverse?
 */

import { OrganoidBrain, type SensoryInput } from '../src/engine/organoidBrain';
import { ReservoirBrain } from '../src/engine/reservoirBrain';
import { PEN_BOUNDS, PEN_HEIGHT, PEN_WIDTH, TRAINER_FEET } from '../src/engine/playpenWorld';

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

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

// =========================================================================
// 1. v4 ABLATION: Current OrganoidBrain with ALL JS steering cheats stripped
// =========================================================================
function runRawFetchWithBrain(
  kind: 'v4_unscaffolded' | 'v5_reservoir',
  seed: number,
  numThrows: number,
  learningEnabled: boolean,
  feedbackEnabled: boolean
) {
  const v4 = kind === 'v4_unscaffolded' ? new OrganoidBrain(240, { creatureType: 'bug' }, seed) : null;
  const v5 = kind === 'v5_reservoir' ? new ReservoirBrain({ seed }) : null;

  // Measure open-loop steering slope before & after training
  const diodePre = v4 ? v4.benchDiode(300) : v5!.benchDiode(240);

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
    const angle = side * (0.4 + ((t * 0.37 + seed * 0.13) % 0.8));
    const dist = 80 + ((t * 29 + seed * 13) % 60);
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

      const rawWallDist = Math.min(
        x - PEN_BOUNDS.left,
        PEN_BOUNDS.right - x,
        y - PEN_BOUNDS.top,
        PEN_BOUNDS.bottom - y
      );
      const wallSense = Math.max(0, 1 - rawWallDist / 24);
      const ballVis = Math.max(0.35, 1 - ballDist / 360);
      const feetVis = Math.max(0.35, 1 - feetDist / 360);

      const curTargetDist = holding ? feetDist : ballDist;
      const progress = prevTargetDist < 900 ? prevTargetDist - curTargetDist : 0;
      prevTargetDist = curTargetDist;

      // Pure FEP closed-loop signal: no scripted steering, no clicker button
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

      // ZERO setMotorBias! ZERO JS fence-turn override!
      let turnLeft = 0, turnRight = 0, forward = 0, grab = 0, drop = 0;
      if (v4) {
        v4.setMotorBias({});
        const out = v4.step(inp, learningEnabled);
        turnLeft = out.turnLeft;
        turnRight = out.turnRight;
        forward = out.forward + out.towardsTarget;
        grab = out.grab + out.engageTarget * 0.5;
        drop = out.drop;
      } else {
        const out = v5!.step(inp, learningEnabled);
        turnLeft = out.turnLeft;
        turnRight = out.turnRight;
        forward = out.forward;
        grab = out.grab;
        drop = out.drop;
      }

      if (feedbackEnabled && learningEnabled) {
        if (Math.abs(progress) > 0.05) {
          const r = Math.max(-0.4, Math.min(0.4, progress * 0.28));
          if (v4) v4.applyReward(r);
          else v5!.applyFeedback(r, r < -0.08);
        }
        if (hitWall) {
          if (v4) v4.applyReward(-0.2);
          else v5!.applyFeedback(-0.35, true);
        }
      }

      // Honest embodied kinematics — NO JS fence steering override!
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
        if (feedbackEnabled && learningEnabled) {
          if (v4) v4.applyReward(0.8);
          else v5!.applyFeedback(0.9, false);
        }
      } else if (holding) {
        bx = x + Math.cos(heading) * 10;
        by = y + Math.sin(heading) * 10;
        if (feetDist < TRAINER_FEET.catchRadius && drop > 0.045) {
          holding = false;
          grabCooldown = 35;
          fetches++;
          if (feedbackEnabled && learningEnabled) {
            if (v4) v4.applyReward(1.2);
            else v5!.applyFeedback(1.2, false);
          }
          break;
        }
      }
    }
  }

  const diodePost = v4 ? v4.benchDiode(300) : v5!.benchDiode(240);
  const dale = v5 ? v5.checkDaleViolations() : 0;

  return {
    pickups,
    fetches,
    wallBumps,
    dale,
    slopePre: diodePre.slope,
    biasPre: diodePre.bias,
    slopePost: diodePost.slope,
    biasPost: diodePost.bias,
  };
}

// =========================================================================
// 2. DISHBRAIN VOLLEY (Pong / Keep-Up): Zero reward buttons!
// =========================================================================
function runDishBrainVolley(
  seed: number,
  options: {
    learning: boolean;
    reservoirPlasticity: boolean;
    fepBurstGain: number;
    numRallies: number;
    feedbackMode?: 'per_tick' | 'hit_miss_only';
  }
) {
  const brain = new ReservoirBrain({
    seed,
    reservoirPlasticity: options.reservoirPlasticity,
    fepBurstGain: options.fepBurstGain,
    readoutLearningRate: 0.16,
    learningRate: 0.012,
    motorExploreNoise: 2.8,
  });

  const feedbackMode = options.feedbackMode ?? 'hit_miss_only';
  const width = 1.0;
  const paddleHalf = 0.14;
  let paddleX = 0.5;
  let rngState = (seed ^ 0x1234567) >>> 0;
  const rand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const results: boolean[] = [];

  for (let r = 0; r < options.numRallies; r++) {
    let bx = 0.15 + rand() * 0.7;
    let by = 0.95;
    let vx = (rand() * 2 - 1) * 0.016;
    if (Math.abs(vx) < 0.004) vx = vx >= 0 ? 0.006 : -0.006;
    const vy = -0.018; // ~53 ticks to reach paddle line

    let hit = false;
    let prevDist = Math.abs(bx - paddleX);

    while (by > 0) {
      const dx = bx - paddleX;
      const absDist = Math.abs(dx);
      const progress = prevDist - absDist;
      prevDist = absDist;

      // Pure embodied sensors: ball left/right relative to paddle + proximity + own wall sense
      const inp: SensoryInput = {
        ...EMPTY_INPUT,
        ballLeft: dx < -0.01 ? Math.min(1, 0.25 + absDist * 1.4) : 0,
        ballRight: dx > 0.01 ? Math.min(1, 0.25 + absDist * 1.4) : 0,
        ballNear: Math.max(0, 1 - by),
        wall: paddleX < 0.08 || paddleX > 0.92 ? 1.0 : 0,
        fepUnpredictability: feedbackMode === 'per_tick' && progress < -0.004 ? 0.3 : 0,
      };

      const out = brain.step(inp, options.learning);

      // Paddle moves strictly from mTurnRight - mTurnLeft!
      const move = Math.max(-0.032, Math.min(0.032, (out.turnRight - out.turnLeft) * 0.45));
      paddleX = Math.max(0.04, Math.min(width - 0.04, paddleX + move));

      if (feedbackMode === 'per_tick' && options.learning && Math.abs(progress) > 0.001) {
        brain.applyFeedback(Math.max(-0.25, Math.min(0.25, progress * 14.0)), false);
      }

      bx += vx;
      by += vy;
      if (bx < 0.02) {
        bx = 0.02;
        vx = Math.abs(vx);
      } else if (bx > width - 0.02) {
        bx = width - 0.02;
        vx = -Math.abs(vx);
      }
    }

    hit = Math.abs(bx - paddleX) <= paddleHalf;
    results.push(hit);

    // DishBrain event-level feedback:
    // Hit = calm predictable rhythm (+1.0, no entropy burst)
    // Miss = unpredictable chaotic noise burst (-1.0, entropy burst!)
    if (options.learning) {
      brain.applyFeedback(hit ? 1.0 : -1.0, !hit);
      for (let settle = 0; settle < 12; settle++) {
        brain.step({ ...EMPTY_INPUT, fepUnpredictability: hit ? 0 : 0.85 }, true);
      }
    }
  }

  const firstQuarter = results.slice(0, Math.floor(results.length / 4));
  const lastQuarter = results.slice(-Math.floor(results.length / 4));
  const avg = (arr: boolean[]) => arr.filter(Boolean).length / Math.max(1, arr.length);
  const diode = brain.benchDiode(200);

  return {
    overallHitRate: Number(avg(results).toFixed(3)),
    earlyHitRate: Number(avg(firstQuarter).toFixed(3)),
    lateHitRate: Number(avg(lastQuarter).toFixed(3)),
    diodeSlope: diode.slope,
    diodeBias: diode.bias,
    dale: brain.checkDaleViolations(),
  };
}

// =========================================================================
// 3. RULE-FLIP REVERSAL: Does the organoid adapt when the world's rule flips?
// =========================================================================
function runRuleFlipReversal(seed: number, learning: boolean) {
  const brain = new ReservoirBrain({
    seed,
    reservoirPlasticity: true,
    fepBurstGain: 1.0,
    readoutLearningRate: 0.16,
    learningRate: 0.012,
    motorExploreNoise: 4.2,
  });

  const preTrials = 80;
  const postTrials = 100;
  const preOk: boolean[] = [];
  const postOk: boolean[] = [];
  const total = preTrials + postTrials;

  for (let t = 0; t < total; t++) {
    // Phase 1: "Left cue -> turn Left for calm" (rule = +1 means match cue; rule = -1 means go opposite!)
    const isPost = t >= preTrials;
    const rule = isPost ? -1 : 1;
    const cueLeft = t % 2 === 0;

    let netTurn = 0;
    for (let k = 0; k < 28; k++) {
      const out = brain.step(
        {
          ...EMPTY_INPUT,
          ballLeft: cueLeft ? 1.0 : 0.0,
          ballRight: cueLeft ? 0.0 : 1.0,
        },
        learning
      );
      if (k >= 8) netTurn += out.turnRight - out.turnLeft;
    }

    const choseLeft = netTurn < 0;
    const wantLeft = rule === 1 ? cueLeft : !cueLeft;
    const correct = choseLeft === wantLeft;

    if (isPost) postOk.push(correct);
    else preOk.push(correct);

    if (learning) {
      brain.applyFeedback(correct ? 1.0 : -1.0, !correct);
      for (let settle = 0; settle < 10; settle++) {
        brain.step({ ...EMPTY_INPUT, fepUnpredictability: correct ? 0 : 0.9 }, true);
      }
    }
  }

  const avg = (arr: boolean[]) => arr.filter(Boolean).length / Math.max(1, arr.length);
  return {
    preLate: Number(avg(preOk.slice(-25)).toFixed(3)),
    postEarly: Number(avg(postOk.slice(0, 25)).toFixed(3)),
    postLate: Number(avg(postOk.slice(-25)).toFixed(3)),
    dale: brain.checkDaleViolations(),
  };
}

function main() {
  const seeds = [101, 202, 303, 404, 505];

  console.log('=== EXPERIMENT 1: FETCH (NO JS motorBias, NO JS wall-turn override) ===');
  for (const seed of seeds.slice(0, 3)) {
    const v4NoScaf = runRawFetchWithBrain('v4_unscaffolded', seed, 18, true, true);
    const v5Frozen = runRawFetchWithBrain('v5_reservoir', seed, 18, false, false);
    const v5Fep = runRawFetchWithBrain('v5_reservoir', seed, 18, true, true);
    console.log(
      `  Seed ${seed}:` +
        `\n    v4_unscaffolded : pick=${v4NoScaf.pickups} fetch=${v4NoScaf.fetches}/18 wall=${v4NoScaf.wallBumps} slope(${v4NoScaf.slopePre}->${v4NoScaf.slopePost}) bias(${v4NoScaf.biasPre}->${v4NoScaf.biasPost})` +
        `\n    v5_frozen       : pick=${v5Frozen.pickups} fetch=${v5Frozen.fetches}/18 wall=${v5Frozen.wallBumps} slope(${v5Frozen.slopePre}->${v5Frozen.slopePost}) bias(${v5Frozen.biasPre}->${v5Frozen.biasPost})` +
        `\n    v5_fep_plastic  : pick=${v5Fep.pickups} fetch=${v5Fep.fetches}/18 wall=${v5Fep.wallBumps} slope(${v5Fep.slopePre}->${v5Fep.slopePost}) bias(${v5Fep.biasPre}->${v5Fep.biasPost}) dale=${v5Fep.dale}`
    );
  }

  console.log('\n=== EXPERIMENT 2: DISHBRAIN VOLLEY (160 rallies, ZERO reward buttons) ===');
  const summarizeVolley = (
    label: string,
    opts: { learning: boolean; reservoirPlasticity: boolean; fepBurstGain: number; feedbackMode?: 'per_tick' | 'hit_miss_only' }
  ) => {
    let sumEarly = 0, sumLate = 0, sumOverall = 0, sumSlope = 0, maxDale = 0;
    for (const seed of seeds) {
      const r = runDishBrainVolley(seed, { ...opts, numRallies: 300 });
      sumEarly += r.earlyHitRate;
      sumLate += r.lateHitRate;
      sumOverall += r.overallHitRate;
      sumSlope += r.diodeSlope;
      maxDale = Math.max(maxDale, r.dale);
    }
    const n = seeds.length;
    console.log(
      `  ${label.padEnd(28)}: early=${(sumEarly / n).toFixed(3)} -> late=${(sumLate / n).toFixed(3)} (avg=${(sumOverall / n).toFixed(3)}) | meanSlope=${(sumSlope / n).toFixed(4)} | daleViol=${maxDale}`
    );
  };
  summarizeVolley('v5_frozen_control', { learning: false, reservoirPlasticity: false, fepBurstGain: 0, feedbackMode: 'hit_miss_only' });
  summarizeVolley('v5_hitmiss_readout_LSM', { learning: true, reservoirPlasticity: false, fepBurstGain: 1.0, feedbackMode: 'hit_miss_only' });
  summarizeVolley('v5_hitmiss_full_FEP', { learning: true, reservoirPlasticity: true, fepBurstGain: 1.0, feedbackMode: 'hit_miss_only' });
  summarizeVolley('v5_hitmiss_no_entropy', { learning: true, reservoirPlasticity: true, fepBurstGain: 0, feedbackMode: 'hit_miss_only' });
  summarizeVolley('v5_pertick_full_FEP', { learning: true, reservoirPlasticity: true, fepBurstGain: 1.0, feedbackMode: 'per_tick' });

  console.log('\n=== EXPERIMENT 3: RULE-FLIP REVERSAL (80 pre -> FLIP -> 100 post) ===');
  let fPre = 0, fPE = 0, fPL = 0, pPre = 0, pPE = 0, pPL = 0, maxD = 0;
  for (const seed of seeds) {
    const f = runRuleFlipReversal(seed, false);
    const p = runRuleFlipReversal(seed, true);
    fPre += f.preLate; fPE += f.postEarly; fPL += f.postLate;
    pPre += p.preLate; pPE += p.postEarly; pPL += p.postLate;
    maxD = Math.max(maxD, p.dale);
    console.log(`  Seed ${seed}: plastic preLate=${p.preLate} -> flipEarly=${p.postEarly} -> flipLate=${p.postLate} | frozen preLate=${f.preLate} -> flipLate=${f.postLate}`);
  }
  const n = seeds.length;
  console.log(`  MEAN frozen : preLate=${(fPre / n).toFixed(3)} | postEarly=${(fPE / n).toFixed(3)} | postLate=${(fPL / n).toFixed(3)}`);
  console.log(`  MEAN plastic: preLate=${(pPre / n).toFixed(3)} | postEarly=${(pPE / n).toFixed(3)} | postLate=${(pPL / n).toFixed(3)} | daleViol=${maxD}`);
}

main();
