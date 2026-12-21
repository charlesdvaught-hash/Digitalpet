import { OrganoidBrain, createRng, type SerializedBrain } from './organoidBrain';
import {
  EpisodeShaper,
  type EpisodeMilestone,
  type SerializedShaper,
} from './episodeShaper';

export const PEN_WIDTH = 384;
export const PEN_HEIGHT = 240;

// Playable grassy bounds inside the wooden fence
export const PEN_BOUNDS = {
  left: 28,
  right: PEN_WIDTH - 28,
  top: 26,
  bottom: PEN_HEIGHT - 36,
};

// Trainer's feet zone at bottom center of the playpen
export const TRAINER_FEET = {
  x: PEN_WIDTH / 2,
  y: PEN_HEIGHT - 24,
  catchRadius: 38,
};

// Yard Microclimate Zones
export const SUN_ZONE = {
  x: 266,
  y: 118,
  radius: 48,
  temp: 0.86,
};

export const SHADE_ZONE = {
  x: 312,
  y: 54,
  radius: 42,
  temp: 0.2,
};

export type EmoteKind =
  | 'none'
  | 'curious'
  | 'alert'
  | 'happy'
  | 'love'
  | 'sleepy'
  | 'sweat'
  | 'warm'
  | 'cool'
  | 'grumpy';

export type CreatureAnim =
  | 'idle'
  | 'walk'
  | 'dance'
  | 'wobble'
  | 'hide'
  | 'bask'
  | 'sleep'
  | 'twirl'
  | 'crouch'
  | 'startle'
  | 'carried';

export interface GrassTuft {
  x: number;
  y: number;
  swayTimer: number;
  swayDir: number;
}

export interface TreatItem {
  tossedAt: number;
  throwTick: number;
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  eaten: boolean;
}

export const MAX_PARTICLES = 32;

export interface Particle {
  kind: 'dot' | 'star' | 'heart';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface ButterflyMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
}

export interface CreatureState {
  x: number;
  y: number;
  z: number; // hop height
  vz: number;
  heading: number; // radians
  speed: number;
  holdingBall: boolean;
  grabCooldown: number;
  emote: EmoteKind;
  emoteTimer: number;
  animState: CreatureAnim;
  animTimer: number;
  victorySpinTimer: number;
  petGlowTimer: number;
  resting: boolean;
  grabbedByHand: boolean;
  distractedTimer: number;
  walkPhase: number;
  antennaPhase: number;
  blinkTimer: number;
  bodyTemp: number; // 0.1..0.95 internal thermoregulation state
  meanEnergy: number;
  meanFatigue: number;
  burstLevel: number; // driven directly by mResponseSpeed & mTowardsTarget
  excitement: number; // driven directly by dopamine & active neuron fraction
}

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rollAngle: number;
  lastThrownTick: number;
  carried: boolean;
}

export type WorldAudioEvent =
  | 'bounce'
  | 'pickup'
  | 'drop'
  | 'praise'
  | 'discourage'
  | 'treat_toss'
  | 'treat_eat'
  | 'pet'
  | 'grab'
  | 'throw'
  | 'fetch_complete'
  | 'rustle'
  | 'wiggle'
  | 'lunge';

export interface SerializedWorld {
  version: number;
  name: string;
  sessionCount: number;
  tick: number;
  brain: SerializedBrain;
  shaper: SerializedShaper;
  creature: {
    x: number;
    y: number;
    heading: number;
    resting: boolean;
    bodyTemp?: number;
  };
}

const CREATURE_NAMES = ['Pip', 'Mochi', 'Bibble', 'Sprout', 'Chitin', 'Nibble', 'Bloop', 'Pebble'];

export const BRIAR_RADIUS = 18;
const BRIAR_RANGE = 84;
const WARNING_DISTANCE = 58;
export type BriarStatus = 'absent' | 'waiting' | 'distant' | 'near' | 'early' | 'warned' | 'brushed';

class BriarPatch {
  readonly cue = { left: 0, right: 0 };
  status: Exclude<BriarStatus, 'absent'> = 'waiting';
  blocked = false;
  coachingTicks = 0;

  constructor(public x: number, public y: number) {}

  moveTo(x: number, y: number): void {
    this.x = Math.max(PEN_BOUNDS.left + BRIAR_RADIUS, Math.min(PEN_BOUNDS.right - BRIAR_RADIUS, x));
    this.y = Math.max(PEN_BOUNDS.top + BRIAR_RADIUS, Math.min(PEN_BOUNDS.bottom - BRIAR_RADIUS, y));
  }

  // A carry into the patch must never count as the pet's own contact.
  interrupt(pet: CreatureState): void {
    this.status = 'waiting';
    this.coachingTicks = 0;
    this.blocked = Math.hypot(this.x - pet.x, this.y - pet.y) <= BRIAR_RADIUS;
  }

  sense(pet: CreatureState) {
    if (pet.grabbedByHand || pet.resting) {
      this.interrupt(pet);
      return;
    }
    const dx = this.x - pet.x;
    const dy = this.y - pet.y;
    const distance = Math.hypot(dx, dy);
    if (this.blocked) {
      if (distance > BRIAR_RADIUS + 6) this.blocked = false;
      return;
    }
    // Require a clear exit for another lesson, but keep sensing on a close return.
    if (distance > BRIAR_RANGE + 8) {
      this.status = 'waiting';
      this.coachingTicks = 0;
    }

    const angle = Math.atan2(dy, dx) - pet.heading;
    const facing = Math.cos(angle);
    if (distance > BRIAR_RANGE || facing <= 0) {
      if (this.status === 'near' || this.status === 'distant') this.status = 'waiting';
      return;
    }
    if (this.status === 'waiting' || this.status === 'near' || this.status === 'distant') {
      this.status = distance <= WARNING_DISTANCE ? 'near' : 'distant';
    }
    const lateral = Math.sin(angle);
    const proximity = 1 - distance / (BRIAR_RANGE * 1.5);
    this.cue.left = proximity * Math.max(0, Math.min(1, facing - 2 * lateral));
    this.cue.right = proximity * Math.max(0, Math.min(1, facing + 2 * lateral));
    return this.cue;
  }
}

export class PlaypenWorld {
  briar: BriarPatch | null = null;

  placeBriar(x: number, y: number): void {
    const patch = new BriarPatch(x, y);
    patch.moveTo(x, y);
    patch.interrupt(this.creature);
    this.briar = patch;
    this.emitAudio('rustle');
  }

  moveBriar(x: number, y: number): void {
    this.briar?.moveTo(x, y);
  }

