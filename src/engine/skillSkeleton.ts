import { createRng } from './organoidBrain';

export interface TowardsTargetSkeleton {
  turnResponsiveness: number; // 0.65..1.35: how sharply directional steering blends into forward chase
  steerFollowThrough: number; // 0.0..0.45: directional momentum carried into sweeps/twirls
  preDashTwirl: number; // 0.0..0.65: tendency to spin/twirl smoothly as target locks in
}

export interface EngageTargetSkeleton {
  stallWindup: number; // 0.0..0.65: brief focus crouch/pause before lunging
  lungePower: number; // 0.75..1.45: burst impulse when closing in to grab/strike
  commitThreshold: number; // 0.038..0.068: neural firing threshold to snap into engage/grab
}

export interface ResponseSpeedSkeleton {
  burstGain: number; // 0.75..1.38: multiplier for mResponseSpeed sprint drive
  strideRhythm: number; // 0.0..0.55: rhythmic pulse cadence vs smooth steady stride
  cruiseFloor: number; // 0.24..0.42: baseline wandering/patrol pace
}

export interface SkillSkeleton {
  towardsTarget: TowardsTargetSkeleton;
  engageTarget: EngageTargetSkeleton;
  responseSpeed: ResponseSpeedSkeleton;
  learningBias: number; // 0.88..1.14 individual randomness on top of species learning style
}

export interface SkillUsageTraces {
  twirl: number;
  stallLunge: number;
  burstSprint: number;
  sweepSteer: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Generates a fresh, species-fair SkillSkeleton with gentle per-individual variation
 * so no creature species inherently dominates fetch while every individual starts with
 * its own subtle physical tendencies.
 */
export function createRandomSkillSkeleton(seed: number): SkillSkeleton {
  const rng = createRng(seed ^ 0x9e3779b9);
  const jitter = (center: number, spread: number, min: number, max: number) =>
    clamp(center + (rng() * 2 - 1) * spread, min, max);

  return {
    towardsTarget: {
      turnResponsiveness: jitter(0.95, 0.12, 0.78, 1.12),
      steerFollowThrough: jitter(0.12, 0.08, 0.02, 0.34),
      preDashTwirl: jitter(0.16, 0.13, 0.0, 0.55),
    },
    engageTarget: {
      stallWindup: jitter(0.15, 0.12, 0.0, 0.55),
      lungePower: jitter(1.08, 0.14, 0.85, 1.38),
      commitThreshold: jitter(0.048, 0.005, 0.038, 0.062),
    },
    responseSpeed: {
      burstGain: jitter(1.05, 0.12, 0.84, 1.32),
      strideRhythm: jitter(0.16, 0.1, 0.0, 0.45),
      cruiseFloor: jitter(0.32, 0.04, 0.25, 0.4),
    },
    learningBias: jitter(1.0, 0.09, 0.89, 1.13),
  };
}

export function cloneSkillSkeleton(sk: SkillSkeleton): SkillSkeleton {
  return {
    towardsTarget: { ...sk.towardsTarget },
    engageTarget: { ...sk.engageTarget },
    responseSpeed: { ...sk.responseSpeed },
    learningBias: sk.learningBias,
  };
}

/**
 * Blends two parent skill skeletons for Pokémon-style breeding with subtle mutation,
 * keeping hybrid offspring distinct yet grounded in both parents' learned versions.
 */
export function breedSkillSkeletons(
  parentA: SkillSkeleton,
  parentB: SkillSkeleton,
  seed: number
): SkillSkeleton {
  const rng = createRng(seed ^ 0x517cc1b7);
  const blend = (a: number, b: number, mutSpread: number, min: number, max: number) => {
    const t = 0.3 + rng() * 0.4;
    const mid = a * t + b * (1 - t);
    const mutated = mid + (rng() * 2 - 1) * mutSpread;
    return clamp(mutated, min, max);
  };

  return {
    towardsTarget: {
      turnResponsiveness: blend(
        parentA.towardsTarget.turnResponsiveness,
        parentB.towardsTarget.turnResponsiveness,
        0.06,
        0.76,
        1.14
      ),
      steerFollowThrough: blend(
        parentA.towardsTarget.steerFollowThrough,
        parentB.towardsTarget.steerFollowThrough,
        0.05,
        0.0,
        0.35
      ),
      preDashTwirl: blend(
        parentA.towardsTarget.preDashTwirl,
        parentB.towardsTarget.preDashTwirl,
        0.07,
        0.0,
        0.6
      ),
    },
    engageTarget: {
      stallWindup: blend(
        parentA.engageTarget.stallWindup,
        parentB.engageTarget.stallWindup,
        0.07,
        0.0,
        0.6
      ),
      lungePower: blend(
        parentA.engageTarget.lungePower,
        parentB.engageTarget.lungePower,
        0.07,
        0.82,
        1.4
      ),
      commitThreshold: blend(
        parentA.engageTarget.commitThreshold,
        parentB.engageTarget.commitThreshold,
        0.003,
        0.036,
        0.064
      ),
    },
    responseSpeed: {
      burstGain: blend(
        parentA.responseSpeed.burstGain,
        parentB.responseSpeed.burstGain,
        0.07,
        0.82,
        1.35
      ),
      strideRhythm: blend(
        parentA.responseSpeed.strideRhythm,
        parentB.responseSpeed.strideRhythm,
        0.05,
        0.0,
        0.48
      ),
      cruiseFloor: blend(
        parentA.responseSpeed.cruiseFloor,
        parentB.responseSpeed.cruiseFloor,
        0.02,
        0.24,
        0.42
      ),
    },
    learningBias: blend(parentA.learningBias, parentB.learningBias, 0.05, 0.87, 1.15),
  };
}

export class SkillSkeletonDriver {
  skeleton: SkillSkeleton;
  traces: SkillUsageTraces = {
    twirl: 0,
    stallLunge: 0,
    burstSprint: 0,
    sweepSteer: 0,
  };

