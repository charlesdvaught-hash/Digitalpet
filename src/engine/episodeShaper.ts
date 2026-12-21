import type { PoolRanges } from './organoidBrain';

export type EpisodeMilestone =
  | 'NOTICE_BALL'
  | 'APPROACH_BALL'
  | 'TOUCH_BALL'
  | 'PICKUP_BALL'
  | 'CARRY_TOWARD_FEET'
  | 'DROP_NEAR_FEET'
  | 'DROP_FAR';

export interface EpisodeEvent {
  type: EpisodeMilestone;
  tick: number;
  strength: number;
}

export interface LearnedAffinities {
  noticeBall: number;
  approachBall: number;
  pickupBall: number;
  carryToFeet: number;
  dropAtFeet: number;
  playInterest: number;
  holdPatience: number;
}

export interface SerializedShaper {
  affinities: LearnedAffinities;
  rewardCount: number;
  fetchSuccessCount: number;
  milestoneCounts: Record<EpisodeMilestone, number>;
  recentThrowRewarded: number;
}

const MILESTONE_ORDER: Record<EpisodeMilestone, number> = {
  NOTICE_BALL: 0,
  APPROACH_BALL: 1,
  TOUCH_BALL: 2,
  PICKUP_BALL: 3,
  CARRY_TOWARD_FEET: 4,
  DROP_NEAR_FEET: 5,
  DROP_FAR: -1,
};

export interface ShaperContext {
  ballVisible: boolean;
  ballDist: number;
  ballAngleDiff: number; // -PI..PI relative to creature heading
  holdingBall: boolean;
  feetDist: number;
  feetAngleDiff: number;
  ballRecentlyThrown: boolean;
  fatigue: number;
  distracted: boolean;
  resting: boolean;
  synapticMaturity?: number; // 0..1; higher means brain synapses drive behavior directly
}

export class EpisodeShaper {
  affinities: LearnedAffinities = {
    noticeBall: 0.08,
    approachBall: 0.06,
    pickupBall: 0.04,
    carryToFeet: 0.02,
    dropAtFeet: 0.03,
    playInterest: 0.15,
    holdPatience: 0.16,
  };

  events: EpisodeEvent[] = [];
  rewardCount = 0;
  fetchSuccessCount = 0;
  milestoneCounts: Record<EpisodeMilestone, number> = {
    NOTICE_BALL: 0,
    APPROACH_BALL: 0,
    TOUCH_BALL: 0,
    PICKUP_BALL: 0,
    CARRY_TOWARD_FEET: 0,
    DROP_NEAR_FEET: 0,
    DROP_FAR: 0,
  };

  private lastEventTick: Partial<Record<EpisodeMilestone, number>> = {};
  private pendingUnrewardedDropFarTick: number | null = null;
  recentThrowRewarded = 0;

  beginThrow(): void {
    // Keep the bounded event history for treats still in flight.
    this.lastEventTick = {};
  }

  recordMilestone(type: EpisodeMilestone, tick: number, strength = 1.0): void {
    const prev = this.lastEventTick[type] ?? -999;
    // Debounce noisy repeated emissions inside ~25 ticks (~0.4s)
    if (tick - prev < 25) return;
    this.lastEventTick[type] = tick;
    this.events.push({ type, tick, strength });
    this.milestoneCounts[type] = (this.milestoneCounts[type] ?? 0) + 1;

    if (type === 'DROP_FAR') {
      this.pendingUnrewardedDropFarTick = tick;
    } else if (type === 'DROP_NEAR_FEET') {
      this.pendingUnrewardedDropFarTick = null;
    }

    // Keep sliding window ~4 seconds (240 ticks)
    const cutoff = tick - 240;
    while (this.events.length > 0 && this.events[0].tick < cutoff) {
      this.events.shift();
    }
  }

  /**
   * Called each tick to handle gentle non-destructive extinction when
   * a creature drops the ball far away and receives no reward.
   */
  tickMaintenance(currentTick: number): void {
    const cutoff = currentTick - 240;
    while (this.events.length > 0 && this.events[0].tick < cutoff) {
      this.events.shift();
    }

    // If creature dropped ball far away and ~1.5s passed with no reward,
    // encourage holding longer next time without erasing pickup/approach!
    if (
      this.pendingUnrewardedDropFarTick !== null &&
      currentTick - this.pendingUnrewardedDropFarTick > 90
    ) {
      this.affinities.holdPatience = Math.min(1.0, this.affinities.holdPatience + 0.02);
      this.pendingUnrewardedDropFarTick = null;
    }
  }

