import {
  CREATURE_TYPE_PRESETS,
  OrganoidBrain,
  createRng,
  type CreatureTypeId,
  type GeneticTraits,
  type PoolRanges,
} from './organoidBrain';
import { PlaypenWorld, type SerializedWorld } from './playpenWorld';
import { breedSkillSkeletons, createRandomSkillSkeleton } from './skillSkeleton';

export interface BreedOptions {
  childName: string;
  speciesChoice?: 'inherit_a' | 'inherit_b' | 'random';
  seed?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function meanPoolPairWeight(
  brain: OrganoidBrain,
  prePool: keyof PoolRanges,
  postPool: keyof PoolRanges
): number {
  const [s0, s1] = brain.pools[prePool];
  const [m0, m1] = brain.pools[postPool];
  let sum = 0;
  let cnt = 0;
  for (let t = m0; t < m1; t++) {
    for (const syn of brain.inc[t]) {
      if (syn.pre >= s0 && syn.pre < s1 && !syn.isReflex) {
        sum += syn.weight;
        cnt++;
      }
    }
  }
  return cnt > 0 ? sum / cnt : 0;
}

function nudgePoolPairWeight(
  brain: OrganoidBrain,
  prePool: keyof PoolRanges,
  postPool: keyof PoolRanges,
  blendWeight: number
): void {
  const [s0, s1] = brain.pools[prePool];
  const [m0, m1] = brain.pools[postPool];
  for (let t = m0; t < m1; t++) {
    for (const syn of brain.inc[t]) {
      if (syn.pre >= s0 && syn.pre < s1 && !syn.isReflex) {
        syn.weight = clamp(syn.weight * 0.65 + blendWeight * 0.35, 0.05, 0.85);
      }
    }
  }
}

/**
 * Breeds two raised companions into a new offspring:
 * - Blends both parents' SkillSkeleton parameters with gentle random mutation
 * - Blends inherited baseline hyperparameters (recovery, curiosity, temp, learning rate)
 * - Passes down a 35% structural seed of their strongest sensorimotor pathways ("egg moves")
 */
export function breedCompanions(
  parentAData: SerializedWorld,
  parentBData: SerializedWorld,
  options: BreedOptions
): PlaypenWorld {
  const seed = options.seed ?? Date.now();
  const rng = createRng(seed ^ 0xa5a5a5a5);

  const brainA = OrganoidBrain.deserialize(parentAData.brain, seed + 1);
  const brainB = OrganoidBrain.deserialize(parentBData.brain, seed + 2);

  const skA = brainA.skillDriver?.skeleton ?? createRandomSkillSkeleton(seed + 11);
  const skB = brainB.skillDriver?.skeleton ?? createRandomSkillSkeleton(seed + 22);
  const hybridSkeleton = breedSkillSkeletons(skA, skB, seed);

  let chosenType: CreatureTypeId;
  if (options.speciesChoice === 'inherit_a') {
    chosenType = brainA.traits.creatureType;
  } else if (options.speciesChoice === 'inherit_b') {
    chosenType = brainB.traits.creatureType;
  } else {
    chosenType = rng() < 0.5 ? brainA.traits.creatureType : brainB.traits.creatureType;
  }

  const chosenPreset = CREATURE_TYPE_PRESETS[chosenType];
  const blendTrait = (a: number, b: number, mut: number, min: number, max: number) => {
    const t = 0.3 + rng() * 0.4;
    return clamp(a * t + b * (1 - t) + (rng() * 2 - 1) * mut, min, max);
  };

  const hybridTraits: Partial<GeneticTraits> = {
    creatureType: chosenType,
    learningRule: chosenPreset.learningRule,
    inhibitoryRatio: blendTrait(brainA.traits.inhibitoryRatio, brainB.traits.inhibitoryRatio, 0.015, 0.16, 0.26),
    metabolicRecovery: blendTrait(brainA.traits.metabolicRecovery, brainB.traits.metabolicRecovery, 0.04, 0.9, 1.2),
    stdpRate: blendTrait(brainA.traits.stdpRate, brainB.traits.stdpRate, 0.0012, 0.011, 0.02) * hybridSkeleton.learningBias,
    excitability: blendTrait(brainA.traits.excitability, brainB.traits.excitability, 0.02, 0.98, 1.08),
    curiosity: blendTrait(brainA.traits.curiosity, brainB.traits.curiosity, 0.06, 0.4, 0.88),
    preferredTemp: blendTrait(brainA.traits.preferredTemp, brainB.traits.preferredTemp, 0.06, 0.24, 0.78),
    playfulness: blendTrait(brainA.traits.playfulness, brainB.traits.playfulness, 0.06, 0.4, 0.9),
    hueVariant: Math.round((rng() * 2 - 1) * 10),
  };

  const childBrain = new OrganoidBrain(240, hybridTraits, seed, hybridSkeleton);

  // Structural "Egg Move" seed: inherit ~35% of parents' learned sensorimotor pathway strengths
  const inheritedPairs: Array<[keyof PoolRanges, keyof PoolRanges]> = [
    ['sBallLeft', 'mTurnLeft'],
    ['sBallRight', 'mTurnRight'],
    ['sFeetLeft', 'mTurnLeft'],
    ['sFeetRight', 'mTurnRight'],
    ['sBallNear', 'mTowardsTarget'],
    ['sHolding', 'mTowardsTarget'],
    ['sBallNear', 'mEngageTarget'],
    ['sBallNear', 'mResponseSpeed'],
    ['sHolding', 'mResponseSpeed'],
    ['sFeetNear', 'mDrop'],
  ];

  for (const [sp, mp] of inheritedPairs) {
    const wA = meanPoolPairWeight(brainA, sp, mp);
    const wB = meanPoolPairWeight(brainB, sp, mp);
    const parentAvg = (wA + wB) * 0.5;
    nudgePoolPairWeight(childBrain, sp, mp, parentAvg);
  }

  // Blend 3D motor cluster geometry gently from both parents
  for (let i = 0; i < childBrain.N; i++) {
    childBrain.px[i] = clamp(childBrain.px[i] * 0.65 + (brainA.px[i] + brainB.px[i]) * 0.175, -1, 1);
    childBrain.py[i] = clamp(childBrain.py[i] * 0.65 + (brainA.py[i] + brainB.py[i]) * 0.175, -1, 1);
    childBrain.pz[i] = clamp(childBrain.pz[i] * 0.65 + (brainA.pz[i] + brainB.pz[i]) * 0.175, -1, 1);
  }

  const childWorld = new PlaypenWorld({
    name: options.childName.trim() || 'Sprout',
    seed,
    brain: childBrain,
  });

  // Inherited playful curiosity if both parents enjoyed play
  const parentPlay =
    ((parentAData.shaper?.affinities?.playInterest ?? 0.15) +
      (parentBData.shaper?.affinities?.playInterest ?? 0.15)) *
    0.5;
  childWorld.shaper.affinities.playInterest = clamp(0.15 + parentPlay * 0.18, 0.15, 0.34);

  return childWorld;
}
