/**
 * Fetch translation sweep — which brain-drive params let learned steering act?
 *
 * Diag showed: steering learns (r~0.08) but motor outputs are too quiet
 * (grab mean 0.009 vs threshold 0.04, forward mean 0.010 vs 0.02 offset).
 * Sweep the newly-exposed drive knobs: motorWeightBudget, motorTonic,
 * motorCoupling, motorExploreNoise, sensoryGain.
 */

import { ReservoirBrain, type ReservoirConfig } from '../src/engine/reservoirBrain';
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

function runFetch(cfg: ReservoirConfig & { episodeEH?: boolean; natal?: number }, throwSeed: number, numThrows = 18) {
  const { episodeEH, natal, ...brainCfg } = cfg;
  const brain = new ReservoirBrain(brainCfg);
  if (natal) brain.natalDevelopment(natal);
  const diodePre = brain.benchDiode(240);
  let x = PEN_WIDTH / 2 - 20, y = PEN_HEIGHT / 2 - 10, heading = 0.4;
  let holding = false, grabCooldown = 0;
  let pickups = 0, fetches = 0, wallBumps = 0;
  let steerNum = 0, steerDL = 0, steerDR = 0;
  let meanGrab = 0, meanFwd = 0, n = 0;

  for (let t = 0; t < numThrows; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const angle = side * (0.4 + ((t * 0.37 + throwSeed * 0.13) % 0.8));
    const dist = 80 + ((t * 29 + throwSeed * 13) % 60);
    let bx = Math.max(PEN_BOUNDS.left + 20, Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(angle) * dist));
    let by = Math.max(PEN_BOUNDS.top + 20, Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(angle) * dist * 0.7));
    holding = false;
    let prevTargetDist = 999;
    const feetX = TRAINER_FEET.x, feetY = TRAINER_FEET.y - 14;
    if (episodeEH) brain.resetEpisodeTrace();
    let pickThisThrow = false;
    let fetchThisThrow = false;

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
      if (episodeEH) brain.recordEpisodeTick(out);
      const turnDiff = out.turnRight - out.turnLeft;
      const desired = Math.sign(ballAngleDiff);
      steerNum += turnDiff * desired;
      steerDL += turnDiff * turnDiff;
      steerDR += desired * desired;
      meanGrab += out.grab; meanFwd += out.forward; n++;

      if (Math.abs(progress) > 0.05) {
        const r = Math.max(-0.4, Math.min(0.4, progress * 0.28));
        brain.applyFeedback(r, r < -0.08);
      }
      if (hitWall) brain.applyFeedback(-0.35, true);

      const turnDelta = Math.max(-0.22, Math.min(0.22, turnDiff * 1.8));
      const speed = Math.max(0.25, Math.min(2.2, 0.3 + Math.max(0, out.forward - 0.02) * 14.0));
      heading = normalizeAngle(heading + turnDelta);
      x += Math.cos(heading) * speed;
      y += Math.sin(heading) * speed;
      x = Math.max(PEN_BOUNDS.left, Math.min(PEN_BOUNDS.right, x));
      y = Math.max(PEN_BOUNDS.top, Math.min(PEN_BOUNDS.bottom, y));

      if (!holding && ballDist < 18 && grabCooldown === 0 && out.grab > 0.04) {
        holding = true; pickups++; pickThisThrow = true; brain.applyFeedback(0.9, false);
      } else if (holding) {
        bx = x + Math.cos(heading) * 10;
        by = y + Math.sin(heading) * 10;
        if (feetDist < TRAINER_FEET.catchRadius && out.drop > 0.045) {
          holding = false; grabCooldown = 35; fetches++; fetchThisThrow = true; brain.applyFeedback(1.2, false); break;
        }
      }
    }
    if (episodeEH) {
      brain.applyEpisodeFeedback(fetchThisThrow ? 1.0 : pickThisThrow ? 0.3 : -0.3);
    }
  }

  const diodePost = brain.benchDiode(240);
  return {
    fetches, pickups, wallBumps,
    steerR: steerNum / Math.max(1e-9, Math.sqrt(steerDL * steerDR)),
    meanGrab: meanGrab / n,
    meanFwd: meanFwd / n,
    slopeGain: diodePost.slope - diodePre.slope,
    grabResp: diodePost.grabResponse,
    biasPost: diodePost.bias,
  };
}

const seeds = [101, 202];

const configs: Array<{ label: string; cfg: ReservoirConfig & { episodeEH?: boolean; natal?: number } }> = [
  { label: 'default (control)', cfg: {} },
  { label: 'natal=2400', cfg: { natal: 2400 } },
  { label: 'natal=4000', cfg: { natal: 4000 } },
  { label: 'tonic=11 (re-run)', cfg: { motorTonic: 11 } },
  { label: 'natal2400 + tonic=11', cfg: { natal: 2400, motorTonic: 11 } },
  { label: 'natal4000 + tonic=11', cfg: { natal: 4000, motorTonic: 11 } },
  { label: 'natal2400 + tonic=11 + epEH', cfg: { natal: 2400, motorTonic: 11, episodeEH: true } },
  { label: 'natal2400 + tonic=13', cfg: { natal: 2400, motorTonic: 13 } },
  { label: 'natal2400 + tonic=11 + rolr=0.25', cfg: { natal: 2400, motorTonic: 11, readoutLearningRate: 0.25 } },
];

for (const { label, cfg } of configs) {
  let f = 0, p = 0, w = 0, r = 0, mg = 0, mf = 0, sg = 0, gr = 0;
  for (const s of seeds) {
    const res = runFetch({ ...cfg, seed: s }, s);
    f += res.fetches; p += res.pickups; w += res.wallBumps; r += res.steerR;
    mg += res.meanGrab; mf += res.meanFwd; sg += res.slopeGain; gr += res.grabResp;
  }
  const n = seeds.length;
  console.log(
    `${label.padEnd(32)} fetch=${f} pick=${p} wall=${w} | r=${(r / n).toFixed(3)} ` +
    `meanGrab=${(mg / n).toFixed(3)} meanFwd=${(mf / n).toFixed(3)} slope+=${(sg / n).toFixed(3)} grabResp=${(gr / n).toFixed(3)}`
  );
}