  /**
   * Processes Praise or Treat arriving at `currentTick`.
   * Evaluates overlapping episode history, gives strongest credit to the furthest
   * distinguishing milestone while gently maintaining prerequisite steps.
   */
  receiveReward(
    currentTick: number,
    intensity: number, // e.g., 0.55 for Praise, 1.0 for Treat, 0.25 for Pet
    isBallPlayContext: boolean,
    cueTick = currentTick,
    throwTick = -Infinity
  ): { credited: EpisodeMilestone[]; progressHighlight: EpisodeMilestone | null } {
    this.rewardCount++;
    // Match the player's gesture to a recent move. A tossed snack can land
    // later, but it cannot teach something the pet did after the toss.
    const windowTicks = 36;
    const recent = this.events.filter(
      (e) => e.tick > throwTick && e.tick <= cueTick &&
        cueTick - e.tick <= windowTicks && e.type !== 'DROP_FAR'
    );

    if (recent.length === 0) {
      return { credited: [], progressHighlight: null };
    }
    // Spending this credit once also prevents repeated clicks on a single return.
    this.events = this.events.filter(e => !recent.includes(e));
    if (this.pendingUnrewardedDropFarTick !== null && this.pendingUnrewardedDropFarTick <= cueTick) {
      this.pendingUnrewardedDropFarTick = null;
    }
    if (isBallPlayContext) {
      this.affinities.playInterest = Math.min(
        1.0,
        this.affinities.playInterest + 0.06 * intensity
      );
      this.recentThrowRewarded++;
    }

    // Find highest achieved stage in this overlapping episode
    let maxOrder = -1;
    let highlight: EpisodeMilestone | null = null;
    const seen = new Set<EpisodeMilestone>();

    for (const ev of recent) {
      seen.add(ev.type);
      const ord = MILESTONE_ORDER[ev.type];
      if (ord > maxOrder) {
        maxOrder = ord;
        highlight = ev.type;
      }
    }

    // Compute per-milestone credit: furthest step gets highest distinguishing boost,
    // earlier steps stay positive (maintenance) so sequence knowledge isn't overwritten.
    const stepGain = (milestone: EpisodeMilestone, targetVal: number, baseRate: number) => {
      const evs = recent.filter((e) => e.type === milestone);
      if (evs.length === 0) return 0;
      const latest = evs[evs.length - 1];
      const recency = Math.exp(-(currentTick - latest.tick) / 130);
      const isFrontier = milestone === highlight;
      const progressMult = isFrontier ? 1.65 : 0.45;
      const headroom = Math.max(0.1, 1.0 - targetVal);
      return baseRate * intensity * recency * progressMult * headroom * latest.strength;
    };

    this.affinities.noticeBall = Math.min(
      1.0,
      this.affinities.noticeBall + stepGain('NOTICE_BALL', this.affinities.noticeBall, 0.14)
    );
    this.affinities.approachBall = Math.min(
      1.0,
      this.affinities.approachBall +
        stepGain('APPROACH_BALL', this.affinities.approachBall, 0.16) +
        stepGain('TOUCH_BALL', this.affinities.approachBall, 0.09)
    );
    this.affinities.pickupBall = Math.min(
      1.0,
      this.affinities.pickupBall +
        stepGain('PICKUP_BALL', this.affinities.pickupBall, 0.25) +
        stepGain('TOUCH_BALL', this.affinities.pickupBall, 0.08)
    );

    const carryGain = stepGain('CARRY_TOWARD_FEET', this.affinities.carryToFeet, 0.28);
    if (carryGain > 0) {
      this.affinities.carryToFeet = Math.min(1.0, this.affinities.carryToFeet + carryGain);
      this.affinities.holdPatience = Math.min(1.0, this.affinities.holdPatience + carryGain * 0.9);
    }

    const dropGain = stepGain('DROP_NEAR_FEET', this.affinities.dropAtFeet, 0.34);
    if (dropGain > 0) {
      this.affinities.dropAtFeet = Math.min(1.0, this.affinities.dropAtFeet + dropGain);
      this.affinities.carryToFeet = Math.min(1.0, this.affinities.carryToFeet + dropGain * 0.4);
      this.fetchSuccessCount++;
    }

    return {
      credited: Array.from(seen),
      progressHighlight: highlight,
    };
  }

  /**
   * Processes a gentle "Discourage" cue when the companion gets stuck or repeats
   * an unhelpful habit, calming recent over-eagerness without erasing core skills.
   */
  receiveDiscourage(currentTick: number, intensity = 0.55): void {
    this.pendingUnrewardedDropFarTick = null;
    this.events = this.events.filter((e) => currentTick - e.tick > 90);
    this.affinities.playInterest = Math.max(
      0.12,
      this.affinities.playInterest - 0.03 * intensity
    );
  }

