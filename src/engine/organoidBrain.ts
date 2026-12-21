/**
 * DigitalOrganoid Spiking Neural Network Engine
 * Grounded in the validated effective mechanisms from DigitalOrganoid's RESULTS.md & HANDOFF.md:
 * - FEP Predictability (`fep_elig`): noise burst on frustration + Hebbian eligibility
 * - Exploratory Hebbian (`eh_elig`): (R - R_bar) * pre * (post - post_bar) symmetry-breaking
 * - Prior + FEP (`prior_fep`): directional stability + FEP exploration
 *
 * Paired with per-individual SkillSkeleton parameters for `mTowardsTarget`,
 * `mEngageTarget`, and `mResponseSpeed` so each companion evolves its own style.
 */

import {
  SkillSkeletonDriver,
  type SkillSkeleton,
} from './skillSkeleton';

export const SUBTYPE_RS = 0;
export const SUBTYPE_IB = 1;
export const SUBTYPE_FS = 2;
export const SUBTYPE_LTS = 3;

export type CreatureTypeId = 'bug' | 'fairy' | 'squid';
export type LearningRuleId = 'fep_elig' | 'eh_elig' | 'prior_fep';

export const SENSORY_END = 84;
export const MOTOR_END = 160;

export interface Synapse {
  pre: number;
  weight: number;
  eligibility: number;
  activity: number;
  age: number;
  isReflex: boolean;
}

export interface PoolRanges {
  sBallLeft: [number, number];
  sBallRight: [number, number];
  sBallNear: [number, number];
  sHolding: [number, number];
  sFeetLeft: [number, number];
  sFeetRight: [number, number];
  sFeetNear: [number, number];
  sWall: [number, number];
  sThermalLeft: [number, number];
  sThermalRight: [number, number];
  sThermalStress: [number, number];
  sPropNear: [number, number];
  sTreatLeft: [number, number];
  sTreatRight: [number, number];
  mTurnLeft: [number, number];
  mTurnRight: [number, number];
  mForward: [number, number];
  mTowardsTarget: [number, number];
  mEngageTarget: [number, number];
  mResponseSpeed: [number, number];
  mGrab: [number, number];
  mDrop: [number, number];
  mRest: [number, number];
  mDance: [number, number];
  mWobble: [number, number];
  mHide: [number, number];
}

export interface GeneticTraits {
  creatureType: CreatureTypeId;
  learningRule: LearningRuleId;
  inhibitoryRatio: number;
  metabolicRecovery: number;
  stdpRate: number;
  excitability: number;
  curiosity: number;
  preferredTemp: number;
  playfulness: number;
  hueVariant: number;
}

export interface SensoryInput {
  briar?: { left: number; right: number };
  ballLeft: number;
  ballRight: number;
  ballNear: number;
  holding: number;
  feetLeft: number;
  feetRight: number;
  feetNear: number;
  wall: number;
  thermalLeft: number;
  thermalRight: number;
  thermalStress: number;
  propNear: number;
  treatLeft?: number;
  treatRight?: number;
  fepUnpredictability?: number;
}

export interface MotorOutput {
  turnLeft: number;
  turnRight: number;
  forward: number;
  towardsTarget: number;
  engageTarget: number;
  responseSpeed: number;
  grab: number;
  drop: number;
  rest: number;
  dance: number;
  wobble: number;
  hide: number;
  meanEnergy: number;
  meanFatigue: number;
  activeFraction: number;
  dopamineLevel: number;
  calmLevel: number;
}

export interface BenchDiodeResult {
  bias: number;
  slope: number;
  grabResponse: number;
  dropResponse: number;
  towardsTargetResponse: number;
  engageResponse: number;
}

export interface BrainProfile {
  ballTrackingStrength: number;
  feetTrackingStrength: number;
  towardsTargetStrength: number;
  engageTargetStrength: number;
  responseSpeedStrength: number;
  clusterTightness: number;
  temperament: 'eager' | 'steady' | 'playful' | 'cautious';
}

export interface SerializedBrain {
  briarAversion?: { left: number; right: number };
  version: number;
  N: number;
  stepCount: number;
  traits: GeneticTraits;
  skillSkeleton?: SkillSkeleton;
  px: number[];
  py: number[];
  pz: number[];
  types: number[];
  subtypes: number[];
  a: number[];
  b: number[];
  c: number[];
  d: number[];
  energy: number[];
  fatigue: number[];
  inc: Array<Array<[number, number, boolean, number]>>;
}

export const DEFAULT_POOLS: PoolRanges = {
  sBallLeft: [0, 6],
  sBallRight: [6, 12],
  sBallNear: [12, 18],
  sHolding: [18, 24],
  sFeetLeft: [24, 30],
  sFeetRight: [30, 36],
  sFeetNear: [36, 42],
  sWall: [42, 48],
  sThermalLeft: [48, 54],
  sThermalRight: [54, 60],
  sThermalStress: [60, 66],
  sPropNear: [66, 72],
  sTreatLeft: [72, 78],
  sTreatRight: [78, 84],
  mTurnLeft: [84, 92],
  mTurnRight: [92, 100],
  mForward: [100, 106],
  mTowardsTarget: [106, 112],
  mEngageTarget: [112, 118],
  mResponseSpeed: [118, 124],
  mGrab: [124, 130],
  mDrop: [130, 136],
  mRest: [136, 142],
  mDance: [142, 148],
  mWobble: [148, 154],
  mHide: [154, 160],
};

export interface CreatureTypePreset {
  id: CreatureTypeId;
  label: string;
  species: string;
  tagline: string;
  learningRule: LearningRuleId;
  defaultTraits: Partial<GeneticTraits>;
}

