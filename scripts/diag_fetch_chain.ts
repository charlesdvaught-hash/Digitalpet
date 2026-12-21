/**
 * Fetch chain diagnostic — which link limits v5 fetch?
 *
 * Runs the standard 18-throw fetch protocol on a default ReservoirBrain and
 * logs, per throw, the mean motor outputs + reservoir health markers. Answers:
 * - Is reservoir activity alive (conduction), or silent?
 * - Do turn outputs have signal (corr with ball side) or just noise?
 * - Does grab ever approach the 0.04 threshold?
 * - Does forward drive saturate or stay at floor?
 */

import { ReservoirBrain } from '../src/engine/reservoirBrain';
import type { SensoryInput } from '../src/engine/organoidBrain';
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

const seed = 101;
const brain = new ReservoirBrain({ seed });
const numThrows = 18;

let x = PEN_WIDTH / 2 - 20;
let y = PEN_HEIGHT / 2 - 10;
let heading = 0.4;
let holding = false;
let grabCooldown = 0;
let pickups = 0;
let fetches = 0;
let wallBumps = 0;

// Aggregate stats
let nTicks = 0;
let sumTurnSignal = 0;   // turnRight - turnLeft signed toward ball? (r_corr numerator pieces)
let sumAbsTurnDiff = 0;
let maxGrab = 0, sumGrab = 0;
let maxFwd = 0, sumFwd = 0;
let sumResActive = 0;
let steeringNumerator = 0, steeringDenomL = 0, steeringDenomR = 0; // for r
const perThrow: string[] = [];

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
  let ticksUsed = 0;
  let throwSteerSum = 0;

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

    const out = brain.step(inp, true);
    if (Math.abs(progress) > 0.05) {
      const r = Math.max(-0.4, Math.min(0.4, progress * 0.28));
      brain.applyFeedback(r, r < -0.08);
    }
    if (hitWall) brain.applyFeedback(-0.35, true);

    // --- stats ---
    nTicks++;
    const turnDiff = out.turnRight - out.turnLeft;
    sumAbsTurnDiff += Math.abs(turnDiff);
    const desired = Math.sign(ballAngleDiff); // + = ball right → want turnRight
    steeringNumerator += turnDiff * desired;
    steeringDenomL += turnDiff * turnDiff;
    steeringDenomR += desired * desired;
    throwSteerSum += turnDiff * desired;
    sumTurnSignal += turnDiff;
    sumGrab += out.grab; if (out.grab > maxGrab) maxGrab = out.grab;
    sumFwd += out.forward; if (out.forward > maxFwd) maxFwd = out.forward;
    sumResActive += out.reservoirActiveFraction ?? 0;

    const turnDelta = Math.max(-0.22, Math.min(0.22, turnDiff * 1.8));
    const speed = Math.max(0.25, Math.min(2.2, 0.3 + Math.max(0, out.forward - 0.02) * 14.0));
    heading = normalizeAngle(heading + turnDelta);
    x += Math.cos(heading) * speed;
    y += Math.sin(heading) * speed;
    x = Math.max(PEN_BOUNDS.left, Math.min(PEN_BOUNDS.right, x));
    y = Math.max(PEN_BOUNDS.top, Math.min(PEN_BOUNDS.bottom, y));

    ticksUsed = k;
    if (!holding && ballDist < 18 && grabCooldown === 0 && out.grab > 0.04) {
      holding = true; pickups++; brain.applyFeedback(0.9, false);
    } else if (holding) {
      bx = x + Math.cos(heading) * 10;
      by = y + Math.sin(heading) * 10;
      if (feetDist < TRAINER_FEET.catchRadius && out.drop > 0.045) {
        holding = false; grabCooldown = 35; fetches++; brain.applyFeedback(1.2, false);
        break;
      }
    }
  }
  perThrow.push(`  throw ${String(t).padStart(2)}: ticks=${ticksUsed} steerAlign=${throwSteerSum.toFixed(3)}`);
}

const steerR = steeringNumerator / Math.max(1e-9, Math.sqrt(steeringDenomL * steeringDenomR));
console.log(`\n=== CHAIN DIAGNOSTIC seed=${seed} ===`);
perThrow.forEach((l) => console.log(l));
console.log(`\npickups=${pickups} fetches=${fetches}/18 wallBumps=${wallBumps}`);
console.log(`reservoirActiveFrac mean=${(sumResActive / nTicks).toFixed(4)}`);
console.log(`turn: mean|R-L|=${(sumAbsTurnDiff / nTicks).toFixed(4)} steeringCorr r=${steerR.toFixed(4)}`);
console.log(`grab: mean=${(sumGrab / nTicks).toFixed(4)} max=${maxGrab.toFixed(4)} (threshold 0.04)`);
console.log(`forward: mean=${(sumFwd / nTicks).toFixed(4)} max=${maxFwd.toFixed(4)}`);
const d = brain.benchDiode(240);
console.log(`benchDiode post: slope=${d.slope} bias=${d.bias} grab=${d.grabResponse} drop=${d.dropResponse} L=${d.leftTurnMean} R=${d.rightTurnMean}`);
