/**
 * Shared Sensorimotor Contract & World Protocol Boundary
 *
 * Enforces the architectural rule from docs/play_system_design.md:
 *
 *   Activity (world protocol) sets up the situation
 *           ↓
 *   Physics creates physical sensory & body feedback
 *           ↓
 *   Persistent recurrent brain produces low-level actions
 *           ↓
 *   Physics resolves what happens next
 *
 *   Natural consequences & deliberate rewards modify the brain.
 *   Scoring and telemetry observe the loop — they NEVER steer it.
 */

/**
 * Deterministic, serializable PRNG (Mulberry32) so replays, clones,
 * and branching experiments reproduce bit-for-bit on the same fixed tick.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  getState(): number {
    return this.state >>> 0;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let r = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    r = (r ^ (r + Math.imul(r ^ (r >>> 7), 61 | r))) >>> 0;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }

  /** Standard normal sample via Box-Muller using the deterministic stream. */
  gauss(): number {
    let u = 0;
    let v = 0;
    while (u === 0) u = this.next();
    while (v === 0) v = this.next();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }
}

/**
 * Object-agnostic physical sensory & internal body evidence.
 * All values are normalized in [0, 1] unless noted.
 *
 * Never add semantic task flags like `dodgeNow`, `ballIncoming`,
 * `fetchMode`, or `briarDanger` — give raw physical evidence only.
 */
export interface PhysicalSensoryInput {
  // Primary visual target (e.g., nearest moving or salient object)
  visualLeft: number;
  visualRight: number;
  visualNear: number;

  // Relative motion / optical flow of the primary object (enables anticipation!)
  motionLateralLeft: number;
  motionLateralRight: number;
  motionClosing: number;

  // Secondary landmark / beacon (e.g., trainer mat, goal post, home zone)
  beaconLeft: number;
  beaconRight: number;
  beaconNear: number;

  // Local chemical / scent gradient (food, hidden object trail)
  scentLeft: number;
  scentRight: number;
  scentIntensity: number;

  // Physical contact, sound, and affective/body consequences
  contactFront: number;
  contactSide: number;
  startle: number; // brief harmless jolt/splat/sudden noise
  pain: number; // sharp negative contact (e.g., hazard/briar)
  soundChime: number; // audible cue / target ring / invitation

  // Thermal microclimate gradient & internal state
  thermalLeft: number;
  thermalRight: number;
  thermalStress: number;

  // Proprioception & internal physiology
  holding: number;
  energy: number;
  fatigue: number;

  // Optional DishBrain/FEP environmental unpredictability [0, 1]
  fepUnpredictability?: number;

  // Optional efference drive — used only by natalDevelopment() to twitch
  // motor pools directly during the pre-behavioral phase (motor babbling).
  motorBabble?: {
    turnLeft: number;
    turnRight: number;
    forward: number;
    grab: number;
    drop: number;
  };
}

