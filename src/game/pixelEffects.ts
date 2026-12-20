import type { PlaypenWorld } from '../engine/playpenWorld';
import { SNES_PALETTE as P } from './palette';

// Original 7x7 sprites. Each pair is a small and large animation frame.
const sprites = [
  [
    '.......',
    '...y...',
    '...w...',
    '..ywy..',
    '...w...',
    '...y...',
    '.......',
  ],
  [
    '...y...',
    '...w...',
    '..ywy..',
    'ywwwwwy',
    '..ywy..',
    '...w...',
    '...y...',
  ],
  [
    '.......',
    '.......',
    '.pp.pp.',
    '.wpppp.',
    '..ppd..',
    '...d...',
    '.......',
  ],
  [
    '.dd.dd.',
    'dppdppd',
    'dwppppd',
    'dpppppd',
    '.dpppd.',
    '..dpd..',
    '...d...',
  ],
];

function makeSheet(): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = sprites.length * 7;
  sheet.height = 7;
  const ctx = sheet.getContext('2d')!;
  const colors: Record<string, string> = { y: P.gold, w: P.cream, p: P.heart, d: P.heartDark };
  sprites.forEach((sprite, frame) => {
    sprite.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        ctx.fillStyle = colors[row[x]];
        ctx.fillRect(frame * 7 + x, y, 1, 1);
      }
    });
  });
  return sheet;
}

export class PixelEffects {
  private readonly sheet = makeSheet();

  draw(ctx: CanvasRenderingContext2D, world: PlaypenWorld): void {
    const age = world.tick - world.bounce.tick;
    if (age < 10) {
      // Leave a broken ellipse on the grass where the ball landed.
      const x = Math.round(world.bounce.x);
      const y = Math.round(world.bounce.y);
      const radius = 6 + age;
      const width = age < 6 ? 4 : 2;
      ctx.fillStyle = P.cream;
      ctx.fillRect(x - radius - 1, y, width, 1);
      ctx.fillRect(x + radius + 2 - width, y, width, 1);
      ctx.fillRect(x - radius + 2, y + 2, width, 1);
      ctx.fillRect(x + radius - 1 - width, y + 2, width, 1);
      ctx.fillRect(x - radius + 2, y - 2, width, 1);
      ctx.fillRect(x + radius - 1 - width, y - 2, width, 1);
    }

    const pet = world.creature;
    for (const p of world.particles) {
      const x = Math.round(p.kind === 'dot' ? p.x : pet.x + p.x);
      const y = Math.round(p.kind === 'dot' ? p.y : pet.y - pet.z + p.y);
      if (p.kind === 'dot' || p.life <= 3) {
        ctx.fillStyle = p.color;
        ctx.fillRect(x, y, p.size, p.size);
        continue;
      }
      const large = p.maxLife - p.life >= 4 && p.life > 8;
      const frame = (p.kind === 'heart' ? 2 : 0) + (large ? 1 : 0);
      ctx.drawImage(this.sheet, frame * 7, 0, 7, 7, x - 3, y - 3, 7, 7);
    }
  }
}
