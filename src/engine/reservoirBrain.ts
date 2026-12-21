/**
 * ReservoirBrain (v5 — Honest Embodied Biocompute Substrate)
 *
 * Built to satisfy docs/play_system_design.md & AGENTS.md:
 * - Single common object-agnostic physical sensory interface (no semantic task flags).
 * - Sensory inputs enter a recurrent Izhikevich spiking reservoir via localized
 *   topographic 3D MEA electrode patches (never directly into motor pools).
 * - Zero hardwired sensory-to-motor shortcuts; zero forced L/R symmetry copying.
 * - Strict Dale's law + independent per-neuron homeostatic scaling.
 * - Supports both continuous three-factor feedback (`applyFeedback`) and
 *   variance-reduced episode-level Exploratory Hebbian (`applyEpisodeFeedback`).
 * - Bit-exact deterministic PRNG & state-separated `serialize()` / `deserialize()`
 *   keeping `genome`, `learned`, `physiology`, and `rngState` distinct.
 */

import {
  SUBTYPE_RS,
  SUBTYPE_IB,
  SUBTYPE_FS,
  SUBTYPE_LTS,
  type SensoryInput,
  type LearningRuleId,
} from './organoidBrain';
import {
  SeededRng,
  createEmptyPhysicalInput,
  type EmbodiedBrain,
  type EmbodiedMotorOutput,
  type PhysicalSensoryInput,
} from './playProtocol';

export interface ReservoirSynapse {
  pre: number;
  weight: number;
  eligibility: number;
  /** Slow eligibility trace (~330 tick horizon) for episode-scale credit */
  eligSlow: number;
  age: number;
}

export type ReservoirMotorOutput = EmbodiedMotorOutput;

export interface ReservoirBenchDiode {
  bias: number;
  slope: number;
  grabResponse: number;
  dropResponse: number;
  leftTurnMean: number;
  rightTurnMean: number;
}

export const PHYSICAL_SENSORY_KEYS = [
  'visualLeft',
  'visualRight',
  'visualNear',
  'motionLateralLeft',
  'motionLateralRight',
  'motionClosing',
  'beaconLeft',
  'beaconRight',
  'beaconNear',
  'scentLeft',
  'scentRight',
  'scentIntensity',
  'contactFront',
  'contactSide',
  'startle',
  'pain',
  'soundChime',
  'thermalLeft',
  'thermalRight',
  'thermalStress',
  'holding',
  'energy',
  'fatigue',
] as const;

export type PhysicalSensoryKey = (typeof PHYSICAL_SENSORY_KEYS)[number];
export type MotorPoolKey = 'mTurnLeft' | 'mTurnRight' | 'mForward' | 'mGrab' | 'mDrop';

const NEURONS_PER_SENSOR = 3;
const RESERVOIR_COUNT = 200;
const NEURONS_PER_MOTOR = 6;
const MOTOR_KEYS: MotorPoolKey[] = ['mTurnLeft', 'mTurnRight', 'mForward', 'mGrab', 'mDrop'];

export const V5_SENSORY_END = PHYSICAL_SENSORY_KEYS.length * NEURONS_PER_SENSOR; // 69
export const V5_RESERVOIR_END = V5_SENSORY_END + RESERVOIR_COUNT; // 269
export const V5_MOTOR_END = V5_RESERVOIR_END + MOTOR_KEYS.length * NEURONS_PER_MOTOR; // 299

export type ReservoirPoolMap = Record<PhysicalSensoryKey, [number, number]> &
  Record<MotorPoolKey, [number, number]>;

function buildPoolMap(): ReservoirPoolMap {
  const map = {} as ReservoirPoolMap;
  PHYSICAL_SENSORY_KEYS.forEach((key, idx) => {
    map[key] = [idx * NEURONS_PER_SENSOR, (idx + 1) * NEURONS_PER_SENSOR];
  });
  MOTOR_KEYS.forEach((key, idx) => {
    const start = V5_RESERVOIR_END + idx * NEURONS_PER_MOTOR;
    map[key] = [start, start + NEURONS_PER_MOTOR];
  });
  return map;
}

export const V5_POOLS: ReservoirPoolMap = buildPoolMap();

export interface ReservoirConfig {
  seed?: number;
  learningRule?: LearningRuleId;
  inhibitoryRatio?: number;
  learningRate?: number;
  readoutLearningRate?: number;
  reservoirPlasticity?: boolean;
  /** DishBrain noise burst multiplier when error/unpredictability occurs */
  fepBurstGain?: number;
  /** Intrinsic exploration current variance on motor readout neurons */
  motorExploreNoise?: number;
  /** Tonic drive current on motor readout neurons (default 5.8) */
  motorTonic?: number;
  /** Synaptic coupling scale for reservoir->motor synapses (default 24) */
  motorCoupling?: number;
  /** Initial total |weight| budget per motor readout neuron (default 5.5) */
  motorWeightBudget?: number;
  /** Sensory injection gain for visual/beacon/holding channels (default 48) */
  sensoryGain?: number;
  /** Innate affective valence scale (default 1.0) — how strongly pain/food/
   *  novelty carry born-in hedonic weight before any learning. */
  innateValence?: number;
}

/**
 * State-separated serialization format for honest saving, cloning,
 * branching experiments, bit-exact replays, and future inheritance.
 */