export function createEmptyPhysicalInput(): PhysicalSensoryInput {
  return {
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
}

/**
 * Low-level embodied motor outputs supported by the current creature body.
 * Do NOT add actions (e.g., `aimAngle`, `throwForce`) until the body physics
 * and brain readout genuinely support manipulating and releasing projectiles.
 */
export interface EmbodiedMotorOutput {
  turnLeft: number;
  turnRight: number;
  forward: number;
  grab: number;
  drop: number;
  meanEnergy: number;
  meanFatigue: number;
  activeFraction: number;
  reservoirActiveFraction: number;
  modulator: number;
  fepNoiseLevel: number;
}

/**
 * Physical world consequences (separate from reinforcement & scores!).
 */
export interface ConsequenceEvent {
  kind:
    | 'contact'
    | 'startle'
    | 'pain'
    | 'chime'
    | 'food_eaten'
    | 'object_picked'
    | 'object_dropped'
    | 'target_hit'
    | 'opportunity_expired'
    | 'custom';
  magnitude: number;
  tick: number;
  note?: string;
}

/**
 * Explicit teaching / reinforcement signal.
 * Only channels intentionally declared as teaching signals should emit these;
 * telemetry/scores MUST NOT silently turn into reinforcement.
 */
export interface ReinforcementSignal {
  /** Scalar valence in [-2, 2]: positive = reward/coherence, negative = error/discomfort */
  amount: number;
  /** Optional DishBrain-style high-entropy burst on negative outcome */
  entropyBurst?: boolean;
  /** If true, routes through episode-level variance-reduced readout update */
  episodeBoundary?: boolean;
  /** Source channel for honest debugging/auditing */
  source: 'natural_outcome' | 'player_reward' | 'fep_coherence';
}

/**
 * Read-only observational data for UI, Field Journal, and headless evals.
 * Never passed back into the brain or motor loop.
 */
export interface TelemetryEvent {
  kind: string;
  tick: number;
  label: string;
  value?: number;
}

/**
 * Result of resolving one physics step after the brain outputs actions.
 */
export interface ProtocolStepResolution {
  consequences: ConsequenceEvent[];
  reinforcements: ReinforcementSignal[];
  telemetry: TelemetryEvent[];
}

/**
 * Contract for any persistent embodied brain participating in PlayProtocols.
 */
export interface EmbodiedBrain {
  stepPhysical(input: PhysicalSensoryInput, learningEnabled?: boolean): EmbodiedMotorOutput;
  recordEpisodeTick(motorOut: EmbodiedMotorOutput): void;
  applyFeedback(amount: number, triggerEntropyBurst?: boolean, clearEligibility?: boolean): void;
  applyEpisodeFeedback(reward: number, lr?: number, actionScale?: number): void;
}

/**
 * World Protocol interface: configures a play situation without scripting the pet.
 * Live UI, headless benchmarks, and deterministic replays share this exact contract.
 */
export interface PlayProtocol<TWorldState = unknown> {
  readonly id: string;
  readonly name: string;

  /** Reset / initialize world state from a deterministic seed. */
  reset(seed: number): TWorldState;

  /** Produce raw physical sensory evidence from the current world state. */
  sense(state: TWorldState): PhysicalSensoryInput;

  /** Advance world physics from low-level motor outputs and separate outputs cleanly. */
  resolve(
    state: TWorldState,
    motor: EmbodiedMotorOutput,
    tick: number
  ): ProtocolStepResolution;
}

export interface TickRecord {
  tick: number;
  sensory: PhysicalSensoryInput;
  motor: EmbodiedMotorOutput;
  consequences: ConsequenceEvent[];
  reinforcements: ReinforcementSignal[];
  telemetry: TelemetryEvent[];
}

/**
 * Runs one exact fixed-tick iteration of the honest embodied loop:
 *   sense -> brain.stepPhysical -> protocol.resolve -> explicit reinforcement only.
 *
 * Telemetry is returned for observation only and never touches the brain.
 */
export function runProtocolTick<TWorldState>(
  protocol: PlayProtocol<TWorldState>,
  state: TWorldState,
  brain: EmbodiedBrain,
  tick: number,
  options: {
    learningEnabled?: boolean;
    reinforcementEnabled?: boolean;
    episodeLearningRate?: number;
    recordEpisode?: boolean;
  } = {}
): TickRecord {
  const learningEnabled = options.learningEnabled ?? true;
  const reinforcementEnabled = options.reinforcementEnabled ?? true;
  const recordEpisode = options.recordEpisode ?? true;

  const sensory = protocol.sense(state);
  const motor = brain.stepPhysical(sensory, learningEnabled);

  if (recordEpisode && learningEnabled) {
    brain.recordEpisodeTick(motor);
  }

  const { consequences, reinforcements, telemetry } = protocol.resolve(state, motor, tick);

  if (learningEnabled && reinforcementEnabled) {
    for (const sig of reinforcements) {
      if (sig.episodeBoundary) {
        brain.applyEpisodeFeedback(sig.amount, options.episodeLearningRate);
      } else {
        brain.applyFeedback(sig.amount, sig.entropyBurst ?? false, false);
      }
    }
  }

  return {
    tick,
    sensory,
    motor,
    consequences,
    reinforcements,
    telemetry,
  };
}