export const CREATURE_TYPE_PRESETS: Record<CreatureTypeId, CreatureTypePreset> = {
  bug: {
    id: 'bug',
    label: 'Tuffet',
    species: 'Moss-Shell Beetle',
    tagline: 'Thoughtful planner · tests new angles when puzzled, then locks in calm routines',
    learningRule: 'fep_elig',
    defaultTraits: {
      creatureType: 'bug',
      learningRule: 'fep_elig',
      inhibitoryRatio: 0.2,
      metabolicRecovery: 1.08,
      stdpRate: 0.014,
      excitability: 1.02,
      curiosity: 0.65,
      preferredTemp: 0.48,
      playfulness: 0.56,
    },
  },
  fairy: {
    id: 'fairy',
    label: 'Pipwisp',
    species: 'Star-Cap Sprite',
    tagline: 'Spirited improviser · learns from playful surprises and keeps bouncy rhythms',
    learningRule: 'eh_elig',
    defaultTraits: {
      creatureType: 'fairy',
      learningRule: 'eh_elig',
      inhibitoryRatio: 0.22,
      metabolicRecovery: 1.06,
      stdpRate: 0.0165,
      excitability: 1.03,
      curiosity: 0.72,
      preferredTemp: 0.64,
      playfulness: 0.78,
    },
  },
  squid: {
    id: 'squid',
    label: 'Inkip',
    species: 'Tide-Puff Squid',
    tagline: 'Rhythmic dasher · moves in lively surge-and-glide bursts and loves cool shade',
    learningRule: 'prior_fep',
    defaultTraits: {
      creatureType: 'squid',
      learningRule: 'prior_fep',
      inhibitoryRatio: 0.19,
      metabolicRecovery: 1.0,
      stdpRate: 0.014,
      excitability: 1.03,
      curiosity: 0.56,
      preferredTemp: 0.34,
      playfulness: 0.66,
    },
  },
};