export interface SerializedReservoirBrain {
  version: 5;
  stepCount: number;
  rngState: number;
  genome: {
    N: number;
    learningRule: LearningRuleId;
    inhibitoryRatio: number;
    learningRate: number;
    readoutLearningRate: number;
    reservoirPlasticity: boolean;
    fepBurstGain: number;
    motorExploreNoise: number;
    motorTonic: number;
    motorCoupling: number;
    motorWeightBudget: number;
    sensoryGain: number;
    innateValence: number;
    px: number[];
    py: number[];
    pz: number[];
    types: number[];
    subtypes: number[];
    a: number[];
    b: number[];
    c: number[];
    d: number[];
    /** Synaptic wiring topology: presynaptic index per synapse */
    preIndices: number[][];
  };
  learned: {
    weights: number[][];
    eligibility: number[][];
    eligSlow?: number[][];
    age: number[][];
    modulatorBar: number;
    epPreMean: number[];
    epTurnMean: number;
    epRewardMean: number;
  };
  physiology: {
    v: number[];
    u: number[];
    energy: number[];
    fatigue: number[];
    smoothedActivity: number[];
    activityBar: number[];
    firingRate: number[];
    tracePre: number[];
    modulator: number;
    fepNoiseBurst: number;
    epPreAccum: number[];
    epTicks: number;
    epTurnSum: number;
  };
}

/**
 * Pure adapter mapping legacy v4-shaped SensoryInput onto the common
 * object-agnostic PhysicalSensoryInput interface (no semantic leakage).
 */
export function adaptLegacySensory(input: SensoryInput): PhysicalSensoryInput {
  return {
    visualLeft: input.ballLeft,
    visualRight: input.ballRight,
    visualNear: input.ballNear,
    motionLateralLeft: 0,
    motionLateralRight: 0,
    motionClosing: 0,
    beaconLeft: input.feetLeft,
    beaconRight: input.feetRight,
    beaconNear: input.feetNear,
    scentLeft: input.treatLeft ?? 0,
    scentRight: input.treatRight ?? 0,
    scentIntensity: Math.max(input.treatLeft ?? 0, input.treatRight ?? 0),
    contactFront: input.wall,
    contactSide: input.propNear,
    startle: 0,
    pain: 0,
    soundChime: 0,
    thermalLeft: input.thermalLeft,
    thermalRight: input.thermalRight,
    thermalStress: input.thermalStress,
    holding: input.holding,
    energy: 1,
    fatigue: 0,
    fepUnpredictability: input.fepUnpredictability ?? 0,
  };
}

export class ReservoirBrain implements EmbodiedBrain {
  readonly N = V5_MOTOR_END;
  readonly pools: ReservoirPoolMap = V5_POOLS;
  readonly learningRule: LearningRuleId;
  readonly inhibitoryRatio: number;
  readonly learningRate: number;
  readonly readoutLearningRate: number;
  readonly reservoirPlasticity: boolean;
  readonly fepBurstGain: number;
  readonly motorExploreNoise: number;
  readonly motorTonic: number;
  readonly motorCoupling: number;
  readonly motorWeightBudget: number;
  readonly sensoryGain: number;
  readonly innateValence: number;

  stepCount = 0;

  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  types: Int8Array; // +1 excitatory, -1 inhibitory (Dale's law)
  subtypes: Int8Array;

  a: Float32Array;
  b: Float32Array;
  c: Float32Array;
  d: Float32Array;

  v: Float32Array;
  u: Float32Array;
  energy: Float32Array;
  fatigue: Float32Array;

  tracePre: Float32Array;
  smoothedActivity: Float32Array;
  activityBar: Float32Array;
  firingRate: Float32Array;
  sensorInj: Float32Array;

  /** Incoming synapses per neuron (no shortcuts, no reflex flag) */
  inc: ReservoirSynapse[][] = [];

  /** Neuromodulator state (positive = coherence/reward, negative = prediction error/frustration) */
  modulator = 0;
  modulatorBar = 0;
  fepNoiseBurst = 0;

  // Variance-reduced episode-level Exploratory Hebbian state (Fiete & Seung 2006 / Legenstein 2010)
  private epPreMean: Float64Array;
  private epPreAccum: Float64Array;
  private epTicks = 0;
  private epTurnSum = 0;
  private epTurnMean = 0;
  private epRewardMean = 0;

  private rng: SeededRng;
  private readonly traceDecay = 0.92;
  private readonly eligDecayMotor = 0.988; // ~83 ticks (~1.4s at 60Hz)
  private readonly eligDecayRes = 0.975;
  private readonly W_max_res = 2.0;
  private readonly W_max_motor = 2.8;
  private readonly W_max_sens = 2.8;

  constructor(config: ReservoirConfig = {}, skipBuild = false) {
    const seed = config.seed ?? Date.now();
    this.rng = new SeededRng(seed);
    this.learningRule = config.learningRule ?? 'eh_elig';
    this.inhibitoryRatio = config.inhibitoryRatio ?? 0.2;
    this.learningRate = config.learningRate ?? 0.012;
    this.readoutLearningRate = config.readoutLearningRate ?? 0.14;
    this.reservoirPlasticity = config.reservoirPlasticity ?? true;
    this.fepBurstGain = config.fepBurstGain ?? 1.0;
    this.motorExploreNoise = config.motorExploreNoise ?? 2.2;
    this.motorTonic = config.motorTonic ?? 5.8;
    this.motorCoupling = config.motorCoupling ?? 24.0;
    this.motorWeightBudget = config.motorWeightBudget ?? 5.5;
    this.sensoryGain = config.sensoryGain ?? 48.0;
    this.innateValence = config.innateValence ?? 1.0;

    this.px = new Float32Array(this.N);
    this.py = new Float32Array(this.N);
    this.pz = new Float32Array(this.N);
    this.types = new Int8Array(this.N);
    this.subtypes = new Int8Array(this.N);

    this.a = new Float32Array(this.N);
    this.b = new Float32Array(this.N);
    this.c = new Float32Array(this.N);
    this.d = new Float32Array(this.N);

    this.v = new Float32Array(this.N);
    this.u = new Float32Array(this.N);
    this.energy = new Float32Array(this.N);
    this.fatigue = new Float32Array(this.N);

    this.tracePre = new Float32Array(this.N);
    this.smoothedActivity = new Float32Array(this.N);
    this.activityBar = new Float32Array(this.N);
    this.firingRate = new Float32Array(this.N);
    this.sensorInj = new Float32Array(this.N);
    this.epPreMean = new Float64Array(V5_RESERVOIR_END);
    this.epPreAccum = new Float64Array(V5_RESERVOIR_END);

    this.inc = Array.from({ length: this.N }, () => []);
    if (!skipBuild) {
      this.build();
    }
  }

