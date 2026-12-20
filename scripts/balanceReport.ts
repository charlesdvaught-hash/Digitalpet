import type { simulate } from './balanceTrials';

type Pet = ReturnType<typeof simulate>;
type Skill = 'fetch' | 'briars';
type Trial = Pet[Skill]['trained'][number];

export const floors = {
  freshPickup: 0.25,
  freshCrossing: 0.125,
  trainedFetch: 0.5,
  trainedCrossing: 0.25,
  gain: 0.1,
  differentRoutes: 0.1,
};

function scores(skill: Pet[Skill]) {
  const successes = (trials: Trial[]) =>
    trials.filter(t => t.outcome === 'returned' || t.outcome === 'passed').length;
  const fresh = successes(skill.fresh);
  const control = successes(skill.control);
  const early = successes(skill.early);
  const trained = successes(skill.trained);
  return { fresh, control, early, trained, gain: trained - control, timingGain: trained - early };
}

export function assess(pet: Pet) {
  const n = pet.fetch.fresh.length;
  const fetch = scores(pet.fetch);
  const briars = scores(pet.briars);
  const pickups = pet.fetch.fresh.filter(t => t.outcome !== 'miss').length;
  const flags: string[] = [];
  if (pickups / n < floors.freshPickup) flags.push('fresh-pickup');
  if (briars.fresh / n < floors.freshCrossing) flags.push('fresh-crossing');
  if (fetch.trained / n < floors.trainedFetch) flags.push('trained-fetch');
  if (briars.trained / n < floors.trainedCrossing) flags.push('trained-crossing');
  for (const [name, score] of Object.entries({ fetch, briars })) {
    if (score.timingGain / n < floors.gain) flags.push(name + '-timing');
    if (score.gain / n < floors.gain) {
      const ceiling = (n - score.control) / n < floors.gain && score.gain === 0;
      flags.push(name + (ceiling ? '-ceiling' : '-gain'));
    }
  }
  return { pickups, fetch, briars, flags };
}

// Compare pairs only on the same layout, using counts instead of enumerating
// every pair. Reversing direction on a different challenge earns no variety.
export function diversity(pets: Pet[], skill: Skill) {
  let pairs = 0;
  let different = 0;
  const routes = pets[0][skill].trained.map((_, i) => {
    const counts: Record<string, number> = {};
    let successes = 0;
    for (const pet of pets) {
      const route = pet[skill].trained[i].route;
      if (!route) continue;
      const matching = counts[route] ?? 0;
      pairs += successes;
      different += successes - matching;
      counts[route] = matching + 1;
      successes++;
    }
    return counts;
  });
  const rate = pairs ? different / pairs : null;
  let verdict = 'ok';
  if (pets.length < 3 || pairs < 6) verdict = 'insufficient';
  else if (rate !== null && rate < floors.differentRoutes) verdict = 'similar';
  return { pairs, different, rate, verdict, routes };
}

export function summarize(pets: Pet[]) {
  const results = pets.map(assess);
  const trials = pets[0].fetch.fresh.length;
  function rates(skill: Skill) {
    const mean = (phase: 'fresh' | 'control' | 'early' | 'trained') =>
      results.reduce((sum, r) => sum + r[skill][phase], 0) / (pets.length * trials);
    return { fresh: mean('fresh'), control: mean('control'), early: mean('early'), trained: mean('trained') };
  }
  const fetchRoutes = diversity(pets, 'fetch');
  const briarRoutes = diversity(pets, 'briars');
  const flagged = results.filter(r => r.flags.length > 0).length;
  return {
    count: pets.length, flagged,
    fetch: rates('fetch'), briars: rates('briars'),
    fetchRoutes, briarRoutes,
    passed: !flagged && fetchRoutes.verdict === 'ok' && briarRoutes.verdict === 'ok',
  };
}
