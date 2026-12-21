import { MAX_PARTICLES, PEN_HEIGHT, PEN_WIDTH, PlaypenWorld } from '../src/engine/playpenWorld';
import { PixelEffects } from '../src/game/pixelEffects';

// In the Vite dev console run (await import('/scripts/bench_vfx.ts')).benchmark()
export function benchmark() {
  const canvas = document.createElement('canvas');
  canvas.width = PEN_WIDTH;
  canvas.height = PEN_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  const effects = new PixelEffects();
  const world = new PlaypenWorld({ seed: 17 });
  Object.assign(world.ball, { x: 100, y: 100, z: 1, vz: -2 });
  world.step();
  world.petCreature();
  for (let i = 0; i < MAX_PARTICLES / 8; i++) world.praise();
  for (let i = 0; i < 6; i++) world.step();
  if (world.particles.length !== MAX_PARTICLES || world.tick - world.bounce.tick >= 10) {
    throw new Error('Expected a full pool and an active bounce');
  }

  // Freeze the same frame for both runs. Read back once per batch to flush canvas work.
  function sample(enabled: boolean) {
    const start = performance.now();
    for (let frame = 0; frame < 100; frame++) {
      ctx.fillStyle = '#4c9952';
      // Avoid a full opaque overwrite that could discard previous queued draws.
      ctx.fillRect(0, 0, PEN_WIDTH - 1, PEN_HEIGHT);
      if (enabled) effects.draw(ctx, world);
    }
    ctx.getImageData(0, 0, PEN_WIDTH, PEN_HEIGHT);
    return (performance.now() - start) / 100;
  }

  const off: number[] = [];
  const on: number[] = [];
  for (let i = 0; i < 110; i++) {
    const first = sample(i % 2 === 0);
    const second = sample(i % 2 !== 0);
    if (i < 10) continue;
    on.push(i % 2 === 0 ? first : second);
    off.push(i % 2 === 0 ? second : first);
  }
  const p95 = (samples: number[]) => samples.sort((a, b) => a - b)[94];
  const deltas = on.map((value, i) => value - off[i]);
  return { offMs: p95(off), onMs: p95(on), addedMs: p95(deltas) };
}
