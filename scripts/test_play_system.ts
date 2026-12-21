/**
 * Verification Suite for PlayProtocol + ReservoirBrain v5 State Separation
 *
 * Checks:
 * 1. Bit-exact deterministic replay across JSON serialize/deserialize round-trip
 * 2. Clean state separation (genome unchanged while learned/physiology diverge on branch)
 * 3. Protocol boundary: telemetry/scores NEVER modify brain weights silently
 * 4. benchDiode() restores exact state & PRNG (zero side effects)
 * 5. Strict Dale's law (daleViol === 0)
 */

import {
  createEmptyPhysicalInput,
  runProtocolTick,
  SeededRng,
  type PlayProtocol,
} from '../src/engine/playProtocol';
import { ReservoirBrain } from '../src/engine/reservoirBrain';

interface ToyState {
  rng: SeededRng;
  x: number;
  vx: number;
  emitReinforcement: boolean;
  score: number;
}

function makeToyProtocol(emitReinforcement: boolean): PlayProtocol<ToyState> {
  return {
    id: 'toy_probe',
    name: 'Toy Boundary Probe',
    reset(seed: number) {
      return {
        rng: new SeededRng(seed),
        x: 0.4,
        vx: -0.02,
        emitReinforcement,
        score: 0,
      };
    },
    sense(state: ToyState) {
      const inp = createEmptyPhysicalInput();
      inp.visualLeft = state.x < 0 ? Math.min(1, Math.abs(state.x)) : 0;
      inp.visualRight = state.x > 0 ? Math.min(1, Math.abs(state.x)) : 0;
      inp.visualNear = Math.max(0, 1 - Math.abs(state.x));
      inp.motionLateralLeft = state.vx < 0 ? Math.min(1, Math.abs(state.vx) * 20) : 0;
      inp.motionLateralRight = state.vx > 0 ? Math.min(1, Math.abs(state.vx) * 20) : 0;
      return inp;
    },
    resolve(state: ToyState, motor, tick: number) {
      state.x += state.vx + (motor.turnRight - motor.turnLeft) * 0.1;
      if (state.x < -1 || state.x > 1) {
        state.vx = -state.vx;
        state.x = Math.max(-1, Math.min(1, state.x));
      }
      state.score += 1; // Always increments score (telemetry only!)
      const isBoundary = tick > 0 && tick % 30 === 0;
      return {
        consequences: isBoundary
          ? [{ kind: 'startle', magnitude: 0.4, tick, note: 'harmless splat' }]
          : [],
        reinforcements:
          state.emitReinforcement && isBoundary
            ? [{ amount: state.x < 0 ? 0.8 : -0.8, episodeBoundary: true, source: 'natural_outcome' }]
            : [],
        telemetry: [{ kind: 'score', tick, label: 'toy_score', value: state.score }],
      };
    },
  };
}

function assert(cond: boolean, msg: string): void {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
}