  constructor(skeleton?: SkillSkeleton, seed = Date.now()) {
    this.skeleton = skeleton ? cloneSkillSkeleton(skeleton) : createRandomSkillSkeleton(seed);
  }

  decayTraces(): void {
    this.traces.twirl *= 0.982;
    this.traces.stallLunge *= 0.982;
    this.traces.burstSprint *= 0.982;
    this.traces.sweepSteer *= 0.982;
  }

  recordUsage(key: keyof SkillUsageTraces, amount: number): void {
    this.traces[key] = Math.min(1.5, this.traces[key] + amount);
  }

  /**
   * Tunes the creature's personal version of each building block when rewarded (praise/treat)
   * or gently discourages unhelpful stalls/spins when discouraged.
   */
  applyFeedback(amount: number): void {
    const sk = this.skeleton;
    const rate = 0.05 * sk.learningBias;

    if (amount > 0) {
      if (this.traces.twirl > 0.12) {
        sk.towardsTarget.preDashTwirl = clamp(
          sk.towardsTarget.preDashTwirl + rate * amount * this.traces.twirl,
          0.0,
          0.6
        );
        sk.towardsTarget.steerFollowThrough = clamp(
          sk.towardsTarget.steerFollowThrough + rate * 0.35 * amount * this.traces.twirl,
          0.0,
          0.35
        );
      }
      if (this.traces.stallLunge > 0.12) {
        sk.engageTarget.stallWindup = clamp(
          sk.engageTarget.stallWindup + rate * amount * this.traces.stallLunge,
          0.0,
          0.6
        );
        sk.engageTarget.lungePower = clamp(
          sk.engageTarget.lungePower + rate * 0.75 * amount * this.traces.stallLunge,
          0.82,
          1.4
        );
      }
      if (this.traces.burstSprint > 0.12) {
        sk.responseSpeed.burstGain = clamp(
          sk.responseSpeed.burstGain + rate * amount * this.traces.burstSprint,
          0.82,
          1.35
        );
        sk.towardsTarget.turnResponsiveness = clamp(
          sk.towardsTarget.turnResponsiveness + rate * 0.22 * amount * this.traces.burstSprint,
          0.76,
          1.14
        );
      }
      if (this.traces.sweepSteer > 0.12) {
        sk.towardsTarget.turnResponsiveness = clamp(
          sk.towardsTarget.turnResponsiveness + rate * 0.3 * amount * this.traces.sweepSteer,
          0.76,
          1.14
        );
      }
    } else if (amount < 0) {
      const mag = Math.abs(amount);
      // Discourage dials back excessive spins/stalls if they caused the creature to get stuck
      if (this.traces.twirl > 0.08) {
        sk.towardsTarget.preDashTwirl = clamp(
          sk.towardsTarget.preDashTwirl - rate * 1.3 * mag * this.traces.twirl,
          0.0,
          0.65
        );
      }
      if (this.traces.stallLunge > 0.08) {
        sk.engageTarget.stallWindup = clamp(
          sk.engageTarget.stallWindup - rate * 1.3 * mag * this.traces.stallLunge,
          0.0,
          0.65
        );
      }
      if (this.traces.sweepSteer > 0.08) {
        sk.towardsTarget.steerFollowThrough = clamp(
          sk.towardsTarget.steerFollowThrough - rate * 0.8 * mag * this.traces.sweepSteer,
          0.0,
          0.45
        );
      }
    }
  }

  describeStyle(): string[] {
    const sk = this.skeleton;
    const notes: string[] = [];

    if (sk.towardsTarget.preDashTwirl > 0.32) {
      notes.push('Has a signature habit of twirling playfully before dashing at a target.');
    } else if (sk.towardsTarget.steerFollowThrough > 0.25) {
      notes.push('Curves into approaches with wide, sweeping turns.');
    }

    if (sk.engageTarget.stallWindup > 0.32 && sk.engageTarget.lungePower > 1.12) {
      notes.push('Crouches to size up its target for a split second, then lunges hard.');
    } else if (sk.engageTarget.lungePower > 1.2) {
      notes.push('Snaps onto toys and targets with a crisp pounce.');
    }

    if (sk.responseSpeed.burstGain > 1.16) {
      notes.push('Kicks into high-gear sprints the moment it spots an opening.');
    } else if (sk.responseSpeed.strideRhythm > 0.32) {
      notes.push('Moves in a bouncy, rhythmic surge-and-glide cadence.');
    }

    return notes;
  }
}
