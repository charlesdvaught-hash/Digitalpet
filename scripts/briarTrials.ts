import { OrganoidBrain, type SerializedBrain } from '../src/engine/organoidBrain';
import { PlaypenWorld } from '../src/engine/playpenWorld';

export function practiceWarnings(world: PlaypenWorld, distance = 40) {
  for (const side of [-1, 1]) {
    const { x, y } = world.creature;
    world.creature.heading = 0;
    world.placeBriar(x + distance, y + side * distance * 0.4);
    world.step();
    world.warnBriar();
  }
}

export function probeBriar(saved: SerializedBrain, seed: number, offset: number) {
  const brain = OrganoidBrain.deserialize(saved, seed);
  const world = new PlaypenWorld({ seed, brain });
  Object.assign(world.creature, { x: 130, y: 120, heading: 0 });
  Object.assign(world.ball, { x: 250, y: 120, lastThrownTick: 0 });
  world.placeBriar(188, 120 + offset);
  const patch = world.briar!;
  let route = '';
  for (let tick = 1; tick <= 150; tick++) {
    world.step(false);
    if (patch.status === 'brushed') return { outcome: 'brushed', tick, route: null } as const;
    if (!route && world.creature.x >= patch.x) {
      route = world.creature.y < patch.y ? 'above' : 'below';
    }
    if (world.creature.x > 210) return { outcome: 'passed', tick, route } as const;
  }
  return { outcome: 'timeout', tick: 150, route: null } as const;
}