function main() {
  console.log('=== Play System Contract & Deterministic Serialization Verification ===\n');

  // 1. Bit-exact JSON round-trip replay determinism
  const brainA = new ReservoirBrain({ seed: 4242 });
  const proto = makeToyProtocol(true);
  const stateA = proto.reset(777);

  for (let t = 0; t < 120; t++) {
    runProtocolTick(proto, stateA, brainA, t);
  }

  // Simulate saving to localStorage (JSON round-trip!)
  const jsonText = JSON.stringify(brainA.serialize());
  const brainB = ReservoirBrain.deserialize(JSON.parse(jsonText));
  const stateB: ToyState = {
    ...stateA,
    rng: new SeededRng(stateA.rng.getState()),
  };

  let maxMotorDrift = 0;
  for (let t = 120; t < 240; t++) {
    const recA = runProtocolTick(proto, stateA, brainA, t);
    const recB = runProtocolTick(proto, stateB, brainB, t);
    maxMotorDrift = Math.max(
      maxMotorDrift,
      Math.abs(recA.motor.turnLeft - recB.motor.turnLeft),
      Math.abs(recA.motor.turnRight - recB.motor.turnRight),
      Math.abs(recA.motor.forward - recB.motor.forward),
      Math.abs(recA.motor.grab - recB.motor.grab),
      Math.abs(recA.motor.drop - recB.motor.drop)
    );
  }

  const snapA = brainA.serialize();
  const snapB = brainB.serialize();
  assert(maxMotorDrift === 0, `Expected 0 motor drift after JSON replay, got ${maxMotorDrift}`);
  assert(snapA.rngState === snapB.rngState, 'PRNG state diverged after replay');
  assert(
    JSON.stringify(snapA.learned.weights) === JSON.stringify(snapB.learned.weights),
    'Learned weights diverged after replay'
  );
  assert(
    JSON.stringify(snapA.physiology.v) === JSON.stringify(snapB.physiology.v),
    'Membrane voltages diverged after replay'
  );
  console.log('[PASS] 1. Bit-exact JSON round-trip replay (0.0 drift across 120 ticks)');

  // 2. Clean state separation & branching
  const branchRoot = brainA.serialize();
  const branchPos = ReservoirBrain.deserialize(branchRoot);
  const branchNeg = ReservoirBrain.deserialize(branchRoot);
  for (let t = 0; t < 40; t++) {
    const inp = createEmptyPhysicalInput();
    inp.visualLeft = 0.8;
    inp.motionClosing = 0.5;
    const oP = branchPos.stepPhysical(inp, true);
    branchPos.recordEpisodeTick(oP);
    const oN = branchNeg.stepPhysical({ ...inp, startle: 0.9, pain: 0.4 }, true);
    branchNeg.recordEpisodeTick(oN);
  }
  branchPos.applyEpisodeFeedback(1.0, 0.12);
  branchNeg.applyEpisodeFeedback(-1.0, 0.12);

  const sP = branchPos.serialize();
  const sN = branchNeg.serialize();
  assert(JSON.stringify(sP.genome) === JSON.stringify(sN.genome), 'Branching mutated genome!');
  assert(
    JSON.stringify(sP.learned.weights) !== JSON.stringify(sN.learned.weights),
    'Branching failed to diverge learned weights'
  );
  console.log('[PASS] 2. State separation & branching (identical genome, diverged learned state)');

  // 3. Protocol boundary: telemetry/scores NEVER leak into reinforcement
  const noReinfBrain = new ReservoirBrain({ seed: 9001 });
  const initialWeights = JSON.stringify(noReinfBrain.serialize().learned.weights);
  const noReinfProto = makeToyProtocol(false);
  const noReinfState = noReinfProto.reset(123);
  for (let t = 0; t < 150; t++) {
    const rec = runProtocolTick(noReinfProto, noReinfState, noReinfBrain, t, {
      learningEnabled: true,
      reinforcementEnabled: true,
    });
    assert(rec.reinforcements.length === 0, 'Telemetry leaked into reinforcements');
  }
  // Note: homeostasis runs every 180 ticks, so at 150 ticks with 0 reinforcements, weights MUST be identical
  assert(
    JSON.stringify(noReinfBrain.serialize().learned.weights) === initialWeights,
    'Weights changed despite zero reinforcement signals'
  );
  assert(noReinfState.score === 150, 'Telemetry score failed to record independently');
  console.log('[PASS] 3. Protocol boundary (score=150 emitted, 0 reinforcement, 0 weight drift)');

  // 4. benchDiode() leaves exact brain state & PRNG untouched
  const beforeDiode = brainA.serialize();
  const diode = brainA.benchDiode(120);
  const afterDiode = brainA.serialize();
  assert(beforeDiode.rngState === afterDiode.rngState, 'benchDiode mutated PRNG state');
  assert(
    JSON.stringify(beforeDiode.physiology.v) === JSON.stringify(afterDiode.physiology.v),
    'benchDiode mutated membrane voltages'
  );
  assert(
    JSON.stringify(beforeDiode.learned.weights) === JSON.stringify(afterDiode.learned.weights),
    'benchDiode mutated learned weights'
  );
  console.log(
    `[PASS] 4. benchDiode() side-effect free (slope=${diode.slope}, bias=${diode.bias})`
  );

  // 5. Strict Dale's law
  assert(brainA.checkDaleViolations() === 0, 'Dale violation in brainA');
  assert(branchPos.checkDaleViolations() === 0, 'Dale violation in branchPos');
  assert(branchNeg.checkDaleViolations() === 0, 'Dale violation in branchNeg');
  assert(noReinfBrain.checkDaleViolations() === 0, 'Dale violation in noReinfBrain');
  console.log('[PASS] 5. Strict Dale integrity (0 violations across all brains)');

  console.log('\nALL PLAY SYSTEM & RESERVOIR v5 CONTRACT TESTS PASSED!');
}

main();