export function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export class OrganoidBrain {
  // Two learned sensory gains, separate from fetch reward and the inherited wiring.
  private readonly briarAversion = { left: 0, right: 0 };

  associateBriar(cue: { left: number; right: number }, strength: number): void {
    const rate = Math.min(1, strength * this.skillDriver.skeleton.learningBias);
    for (const side of ['left', 'right'] as const) {
      this.briarAversion[side] += rate * cue[side] * (1 - this.briarAversion[side]);
    }
  }

  readonly N: number;
  readonly K = 10;
  readonly pools: PoolRanges = DEFAULT_POOLS;
  traits: GeneticTraits;
  stepCount = 0;

  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  types: Int8Array;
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
  tracePost: Float32Array;
  smoothedActivity: Float32Array;
  activityBar: Float32Array;
  firingRate: Float32Array;
  sensorInj: Float32Array;
  motorBias: Float32Array;

  inc: Synapse[][] = [];
  private out: Array<Array<{ post: number; syn: Synapse }>> = [];
  private outDirty = true;

  dopamine = 0;
  dopaBar = 0;
  calmScalar = 0;
  skillDriver: SkillSkeletonDriver;
  private rng: () => number;

  private readonly traceDecay = 0.94;
  private readonly eligibilityDecay = 0.985;
  private readonly W_max = 1.65;

  constructor(
    N = 240,
    traits?: Partial<GeneticTraits>,
    seed = Date.now(),
    skillSkeleton?: SkillSkeleton
  ) {
    this.N = N;
    this.rng = createRng(seed);
    this.skillDriver = new SkillSkeletonDriver(skillSkeleton, seed);

    const cType: CreatureTypeId = traits?.creatureType ?? 'bug';
    const preset = CREATURE_TYPE_PRESETS[cType].defaultTraits;
    const baseStdp = traits?.stdpRate ?? preset.stdpRate ?? 0.014;
    // Slight individual learning-rate variance tied to the creature's own skill skeleton
    const stdpWithIndividuality =
      traits?.stdpRate !== undefined
        ? baseStdp
        : baseStdp * this.skillDriver.skeleton.learningBias;

    this.traits = {
      creatureType: cType,
      learningRule: traits?.learningRule ?? preset.learningRule ?? 'fep_elig',
      inhibitoryRatio: traits?.inhibitoryRatio ?? preset.inhibitoryRatio ?? 0.2,
      metabolicRecovery: traits?.metabolicRecovery ?? preset.metabolicRecovery ?? 1.0,
      stdpRate: stdpWithIndividuality,
      excitability: traits?.excitability ?? preset.excitability ?? 1.03,
      curiosity: traits?.curiosity ?? preset.curiosity ?? 0.6,
      preferredTemp: traits?.preferredTemp ?? preset.preferredTemp ?? (0.35 + this.rng() * 0.3),
      playfulness: traits?.playfulness ?? preset.playfulness ?? 0.6,
      hueVariant: traits?.hueVariant ?? 0,
    };

    this.px = new Float32Array(N);
    this.py = new Float32Array(N);
    this.pz = new Float32Array(N);
    this.types = new Int8Array(N);
    this.subtypes = new Int8Array(N);

    this.a = new Float32Array(N);
    this.b = new Float32Array(N);
    this.c = new Float32Array(N);
    this.d = new Float32Array(N);

    this.v = new Float32Array(N);
    this.u = new Float32Array(N);
    this.energy = new Float32Array(N);
    this.fatigue = new Float32Array(N);

    this.tracePre = new Float32Array(N);
    this.tracePost = new Float32Array(N);
    this.smoothedActivity = new Float32Array(N);
    this.activityBar = new Float32Array(N);
    this.firingRate = new Float32Array(N);
    this.sensorInj = new Float32Array(N);
    this.motorBias = new Float32Array(N);

    this.build();
  }

  private build(): void {
    const { N, rng } = this;
    for (let i = 0; i < N; i++) {
      let x = 0,
        y = 0,
        z = 0,
        d2 = 2;
      while (d2 > 1) {
        x = rng() * 2 - 1;
        y = rng() * 2 - 1;
        z = rng() * 2 - 1;
        d2 = x * x + y * y + z * z;
      }
      this.px[i] = x;
      this.py[i] = y;
      this.pz[i] = z;
      this.types[i] = rng() < this.traits.inhibitoryRatio ? -1 : 1;
      this.energy[i] = 1.0;
      this.fatigue[i] = 0.0;
      this.firingRate[i] = 0.02;
    }

    for (const key of Object.keys(this.pools) as Array<keyof PoolRanges>) {
      const [start, end] = this.pools[key];
      for (let i = start; i < end; i++) {
        this.types[i] = 1;
      }
    }

    for (let i = 0; i < N; i++) {
      let baseA: number, baseB: number, baseC: number, baseD: number;
      if (this.types[i] > 0) {
        // Keep L/R turn motor pools uniform Regular Spiking so random IB bursters
        // never create built-in L/R steering bias; preserve RS + IB diversity
        // across action/intent pools and interneurons.
        if ((i >= this.pools.mTurnLeft[0] && i < this.pools.mTurnRight[1]) || rng() < 0.85) {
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
        if (rng() < 0.8) {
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
      const jitter = () => rng() * 2 - 1;
      this.a[i] = baseA * (1 + jitter() * 0.08);
      this.b[i] = baseB * (1 + jitter() * 0.08);
      this.c[i] = baseC + jitter() * 2.0;
      this.d[i] = baseD * (1 + jitter() * 0.08);
      this.v[i] = this.c[i];
      this.u[i] = this.b[i] * this.v[i];
    }

    this.inc = Array.from({ length: N }, () => []);
    const decayScale = 0.45;
    const longRangeProb = 0.16;

    for (let j = SENSORY_END; j < N; j++) {
      const dists: Array<[number, number]> = [];
      for (let k = 0; k < N; k++) {
        if (k === j) continue;
        // Dedicated sensory-to-motor pathways are wired cleanly by linkPool below;
        // keep sensory pools isolated from runaway reservoir feedback so sensory contrast stays sharp.
        if (k < SENSORY_END) continue;
        const dx = this.px[j] - this.px[k];
        const dy = this.py[j] - this.py[k];
        const dz = this.pz[j] - this.pz[k];
        dists.push([dx * dx + dy * dy + dz * dz, k]);
      }
      dists.sort((a, b) => a[0] - b[0]);

      let count = 0;
      let idx = 0;
      while (count < this.K && idx < dists.length) {
        const [dist2, pre] = dists[idx];
        let p = Math.exp(-dist2 / decayScale);
        if (rng() < longRangeProb) p = 1.0;
        if (rng() < p) {
          const w = (0.25 + Math.abs(gauss(rng)) * 0.65) * this.types[pre];
          this.inc[j].push({
            pre,
            weight: w,
            eligibility: 0,
            activity: 0.4,
            age: 0,
            isReflex: false,
          });
          count++;
        }
        idx++;
      }
    }

    this.normalizeWeights();

    const linkPool = (
      sp: keyof PoolRanges,
      mp: keyof PoolRanges,
      wt: number,
      isReflex: boolean,
      stride = 1
    ) => {
      const [s0, s1] = this.pools[sp];
      const [m0, m1] = this.pools[mp];
      for (let t = m0; t < m1; t++) {
        for (let s = s0; s < s1; s += stride) {
          this.inc[t].push({
            pre: s,
            weight: wt,
            eligibility: 0,
            activity: 0.6,
            age: 200,
            isReflex,
          });
        }
      }
    };

    // Species-fair baseline priors: no species starts with an unfair fetch advantage.
    // Individual differences come from each creature's SkillSkeleton & learning rule.
    const steerPrior = 0.36;
    const feetPrior = 0.28;
    const targetPrior = 0.28;
    const speedPrior = 0.20;

    // 1. Directional steering & olfactory treat/curiosity steering
    linkPool('sBallLeft', 'mTurnLeft', steerPrior, false, 1);
    linkPool('sBallRight', 'mTurnRight', steerPrior, false, 1);
    linkPool('sFeetLeft', 'mTurnLeft', feetPrior, false, 1);
    linkPool('sFeetRight', 'mTurnRight', feetPrior, false, 1);
    linkPool('sTreatLeft', 'mTurnLeft', 0.30, false, 1);
    linkPool('sTreatRight', 'mTurnRight', 0.30, false, 1);

    // 2. Direct behavioral action pools: mTowardsTarget, mEngageTarget, mResponseSpeed
    linkPool('sBallLeft', 'mTowardsTarget', targetPrior * 0.85, false, 1);
    linkPool('sBallRight', 'mTowardsTarget', targetPrior * 0.85, false, 1);
    linkPool('sBallNear', 'mTowardsTarget', targetPrior * 1.35, false, 1);
    linkPool('sHolding', 'mTowardsTarget', targetPrior * 1.0, false, 1);
    linkPool('sFeetLeft', 'mTowardsTarget', targetPrior * 0.85, false, 1);
    linkPool('sFeetRight', 'mTowardsTarget', targetPrior * 0.85, false, 1);
    linkPool('sTreatLeft', 'mTowardsTarget', 0.24, false, 1);
    linkPool('sTreatRight', 'mTowardsTarget', 0.24, false, 1);

    linkPool('sBallNear', 'mEngageTarget', 0.28, false, 1);
    linkPool('sBallNear', 'mGrab', 0.18, false, 1);
    linkPool('sFeetNear', 'mDrop', 0.24, false, 1);

    linkPool('sBallNear', 'mResponseSpeed', speedPrior, false, 1);
    linkPool('sBallLeft', 'mResponseSpeed', speedPrior * 0.65, false, 1);
    linkPool('sBallRight', 'mResponseSpeed', speedPrior * 0.65, false, 1);
    linkPool('sHolding', 'mResponseSpeed', speedPrior * 0.9, false, 1);
    linkPool('sFeetLeft', 'mResponseSpeed', speedPrior * 0.65, false, 1);
    linkPool('sFeetRight', 'mResponseSpeed', speedPrior * 0.65, false, 1);
    linkPool('sBallNear', 'mForward', 0.2, false, 1);
    linkPool('sHolding', 'mForward', 0.2, false, 1);

    // 3. Innate biological reflexes (boundary turn, thermoregulation, yard curiosity)
    linkPool('sWall', 'mTurnLeft', 0.2, true, 2);
    linkPool('sWall', 'mTurnRight', 0.2, true, 2);
    linkPool('sThermalLeft', 'mTurnLeft', 0.26, true, 2);
    linkPool('sThermalRight', 'mTurnRight', 0.26, true, 2);
    linkPool('sThermalStress', 'mTowardsTarget', 0.16, true, 2);
    linkPool('sThermalStress', 'mRest', 0.18, true, 2);
    linkPool('sPropNear', 'mWobble', 0.34, true, 2);
    linkPool('sPropNear', 'mHide', 0.22, false, 2);

    this.outDirty = true;
  }

  private normalizeWeights(): void {
    for (let i = 0; i < this.N; i++) {
      let sum = 0;
      for (const syn of this.inc[i]) {
        if (!syn.isReflex) sum += Math.abs(syn.weight);
      }
      if (sum > 0) {
        const isMotor = i >= SENSORY_END && i < MOTOR_END;
        const targetSum = isMotor ? 0.75 : 1.5;
        const g = targetSum / sum;
        for (const syn of this.inc[i]) {
          if (!syn.isReflex) syn.weight *= g;
        }
      }
    }
  }

  private rebuildOutgoing(): void {
    this.out = Array.from({ length: this.N }, () => []);
    for (let i = 0; i < this.N; i++) {
      for (const syn of this.inc[i]) {
        if (!syn.isReflex) {
          this.out[syn.pre].push({ post: i, syn });
        }
      }
    }
    this.outDirty = false;
  }

  applyReward(amount: number): void {
    this.skillDriver.applyFeedback(amount);

    if (amount > 0) {
      this.dopamine = Math.min(2.5, this.dopamine + amount);
    } else if (amount < 0) {
      this.calmScalar = Math.min(1.6, this.calmScalar + Math.abs(amount));
      // Discourage: gently depress recently-active eligible synapses (keeping Dale's law intact)
      const lrNeg = this.traits.stdpRate * 2.2;
      const mag = Math.abs(amount);
      for (let i = 0; i < this.N; i++) {
        const isTurnMotor = i >= this.pools.mTurnLeft[0] && i < this.pools.mTurnRight[1];
        const synapses = this.inc[i];
        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          if (syn.isReflex || syn.eligibility < 0.04) continue;
          const isSensorimotor = syn.pre < SENSORY_END && i >= SENSORY_END && i < MOTOR_END;
          if (!isSensorimotor && isTurnMotor) continue;
          const minW = isSensorimotor ? 0.14 : 0.001;
          const delta = lrNeg * mag * syn.eligibility * (isSensorimotor ? 0.55 : 1.0);
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(minW, syn.weight - delta);
          } else {
            syn.weight = Math.min(-0.001, syn.weight + delta);
          }
        }
      }
      this.symmetrizeDirectionalPools();
      return;
    } else {
      return;
    }

    const lr = this.traits.stdpRate * 3.5;

    if (this.traits.learningRule === 'eh_elig') {
      // Exploratory Hebbian: Δw = η * (R - R_bar) * elig * (a_post - a_bar_post)
      const rSurprise = Math.max(0.68 * amount, amount - this.dopaBar * 0.16);
      for (let i = 0; i < this.N; i++) {
        const postFluct = this.smoothedActivity[i] - this.activityBar[i];
        const flucFactor = 0.88 + Math.max(-0.25, Math.min(1.15, postFluct * 5.0));
        const isTurnMotor = i >= this.pools.mTurnLeft[0] && i < this.pools.mTurnRight[1];
        const synapses = this.inc[i];
        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          if (syn.isReflex || syn.eligibility < 0.005) continue;
          const isSensorimotor = syn.pre < SENSORY_END && i >= SENSORY_END && i < MOTOR_END;
          if (!isSensorimotor && isTurnMotor) continue;
          const pathGain = isSensorimotor ? 3.2 : 1.0;
          const maxW = isSensorimotor ? (isTurnMotor ? 0.85 : 0.95) : this.W_max;
          const localEnergy = Math.min(this.energy[syn.pre], this.energy[i]);
          const delta =
            lr * pathGain * rSurprise * syn.eligibility * flucFactor * (0.4 + 0.6 * localEnergy);
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(0.001, Math.min(maxW, syn.weight + delta));
          } else {
            syn.weight = Math.min(-0.001, Math.max(-maxW, syn.weight - delta));
          }
        }
      }
      this.symmetrizeDirectionalPools();
      return;
    }

    // FEP + Event-gated Eligibility (`fep_elig` and `prior_fep`)
    for (let i = 0; i < this.N; i++) {
      const isTurnMotor = i >= this.pools.mTurnLeft[0] && i < this.pools.mTurnRight[1];
      const synapses = this.inc[i];
      for (let m = 0; m < synapses.length; m++) {
        const syn = synapses[m];
        if (syn.isReflex || syn.eligibility < 0.005) continue;
        const isSensorimotor = syn.pre < SENSORY_END && i >= SENSORY_END && i < MOTOR_END;
        if (!isSensorimotor && isTurnMotor) continue;
        const pathGain = isSensorimotor ? 3.2 : 1.0;
        const maxW = isSensorimotor ? (isTurnMotor ? 0.85 : 0.95) : this.W_max;
        const localEnergy = Math.min(this.energy[syn.pre], this.energy[i]);
        const delta = lr * pathGain * amount * syn.eligibility * (0.4 + 0.6 * localEnergy);
        if (this.types[syn.pre] > 0) {
          syn.weight = Math.max(0.001, Math.min(maxW, syn.weight + delta));
        } else {
          syn.weight = Math.min(-0.001, Math.max(-maxW, syn.weight - delta));
        }
      }
    }

    this.symmetrizeDirectionalPools();
  }

  private symmetrizeDirectionalPools(): void {
    const syncPair = (
      sL: keyof PoolRanges,
      mL: keyof PoolRanges,
      sR: keyof PoolRanges,
      mR: keyof PoolRanges
    ) => {
      const [sL0, sL1] = this.pools[sL];
      const [sR0, sR1] = this.pools[sR];
      const [mL0, mL1] = this.pools[mL];
      const [mR0, mR1] = this.pools[mR];

      let sumL = 0;
      let cntL = 0;
      for (let t = mL0; t < mL1; t++) {
        for (const syn of this.inc[t]) {
          if (syn.pre >= sL0 && syn.pre < sL1) {
            sumL += syn.weight;
            cntL++;
          }
        }
      }
      let sumR = 0;
      let cntR = 0;
      for (let t = mR0; t < mR1; t++) {
        for (const syn of this.inc[t]) {
          if (syn.pre >= sR0 && syn.pre < sR1) {
            sumR += syn.weight;
            cntR++;
          }
        }
      }
      if (cntL === 0 || cntR === 0) return;
      const meanL = sumL / cntL;
      const meanR = sumR / cntR;
      const target = Math.max(meanL, meanR) * 0.65 + ((meanL + meanR) * 0.5) * 0.35;

      for (let t = mL0; t < mL1; t++) {
        for (const syn of this.inc[t]) {
          if (syn.pre >= sL0 && syn.pre < sL1) {
            syn.weight = syn.weight * 0.4 + target * 0.6;
          }
        }
      }
      for (let t = mR0; t < mR1; t++) {
        for (const syn of this.inc[t]) {
          if (syn.pre >= sR0 && syn.pre < sR1) {
            syn.weight = syn.weight * 0.4 + target * 0.6;
          }
        }
      }
    };

    syncPair('sBallLeft', 'mTurnLeft', 'sBallRight', 'mTurnRight');
    syncPair('sFeetLeft', 'mTurnLeft', 'sFeetRight', 'mTurnRight');
    syncPair('sTreatLeft', 'mTurnLeft', 'sTreatRight', 'mTurnRight');
  }

  restRecover(energyBoost: number, fatigueClear: number): void {
    for (let i = 0; i < this.N; i++) {
      this.energy[i] = Math.min(1.0, this.energy[i] + energyBoost);
      this.fatigue[i] = Math.max(0.0, this.fatigue[i] - fatigueClear);
    }
  }

  setMotorBias(biases: Partial<Record<keyof PoolRanges, number>>): void {
    this.motorBias.fill(0);
    for (const key of Object.keys(biases) as Array<keyof PoolRanges>) {
      const val = biases[key];
      if (!val) continue;
      const [start, end] = this.pools[key];
      for (let i = start; i < end; i++) {
        this.motorBias[i] = val;
      }
    }
  }

  private injectPool(key: keyof PoolRanges, strength: number): void {
    const [start, end] = this.pools[key];
    for (let i = start; i < end; i++) {
      this.sensorInj[i] = strength;
    }
  }

  private poolMean(key: keyof PoolRanges): number {
    const [start, end] = this.pools[key];
    let sum = 0;
    for (let i = start; i < end; i++) {
      sum += this.smoothedActivity[i];
    }
    return sum / (end - start);
  }

  private meanPathWeight(prePool: keyof PoolRanges, postPool: keyof PoolRanges): number {
    const [s0, s1] = this.pools[prePool];
    const [m0, m1] = this.pools[postPool];
    let sum = 0;
    let cnt = 0;
    for (let t = m0; t < m1; t++) {
      for (const syn of this.inc[t]) {
        if (syn.pre >= s0 && syn.pre < s1) {
          sum += Math.abs(syn.weight);
          cnt++;
        }
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  }

  getBrainProfile(): BrainProfile {
    const ballTrackingStrength =
      (this.meanPathWeight('sBallLeft', 'mTurnLeft') +
        this.meanPathWeight('sBallRight', 'mTurnRight')) *
      0.5;
    const feetTrackingStrength =
      (this.meanPathWeight('sFeetLeft', 'mTurnLeft') +
        this.meanPathWeight('sFeetRight', 'mTurnRight')) *
      0.5;
    const towardsTargetStrength =
      (this.meanPathWeight('sBallNear', 'mTowardsTarget') +
        this.meanPathWeight('sHolding', 'mTowardsTarget')) *
      0.5;
    const engageTargetStrength = this.meanPathWeight('sBallNear', 'mEngageTarget');
    const responseSpeedStrength =
      (this.meanPathWeight('sBallNear', 'mResponseSpeed') +
        this.meanPathWeight('sHolding', 'mResponseSpeed')) *
      0.5;

    let activeDistSum = 0;
    let activeSynCount = 0;
    for (let i = SENSORY_END; i < this.N; i++) {
      for (const syn of this.inc[i]) {
        if (!syn.isReflex && syn.activity > 0.4) {
          const d = Math.hypot(
            this.px[i] - this.px[syn.pre],
            this.py[i] - this.py[syn.pre],
            this.pz[i] - this.pz[syn.pre]
          );
          activeDistSum += d;
          activeSynCount++;
        }
      }
    }
    const meanDist = activeSynCount > 0 ? activeDistSum / activeSynCount : 1.0;
    const clusterTightness = Math.max(0, Math.min(1, 1.3 - meanDist));

    const playPool = this.poolMean('mDance') + this.poolMean('mWobble');
    const hidePool = this.poolMean('mHide');
    let temperament: BrainProfile['temperament'] = 'steady';
    if (responseSpeedStrength > 0.42 || towardsTargetStrength > 0.45) {
      temperament = 'eager';
    } else if (playPool > hidePool * 1.4 && this.traits.playfulness > 0.65) {
      temperament = 'playful';
    } else if (hidePool > 0.045 || this.traits.inhibitoryRatio > 0.21) {
      temperament = 'cautious';
    }

    return {
      ballTrackingStrength,
      feetTrackingStrength,
      towardsTargetStrength,
      engageTargetStrength,
      responseSpeedStrength,
      clusterTightness,
      temperament,
    };
  }

  describeWiring(): string[] {
    const p = this.getBrainProfile();
    const rawNotes: string[] = [];

    if (p.ballTrackingStrength > 0.55 && p.towardsTargetStrength > 0.35) {
      rawNotes.push('Target-tracking pathways fire briskly as soon as a toy moves.');
    } else if (p.ballTrackingStrength > 0.4) {
      rawNotes.push('Visual steering circuits are steadily locking onto rolling objects.');
    }

    if (p.responseSpeedStrength > 0.38) {
      rawNotes.push('Built a punchy burst-speed reflex when closing in on targets.');
    } else if (p.engageTargetStrength > 0.32) {
      rawNotes.push('Commits smoothly when grabbing toys or nibbling treats.');
    }

    if (p.feetTrackingStrength > 0.4) {
      rawNotes.push('Carrying pathways reliably orient back toward your shoes.');
    }

    const notes = [...rawNotes, ...this.skillDriver.describeStyle()];
    if (notes.length === 0) {
      notes.push('Neural clusters are fresh and tuning themselves to your yard.');
    }
    return notes;
  }

  step(input: SensoryInput, learningEnabled = true): MotorOutput {
    this.stepCount++;
    this.sensorInj.fill(0);
    this.skillDriver.decayTraces();

    // Task 9 FEP predictability: high unpredictability replaces clean sensory input with unstructured noise
    const fepNoise =
      this.traits.learningRule === 'fep_elig' || this.traits.learningRule === 'prior_fep'
        ? Math.max(0, Math.min(1, input.fepUnpredictability ?? 0))
        : 0;
    const clarity = 1.0 - fepNoise * 0.65;

    const sGain = 22.0 * clarity;
    this.injectPool('sBallLeft', input.ballLeft * sGain);
    this.injectPool('sBallRight', input.ballRight * sGain);
    this.injectPool('sBallNear', input.ballNear * sGain);
    this.injectPool('sHolding', input.holding * sGain);
    this.injectPool('sFeetLeft', input.feetLeft * sGain);
    this.injectPool('sFeetRight', input.feetRight * sGain);
    this.injectPool('sFeetNear', input.feetNear * sGain);
    this.injectPool('sWall', input.wall * 16.0);
    this.injectPool('sThermalLeft', input.thermalLeft * 16.0);
    this.injectPool('sThermalRight', input.thermalRight * 16.0);
    this.injectPool('sThermalStress', input.thermalStress * 16.0);
    this.injectPool('sPropNear', input.propNear * 16.0);
    this.injectPool('sTreatLeft', (input.treatLeft ?? 0) * 18.0);
    this.injectPool('sTreatRight', (input.treatRight ?? 0) * 18.0);

    // Crossed projections compete with chase and exploration in the spiking turn pools.
    // A centered cue stimulates both sides. The pet's own activity breaks the tie.
    if (input.briar) {
      this.injectPool('mTurnLeft', input.briar.right * this.briarAversion.right * 12);
      this.injectPool('mTurnRight', input.briar.left * this.briarAversion.left * 12);
    }

    this.dopamine *= 0.985;
    this.dopaBar = this.dopaBar * 0.995 + this.dopamine * 0.005;
    this.calmScalar *= 0.975;

    if (this.outDirty) this.rebuildOutgoing();

    const spiked: number[] = [];
    let activeCount = 0;
    let totalEnergy = 0;
    let totalFatigue = 0;

    for (let i = 0; i < this.N; i++) {
      this.tracePre[i] *= this.traceDecay;
      this.tracePost[i] *= this.traceDecay;

      this.energy[i] += (1.0 - this.energy[i]) * 0.0012 * this.traits.metabolicRecovery;
      this.fatigue[i] *= 0.995;

      const excitability = this.energy[i] * (1.0 - this.fatigue[i] * 0.45);
      let iSyn = 0;
      const synapses = this.inc[i];
      for (let m = 0; m < synapses.length; m++) {
        const syn = synapses[m];
        const isSM = syn.pre < SENSORY_END && i >= SENSORY_END && i < MOTOR_END && !syn.isReflex;
        const coupling = isSM ? 18.5 : 12.0;
        iSyn += syn.weight * this.smoothedActivity[syn.pre] * coupling;
        const eligDecay = isSM ? 0.992 : this.eligibilityDecay;
        syn.eligibility *= eligDecay;
        syn.age++;
      }

      const tonicDrive = i < SENSORY_END ? 3.8 : i < MOTOR_END ? 4.0 : 3.5;
      const dopaDanceBoost =
        this.dopamine > 0.2 && i >= this.pools.mDance[0] && i < this.pools.mDance[1]
          ? this.dopamine * 5.5
          : 0;
      const iEff =
        (tonicDrive + iSyn + this.sensorInj[i] + this.motorBias[i] * 3.0 + dopaDanceBoost) *
        excitability;
      const noise =
        gauss(this.rng) * (2.2 + this.traits.curiosity * 1.1 + fepNoise * 4.5);
      let I = iEff * this.traits.excitability + noise;

      if (this.calmScalar > 0.05) {
        I *= Math.max(0.55, 1.0 - this.calmScalar * 0.25);
      }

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
        this.energy[i] = Math.max(0.05, this.energy[i] - 0.0016);
        this.fatigue[i] = Math.min(1.0, this.fatigue[i] + 0.015);
        spiked.push(i);
      }

      this.smoothedActivity[i] = this.smoothedActivity[i] * 0.85 + didSpike * 0.15;
      this.activityBar[i] = this.activityBar[i] * 0.992 + this.smoothedActivity[i] * 0.008;
      this.firingRate[i] = this.firingRate[i] * 0.99 + didSpike * 0.01;
      if (this.smoothedActivity[i] > 0.06) activeCount++;
      totalEnergy += this.energy[i];
      totalFatigue += this.fatigue[i];
    }

    if (learningEnabled && spiked.length > 0) {
      const dopaMod = 0.25 + this.dopamine * 2.2;
      for (let s = 0; s < spiked.length; s++) {
        const idx = spiked[s];
        this.tracePre[idx] += 1.0;
        this.tracePost[idx] += 1.0;

        const isTurnMotor = idx >= this.pools.mTurnLeft[0] && idx < this.pools.mTurnRight[1];
        const synapses = this.inc[idx];
        for (let m = 0; m < synapses.length; m++) {
          const syn = synapses[m];
          if (syn.isReflex) continue;
          const isSensorimotor = syn.pre < SENSORY_END && idx >= SENSORY_END && idx < MOTOR_END;
          const preTrace = this.tracePre[syn.pre];
          if (preTrace > 0.01) {
            syn.eligibility = Math.min(2.5, syn.eligibility + preTrace * (isSensorimotor ? 0.78 : 0.35));
            if (!isSensorimotor && !isTurnMotor) {
              const dw = this.traits.stdpRate * 0.2 * preTrace * dopaMod;
              if (this.types[syn.pre] > 0) {
                syn.weight = Math.min(this.W_max, syn.weight + dw);
              } else {
                syn.weight = Math.max(-this.W_max, syn.weight - dw);
              }
            }
          }
          syn.activity = syn.activity * 0.95 + 0.05;
        }

        const outgoing = this.out[idx];
        for (let m = 0; m < outgoing.length; m++) {
          const { post, syn } = outgoing[m];
          if (syn.pre < SENSORY_END && post >= SENSORY_END && post < MOTOR_END) continue;
          if (post >= this.pools.mTurnLeft[0] && post < this.pools.mTurnRight[1]) continue;
          const postTrace = this.tracePost[post];
          if (postTrace > 0.01) {
            const dw = this.traits.stdpRate * 0.14 * postTrace;
            if (this.types[idx] > 0) {
              syn.weight = Math.max(0.001, syn.weight - dw);
            } else {
              syn.weight = Math.min(-0.001, syn.weight + dw);
            }
          }
        }
      }
    }

    if (learningEnabled && this.stepCount % 150 === 0) {
      const targetRate = 0.030;
      for (let i = SENSORY_END; i < this.N; i++) {
        if (i >= this.pools.mTurnLeft[0] && i < this.pools.mTurnRight[1]) continue;
        const diff = targetRate - this.firingRate[i];
        const rateScale = 1.0 + Math.max(-0.06, Math.min(0.06, diff * 1.4));
        let resSum = 0;
        for (const syn of this.inc[i]) {
          if (syn.isReflex) continue;
          if (syn.pre < SENSORY_END && i < MOTOR_END) continue;
          syn.weight *= rateScale;
          if (this.types[syn.pre] > 0) {
            syn.weight = Math.max(0.001, Math.min(this.W_max, syn.weight));
          } else {
            syn.weight = Math.min(-0.001, Math.max(-this.W_max, syn.weight));
          }
          resSum += Math.abs(syn.weight);

          if (syn.activity > 0.35) {
            const pull = 0.002 * syn.activity;
            this.px[i] += (this.px[syn.pre] - this.px[i]) * pull;
            this.py[i] += (this.py[syn.pre] - this.py[i]) * pull;
            this.pz[i] += (this.pz[syn.pre] - this.pz[i]) * pull;
          }
        }
        // Keep recurrent reservoir drive homeostatically bounded so sensory contrast stays sharp
        const cap = i < MOTOR_END ? 0.85 : 1.75;
        if (resSum > cap) {
          const g = cap / resSum;
          for (const syn of this.inc[i]) {
            if (syn.isReflex) continue;
            if (syn.pre < SENSORY_END && i < MOTOR_END) continue;
            syn.weight *= g;
          }
        }
      }
    }

    return {
      turnLeft: this.poolMean('mTurnLeft'),
      turnRight: this.poolMean('mTurnRight'),
      forward: this.poolMean('mForward'),
      towardsTarget: this.poolMean('mTowardsTarget'),
      engageTarget: this.poolMean('mEngageTarget'),
      responseSpeed: this.poolMean('mResponseSpeed'),
      grab: this.poolMean('mGrab'),
      drop: this.poolMean('mDrop'),
      rest: this.poolMean('mRest'),
      dance: this.poolMean('mDance'),
      wobble: this.poolMean('mWobble'),
      hide: this.poolMean('mHide'),
      meanEnergy: totalEnergy / this.N,
      meanFatigue: totalFatigue / this.N,
      activeFraction: activeCount / this.N,
      dopamineLevel: this.dopamine,
      calmLevel: this.calmScalar,
    };
  }

  /**
   * Task 17 `bench_diode()` open-loop diagnostic: freezes learning & body, clamps sensory inputs,
   * and measures fixed spin BIAS vs genuine gradient-tracking SLOPE + action-pool selectivity.
   */
  benchDiode(ticksPerProbe = 180): BenchDiodeResult {
    const empty: SensoryInput = {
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
    };

    const snap = {
      stepCount: this.stepCount,
      v: Float32Array.from(this.v),
      u: Float32Array.from(this.u),
      energy: Float32Array.from(this.energy),
      fatigue: Float32Array.from(this.fatigue),
      smoothedActivity: Float32Array.from(this.smoothedActivity),
      activityBar: Float32Array.from(this.activityBar),
      firingRate: Float32Array.from(this.firingRate),
      tracePre: Float32Array.from(this.tracePre),
      tracePost: Float32Array.from(this.tracePost),
      motorBias: Float32Array.from(this.motorBias),
      dopamine: this.dopamine,
      dopaBar: this.dopaBar,
      calmScalar: this.calmScalar,
    };

    const resetTransient = () => {
      for (let i = 0; i < this.N; i++) {
        this.v[i] = this.c[i];
        this.u[i] = this.b[i] * this.v[i];
        this.energy[i] = 1.0;
        this.fatigue[i] = 0.0;
        this.smoothedActivity[i] = 0;
        this.tracePre[i] = 0;
        this.tracePost[i] = 0;
      }
      this.dopamine = 0;
      this.calmScalar = 0;
      this.setMotorBias({});
    };

    const probe = (inp: SensoryInput) => {
      resetTransient();
      let sumL = 0;
      let sumR = 0;
      let sumGrab = 0;
      let sumDrop = 0;
      let sumTowards = 0;
      let sumEngage = 0;
      for (let t = 0; t < ticksPerProbe; t++) {
        const out = this.step(inp, false);
        if (t >= 30) {
          sumL += out.turnLeft;
          sumR += out.turnRight;
          sumGrab += out.grab;
          sumDrop += out.drop;
          sumTowards += out.towardsTarget;
          sumEngage += out.engageTarget;
        }
      }
      const denom = ticksPerProbe - 30;
      const meanL = sumL / denom;
      const meanR = sumR / denom;
      return {
        turnIndex: (meanR - meanL) / Math.max(0.01, meanR + meanL),
        grab: sumGrab / denom,
        drop: sumDrop / denom,
        towardsTarget: sumTowards / denom,
        engageTarget: sumEngage / denom,
      };
    };

    const sym = probe({ ...empty, ballLeft: 0.5, ballRight: 0.5 });
    const rightFavored = probe({ ...empty, ballLeft: 0.1, ballRight: 0.9 });
    const leftFavored = probe({ ...empty, ballLeft: 0.9, ballRight: 0.1 });
    const nearGrab = probe({ ...empty, ballNear: 1.0 });
    const farGrab = probe({ ...empty, ballNear: 0.0 });
    const nearDrop = probe({ ...empty, holding: 1.0, feetNear: 1.0 });
    const farDrop = probe({ ...empty, holding: 1.0, feetNear: 0.0 });

    this.stepCount = snap.stepCount;
    this.v.set(snap.v);
    this.u.set(snap.u);
    this.energy.set(snap.energy);
    this.fatigue.set(snap.fatigue);
    this.smoothedActivity.set(snap.smoothedActivity);
    this.activityBar.set(snap.activityBar);
    this.firingRate.set(snap.firingRate);
    this.tracePre.set(snap.tracePre);
    this.tracePost.set(snap.tracePost);
    this.motorBias.set(snap.motorBias);
    this.dopamine = snap.dopamine;
    this.dopaBar = snap.dopaBar;
    this.calmScalar = snap.calmScalar;

    return {
      bias: Number(sym.turnIndex.toFixed(4)),
      slope: Number(((rightFavored.turnIndex - leftFavored.turnIndex) / 2).toFixed(4)),
      grabResponse: Number(
        ((nearGrab.grab - farGrab.grab) / Math.max(0.01, nearGrab.grab + farGrab.grab)).toFixed(4)
      ),
      dropResponse: Number(
        ((nearDrop.drop - farDrop.drop) / Math.max(0.01, nearDrop.drop + farDrop.drop)).toFixed(4)
      ),
      towardsTargetResponse: Number(
        (
          (nearGrab.towardsTarget - farGrab.towardsTarget) /
          Math.max(0.01, nearGrab.towardsTarget + farGrab.towardsTarget)
        ).toFixed(4)
      ),
      engageResponse: Number(
        (
          (nearGrab.engageTarget - farGrab.engageTarget) /
          Math.max(0.01, nearGrab.engageTarget + farGrab.engageTarget)
        ).toFixed(4)
      ),
    };
  }

  serialize(): SerializedBrain {
    return {
      version: 4,
      briarAversion: { ...this.briarAversion },
      N: this.N,
      stepCount: this.stepCount,
      traits: { ...this.traits },
      skillSkeleton: {
        towardsTarget: { ...this.skillDriver.skeleton.towardsTarget },
        engageTarget: { ...this.skillDriver.skeleton.engageTarget },
        responseSpeed: { ...this.skillDriver.skeleton.responseSpeed },
        learningBias: this.skillDriver.skeleton.learningBias,
      },
      px: Array.from(this.px),
      py: Array.from(this.py),
      pz: Array.from(this.pz),
      types: Array.from(this.types),
      subtypes: Array.from(this.subtypes),
      a: Array.from(this.a),
      b: Array.from(this.b),
      c: Array.from(this.c),
      d: Array.from(this.d),
      energy: Array.from(this.energy),
      fatigue: Array.from(this.fatigue),
      inc: this.inc.map((list) =>
        list.map((s) => [s.pre, Number(s.weight.toFixed(5)), s.isReflex, s.age])
      ),
    };
  }

  static deserialize(data: SerializedBrain, seed = Date.now()): OrganoidBrain {
    const traits: Partial<GeneticTraits> = {
      ...data.traits,
      creatureType: data.traits?.creatureType ?? 'bug',
      learningRule: data.traits?.learningRule ?? 'fep_elig',
    };
    if ((data.version ?? 0) < 3) {
      return new OrganoidBrain(data.N || 240, traits, seed, data.skillSkeleton);
    }
    const brain = new OrganoidBrain(data.N, traits, seed, data.skillSkeleton);
    for (const side of ['left', 'right'] as const) {
      const value = data.briarAversion?.[side] ?? 0;
      if (Number.isFinite(value)) brain.briarAversion[side] = Math.max(0, Math.min(1, value));
    }
    brain.stepCount = data.stepCount;
    brain.px = Float32Array.from(data.px);
    brain.py = Float32Array.from(data.py);
    brain.pz = Float32Array.from(data.pz);
    brain.types = Int8Array.from(data.types);
    brain.subtypes = Int8Array.from(data.subtypes);
    brain.a = Float32Array.from(data.a);
    brain.b = Float32Array.from(data.b);
    brain.c = Float32Array.from(data.c);
    brain.d = Float32Array.from(data.d);
    brain.energy = Float32Array.from(data.energy);
    brain.fatigue = Float32Array.from(data.fatigue);
    brain.inc = data.inc.map((list) =>
      list.map(([pre, weight, isReflex, age]) => ({
        pre,
        weight,
        eligibility: 0,
        activity: 0.5,
        age,
        isReflex,
      }))
    );
    for (let i = 0; i < brain.N; i++) {
      brain.v[i] = brain.c[i];
      brain.u[i] = brain.b[i] * brain.v[i];
    }
    brain.outDirty = true;
    return brain;
  }
}