  /**
   * Gentle early-life training scaffolding that fades toward zero as the
   * OrganoidBrain's real synapses mature, ensuring the spiking network—not
   * scripted biases—drives steering, target-locking, and speed bursts.
   */
  computeMotorBias(ctx: ShaperContext): Partial<Record<keyof PoolRanges, number>> {
    if (ctx.resting || ctx.fatigue > 0.78) {
      return { mRest: 2.4 };
    }
    if (ctx.distracted) {
      return {};
    }

    const maturity = Math.max(
      0,
      Math.min(1, ctx.synapticMaturity ?? Math.min(1, this.fetchSuccessCount / 5))
    );
    const scaffoldWeight = Math.max(0.22, 1.0 - maturity * 0.78);
    const bias: Partial<Record<keyof PoolRanges, number>> = {};
    const vigor = Math.max(0.3, 1.0 - ctx.fatigue * 0.6) * scaffoldWeight;

    if (!ctx.holdingBall) {
      const engage =
        (this.affinities.playInterest * 0.4 + this.affinities.noticeBall * 0.6) *
        (ctx.ballRecentlyThrown ? 1.35 : 0.75) *
        vigor;

      if (engage > 0.08 && ctx.ballVisible) {
        const turnMag = Math.min(1, Math.abs(ctx.ballAngleDiff) * 2.2);
        if (ctx.ballAngleDiff > 0) {
          bias.mTurnRight = Math.min(6.2, engage * 5.8 * turnMag);
        } else {
          bias.mTurnLeft = Math.min(6.2, engage * 5.8 * turnMag);
        }

        if (Math.abs(ctx.ballAngleDiff) < 1.15) {
          const drive = this.affinities.approachBall * 5.0 * vigor;
          bias.mTowardsTarget = Math.min(5.0, drive + (ctx.ballRecentlyThrown ? 0.45 : 0));
          bias.mForward = Math.min(3.8, drive * 0.75);
        }

        if (ctx.ballDist < 26) {
          const grabHint = (0.16 + this.affinities.pickupBall * 5.0) * vigor;
          bias.mEngageTarget = Math.min(4.8, grabHint);
          bias.mGrab = Math.min(4.6, grabHint);
        }
      }
    } else {
      const carryDrive = this.affinities.carryToFeet * 5.6 * vigor;
      if (carryDrive > 0.15) {
        const turnMag = Math.min(1, Math.abs(ctx.feetAngleDiff) * 2.4);
        if (ctx.feetAngleDiff > 0) {
          bias.mTurnRight = Math.min(6.5, carryDrive * 1.35 * turnMag);
        } else {
          bias.mTurnLeft = Math.min(6.5, carryDrive * 1.35 * turnMag);
        }

        if (Math.abs(ctx.feetAngleDiff) < 1.15 && ctx.feetDist > 14) {
          bias.mTowardsTarget = Math.min(5.0, carryDrive);
          bias.mForward = Math.min(3.8, carryDrive * 0.75);
        }
      }

      if (ctx.feetDist <= 40) {
        bias.mDrop = Math.min(5.4, (1.1 + this.affinities.dropAtFeet * 4.0) * Math.max(0.4, scaffoldWeight));
      } else if (this.affinities.carryToFeet < 0.25 && this.affinities.holdPatience < 0.3) {
        bias.mDrop = 0.45 * scaffoldWeight;
      }
    }

    return bias;
  }

  /**
   * Produces plain-language emergent habit observations for the optional Journal modal.
   */
  describeHabits(): string[] {
    const notes: string[] = [];
    const a = this.affinities;

    if (a.playInterest > 0.55) {
      notes.push('Perks up immediately whenever a ball is tossed.');
    } else if (a.noticeBall > 0.3) {
      notes.push('Curious about rolling toys and watches where they land.');
    } else {
      notes.push('Still warming up to the playpen and exploring at its own pace.');
    }

    if (a.pickupBall > 0.55) {
      notes.push('Confidently scoops up the ball in its mouth.');
    } else if (a.approachBall > 0.4) {
      notes.push('Enjoys chasing and nudging the ball across the grass.');
    }

    if (a.carryToFeet > 0.55 && a.dropAtFeet > 0.5) {
      notes.push('Understands bringing the ball back to your feet.');
    } else if (a.carryToFeet > 0.3) {
      notes.push('Starting to carry the ball toward you after grabbing it.');
    } else if (a.pickupBall > 0.4) {
      notes.push('Likes holding the ball, though still figuring out where to take it.');
    }

    return notes;
  }

  serialize(): SerializedShaper {
    return {
      affinities: { ...this.affinities },
      rewardCount: this.rewardCount,
      fetchSuccessCount: this.fetchSuccessCount,
      milestoneCounts: { ...this.milestoneCounts },
      recentThrowRewarded: this.recentThrowRewarded,
    };
  }

  static deserialize(data: SerializedShaper): EpisodeShaper {
    const shaper = new EpisodeShaper();
    shaper.affinities = { ...shaper.affinities, ...data.affinities };
    shaper.rewardCount = data.rewardCount ?? 0;
    shaper.fetchSuccessCount = data.fetchSuccessCount ?? 0;
    shaper.milestoneCounts = { ...shaper.milestoneCounts, ...data.milestoneCounts };
    shaper.recentThrowRewarded = data.recentThrowRewarded ?? 0;
    return shaper;
  }
}