  private build(): void {
    const { N, rng } = this;

    // 1. Place all neurons in a 3D ball; set E/I types strictly (Dale's law)
    for (let i = 0; i < N; i++) {
      let x = 0,
        y = 0,
        z = 0,
        d2 = 2;
      while (d2 > 1) {
        x = rng.next() * 2 - 1;
        y = rng.next() * 2 - 1;
        z = rng.next() * 2 - 1;
        d2 = x * x + y * y + z * z;
      }
      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      this.energy[i] = 1.0;
      this.fatigue[i] = 0.0;
      this.firingRate[i] = 0.03;

      if (i < V5_SENSORY_END) {
        this.types[i] = 1; // sensory relays are excitatory
      } else if (i < V5_RESERVOIR_END) {
        this.types[i] = rng.next() < this.inhibitoryRatio ? -1 : 1;
      } else {
        this.types[i] = 1; // motor readouts are excitatory
      }

      let baseA: number, baseB: number, baseC: number, baseD: number;
      if (this.types[i] > 0) {
        if (i >= V5_RESERVOIR_END || i < V5_SENSORY_END || rng.next() < 0.85) {
          this.subtypes[i] = SUBTYPE_RS;
          baseA = 0.02;
          baseB = 0.2;
          baseC = -65;
          baseD = 8;
        } else {
          this.subtypes[i] = SUBTYPE_IB;
          baseA = 0.02;
          baseB = 0.2;
          baseC = -50;
          baseD = 2;
        }
      } else {
        if (rng.next() < 0.8) {
          this.subtypes[i] = SUBTYPE_FS;
          baseA = 0.1;
          baseB = 0.2;
          baseC = -65;
          baseD = 2;
        } else {
          this.subtypes[i] = SUBTYPE_LTS;
          baseA = 0.02;
          baseB = 0.25;
          baseC = -65;
          baseD = 2;
        }
      }
      const jitter = () => rng.next() * 2 - 1;
      this.a[i] = baseA * (1 + jitter() * 0.06);
      this.b[i] = baseB * (1 + jitter() * 0.06);
      this.c[i] = baseC + jitter() * 1.5;
      this.d[i] = baseD * (1 + jitter() * 0.06);
      this.v[i] = this.c[i];
      this.u[i] = this.b[i] * this.v[i];
    }

    this.inc = Array.from({ length: N }, () => []);

    // 2. Sensory -> Reservoir (topographic 3D MEA electrode patches; NEVER touches motors!)
    //    Golden-spiral placement ensures distinct physical channels stimulate distinct
    //    regions of the 3D spiking tissue, and recurrent connections mix them.
    const anchors = new Map<number, [number, number, number]>();
    PHYSICAL_SENSORY_KEYS.forEach((key, pIdx) => {
      const [s0, s1] = this.pools[key];
      const phi = Math.acos(1 - (2 * (pIdx + 0.5)) / PHYSICAL_SENSORY_KEYS.length);
      const theta = Math.PI * (1 + Math.sqrt(5)) * pIdx;
      const ax = Math.sin(phi) * Math.cos(theta) * 0.85;
      const ay = Math.sin(phi) * Math.sin(theta) * 0.85;
      const az = Math.cos(phi) * 0.85;
      for (let s = s0; s < s1; s++) {
        anchors.set(s, [ax, ay, az]);
      }
    });

    for (let s = 0; s < V5_SENSORY_END; s++) {
      const [ax, ay, az] = anchors.get(s) ?? [0, 0, 0];
      for (let r = V5_SENSORY_END; r < V5_RESERVOIR_END; r++) {
        const dx = this.px[r] - ax;
        const dy = this.py[r] - ay;
        const dz = this.pz[r] - az;
        const d2 = dx * dx + dy * dy + dz * dz;
        const p = Math.exp(-d2 / 0.28) * 0.85 + 0.02;
        if (rng.next() < p) {
          const w = (0.25 + rng.next() * 0.75) * (0.4 + 0.6 * Math.exp(-d2 / 0.35));
          this.inc[r].push({ pre: s, weight: w, eligibility: 0, eligSlow: 0, age: 0 });
        }
      }
    }

    // 3. Reservoir <-> Reservoir (local 3D + long-range small-world recurrent liquid)
    const decayScale = 0.5;
    const longRangeProb = 0.18;
    const K_res = 14;
    for (let j = V5_SENSORY_END; j < V5_RESERVOIR_END; j++) {
      const dists: Array<[number, number]> = [];
      for (let k = V5_SENSORY_END; k < V5_RESERVOIR_END; k++) {
        if (k === j) continue;
        const dx = this.px[j] - this.px[k];
        const dy = this.py[j] - this.py[k];
        const dz = this.pz[j] - this.pz[k];
        dists.push([dx * dx + dy * dy + dz * dz, k]);
      }
      dists.sort((a, b) => a[0] - b[0]);

      let count = 0;
      let idx = 0;
      while (count < K_res && idx < dists.length) {
        const [, pre] = dists[idx];
        const p = rng.next() < longRangeProb ? 1.0 : Math.exp(-dists[idx][0] / decayScale);
        if (rng.next() < p) {
          const mag = 0.2 + Math.abs(rng.gauss()) * 0.45;
          this.inc[j].push({
            pre,
            weight: mag * this.types[pre],
            eligibility: 0,
            eligSlow: 0,
            age: 0,
          });
          count++;
        }
        idx++;
      }
    }

    // 4. Reservoir -> Motor Readout (RANDOM sparse projections, NO sensor-to-motor shortcuts,
    //    NO left/right symmetry copying! Pure liquid-state readout.)
    const motorInDegree = 80;
    for (let m = V5_RESERVOIR_END; m < V5_MOTOR_END; m++) {
      const picked = new Set<number>();
      while (picked.size < motorInDegree) {
        const r = V5_SENSORY_END + Math.floor(rng.next() * RESERVOIR_COUNT);
        if (picked.has(r)) continue;
        picked.add(r);
        const mag = 0.06 + rng.next() * 0.14;
        this.inc[m].push({
          pre: r,
          weight: mag * this.types[r],
          eligibility: 0,
          eligSlow: 0,
          age: 0,
        });
      }
    }

    this.normalizeInitialWeights();
  }

