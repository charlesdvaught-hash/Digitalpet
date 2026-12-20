import { PlaypenWorld, PEN_BOUNDS, TRAINER_FEET } from '../src/engine/playpenWorld';

interface TrialMetrics {
  throws: number;
  approaches: number;
  pickups: number;
  carriesTowardFeet: number;
  fetchesCompleted: number;
  meanEnergy: number;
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

function runSession(
  world: PlaypenWorld,
  mode: 'unrewarded' | 'stage1_approach_pickup' | 'stage2_carry' | 'stage3_full_fetch',
  numThrows: number,
  seedOffset: number
): TrialMetrics {
  let approaches = 0;
  let pickups = 0;
  let carriesTowardFeet = 0;
  let fetchesCompleted = 0;

  for (let t = 0; t < numThrows; t++) {
    const angle = ((t * 1.7 + seedOffset) % 2.4) - 1.2;
    const dist = 85 + ((t * 29 + seedOffset * 13) % 65);
    const tx = Math.max(PEN_BOUNDS.left + 20, Math.min(PEN_BOUNDS.right - 20, TRAINER_FEET.x + Math.sin(angle) * dist));
    const ty = Math.max(PEN_BOUNDS.top + 20, Math.min(PEN_BOUNDS.bottom - 50, TRAINER_FEET.y - 35 - Math.cos(angle) * dist * 0.7));
    world.throwBall(tx, ty);

    let sawApproach = false;
    let sawPickup = false;
    let sawCarry = false;
    let sawFetch = false;
    let startFeetDist = 999;

    // Simulate up to 600 ticks (~10 seconds at 60Hz) per throw
    for (let k = 0; k < 600; k++) {
      const beforeHolding = world.creature.holdingBall;
      const beforeBallDist = Math.hypot(world.ball.x - world.creature.x, world.ball.y - world.creature.y);

      const { completedFetchThisTick } = world.step();

      const afterBallDist = Math.hypot(world.ball.x - world.creature.x, world.ball.y - world.creature.y);
      const afterFeetDist = Math.hypot(TRAINER_FEET.x - world.creature.x, TRAINER_FEET.y - 14 - world.creature.y);

      if (!sawApproach && !world.creature.holdingBall && beforeBallDist - afterBallDist > 0.6 && afterBallDist < 85) {
        sawApproach = true;
        approaches++;
        if (mode === 'stage1_approach_pickup') {
          world.praise();
        }
      }

      if (!beforeHolding && world.creature.holdingBall) {
        if (!sawPickup) {
          sawPickup = true;
          pickups++;
          startFeetDist = afterFeetDist;
          if (mode === 'stage1_approach_pickup') {
            world.tossTreat(world.creature.x, world.creature.y);
          } else if (mode === 'stage2_carry') {
            world.praise();
          }
        }
      }

      if (world.creature.holdingBall && !sawCarry && startFeetDist - afterFeetDist > 22) {
        sawCarry = true;
        carriesTowardFeet++;
        if (mode === 'stage2_carry') {
          world.tossTreat(world.creature.x, world.creature.y);
        } else if (mode === 'stage3_full_fetch') {
          world.praise();
        }
      }

      if (completedFetchThisTick && !sawFetch) {
        sawFetch = true;
        fetchesCompleted++;
        if (mode === 'stage2_carry' || mode === 'stage3_full_fetch') {
          world.tossTreat(TRAINER_FEET.x, TRAINER_FEET.y - 18);
        }
        // Let creature eat treat & celebrate briefly
        for (let r = 0; r < 50; r++) world.step();
        break;
      }
    }

    // Brief rest between throws if tired
    if (world.creature.meanFatigue > 0.55) {
      world.toggleRest();
      for (let r = 0; r < 140; r++) world.step();
      if (world.creature.resting) world.toggleRest();
    }
  }

  return {
    throws: numThrows,
    approaches,
    pickups,
    carriesTowardFeet,
    fetchesCompleted,
    meanEnergy: Number(world.creature.meanEnergy.toFixed(3)),
    meanFatigue: Number(world.creature.meanFatigue.toFixed(3)),
    daleViolations: checkDaleIntegrity(world),
  };
}

function main() {
  console.log('=== DigitalOrganoid Playpen Multi-Session Fetch Emergence Test ===\n');

  const seeds = [101, 202, 303];
  let allPassed = true;

  for (const seed of seeds) {
    console.log(`--- Seed ${seed} ---`);

    // Control: untrained / unrewarded creature
    const controlWorld = new PlaypenWorld({ seed, name: 'ControlBug' });
    const controlMetrics = runSession(controlWorld, 'unrewarded', 15, seed);
    console.log('Control (no reward):   ', controlMetrics);

    // Experimental: 3 progressive shaping sessions with serialization round-trip between sessions!
    let shapedWorld = new PlaypenWorld({ seed, name: 'ShapedBug' });
    const s1 = runSession(shapedWorld, 'stage1_approach_pickup', 12, seed);
    console.log('Session 1 (approach):  ', s1, 'aff:', roundAff(shapedWorld));

    // Simulate closing & reopening browser across sessions
    shapedWorld = PlaypenWorld.deserialize(shapedWorld.serialize());
    const s2 = runSession(shapedWorld, 'stage2_carry', 14, seed + 5);
    console.log('Session 2 (carry):     ', s2, 'aff:', roundAff(shapedWorld));

    shapedWorld = PlaypenWorld.deserialize(shapedWorld.serialize());
    const s3 = runSession(shapedWorld, 'stage3_full_fetch', 15, seed + 11);
    console.log('Session 3 (full fetch):', s3, 'aff:', roundAff(shapedWorld));

    // Probe: unrewarded test throws after training to verify retained sequence!
    const probe = runSession(shapedWorld, 'unrewarded', 10, seed + 19);
    console.log('Post-train probe (10): ', probe);

    const checkPass =
      s1.daleViolations === 0 &&
      s2.daleViolations === 0 &&
      s3.daleViolations === 0 &&
      shapedWorld.shaper.affinities.approachBall > 0.4 &&
      shapedWorld.shaper.affinities.pickupBall > 0.4 &&
      shapedWorld.shaper.affinities.carryToFeet > 0.35 &&
      probe.pickups >= 6 &&
      probe.fetchesCompleted >= 5 &&
      probe.fetchesCompleted > controlMetrics.fetchesCompleted;

    console.log(`Seed ${seed} result: ${checkPass ? 'PASS' : 'FAIL'}\n`);
    if (!checkPass) allPassed = false;
  }

  if (!allPassed) {
    console.error('Some multi-session fetch emergence assertions FAILED.');
    process.exit(1);
  }
  console.log('ALL MULTI-SESSION FETCH EMERGENCE TESTS PASSED!');
}

function roundAff(w: PlaypenWorld) {
  const a = w.shaper.affinities;
  return {
    app: Number(a.approachBall.toFixed(2)),
    pick: Number(a.pickupBall.toFixed(2)),
    carry: Number(a.carryToFeet.toFixed(2)),
    drop: Number(a.dropAtFeet.toFixed(2)),
  };
}

main();
