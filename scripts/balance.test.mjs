import assert from 'node:assert/strict';
import test from 'node:test';
import { assess, diversity, summarize } from './balanceReport.ts';
import { simulate } from './balanceTrials.ts';

function pet(route) {
  function results(outcome) {
    const trained = Array.from({ length: 8 }, () => ({ outcome, route }));
    const control = trained.map((trial, i) => i < 2 ? trial : { outcome: 'miss', route: null });
    return { fresh: control, control, early: control, trained };
  }
  return { fetch: results('returned'), briars: results('passed') };
}

test('a strong start is allowed, but a weak pet or equally effective early rewards flag a cohort', () => {
  const pets = ['left', 'right', 'direct'].map(pet);
  const first = pets[0];
  first.fetch.fresh = first.fetch.trained;
  assert.ok(summarize(pets).passed);
  first.fetch.early = first.fetch.trained;
  assert.deepEqual(assess(first).flags, ['fetch-timing']);
  first.briars.trained = first.briars.control;
  assert.ok(assess(first).flags.includes('briars-gain'));
  assert.equal(summarize(pets).flagged, 1);
  assert.equal(summarize(pets).passed, false);
});

test('identical solutions across pets fail even with layout variation, different speeds and misses', () => {
  const pets = [1, 2, 3].map(seed => {
    const model = pet('direct');
    model.fetch.trained.forEach((trial, i) => {
      trial.tick = seed * 50;
      trial.route = i === seed ? null : i % 2 ? 'right' : 'left';
    });
    return model;
  });
  assert.equal(diversity(pets, 'fetch').verdict, 'similar');
  assert.equal(diversity(pets.slice(0, 1), 'fetch').verdict, 'insufficient');
  for (const model of pets) model.fetch.trained = [{ route: null }];
  assert.equal(diversity(pets, 'fetch').rate, null);
});

test('the same pet replays across batch sizes and longer trial lists', () => {
  const small = simulate('bug', 7, 2);
  const large = simulate('bug', 7, 3);
  assert.deepEqual(small.feedback, large.feedback);
  assert.ok(small.feedback.flat().length);
  for (const task of ['fetch', 'briars']) {
    for (const phase of Object.keys(small[task])) {
      assert.deepEqual(small[task][phase], large[task][phase].slice(0, 2));
    }
  }
});