  warnBriar(): void {
    const patch = this.briar;
    if (!patch || (patch.status !== 'near' && patch.status !== 'distant')) return;
    const cue = patch.sense(this.creature);
    if (!cue) return;
    const distance = Math.hypot(patch.x - this.creature.x, patch.y - this.creature.y);
    const urgency = Math.min(1, (BRIAR_RANGE - distance) / (BRIAR_RANGE - WARNING_DISTANCE));
    patch.status = urgency < 1 ? 'early' : 'warned';
    this.brain.associateBriar(cue, 0.65 * urgency ** 2);
    this.setEmote('alert', 45);
    this.emitAudio('rustle');
  }

  name: string;
  sessionCount = 1;
  tick = 0;
  brain: OrganoidBrain;
  shaper: EpisodeShaper;
  rng: () => number;

  creature: CreatureState;
  ball: BallState;
  treats: TreatItem[] = [];
  readonly particles: Particle[] = [];
  private readonly spareParticles = Array.from({ length: MAX_PARTICLES }, (): Particle => ({
    kind: 'dot', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, color: '', size: 1,
  }));
  readonly bounce = { x: 0, y: 0, tick: -100 };
  butterflies: ButterflyMote[];
  grassTufts: GrassTuft[];

  trainerFeet: { x: number; y: number; catchRadius: number } = { ...TRAINER_FEET };
  trainerStepTimer = 0;
  private nextTreatId = 1;
  private prevBallDist = 999;
  private prevFeetDist = 999;
  private pickupTick = -999;
  private stallTicks = 0;
  private steerMomentum = 0;
  private twirlCooldown = 0;
  private crouchCooldown = 0;
  private lungeBoostTimer = 0;
  private roamTarget: { x: number; y: number; untilTick: number } | null = null;
  private audioQueue: WorldAudioEvent[] = [];

  constructor(options?: {
    name?: string;
    seed?: number;
    brain?: OrganoidBrain;
    shaper?: EpisodeShaper;
    trainerFeet?: { x: number; y: number; catchRadius: number };
  }) {
    const seed = options?.seed ?? Date.now();
    this.rng = createRng(seed);
    this.name = options?.name ?? CREATURE_NAMES[Math.floor(this.rng() * CREATURE_NAMES.length)];
    this.brain = options?.brain ?? new OrganoidBrain(240, undefined, seed);
    this.shaper = options?.shaper ?? new EpisodeShaper();
    if (options?.trainerFeet) {
      this.trainerFeet = { ...options.trainerFeet };
    }

    this.creature = {
      x: PEN_WIDTH / 2 - 20,
      y: PEN_HEIGHT / 2 - 10,
      z: 0,
      vz: 0,
      heading: 0.4,
      speed: 0,
      holdingBall: false,
      grabCooldown: 0,
      emote: 'none',
      emoteTimer: 0,
      animState: 'idle',
      animTimer: 0,
      victorySpinTimer: 0,
      petGlowTimer: 0,
      resting: false,
      grabbedByHand: false,
      distractedTimer: 0,
      walkPhase: 0,
      antennaPhase: 0,
      blinkTimer: 120,
      bodyTemp: this.brain.traits.preferredTemp,
      meanEnergy: 1.0,
      meanFatigue: 0.0,
      burstLevel: 0.0,
      excitement: 0.2,
    };

    this.ball = {
      x: PEN_WIDTH / 2 + 54,
      y: PEN_HEIGHT / 2 - 18,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rollAngle: 0,
      lastThrownTick: -999,
      carried: false,
    };

    this.butterflies = [
      { x: 96, y: 76, vx: 0.36, vy: 0.22, phase: 0, color: '#ffe066' },
      { x: 268, y: 98, vx: -0.28, vy: 0.25, phase: 2.1, color: '#8be9fd' },
    ];

    this.grassTufts = [
      { x: 74, y: 122, swayTimer: 0, swayDir: 1 },
      { x: 138, y: 66, swayTimer: 0, swayDir: -1 },
      { x: 304, y: 158, swayTimer: 0, swayDir: 1 },
      { x: 228, y: 62, swayTimer: 0, swayDir: -1 },
    ];
  }

  consumeAudioEvents(): WorldAudioEvent[] {
    if (this.audioQueue.length === 0) return [];
    const copy = [...this.audioQueue];
    this.audioQueue.length = 0;
    return copy;
  }

  private emitAudio(ev: WorldAudioEvent): void {
    this.audioQueue.push(ev);
  }

  private setEmote(emote: EmoteKind, duration = 70): void {
    this.creature.emote = emote;
    this.creature.emoteTimer = duration;
  }

  private spawnParticles(
    x: number, y: number, color: string, count: number, spread: number,
    kind: Particle['kind'] = 'dot'
  ): void {
    for (let i = 0; i < count; i++) {
      // Existing worlds share this RNG with behavior. Keep all four draws even at capacity.
      const ang = this.rng() * Math.PI * 2;
      const spd = (0.3 + this.rng() * 0.9) * spread;
      const life = 18 + Math.floor(this.rng() * 14);
      const size = this.rng() < 0.4 ? 2 : 1;
      const p = this.spareParticles.pop();
      if (!p) continue;
      p.kind = kind;
      p.x = x;
      p.y = y;
      if (kind === 'dot') {
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd - 0.6;
      } else {
        // Emit mirrored pairs in a fan, clear of the face and emote.
        const side = i % 2 === 0 ? -1 : 1;
        const pair = Math.floor(i / 2);
        // Reward sprites follow the moving companion. Dots use world coordinates.
        p.x = x - this.creature.x + side * 9;
        p.y = y - this.creature.y;
        if (kind === 'heart') {
          p.vx = side * (0.3 + pair * 0.65);
          p.vy = -1.9 + pair * 0.42 - spd * 0.15;
        } else {
          const offset = pair - 1.5;
          p.vx = side * (1.55 - Math.abs(offset) * 0.45 + spd * 0.2);
          p.vy = offset * 0.85 - 0.65;
        }
      }
      p.life = life;
      p.maxLife = life;
      p.color = color;
      p.size = size;
      this.particles.push(p);
    }
  }

  getLocalTemperature(x: number, y: number): number {
    const sunDist = Math.hypot(x - SUN_ZONE.x, y - SUN_ZONE.y);
    const shadeDist = Math.hypot(x - SHADE_ZONE.x, y - SHADE_ZONE.y);
    let temp = 0.5;
    if (sunDist < SUN_ZONE.radius) {
      temp += (SUN_ZONE.temp - 0.5) * (1 - sunDist / SUN_ZONE.radius);
    }
    if (shadeDist < SHADE_ZONE.radius) {
      temp += (SHADE_ZONE.temp - 0.5) * (1 - shadeDist / SHADE_ZONE.radius);
    }
    return Math.max(0.15, Math.min(0.92, temp));
  }