  private normalizeInitialWeights(): void {
    for (let i = V5_SENSORY_END; i < this.N; i++) {
      let sumSens = 0;
      let sumRec = 0;
      for (const syn of this.inc[i]) {
        if (syn.pre < V5_SENSORY_END) sumSens += Math.abs(syn.weight);
        else sumRec += Math.abs(syn.weight);
      }
      if (i < V5_RESERVOIR_END) {
        if (sumSens > 0) {
          const g = 14.0 / sumSens;
          for (const syn of this.inc[i]) {
            if (syn.pre < V5_SENSORY_END) syn.weight *= g;
          }
        }
        if (sumRec > 0) {
          const g = 4.2 / sumRec;
          for (const syn of this.inc[i]) {
            if (syn.pre >= V5_SENSORY_END) syn.weight *= g;
          }
        }
      } else {
        if (sumRec > 0) {
          const g = this.motorWeightBudget / sumRec;
          for (const syn of this.inc[i]) {
            syn.weight *= g;
          }
        }
      }
    }
  }

  /**
   * Closed-loop neuromodulatory signal (no scripted motor bias!).
   */
  applyFeedback(amount: number, triggerEntropyBurst = false, clearEligibility = false): void {
    this.modulator = Math.max(-2.0, Math.min(2.0, this.modulator + amount));

    if (triggerEntropyBurst && amount < 0 && this.fepBurstGain > 0) {
      this.fepNoiseBurst = Math.min(1.5, this.fepNoiseBurst + Math.abs(amount) * 0.9 * this.fepBurstGain);
    }

    const effective = amount - this.modulatorBar * 0.35;
    if (Math.abs(effective) >= 0.005) {
      for (let i = V5_SENSORY_END; i < this.N; i++) {
        const isMotor = i >= V5_RESERVOIR_END;
        if (!isMotor && !this.reservoirPlasticity) continue;
        const lr = isMotor ? this.readoutLearningRate : this.learningRate;
        const synapses = this.inc[i];
        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          if (Math.abs(syn.eligibility) < 1e-4) continue;
          const maxW = isMotor
            ? this.W_max_motor
            : syn.pre < V5_SENSORY_END
              ? this.W_max_sens
              : this.W_max_res;
          const dw = lr * effective * (syn.eligibility + 0.45 * syn.eligSlow);
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(0.001, Math.min(maxW, syn.weight + dw));
          } else {
            syn.weight = Math.min(-0.001, Math.max(-maxW, syn.weight + dw));
          }
          if (clearEligibility) {
            syn.eligibility = 0;
            syn.eligSlow = 0;
          }
        }
      }
    } else if (clearEligibility) {
      for (let i = V5_SENSORY_END; i < this.N; i++) {
        for (const syn of this.inc[i]) {
          syn.eligibility = 0;
          syn.eligSlow = 0;
        }
      }
    }

    this.modulatorBar = this.modulatorBar * 0.88 + amount * 0.12;
  }

  /**
   * Variance-reduced episode-level Exploratory Hebbian readout update
   * (Fiete & Seung 2006 / Legenstein et al. 2010; pure scalar reward, zero shortcuts,
   * zero L/R symmetry copying, strict Dale's law).
   */
  resetEpisodeTrace(): void {
    this.epPreAccum.fill(0);
    this.epTicks = 0;
    this.epTurnSum = 0;
  }

  recordEpisodeTick(motorOut: EmbodiedMotorOutput): void {
    for (let r = V5_SENSORY_END; r < V5_RESERVOIR_END; r++) {
      this.epPreAccum[r] += this.smoothedActivity[r];
    }
    this.epTurnSum += motorOut.turnRight - motorOut.turnLeft;
    this.epTicks++;
  }

  applyEpisodeFeedback(reward: number, lr = 0.08, actionScale = 1.2): void {
    if (this.epTicks === 0) return;

    const rAdv = reward - this.epRewardMean;
    this.epRewardMean = this.epRewardMean * 0.9 + reward * 0.1;

    const action = Math.tanh(this.epTurnSum * actionScale);
    const actAdv = action - this.epTurnMean;
    this.epTurnMean = this.epTurnMean * 0.9 + action * 0.1;

    const invT = 1 / this.epTicks;
    const updatePool = (range: [number, number], poolAdv: number) => {
      for (let m = range[0]; m < range[1]; m++) {
        const synapses = this.inc[m];
        for (let k = 0; k < synapses.length; k++) {
          const syn = synapses[k];
          const preCentered = this.epPreAccum[syn.pre] * invT - this.epPreMean[syn.pre];
          const dw = lr * rAdv * poolAdv * preCentered;
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(0.001, Math.min(this.W_max_motor, syn.weight + dw));
          } else {
            syn.weight = Math.min(-0.001, Math.max(-this.W_max_motor, syn.weight + dw));
          }
        }
      }
    };

    updatePool(this.pools.mTurnRight, actAdv);
    updatePool(this.pools.mTurnLeft, -actAdv);

    for (let r = V5_SENSORY_END; r < V5_RESERVOIR_END; r++) {
      this.epPreMean[r] = this.epPreMean[r] * 0.92 + this.epPreAccum[r] * invT * 0.08;
      this.epPreAccum[r] = 0;
    }
    this.epTicks = 0;
    this.epTurnSum = 0;

    if (reward < 0 && this.fepBurstGain > 0) {
      this.fepNoiseBurst = Math.min(1.5, this.fepNoiseBurst + Math.abs(reward) * 0.6 * this.fepBurstGain);
    }
  }

  injectEntropyBurst(strength: number): void {
    this.fepNoiseBurst = Math.min(1.8, this.fepNoiseBurst + strength * this.fepBurstGain);
  }

  restRecover(energyBoost: number, fatigueClear: number): void {
    for (let i = 0; i < this.N; i++) {
      this.energy[i] = Math.min(1.0, this.energy[i] + energyBoost);
      this.fatigue[i] = Math.max(0.0, this.fatigue[i] - fatigueClear);
    }
  }

  private injectPool(key: keyof ReservoirPoolMap, strength: number): void {
    const [start, end] = this.pools[key];
    for (let i = start; i < end; i++) {
      this.sensorInj[i] = strength;
    }
  }

  private poolMean(key: keyof ReservoirPoolMap): number {
    const [start, end] = this.pools[key];
    let sum = 0;
    for (let i = start; i < end; i++) {
      sum += this.smoothedActivity[i];
    }
    return sum / (end - start);
  }

  /** Legacy adapter wrapper — routes through the same physical interface. */
  step(input: SensoryInput, learningEnabled = true): EmbodiedMotorOutput {
    return this.stepPhysical(adaptLegacySensory(input), learningEnabled);
  }

  /**
   * Primary fixed-tick brain step using object-agnostic physical sensory inputs.
   */
  stepPhysical(input: PhysicalSensoryInput, learningEnabled = true): EmbodiedMotorOutput {
    this.stepCount++;
    this.sensorInj.fill(0);

    const envUnpred = Math.max(0, Math.min(1, input.fepUnpredictability ?? 0));
    const totalNoiseLevel = Math.min(1.5, Math.max(envUnpred * this.fepBurstGain, this.fepNoiseBurst));
    const clarity = Math.max(0.25, 1.0 - totalNoiseLevel * 0.45);

    const sGain = this.sensoryGain * clarity;
    this.injectPool('visualLeft', input.visualLeft * sGain);
    this.injectPool('visualRight', input.visualRight * sGain);
    this.injectPool('visualNear', input.visualNear * sGain);
    this.injectPool('motionLateralLeft', input.motionLateralLeft * sGain);
    this.injectPool('motionLateralRight', input.motionLateralRight * sGain);
    this.injectPool('motionClosing', input.motionClosing * sGain);
    this.injectPool('beaconLeft', input.beaconLeft * sGain);
    this.injectPool('beaconRight', input.beaconRight * sGain);
    this.injectPool('beaconNear', input.beaconNear * sGain);
    this.injectPool('scentLeft', input.scentLeft * 38.0);
    this.injectPool('scentRight', input.scentRight * 38.0);
    this.injectPool('scentIntensity', input.scentIntensity * 34.0);
    this.injectPool('contactFront', input.contactFront * 38.0);
    this.injectPool('contactSide', input.contactSide * 32.0);
    this.injectPool('startle', input.startle * 44.0);
    this.injectPool('pain', input.pain * 44.0);
    this.injectPool('soundChime', input.soundChime * 38.0);
    this.injectPool('thermalLeft', input.thermalLeft * 32.0);
    this.injectPool('thermalRight', input.thermalRight * 32.0);
    this.injectPool('thermalStress', input.thermalStress * 32.0);
    this.injectPool('holding', input.holding * sGain);
    this.injectPool('energy', input.energy * 18.0);
    this.injectPool('fatigue', input.fatigue * 28.0);

    // Natal-phase efference drive (motor babbling); zero in normal play.
    if (input.motorBabble) {
      this.injectPool('mTurnLeft', input.motorBabble.turnLeft * 30);
      this.injectPool('mTurnRight', input.motorBabble.turnRight * 30);
      this.injectPool('mForward', input.motorBabble.forward * 30);
      this.injectPool('mGrab', input.motorBabble.grab * 30);
      this.injectPool('mDrop', input.motorBabble.drop * 30);
    }

    this.modulator *= 0.88;
    this.modulatorBar = this.modulatorBar * 0.985 + this.modulator * 0.015;
    this.fepNoiseBurst *= 0.92;

    // Innate affective valence (amygdala-analog): the brain is BORN knowing
    // pain is bad, food scent is good, looming/new things are suspicious.
    // This only shapes what gets reinforced — the motor policy still learns.
    if (learningEnabled && this.innateValence !== 0) {
      const valence =
        this.innateValence *
        (input.scentIntensity * 0.006 +
          input.soundChime * 0.003 -
          input.pain * 0.06 -
          input.startle * 0.03 -
          input.motionClosing * 0.012 -
          envUnpred * 0.008);
      if (Math.abs(valence) > 0.0008) this.applyFeedback(valence, input.pain > 0.6);
    }

    let activeCount = 0;
    let resActiveCount = 0;
    let totalEnergy = 0;
    let totalFatigue = 0;

    for (let i = 0; i < this.N; i++) {
      const isSensory = i < V5_SENSORY_END;
      const isMotor = i >= V5_RESERVOIR_END;
      this.tracePre[i] *= this.traceDecay;
      this.energy[i] += (1.0 - this.energy[i]) * 0.0014;
      this.fatigue[i] *= 0.995;

      const excitability = this.energy[i] * (1.0 - this.fatigue[i] * 0.25);
      let iSyn = 0;
      const synapses = this.inc[i];
      for (let m = 0; m < synapses.length; m++) {
        const syn = synapses[m];
        const coupling = syn.pre < V5_SENSORY_END ? 26.0 : isMotor ? this.motorCoupling : 18.0;
        iSyn += syn.weight * this.smoothedActivity[syn.pre] * coupling;
        syn.age++;
      }

      const tonic = isSensory ? 2.5 : isMotor ? this.motorTonic : 5.2;
      const baseNoise = isMotor ? this.motorExploreNoise : isSensory ? 1.0 : 2.0;
      const fepNoise = totalNoiseLevel * (isMotor ? 4.2 : 5.5);
      const noise = this.rng.gauss() * (baseNoise + fepNoise);

      const I = (tonic + iSyn + this.sensorInj[i]) * excitability + noise;

      let vi = this.v[i];
      let ui = this.u[i];
      const ai = this.a[i];
      const bi = this.b[i];

      for (let sub = 0; sub < 2; sub++) {
        vi += 0.5 * (0.04 * vi * vi + 5 * vi + 140 - ui + I);
        ui += 0.5 * ai * (bi * vi - ui);
      }
      if (vi > 35) vi = 35;
      if (vi < -90) vi = -90;
      this.v[i] = vi;
      this.u[i] = ui;

      let didSpike = 0;
      if (vi >= 30) {
        didSpike = 1;
        this.v[i] = this.c[i];
        this.u[i] += this.d[i];
        this.energy[i] = Math.max(0.1, this.energy[i] - 0.0012);
        this.fatigue[i] = Math.min(1.0, this.fatigue[i] + 0.01);
        this.tracePre[i] += 1.0;
      }

      this.smoothedActivity[i] = this.smoothedActivity[i] * 0.84 + didSpike * 0.16;
      this.activityBar[i] = this.activityBar[i] * 0.985 + this.smoothedActivity[i] * 0.015;
      this.firingRate[i] = this.firingRate[i] * 0.992 + didSpike * 0.008;

      if (this.smoothedActivity[i] > 0.05) {
        activeCount++;
        if (!isSensory && !isMotor) resActiveCount++;
      }
      totalEnergy += this.energy[i];
      totalFatigue += this.fatigue[i];

      if (learningEnabled && !isSensory && (isMotor || this.reservoirPlasticity)) {
        const postFluct = this.smoothedActivity[i] - this.activityBar[i];
        const decay = isMotor ? this.eligDecayMotor : this.eligDecayRes;

        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          const preAct = this.smoothedActivity[syn.pre];
          const contrib = preAct * postFluct * (isMotor ? 3.5 : 1.4);
          syn.eligibility = syn.eligibility * decay + contrib;
          syn.eligSlow = syn.eligSlow * 0.996 + contrib; // ~330-tick horizon
          if (syn.eligibility > 2.5) syn.eligibility = 2.5;
          if (syn.eligibility < -2.5) syn.eligibility = -2.5;
          if (syn.eligSlow > 2.5) syn.eligSlow = 2.5;
          if (syn.eligSlow < -2.5) syn.eligSlow = -2.5;
        }
      }
    }

    // Independent per-neuron homeostatic scaling (no L/R symmetry copying!)
    if (learningEnabled && this.stepCount % 180 === 0) {
      for (let i = V5_SENSORY_END; i < this.N; i++) {
        const isMotor = i >= V5_RESERVOIR_END;
        const targetRate = isMotor ? 0.08 : 0.055;
        const diff = targetRate - this.firingRate[i];
        const scale = 1.0 + Math.max(-0.05, Math.min(0.05, diff * 1.1));
        let sumW = 0;
        const synapses = this.inc[i];
        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          const maxW = isMotor
            ? this.W_max_motor
            : syn.pre < V5_SENSORY_END
              ? this.W_max_sens
              : this.W_max_res;
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(0.001, Math.min(maxW, syn.weight * scale));
          } else {
            syn.weight = Math.min(-0.001, Math.max(-maxW, syn.weight * scale));
          }
          sumW += Math.abs(syn.weight);
        }
        const cap = isMotor ? 18.0 : 26.0;
        if (sumW > cap) {
          const g = cap / sumW;
          for (let m = 0; m < synapses.length; m++) {
            synapses[m].weight *= g;
          }
        }
      }
    }

    return {
      turnLeft: this.poolMean('mTurnLeft'),
      turnRight: this.poolMean('mTurnRight'),
      forward: this.poolMean('mForward'),
      grab: this.poolMean('mGrab'),
      drop: this.poolMean('mDrop'),
      meanEnergy: totalEnergy / this.N,
      meanFatigue: totalFatigue / this.N,
      activeFraction: activeCount / this.N,
      reservoirActiveFraction: resActiveCount / RESERVOIR_COUNT,
      modulator: this.modulator,
      fepNoiseLevel: totalNoiseLevel,
    };
  }

  /**
   * Open-loop diagnostic: freezes learning & snapshots exact state (including PRNG!),
   * clamps left vs right visual inputs, and measures genuine steering selectivity.
   */
  benchDiode(ticksPerProbe = 240): ReservoirBenchDiode {
    const empty: PhysicalSensoryInput = {
      visualLeft: 0,
      visualRight: 0,
      visualNear: 0,
      motionLateralLeft: 0,
      motionLateralRight: 0,
      motionClosing: 0,
      beaconLeft: 0,
      beaconRight: 0,
      beaconNear: 0,
      scentLeft: 0,
      scentRight: 0,
      scentIntensity: 0,
      contactFront: 0,
      contactSide: 0,
      startle: 0,
      pain: 0,
      soundChime: 0,
      thermalLeft: 0,
      thermalRight: 0,
      thermalStress: 0,
      holding: 0,
      energy: 1,
      fatigue: 0,
      fepUnpredictability: 0,
    };

    const saved = this.serialize();

    const resetTransient = () => {
      for (let i = 0; i < this.N; i++) {
        this.v[i] = this.c[i];
        this.u[i] = this.b[i] * this.v[i];
        this.energy[i] = 1.0;
        this.fatigue[i] = 0.0;
        this.smoothedActivity[i] = 0;
        this.tracePre[i] = 0;
      }
      this.modulator = 0;
      this.fepNoiseBurst = 0;
    };

    const probe = (inp: PhysicalSensoryInput) => {
      resetTransient();
      let sumL = 0,
        sumR = 0,
        sumG = 0,
        sumD = 0;
      for (let t = 0; t < ticksPerProbe; t++) {
        const out = this.stepPhysical(inp, false);
        if (t >= 40) {
          sumL += out.turnLeft;
          sumR += out.turnRight;
          sumG += out.grab;
          sumD += out.drop;
        }
      }
      const denom = ticksPerProbe - 40;
      const mL = sumL / denom;
      const mR = sumR / denom;
      return {
        turnIndex: (mR - mL) / Math.max(0.01, mR + mL),
        mL,
        mR,
        grab: sumG / denom,
        drop: sumD / denom,
      };
    };

    const sym = probe({ ...empty, visualLeft: 0.5, visualRight: 0.5 });
    const rightFav = probe({ ...empty, visualLeft: 0.0, visualRight: 1.0 });
    const leftFav = probe({ ...empty, visualLeft: 1.0, visualRight: 0.0 });
    const nearG = probe({ ...empty, visualNear: 1.0 });
    const farG = probe({ ...empty, visualNear: 0.0 });
    const nearD = probe({ ...empty, holding: 1.0, beaconNear: 1.0 });
    const farD = probe({ ...empty, holding: 1.0, beaconNear: 0.0 });

    // Restore exact pre-probe snapshot (incl. PRNG state!)
    this.restoreFromSerialized(saved);

    return {
      bias: Number(sym.turnIndex.toFixed(4)),
      slope: Number(((rightFav.turnIndex - leftFav.turnIndex) / 2).toFixed(4)),
      grabResponse: Number(((nearG.grab - farG.grab) / Math.max(0.01, nearG.grab + farG.grab)).toFixed(4)),
      dropResponse: Number(((nearD.drop - farD.drop) / Math.max(0.01, nearD.drop + farD.drop)).toFixed(4)),
      leftTurnMean: Number(sym.mL.toFixed(4)),
      rightTurnMean: Number(sym.mR.toFixed(4)),
    };
  }

  /**
   * Pre-behavioral development (retinal-wave / motor-babbling analog).
   *
   * Runs T ticks where a salient stimulus drifts slowly across the visual
   * field while motor pools twitch randomly. A weak proto-orienting prior
   * (superior-colliculus analog — real animals are born orienting TOWARD
   * salience) biases babble toward the stimulus side, so reward-free
   * correlational plasticity pre-wires a rough sensor→motor map.
   *
   * Judgment call, stated plainly: the babble/stimulus correlation is a
   * developmental prior, not a designer wiring diagram — STDP chooses which
   * synapses grow, and experience can override the result. Deterministic
   * per seed: different seeds get different babble streams = congenital
   * individuality (visible as benchDiode BIAS at birth).
   */
  natalDevelopment(ticks = 2400): void {
    let drift = this.rng.next() * Math.PI * 2;
    for (let t = 0; t < ticks; t++) {
      drift += (this.rng.next() - 0.5) * 0.09;
      const stim = Math.sin(drift); // -1 (left) .. +1 (right)

      // Motor babble: sparse random twitches, biased toward the stimulus side
      // (proto-orienting prior). Same-side pairing teaches approach-signed
      // sensorimotor structure, not the optomotor (stabilizing) reflex.
      const pL = 0.05 + Math.max(0, -stim) * 0.06;
      const pR = 0.05 + Math.max(0, stim) * 0.06;
      const bL = this.rng.next() < pL ? 0.3 + this.rng.next() * 0.7 : 0;
      const bR = this.rng.next() < pR ? 0.3 + this.rng.next() * 0.7 : 0;
      const bF = this.rng.next() < 0.08 ? 0.3 + this.rng.next() * 0.7 : 0;
      const bG = this.rng.next() < 0.03 ? 0.3 + this.rng.next() * 0.7 : 0;
      const bD = this.rng.next() < 0.03 ? 0.3 + this.rng.next() * 0.7 : 0;

      const input: PhysicalSensoryInput = {
        ...createEmptyPhysicalInput(),
        visualLeft: Math.max(0, -stim) * 0.8,
        visualRight: Math.max(0, stim) * 0.8,
        visualNear: bF * 0.4, // forward twitch makes the world loom slightly
        holding: bG * 0.6,
        beaconNear: bD * 0.5,
        motorBabble: { turnLeft: bL, turnRight: bR, forward: bF, grab: bG, drop: bD },
      };
      this.stepPhysical(input, true);
      // Development is permissive: a tiny positive signal consolidates
      // whatever correlations the babble+stimulus produced.
      this.applyFeedback(0.03);
    }
  }

  checkDaleViolations(): number {
    let v = 0;
    for (let i = 0; i < this.N; i++) {
      for (const syn of this.inc[i]) {
        if (this.types[syn.pre] > 0 && syn.weight < 0) v++;
        if (this.types[syn.pre] < 0 && syn.weight > 0) v++;
        if (Number.isNaN(syn.weight)) v++;
      }
    }
    return v;
  }

  /**
   * Exports separated genome, learned, physiology, and PRNG state
   * for bit-exact replays, cloning, branching experiments, and inheritance.
   */
  serialize(): SerializedReservoirBrain {
    return {
      version: 5,
      stepCount: this.stepCount,
      rngState: this.rng.getState(),
      genome: {
        N: this.N,
        learningRule: this.learningRule,
        inhibitoryRatio: this.inhibitoryRatio,
        learningRate: this.learningRate,
        readoutLearningRate: this.readoutLearningRate,
        reservoirPlasticity: this.reservoirPlasticity,
        fepBurstGain: this.fepBurstGain,
        motorExploreNoise: this.motorExploreNoise,
        motorTonic: this.motorTonic,
        motorCoupling: this.motorCoupling,
        motorWeightBudget: this.motorWeightBudget,
        sensoryGain: this.sensoryGain,
        innateValence: this.innateValence,
        px: Array.from(this.px),
        py: Array.from(this.py),
        pz: Array.from(this.pz),
        types: Array.from(this.types),
        subtypes: Array.from(this.subtypes),
        a: Array.from(this.a),
        b: Array.from(this.b),
        c: Array.from(this.c),
        d: Array.from(this.d),
        preIndices: this.inc.map((list) => list.map((s) => s.pre)),
      },
      learned: {
        weights: this.inc.map((list) => list.map((s) => s.weight)),
        eligibility: this.inc.map((list) => list.map((s) => s.eligibility)),
        eligSlow: this.inc.map((list) => list.map((s) => s.eligSlow)),
        age: this.inc.map((list) => list.map((s) => s.age)),
        modulatorBar: this.modulatorBar,
        epPreMean: Array.from(this.epPreMean),
        epTurnMean: this.epTurnMean,
        epRewardMean: this.epRewardMean,
      },
      physiology: {
        v: Array.from(this.v),
        u: Array.from(this.u),
        energy: Array.from(this.energy),
        fatigue: Array.from(this.fatigue),
        smoothedActivity: Array.from(this.smoothedActivity),
        activityBar: Array.from(this.activityBar),
        firingRate: Array.from(this.firingRate),
        tracePre: Array.from(this.tracePre),
        modulator: this.modulator,
        fepNoiseBurst: this.fepNoiseBurst,
        epPreAccum: Array.from(this.epPreAccum),
        epTicks: this.epTicks,
        epTurnSum: this.epTurnSum,
      },
    };
  }

  private restoreFromSerialized(data: SerializedReservoirBrain): void {
    this.stepCount = data.stepCount;
    this.rng.setState(data.rngState);

    this.px = Float32Array.from(data.genome.px);
    this.py = Float32Array.from(data.genome.py);
    this.pz = Float32Array.from(data.genome.pz);
    this.types = Int8Array.from(data.genome.types);
    this.subtypes = Int8Array.from(data.genome.subtypes);
    this.a = Float32Array.from(data.genome.a);
    this.b = Float32Array.from(data.genome.b);
    this.c = Float32Array.from(data.genome.c);
    this.d = Float32Array.from(data.genome.d);

    this.inc = data.genome.preIndices.map((preList, i) =>
      preList.map((pre, k) => ({
        pre,
        weight: data.learned.weights[i][k],
        eligibility: data.learned.eligibility[i][k],
        eligSlow: data.learned.eligSlow?.[i]?.[k] ?? 0,
        age: data.learned.age[i][k],
      }))
    );

    this.modulatorBar = data.learned.modulatorBar;
    this.epPreMean = Float64Array.from(data.learned.epPreMean);
    this.epTurnMean = data.learned.epTurnMean;
    this.epRewardMean = data.learned.epRewardMean;

    this.v = Float32Array.from(data.physiology.v);
    this.u = Float32Array.from(data.physiology.u);
    this.energy = Float32Array.from(data.physiology.energy);
    this.fatigue = Float32Array.from(data.physiology.fatigue);
    this.smoothedActivity = Float32Array.from(data.physiology.smoothedActivity);
    this.activityBar = Float32Array.from(data.physiology.activityBar);
    this.firingRate = Float32Array.from(data.physiology.firingRate);
    this.tracePre = Float32Array.from(data.physiology.tracePre);
    this.modulator = data.physiology.modulator;
    this.fepNoiseBurst = data.physiology.fepNoiseBurst;
    this.epPreAccum = Float64Array.from(data.physiology.epPreAccum);
    this.epTicks = data.physiology.epTicks;
    this.epTurnSum = data.physiology.epTurnSum;
  }

  static deserialize(data: SerializedReservoirBrain): ReservoirBrain {
    const brain = new ReservoirBrain(
      {
        seed: data.rngState,
        learningRule: data.genome.learningRule,
        inhibitoryRatio: data.genome.inhibitoryRatio,
        learningRate: data.genome.learningRate,
        readoutLearningRate: data.genome.readoutLearningRate,
        reservoirPlasticity: data.genome.reservoirPlasticity,
        fepBurstGain: data.genome.fepBurstGain,
        motorExploreNoise: data.genome.motorExploreNoise,
        motorTonic: data.genome.motorTonic,
        motorCoupling: data.genome.motorCoupling,
        motorWeightBudget: data.genome.motorWeightBudget,
        sensoryGain: data.genome.sensoryGain,
        innateValence: data.genome.innateValence,
      },
      true
    );
    brain.restoreFromSerialized(data);
    return brain;
  }

  /** Creates an exact independent clone for branching experiments. */
  clone(): ReservoirBrain {
    return ReservoirBrain.deserialize(this.serialize());
  }
}
