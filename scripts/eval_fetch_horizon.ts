/**
 * Fetch training-horizon test — does the chain close with more throws?
 * Runs 40 throws on the best translation configs from the sweep.
 */

import { ReservoirBrain, type ReservoirConfig } from '../src/engine/reservoirBrain';
import type { SensoryInput } from '../src/engine/organoidBrain';
import { PEN_BOUNDS, PEN_HEIGHT, PEN_WIDTH, TRAINER_FEET } from '../src/engine/playpenWorld';

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

const E: SensoryInput = {
  ballLeft: 0, ballRight: 0, ballNear: 0, holding: 0,
  feetLeft: 0, feetRight: 0, feetNear: 0, wall: 0,
  thermalLeft: 0, thermalRight: 0, thermalStress: 0, propNear: 0,
  treatLeft: 0, treatRight: 0, fepUnpredictability: 0,
};

function run(label: string, cfg: ReservoirConfig, episodeEH: boolean, throws = 40, throwSeed = 101) {
  const brain = new ReservoirBrain({ ...cfg, seed: throwSeed });
  let x = PEN_WIDTH / 2 - 20, y = PEN_HEIGHT / 2 - 10, heading = 0.4;
  let holding = false, cd = 0, pick = 0, fetch = 0, wall = 0;
  const timeline: string[] = [];

  for (let t = 0; t < throws; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const ang = side * (0.4 + ((t * 0.37 + throwSeed * 0.13) % 0.8));
    const dist = 80 + ((t * 29 + throwSeed * 13) % 60);
    let bx = Math.max(PEN_BOUNDS.left + 20, Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(ang) * dist));
    let by = Math.max(PEN_BOUNDS.top + 20, Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(ang) * dist * 0.7));
    holding = false;
    let pd = 999;
    if (episodeEH) brain.resetEpisodeTrace();
    let pk = false, ft = false;

    for (let k = 0; k < 500; k++) {
      if (cd > 0) cd--;
      const db = Math.hypot(bx - x, by - y);
      const bad = normalizeAngle(Math.atan2(by - y, bx - x) - heading);
      const fx = TRAINER_FEET.x, fy = TRAINER_FEET.y - 14;
      const fd = Math.hypot(fx - x, fy - y);
      const fad = normalizeAngle(Math.atan2(fy - y, fx - x) - heading);
      const rw = Math.min(x - PEN_BOUNDS.left, PEN_BOUNDS.right - x, y - PEN_BOUNDS.top, PEN_BOUNDS.bottom - y);
      const ws = Math.max(0, 1 - rw / 24);
      const bv = Math.max(0.35, 1 - db / 360), fv = Math.max(0.35, 1 - fd / 360);
      const cdist = holding ? fd : db;
      const pr = pd < 900 ? pd - cdist : 0;
      pd = cdist;
      const hw = rw < 2;
      if (hw) wall++;

      const o = brain.step({
        ...E,
        ballLeft: bad < -0.06 ? bv * Math.min(1, 0.3 + Math.abs(bad) * 0.9) : 0,
        ballRight: bad > 0.06 ? bv * Math.min(1, 0.3 + Math.abs(bad) * 0.9) : 0,
        ballNear: holding ? 0 : Math.max(0, 1 - db / 70),
        holding: holding ? 1 : 0,
        feetLeft: fad < -0.06 ? fv * Math.min(1, 0.3 + Math.abs(fad) * 0.9) : 0,
        feetRight: fad > 0.06 ? fv * Math.min(1, 0.3 + Math.abs(fad) * 0.9) : 0,
        feetNear: Math.max(0, 1 - fd / 90),
        wall: ws,
        fepUnpredictability: hw ? 0.9 : pr < -0.2 ? 0.35 : 0,
      }, true);
      if (episodeEH) brain.recordEpisodeTick(o);
      if (Math.abs(pr) > 0.05) {
        const r = Math.max(-0.4, Math.min(0.4, pr * 0.28));
        brain.applyFeedback(r, r < -0.08);
      }
      if (hw) brain.applyFeedback(-0.35, true);

      const td = Math.max(-0.22, Math.min(0.22, (o.turnRight - o.turnLeft) * 1.8));
      const sp = Math.max(0.25, Math.min(2.2, 0.3 + Math.max(0, o.forward - 0.02) * 14));
      heading = normalizeAngle(heading + td);
      x += Math.cos(heading) * sp;
      y += Math.sin(heading) * sp;
      x = Math.max(PEN_BOUNDS.left, Math.min(PEN_BOUNDS.right, x));
      y = Math.max(PEN_BOUNDS.top, Math.min(PEN_BOUNDS.bottom, y));

      if (!holding && db < 18 && cd === 0 && o.grab > 0.04) {
        holding = true; pick++; pk = true; brain.applyFeedback(0.9, false);
      } else if (holding) {
        bx = x + Math.cos(heading) * 10;
        by = y + Math.sin(heading) * 10;
        if (fd < TRAINER_FEET.catchRadius && o.drop > 0.045) {
          holding = false; cd = 35; fetch++; ft = true; brain.applyFeedback(1.2, false); break;
        }
      }
    }
    if (episodeEH) brain.applyEpisodeFeedback(ft ? 1 : pk ? 0.3 : -0.3);
    if (t % 8 === 7) timeline.push(`  throw ${t + 1}: pick=${pick} fetch=${fetch} wall=${wall}`);
  }
  timeline.forEach((l) => console.log(l));
  const d = brain.benchDiode(240);
  console.log(`${label} FINAL: pick=${pick} fetch=${fetch}/${throws} wall=${wall} | slope=${d.slope} bias=${d.bias} grabResp=${d.grabResponse} dropResp=${d.dropResponse}\n`);
}

run('tonic=11', { motorTonic: 11 }, false);
run('tonic=11+epEH', { motorTonic: 11 }, true);
run('tonic=13+epEH', { motorTonic: 13 }, true);