  throwBall(targetX: number, targetY: number): void {
    this.shaper.beginThrow();
    const clampedX = Math.max(PEN_BOUNDS.left + 12, Math.min(PEN_BOUNDS.right - 12, targetX));
    const clampedY = Math.max(PEN_BOUNDS.top + 12, Math.min(PEN_BOUNDS.bottom - 14, targetY));

    if (this.creature.holdingBall) {
      this.creature.holdingBall = false;
      this.creature.grabCooldown = 25;
    }

    this.ball.carried = false;
    this.ball.x = this.trainerFeet.x + (this.rng() * 8 - 4);
    this.ball.y = Math.max(PEN_BOUNDS.top + 8, Math.min(PEN_BOUNDS.bottom - 6, this.trainerFeet.y - 6));
    this.ball.z = 8;

    const dx = clampedX - this.ball.x;
    const dy = clampedY - this.ball.y;
    const flightFrames = 26;
    this.ball.vx = dx / flightFrames;
    this.ball.vy = dy / flightFrames;
    this.ball.vz = 2.6;
    this.ball.lastThrownTick = this.tick;

    this.trainerStepTimer = 18;
    this.creature.resting = false;
    this.creature.distractedTimer = 0;
    this.roamTarget = null;
    if (this.creature.animState === 'hide' || this.creature.animState === 'bask' || this.creature.animState === 'sleep') {
      this.creature.animState = 'idle';
      this.creature.animTimer = 0;
    }
    this.emitAudio('throw');

    if (this.creature.meanFatigue < 0.72) {
      this.setEmote('alert', 45);
    }
  }

  tossTreat(targetX?: number, targetY?: number): void {
    const tx =
      targetX ??
      Math.max(
        PEN_BOUNDS.left + 18,
        Math.min(PEN_BOUNDS.right - 18, this.creature.x + (this.rng() * 34 - 17))
      );
    const ty =
      targetY ??
      Math.max(
        PEN_BOUNDS.top + 18,
        Math.min(PEN_BOUNDS.bottom - 18, this.creature.y + (this.rng() * 28 - 14))
      );

    const startX = this.trainerFeet.x;
    const startY = this.trainerFeet.y - 6;
    const frames = 22;

    this.treats.push({
      tossedAt: this.tick,
      throwTick: this.ball.lastThrownTick,
      id: this.nextTreatId++,
      x: startX,
      y: startY,
      z: 6,
      vx: (tx - startX) / frames,
      vy: (ty - startY) / frames,
      vz: 2.3,
      eaten: false,
    });

    this.trainerStepTimer = 15;
    this.creature.resting = false;
    this.roamTarget = null;
    this.emitAudio('treat_toss');
  }

  praise(): { credited: EpisodeMilestone[]; progressHighlight: EpisodeMilestone | null } {
    this.brain.applyReward(0.65);
    const res = this.shaper.receiveReward(
      this.tick,
      0.65,
      this.tick - this.ball.lastThrownTick < 900 || this.creature.holdingBall,
      this.tick,
      this.ball.lastThrownTick
    );

    this.setEmote('happy', 65);
    this.spawnParticles(this.creature.x, this.creature.y - 12, '#ffe066', 8, 1.3, 'star');
    if (this.creature.z === 0) {
      this.creature.vz = 1.65;
    }
    this.creature.animState = 'dance';
    this.creature.animTimer = 42;
    if (res.progressHighlight === 'DROP_NEAR_FEET' || res.progressHighlight === 'CARRY_TOWARD_FEET') {
      this.creature.victorySpinTimer = 26;
    }
    this.emitAudio('praise');
    return res;
  }

  discourage(): void {
    this.brain.applyReward(-0.55);
    this.shaper.receiveDiscourage(this.tick, 0.55);
    this.stallTicks = 0;
    this.lungeBoostTimer = 0;
    this.creature.distractedTimer = 0;
    this.roamTarget = null;
    this.creature.resting = false;
    this.creature.animState = 'startle';
    this.creature.animTimer = 28;
    this.setEmote('grumpy', 60);
    // Gently re-orient away from stuck edge if lingering near a fence
    const edgeDist = Math.min(
      this.creature.x - PEN_BOUNDS.left,
      PEN_BOUNDS.right - this.creature.x,
      this.creature.y - PEN_BOUNDS.top,
      PEN_BOUNDS.bottom - this.creature.y
    );
    if (edgeDist < 24) {
      this.creature.heading = Math.atan2(
        PEN_HEIGHT / 2 - 10 - this.creature.y,
        PEN_WIDTH / 2 - this.creature.x
      );
    }
    this.spawnParticles(this.creature.x, this.creature.y - 10, '#9eb5d9', 5, 0.9);
    this.emitAudio('discourage');
  }

  startGrab(): void {
    this.briar?.interrupt(this.creature);
    this.creature.grabbedByHand = true;
    this.creature.resting = false;
    this.creature.animState = 'carried';
    this.creature.animTimer = 0;
    this.creature.z = Math.max(this.creature.z, 12);
    this.creature.vz = 0;
    this.creature.speed = 0;
    this.stallTicks = 0;
    this.lungeBoostTimer = 0;
    this.roamTarget = null;
    this.setEmote('alert', 28);
    this.emitAudio('grab');
  }

  moveGrab(x: number, y: number): void {
    if (!this.creature.grabbedByHand) return;
    const clampedX = Math.max(PEN_BOUNDS.left + 10, Math.min(PEN_BOUNDS.right - 10, x));
    const clampedY = Math.max(PEN_BOUNDS.top + 10, Math.min(PEN_BOUNDS.bottom - 6, y));
    const dx = clampedX - this.creature.x;
    const dy = clampedY - this.creature.y;
    if (Math.hypot(dx, dy) > 0.6) {
      this.creature.heading = Math.atan2(dy, dx);
    }
    this.creature.x = clampedX;
    this.creature.y = clampedY;
    this.creature.z = 12;
    this.creature.animState = 'carried';
    if (this.creature.holdingBall) {
      this.ball.x = this.creature.x + Math.cos(this.creature.heading) * 10;
      this.ball.y = this.creature.y + Math.sin(this.creature.heading) * 10;
      this.ball.z = 15;
    }
  }

  endGrab(): void {
    if (!this.creature.grabbedByHand) return;
    this.briar?.interrupt(this.creature);
    this.creature.grabbedByHand = false;
    this.creature.animState = 'idle';
    this.creature.animTimer = 0;
    this.creature.vz = 0.35;
    this.spawnParticles(this.creature.x, this.creature.y + 2, '#d8f0a8', 4, 0.7);
  }

  petCreature(): void {
    this.brain.applyReward(0.25);
    this.brain.restRecover(0.05, 0.08);
    this.shaper.receiveReward(this.tick, 0.25, false, this.tick, this.ball.lastThrownTick);
    this.creature.petGlowTimer = 45;
    this.creature.animState = 'wobble';
    this.creature.animTimer = 32;
    this.setEmote('love', 60);
    this.spawnParticles(this.creature.x, this.creature.y - 10, '#ff77a8', 6, 1.0, 'heart');
    this.emitAudio('pet');
  }

  toggleRest(): boolean {
    this.creature.resting = !this.creature.resting;
    if (this.creature.resting) {
      this.creature.animState = 'sleep';
      this.setEmote('sleepy', 90);
    } else {
      this.creature.animState = 'idle';
      this.setEmote('alert', 35);
    }
    return this.creature.resting;
  }

  private normalizeAngle(a: number): number {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  setTrainerFeet(pos: { x: number; y: number; catchRadius?: number }): void {
    this.trainerFeet = {
      x: pos.x,
      y: pos.y,
      catchRadius: pos.catchRadius ?? this.trainerFeet.catchRadius,
    };
  }

  step(learningEnabled = true): { completedFetchThisTick: boolean } {
    this.tick++;
    let completedFetchThisTick = false;

    if (this.trainerStepTimer > 0) this.trainerStepTimer--;
    if (this.creature.emoteTimer > 0) {
      this.creature.emoteTimer--;
      if (this.creature.emoteTimer === 0) this.creature.emote = 'none';
    }
    if (this.creature.animTimer > 0) {
      const prevAnim = this.creature.animState;
      this.creature.animTimer--;
      if (this.creature.animTimer === 0 && !this.creature.resting && !this.creature.grabbedByHand) {
        this.creature.animState = 'idle';
        if (prevAnim === 'crouch') {
          this.lungeBoostTimer = 16;
          this.creature.vz = Math.max(this.creature.vz, 1.1);
          this.spawnParticles(this.creature.x, this.creature.y + 3, '#fff0b3', 4, 0.9);
          this.emitAudio('lunge');
        }
      }
    }
    if (this.creature.victorySpinTimer > 0) this.creature.victorySpinTimer--;
    if (this.creature.petGlowTimer > 0) this.creature.petGlowTimer--;
    if (this.creature.grabCooldown > 0) this.creature.grabCooldown--;
    if (this.creature.distractedTimer > 0) this.creature.distractedTimer--;
    if (this.twirlCooldown > 0) this.twirlCooldown--;
    if (this.crouchCooldown > 0) this.crouchCooldown--;
    if (this.lungeBoostTimer > 0) this.lungeBoostTimer--;

    this.creature.blinkTimer--;
    if (this.creature.blinkTimer < -6) {
      this.creature.blinkTimer = 110 + Math.floor(this.rng() * 140);
    }

    // Update fluttering butterflies
    for (const bf of this.butterflies) {
      bf.phase += 0.14;
      bf.x += bf.vx + Math.sin(bf.phase * 0.7) * 0.25;
      bf.y += bf.vy + Math.cos(bf.phase) * 0.2;
      if (bf.x < PEN_BOUNDS.left + 8 || bf.x > PEN_BOUNDS.right - 8) bf.vx *= -1;
      if (bf.y < PEN_BOUNDS.top + 8 || bf.y > PEN_BOUNDS.bottom - 24) bf.vy *= -1;
    }

    // Decay tall grass tuft sway & check creature rustling through grass
    let nearProp = 0;
    let nearestTuft: GrassTuft | null = null;
    for (const tuft of this.grassTufts) {
      if (tuft.swayTimer > 0) tuft.swayTimer--;
      const d = Math.hypot(tuft.x - this.creature.x, tuft.y - this.creature.y);
      if (d < 26) {
        nearProp = Math.max(nearProp, 1 - d / 26);
        nearestTuft = tuft;
        if (d < 13 && this.creature.speed > 0.4 && tuft.swayTimer === 0) {
          tuft.swayTimer = 22;
          tuft.swayDir = Math.cos(this.creature.heading) >= 0 ? 1 : -1;
          this.spawnParticles(tuft.x, tuft.y - 3, '#9bd873', 3, 0.7);
          this.emitAudio('rustle');
        }
      }
    }

    // Update active treats
    let nearestTreat: TreatItem | null = null;
    let nearestTreatDist = 9999;
    for (const tr of this.treats) {
      if (tr.eaten) continue;
      if (tr.z > 0 || Math.abs(tr.vx) > 0.05 || Math.abs(tr.vy) > 0.05) {
        tr.x += tr.vx;
        tr.y += tr.vy;
        tr.z += tr.vz;
        tr.vz -= 0.22;
        if (tr.z <= 0) {
          tr.z = 0;
          tr.vx *= 0.35;
          tr.vy *= 0.35;
          if (Math.abs(tr.vz) > 0.6) {
            tr.vz = -tr.vz * 0.35;
          } else {
            tr.vz = 0;
            tr.vx = 0;
            tr.vy = 0;
          }
        }
      }
      const d = Math.hypot(tr.x - this.creature.x, tr.y - this.creature.y);
      if (d < nearestTreatDist) {
        nearestTreatDist = d;
        nearestTreat = tr;
      }
      if (d < 13 && tr.z < 6) {
        tr.eaten = true;
        this.brain.applyReward(1.0);
        this.brain.restRecover(0.28, 0.35);
        this.shaper.receiveReward(
          this.tick,
          1.0,
          this.tick - this.ball.lastThrownTick < 900 || this.creature.holdingBall,
          tr.tossedAt,
          tr.throwTick
        );
        this.setEmote('love', 80);
        this.creature.animState = 'dance';
        this.creature.animTimer = 46;
        this.spawnParticles(tr.x, tr.y - 4, '#ff9f43', 10, 1.5);
        this.spawnParticles(tr.x, tr.y - 4, '#ff77a8', 5, 1.1, 'heart');
        this.creature.vz = 1.8;
        this.emitAudio('treat_eat');
      }
    }
    this.treats = this.treats.filter((t) => !t.eaten);

    // Update Ball physics if not carried
    if (!this.ball.carried) {
      this.ball.x += this.ball.vx;
      this.ball.y += this.ball.vy;
      this.ball.z += this.ball.vz;
      if (this.ball.z > 0 || this.ball.vz !== 0) {
        this.ball.vz -= 0.2;
        if (this.ball.z <= 0) {
          this.ball.z = 0;
          if (Math.abs(this.ball.vz) > 0.55) {
            this.ball.vz = -this.ball.vz * 0.48;
            this.bounce.tick = this.tick;
            this.emitAudio('bounce');
          } else {
            this.ball.vz = 0;
          }
        }
      }
      const groundFriction = this.ball.z > 0 ? 0.992 : 0.935;
      this.ball.vx *= groundFriction;
      this.ball.vy *= groundFriction;
      if (Math.hypot(this.ball.vx, this.ball.vy) < 0.03 && this.ball.z === 0) {
        this.ball.vx = 0;
        this.ball.vy = 0;
      }
      this.ball.rollAngle += Math.hypot(this.ball.vx, this.ball.vy) * 0.25;

      if (this.ball.x < PEN_BOUNDS.left + 6) {
        this.ball.x = PEN_BOUNDS.left + 6;
        this.ball.vx = Math.abs(this.ball.vx) * 0.7;
      } else if (this.ball.x > PEN_BOUNDS.right - 6) {
        this.ball.x = PEN_BOUNDS.right - 6;
        this.ball.vx = -Math.abs(this.ball.vx) * 0.7;
      }
      if (this.ball.y < PEN_BOUNDS.top + 6) {
        this.ball.y = PEN_BOUNDS.top + 6;
        this.ball.vy = Math.abs(this.ball.vy) * 0.7;
      } else if (this.ball.y > PEN_BOUNDS.bottom - 6) {
        this.ball.y = PEN_BOUNDS.bottom - 6;
        this.ball.vy = -Math.abs(this.ball.vy) * 0.7;
      }

      if (this.bounce.tick === this.tick) {
        this.bounce.x = this.ball.x;
        this.bounce.y = this.ball.y + 3;
      }
    }

    // Internal Thermoregulation update
    const ambientTemp = this.getLocalTemperature(this.creature.x, this.creature.y);
    const metabolicHeat = this.creature.speed * 0.0012;
    this.creature.bodyTemp += (ambientTemp + metabolicHeat - this.creature.bodyTemp) * 0.008;
    const tempDelta = this.creature.bodyTemp - this.brain.traits.preferredTemp;
    const thermalStress = Math.max(0, Math.abs(tempDelta) - 0.12) * 3.0;

    let thermalLeft = 0;
    let thermalRight = 0;
    if (thermalStress > 0.08) {
      // Too hot -> seek cool shade; too cold -> seek warm sunlit patch
      const target = tempDelta > 0 ? SHADE_ZONE : SUN_ZONE;
      const tAng = this.normalizeAngle(
        Math.atan2(target.y - this.creature.y, target.x - this.creature.x) - this.creature.heading
      );
      if (tAng < -0.1) thermalLeft = Math.min(1, Math.abs(tAng) * thermalStress);
      if (tAng > 0.1) thermalRight = Math.min(1, Math.abs(tAng) * thermalStress);
    }

    // Geometry relative to creature
    const dxBall = this.ball.x - this.creature.x;
    const dyBall = this.ball.y - this.creature.y;
    const ballDist = Math.hypot(dxBall, dyBall);
    const ballAngleDiff = this.normalizeAngle(Math.atan2(dyBall, dxBall) - this.creature.heading);

    const feetTargetY =
      this.trainerFeet.y > PEN_BOUNDS.bottom - 20
        ? this.trainerFeet.y - 14
        : this.trainerFeet.y;
    const dxFeet = this.trainerFeet.x - this.creature.x;
    const dyFeet = feetTargetY - this.creature.y;
    const feetDist = Math.hypot(dxFeet, dyFeet);
    const feetAngleDiff = this.normalizeAngle(Math.atan2(dyFeet, dxFeet) - this.creature.heading);

    const ballRecent = this.tick - this.ball.lastThrownTick < 320;
    const nearestBf = this.butterflies.reduce((best, bf) => {
      const d = Math.hypot(bf.x - this.creature.x, bf.y - this.creature.y);
      return d < best.d ? { bf, d } : best;
    }, { bf: this.butterflies[0], d: 9999 });

    if (nearestBf.d < 32) {
      nearProp = Math.max(nearProp, 1 - nearestBf.d / 32);
    }

    // Autonomous curiosity / yard interaction when idle (so creature never just sits waiting!)
    if (
      !this.creature.holdingBall &&
      !this.creature.resting &&
      !ballRecent &&
      this.creature.distractedTimer === 0 &&
      this.rng() < 0.004 * this.brain.traits.curiosity
    ) {
      if (nearestBf.d < 95) {
        this.creature.distractedTimer = 95;
        this.setEmote('curious', 65);
      }
    }

    if (
      !this.creature.holdingBall &&
      !this.creature.resting &&
      !ballRecent &&
      (!this.roamTarget || this.tick > this.roamTarget.untilTick)
    ) {
      // Pick an interesting natural destination: grass tuft, sunlit spot, shade, or yard wander
      const roll = this.rng();
      const tuftChance = this.brain.traits.creatureType === 'bug' ? 0.45 : 0.3;
      if (roll < tuftChance) {
        const tuft = this.grassTufts[Math.floor(this.rng() * this.grassTufts.length)];
        this.roamTarget = { x: tuft.x, y: tuft.y, untilTick: this.tick + 180 };
      } else if (roll < 0.6) {
        const zone = this.brain.traits.preferredTemp > 0.52 ? SUN_ZONE : SHADE_ZONE;
        this.roamTarget = {
          x: zone.x + (this.rng() * 24 - 12),
          y: zone.y + (this.rng() * 24 - 12),
          untilTick: this.tick + 210,
        };
      } else {
        this.roamTarget = {
          x: PEN_BOUNDS.left + 28 + this.rng() * (PEN_WIDTH - 112),
          y: PEN_BOUNDS.top + 24 + this.rng() * (PEN_HEIGHT - 96),
          untilTick: this.tick + 160,
        };
      }
    }

    // Resting recovery
    if (this.creature.resting) {
      this.brain.restRecover(0.004, 0.006);
      this.creature.animState = 'sleep';
      if (this.tick % 90 === 0 && this.creature.emote === 'none') {
        this.setEmote('sleepy', 65);
      }
      if (this.creature.meanFatigue < 0.12 && this.creature.meanEnergy > 0.92) {
        this.creature.resting = false;
        this.creature.animState = 'idle';
      }
    }

    // Sensory input to OrganoidBrain (treats & yard curiosity flow through sensors, not JS steering overrides)
    const ballVis = Math.max(0.35, 1 - ballDist / 360);
    const feetVis = Math.max(0.35, 1 - feetDist / 360);
    const nearTrainerMat = feetDist < this.trainerFeet.catchRadius + 16;
    const rawWallDist = Math.min(
      this.creature.x - PEN_BOUNDS.left,
      PEN_BOUNDS.right - this.creature.x,
      this.creature.y - PEN_BOUNDS.top,
      PEN_BOUNDS.bottom - this.creature.y
    );
    const wallDist = nearTrainerMat && this.creature.holdingBall ? 99 : rawWallDist;
    const wallSense = Math.max(0, 1 - wallDist / 24);

    let treatLeft = 0;
    let treatRight = 0;
    let treatNearBoost = 0;
    if (nearestTreat && nearestTreatDist < 130 && !this.creature.holdingBall) {
      const treatAng = this.normalizeAngle(
        Math.atan2(nearestTreat.y - this.creature.y, nearestTreat.x - this.creature.x) -
          this.creature.heading
      );
      const scent = Math.max(0.45, 1 - nearestTreatDist / 140);
      if (treatAng < -0.06) treatLeft = scent * Math.min(1, 0.35 + Math.abs(treatAng) * 0.9);
      if (treatAng > 0.06) treatRight = scent * Math.min(1, 0.35 + Math.abs(treatAng) * 0.9);
      if (nearestTreatDist < 36) treatNearBoost = 0.65;
    } else if (this.creature.distractedTimer > 0) {
      const bfAng = this.normalizeAngle(
        Math.atan2(nearestBf.bf.y - this.creature.y, nearestBf.bf.x - this.creature.x) -
          this.creature.heading
      );
      if (bfAng < -0.08) treatLeft = Math.min(0.6, Math.abs(bfAng) * 0.7);
      if (bfAng > 0.08) treatRight = Math.min(0.6, Math.abs(bfAng) * 0.7);
    } else if (!this.creature.holdingBall && !ballRecent && ballDist > 90 && this.roamTarget && thermalStress < 0.2) {
      const rDist = Math.hypot(this.roamTarget.x - this.creature.x, this.roamTarget.y - this.creature.y);
      if (rDist > 12) {
        const rAng = this.normalizeAngle(
          Math.atan2(this.roamTarget.y - this.creature.y, this.roamTarget.x - this.creature.x) -
            this.creature.heading
        );
        if (rAng < -0.08) treatLeft = Math.min(0.45, Math.abs(rAng) * 0.55);
        if (rAng > 0.08) treatRight = Math.min(0.45, Math.abs(rAng) * 0.55);
      }
    }

    // Task 9 FEP predictability signal: rises on wall collisions (>0.7) or active chase/carry stalls
    const activePlay = ballRecent || this.creature.holdingBall;
    const progressMade = this.creature.holdingBall
      ? this.prevFeetDist - feetDist > 0.12
      : this.prevBallDist - ballDist > 0.12;
    if (activePlay && !progressMade && !this.creature.resting) {
      this.stallTicks++;
    } else {
      this.stallTicks = Math.max(0, this.stallTicks - 2);
    }
    const wallUnpred = wallSense > 0.7 ? Math.min(1, (wallSense - 0.7) * 3.0) : 0;
    const stallUnpred = this.stallTicks > 120 ? Math.min(0.85, (this.stallTicks - 120) / 140) : 0;
    const fepUnpredictability = Math.max(wallUnpred, stallUnpred);

    const profile = this.brain.getBrainProfile();
    const synapticMaturity = Math.max(
      0,
      Math.min(
        1,
        (profile.ballTrackingStrength - 0.3) * 1.4 +
          profile.towardsTargetStrength * 0.7 +
          Math.min(0.4, this.shaper.fetchSuccessCount * 0.08)
      )
    );

    const motorBias = this.shaper.computeMotorBias({
      ballVisible: ballDist < 280,
      ballDist,
      ballAngleDiff,
      holdingBall: this.creature.holdingBall,
      feetDist,
      feetAngleDiff,
      ballRecentlyThrown: ballRecent,
      fatigue: this.creature.meanFatigue,
      distracted: this.creature.distractedTimer > 0,
      resting: this.creature.resting,
      synapticMaturity,
    });
    this.brain.setMotorBias(motorBias);

    const briarCue = this.briar?.sense(this.creature);
    if (this.briar?.status === 'near') this.briar.coachingTicks++;
    const motor = this.brain.step(
      {
        briar: briarCue,
        ballLeft: ballAngleDiff < -0.06 ? ballVis * Math.min(1, 0.3 + Math.abs(ballAngleDiff) * 0.9) : 0,
        ballRight: ballAngleDiff > 0.06 ? ballVis * Math.min(1, 0.3 + Math.abs(ballAngleDiff) * 0.9) : 0,
        ballNear: this.creature.holdingBall ? 0 : Math.max(treatNearBoost, 1 - ballDist / 70),
        holding: this.creature.holdingBall ? 1.0 : 0.0,
        feetLeft: feetAngleDiff < -0.06 ? feetVis * Math.min(1, 0.3 + Math.abs(feetAngleDiff) * 0.9) : 0,
        feetRight: feetAngleDiff > 0.06 ? feetVis * Math.min(1, 0.3 + Math.abs(feetAngleDiff) * 0.9) : 0,
        feetNear: Math.max(0, 1 - feetDist / 90),
        wall: wallSense,
        thermalLeft,
        thermalRight,
        thermalStress: Math.min(1, thermalStress),
        propNear: nearProp,
        treatLeft,
        treatRight,
        fepUnpredictability,
      },
      learningEnabled
    );

    this.creature.meanEnergy = motor.meanEnergy;
    this.creature.meanFatigue = motor.meanFatigue;
    this.creature.burstLevel = Math.min(1, (motor.responseSpeed + motor.towardsTarget) * 6.5);
    this.creature.excitement = Math.min(
      1,
      motor.dopamineLevel * 0.6 + motor.activeFraction * 0.8 + motor.dance * 2.0
    );

    // Brain-triggered expressive animations & SkillSkeleton quirks (twirl-before-dash, crouch-then-lunge)
    const sk = this.brain.skillDriver.skeleton;
    if (this.creature.grabbedByHand) {
      this.creature.animState = 'carried';
    } else if (!this.creature.resting && this.creature.animTimer === 0) {
      if (
        !this.creature.holdingBall &&
        ballRecent &&
        ballDist >= 22 &&
        ballDist <= 42 &&
        Math.abs(ballAngleDiff) < 0.7 &&
        sk.engageTarget.stallWindup > 0.25 &&
        motor.engageTarget > 0.036 &&
        this.crouchCooldown === 0
      ) {
        this.creature.animState = 'crouch';
        this.creature.animTimer = Math.round(8 + sk.engageTarget.stallWindup * 10);
        this.crouchCooldown = 140;
        this.brain.skillDriver.recordUsage('stallLunge', 0.6);
      } else if (
        !this.creature.holdingBall &&
        ballRecent &&
        ballDist >= 62 &&
        ballDist <= 130 &&
        sk.towardsTarget.preDashTwirl > 0.25 &&
        motor.towardsTarget > 0.04 &&
        this.twirlCooldown === 0
      ) {
        this.creature.animState = 'twirl';
        this.creature.animTimer = Math.round(10 + sk.towardsTarget.preDashTwirl * 10);
        this.twirlCooldown = 160;
        this.brain.skillDriver.recordUsage('twirl', 0.55);
        this.emitAudio('wiggle');
      } else if (
        !ballRecent &&
        !this.creature.holdingBall &&
        motor.dance > 0.068 &&
        this.brain.traits.playfulness > 0.35 &&
        (motor.dopamineLevel > 0.15 || this.tick % 90 < 12)
      ) {
        this.creature.animState = 'dance';
        this.creature.animTimer = 36;
        if (this.creature.z === 0) this.creature.vz = 1.2;
      } else if (motor.hide > 0.065 && nearestTuft && !this.creature.holdingBall && !ballRecent) {
        this.creature.animState = 'hide';
        this.creature.animTimer = 60;
        nearestTuft.swayTimer = 20;
      } else if (motor.wobble > 0.072 && !this.creature.holdingBall && nearProp > 0.25) {
        this.creature.animState = 'wobble';
        this.creature.animTimer = 28;
      } else if (
        !ballRecent &&
        !this.creature.holdingBall &&
        Math.abs(tempDelta) < 0.08 &&
        ambientTemp > 0.68 &&
        this.brain.traits.preferredTemp > 0.5 &&
        motor.rest > 0.025 &&
        motor.towardsTarget < 0.045
      ) {
        this.creature.animState = 'bask';
        this.creature.animTimer = 75;
        if (this.creature.emote === 'none') {
          this.setEmote('warm', 50);
        }
      } else if (this.creature.speed > 0.3) {
        this.creature.animState = 'walk';
      } else {
        this.creature.animState = 'idle';
      }
    }

    if (this.creature.meanFatigue > 0.72 && this.tick % 140 === 0 && !this.creature.resting) {
      this.setEmote('sweat', 65);
    }

    // Creature hop physics (skip gravity while held in player's hand)
    if (!this.creature.grabbedByHand && (this.creature.z > 0 || this.creature.vz !== 0)) {
      this.creature.z += this.creature.vz;
      this.creature.vz -= 0.18;
      if (this.creature.z <= 0) {
        this.creature.z = 0;
        this.creature.vz = 0;
      }
    }

    // Locomotion driven natively by Organoid motor pools + SkillSkeleton personal style
    if (this.creature.grabbedByHand) {
      this.creature.speed = 0;
      if (this.tick % 22 === 4) this.emitAudio('wiggle');
    } else if (this.creature.victorySpinTimer > 0) {
      this.creature.heading += 0.25;
      this.creature.speed = 0.2;
    } else if (this.creature.animState === 'twirl') {
      this.creature.heading = this.normalizeAngle(this.creature.heading + 0.44);
      this.creature.speed = 0.55;
      this.creature.x += Math.cos(this.creature.heading) * 0.45;
      this.creature.y += Math.sin(this.creature.heading) * 0.45;
    } else if (this.creature.animState === 'crouch') {
      this.creature.speed = 0.06;
    } else if (this.creature.animState === 'startle') {
      this.creature.speed = 0.04;
    } else if (this.creature.animState === 'hide' || this.creature.animState === 'bask') {
      this.creature.speed = 0.05;
    } else if (!this.creature.resting) {
      const turnDiff = motor.turnRight - motor.turnLeft;
      const rawTurn = turnDiff * 1.65 * sk.towardsTarget.turnResponsiveness;
      this.steerMomentum =
        this.steerMomentum * sk.towardsTarget.steerFollowThrough +
        rawTurn * (1 - sk.towardsTarget.steerFollowThrough * 0.45);
      let turnDelta = Math.max(-0.24, Math.min(0.24, this.steerMomentum));
      if (Math.abs(turnDiff) > 0.015) {
        this.brain.skillDriver.recordUsage('sweepSteer', 0.06);
      }

      const fwdDrive = Math.max(0, motor.forward - 0.018) * 12.0;
      const tgtDrive = Math.max(0, motor.towardsTarget - 0.018) * 16.5;
      const spdDrive =
        Math.max(0, motor.responseSpeed - 0.018) * 16.0 * sk.responseSpeed.burstGain;
      if (spdDrive > 0.35) {
        this.brain.skillDriver.recordUsage('burstSprint', 0.08);
      }
      let moveSpeed =
        (sk.responseSpeed.cruiseFloor + fwdDrive + tgtDrive + spdDrive) *
        Math.max(0.75, 1.0 - Math.abs(turnDiff) * 2.5);

      if (this.lungeBoostTimer > 0) {
        moveSpeed *= sk.engageTarget.lungePower;
      }

      if (wallSense > 0.45 && (!this.creature.holdingBall || !nearTrainerMat) && (this.creature.holdingBall || ballDist > 45)) {
        const centerAng = this.normalizeAngle(
          Math.atan2(PEN_HEIGHT / 2 - 10 - this.creature.y, PEN_WIDTH / 2 - this.creature.x) -
            this.creature.heading
        );
        turnDelta += centerAng * 0.16 * wallSense;
      }

      const fatigueThrottle = Math.max(0.32, 1.0 - this.creature.meanFatigue * 0.55);
      moveSpeed *= fatigueThrottle;

      if (this.brain.traits.creatureType === 'squid') {
        const jetPulse = 0.72 + Math.max(0, Math.sin(this.tick * 0.22)) * 0.56;
        moveSpeed *= jetPulse;
      } else if (sk.responseSpeed.strideRhythm > 0.18) {
        const rhythmAmp = sk.responseSpeed.strideRhythm * 0.45;
        moveSpeed *= 1.0 - rhythmAmp * 0.35 + Math.sin(this.tick * 0.2) * rhythmAmp;
      }
      if (this.brain.traits.creatureType === 'fairy') {
        moveSpeed *= 1.04;
      }

      if (this.creature.burstLevel > 0.65 && this.tick % 9 === 0 && moveSpeed > 1.15) {
        this.spawnParticles(this.creature.x, this.creature.y + 4, '#d8f0a8', 1, 0.45);
      }

      this.creature.heading = this.normalizeAngle(this.creature.heading + turnDelta);
      this.creature.speed = moveSpeed;
      this.creature.x += Math.cos(this.creature.heading) * moveSpeed;
      this.creature.y += Math.sin(this.creature.heading) * moveSpeed;
      this.creature.walkPhase += moveSpeed * 0.35;
    } else {
      this.creature.speed = 0;
    }

    this.creature.antennaPhase +=
      this.creature.animState === 'wobble' || this.creature.animState === 'carried'
        ? 0.42
        : 0.1 + this.creature.excitement * 0.14;

    // Keep creature inside pen fence
    this.creature.x = Math.max(PEN_BOUNDS.left + 8, Math.min(PEN_BOUNDS.right - 8, this.creature.x));
    this.creature.y = Math.max(PEN_BOUNDS.top + 8, Math.min(PEN_BOUNDS.bottom - 4, this.creature.y));

    const patch = this.briar;
    if (patch && !patch.blocked && patch.status !== 'brushed' &&
        !this.creature.resting && !this.creature.grabbedByHand &&
        Math.hypot(this.creature.x - patch.x, this.creature.y - patch.y) <= BRIAR_RADIUS) {
      patch.status = 'brushed';
      if (learningEnabled && briarCue) this.brain.associateBriar(briarCue, 0.35);
      this.setEmote('grumpy', 50);
      this.emitAudio('rustle');
    }

    const newBallDist = Math.hypot(this.ball.x - this.creature.x, this.ball.y - this.creature.y);
    const newFeetDist = Math.hypot(
      this.trainerFeet.x - this.creature.x,
      feetTargetY - this.creature.y
    );

    if (!this.creature.holdingBall) {
      if (Math.abs(ballAngleDiff) < 0.45 && (ballRecent || newBallDist < 120)) {
        this.shaper.recordMilestone('NOTICE_BALL', this.tick, 0.9);
      }
      if (this.prevBallDist - newBallDist > 0.5 && newBallDist < 170) {
        this.shaper.recordMilestone('APPROACH_BALL', this.tick, 1.0);
      }
      if (newBallDist < 18 && this.ball.z < 10 && !this.creature.grabbedByHand) {
        this.shaper.recordMilestone('TOUCH_BALL', this.tick, 1.0);
        if (
          this.creature.grabCooldown === 0 &&
          (motor.grab > 0.045 || motor.engageTarget > sk.engageTarget.commitThreshold)
        ) {
          this.creature.holdingBall = true;
          this.ball.carried = true;
          this.pickupTick = this.tick;
          this.shaper.recordMilestone('PICKUP_BALL', this.tick, 1.0);
          this.emitAudio('pickup');
          this.spawnParticles(this.ball.x, this.ball.y, '#ffffff', 4, 0.8);
        } else {
          this.ball.vx += Math.cos(this.creature.heading) * 0.22;
          this.ball.vy += Math.sin(this.creature.heading) * 0.22;
          if (this.tick % 12 === 0) this.emitAudio('bounce');
        }
      }
    } else {
      const mouthOffset = 10;
      this.ball.x = this.creature.x + Math.cos(this.creature.heading) * mouthOffset;
      this.ball.y = this.creature.y + Math.sin(this.creature.heading) * mouthOffset;
      this.ball.z = 3 + this.creature.z;
      this.ball.vx = 0;
      this.ball.vy = 0;

      if (this.prevFeetDist - newFeetDist > 0.35) {
        this.shaper.recordMilestone('CARRY_TOWARD_FEET', this.tick, 1.0);
      }

      const heldFor = this.tick - this.pickupTick;
      const nearFeet = newFeetDist <= this.trainerFeet.catchRadius;
      const wantDropNearFeet = nearFeet && motor.drop > 0.06 && heldFor > 8;
      const prematureDrop =
        !nearFeet &&
        heldFor > 45 + this.shaper.affinities.holdPatience * 260 &&
        motor.drop > 0.22 &&
        this.shaper.affinities.carryToFeet < 0.35;

      if (wantDropNearFeet || prematureDrop) {
        this.creature.holdingBall = false;
        this.creature.grabCooldown = 45;
        this.ball.carried = false;
        this.ball.vz = 1.1;
        this.ball.vx = Math.cos(this.creature.heading) * 0.6;
        this.ball.vy = Math.sin(this.creature.heading) * 0.6;
        this.emitAudio('drop');

        if (nearFeet) {
          this.shaper.recordMilestone('DROP_NEAR_FEET', this.tick, 1.1);
          completedFetchThisTick = true;
          this.creature.animState = 'dance';
          this.creature.animTimer = 42;
          this.setEmote('happy', 60);
          this.emitAudio('fetch_complete');
        } else {
          this.shaper.recordMilestone('DROP_FAR', this.tick, 0.7);
        }
      }
    }

    this.prevBallDist = newBallDist;
    this.prevFeetDist = newFeetDist;
    this.shaper.tickMaintenance(this.tick);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.life--;
      if (p.life <= 0) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
        this.spareParticles.push(p);
      }
    }

    return { completedFetchThisTick };
  }

  serialize(): SerializedWorld {
    return {
      version: 1,
      name: this.name,
      sessionCount: this.sessionCount,
      tick: this.tick,
      brain: this.brain.serialize(),
      shaper: this.shaper.serialize(),
      creature: {
        x: this.creature.x,
        y: this.creature.y,
        heading: this.creature.heading,
        resting: this.creature.resting,
        bodyTemp: this.creature.bodyTemp,
      },
    };
  }

  static deserialize(data: SerializedWorld): PlaypenWorld {
    const brain = OrganoidBrain.deserialize(data.brain);
    const shaper = EpisodeShaper.deserialize(data.shaper);
    const world = new PlaypenWorld({
      name: data.name,
      brain,
      shaper,
    });
    world.sessionCount = (data.sessionCount ?? 1) + 1;
    world.tick = data.tick ?? 0;
    world.creature.x = data.creature?.x ?? PEN_WIDTH / 2 - 20;
    world.creature.y = data.creature?.y ?? PEN_HEIGHT / 2 - 10;
    world.creature.heading = data.creature?.heading ?? 0.4;
    world.creature.bodyTemp = data.creature?.bodyTemp ?? brain.traits.preferredTemp;
    world.creature.resting = false;
    return world;
  }
}
