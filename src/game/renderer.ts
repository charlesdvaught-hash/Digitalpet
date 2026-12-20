import type { CreatureTypeId } from '../engine/organoidBrain';
import {
  PEN_WIDTH,
  PEN_HEIGHT,
  PEN_BOUNDS,
  BRIAR_RADIUS,
  TRAINER_FEET,
  SUN_ZONE,
  SHADE_ZONE,
  type PlaypenWorld,
  type EmoteKind,
  type GrassTuft,
} from '../engine/playpenWorld';
import { CREATURE_PALETTES, SNES_PALETTE, type CreaturePalette } from './palette';
import { PixelEffects } from './pixelEffects';

export type ActiveTool = 'ball' | 'hand' | 'treat' | 'briar';

export interface RenderCursor {
  x: number;
  y: number;
  inside: boolean;
  tool: ActiveTool;
  pressing: boolean;
}

export class SnesPlaypenRenderer {
  private bgCanvas: HTMLCanvasElement | null = null;
  private briarSprite: HTMLCanvasElement | null = null;
  private effects: PixelEffects | null = null;

  private ensureBackground(): HTMLCanvasElement {
    if (this.bgCanvas) return this.bgCanvas;

    const c = document.createElement('canvas');
    c.width = PEN_WIDTH;
    c.height = PEN_HEIGHT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const P = SNES_PALETTE;

    // 1. Base sunlit grass fill
    ctx.fillStyle = P.grassMid;
    ctx.fillRect(0, 0, PEN_WIDTH, PEN_HEIGHT);

    // 2. Microclimate visual zones + 16x16 tiled meadow texture
    for (let ty = 0; ty < PEN_HEIGHT; ty += 16) {
      for (let tx = 0; tx < PEN_WIDTH; tx += 16) {
        const cx = tx + 8;
        const cy = ty + 8;
        const hash = ((tx * 73 + ty * 139) >>> 0) % 17;
        const distSun = Math.hypot(cx - SUN_ZONE.x, cy - SUN_ZONE.y);
        const distShade = Math.hypot(cx - SHADE_ZONE.x, cy - SHADE_ZONE.y);

        // Warm sunlit patch (gold-green grass)
        if (distSun < SUN_ZONE.radius - 6) {
          ctx.fillStyle = P.grassLight;
          ctx.fillRect(tx, ty, 16, 16);
          if (distSun < SUN_ZONE.radius - 20 && hash % 2 === 0) {
            ctx.fillStyle = P.grassSun;
            ctx.fillRect(tx + 2, ty + 2, 10, 10);
          }
        }

        // Cool tree-shade patch (deep moss grass)
        if (distShade < SHADE_ZONE.radius - 4) {
          ctx.fillStyle = P.grassDark;
          ctx.fillRect(tx, ty, 16, 16);
          if (distShade < SHADE_ZONE.radius - 18 && hash % 2 === 0) {
            ctx.fillStyle = P.shadowGrass;
            ctx.fillRect(tx + 2, ty + 3, 12, 10);
          }
        }

        // Subtle clover patch accents
        if (hash === 2 || hash === 9) {
          ctx.fillStyle = P.clover;
          ctx.fillRect(tx + 5, ty + 6, 3, 2);
          ctx.fillRect(tx + 6, ty + 5, 1, 4);
        }

        // Grass blade tufts
        if (hash < 6) {
          ctx.fillStyle = distSun < SUN_ZONE.radius ? P.grassMid : P.grassDark;
          ctx.fillRect(tx + 3, ty + 11, 2, 1);
          ctx.fillRect(tx + 4, ty + 9, 1, 2);
          ctx.fillRect(tx + 6, ty + 10, 1, 2);
        } else if (hash >= 12) {
          ctx.fillStyle = distShade < SHADE_ZONE.radius ? P.grassMid : P.grassSun;
          ctx.fillRect(tx + 9, ty + 5, 1, 2);
          ctx.fillRect(tx + 11, ty + 6, 1, 2);
        }

        const distCenter = Math.hypot(cx - PEN_WIDTH / 2, cy - PEN_HEIGHT / 2);
        if (distCenter > 80 && hash === 4) {
          ctx.fillStyle = P.flowerYellow;
          ctx.fillRect(tx + 6, ty + 6, 2, 2);
          ctx.fillStyle = P.flowerWhite;
          ctx.fillRect(tx + 5, ty + 6, 1, 1);
          ctx.fillRect(tx + 8, ty + 6, 1, 1);
          ctx.fillRect(tx + 6, ty + 5, 1, 1);
          ctx.fillRect(tx + 6, ty + 8, 1, 1);
        } else if (distCenter > 85 && hash === 15) {
          ctx.fillStyle = P.flowerPink;
          ctx.fillRect(tx + 10, ty + 8, 2, 2);
          ctx.fillStyle = P.flowerYellow;
          ctx.fillRect(tx + 10, ty + 8, 1, 1);
        } else if (distCenter > 92 && hash === 11) {
          ctx.fillStyle = P.flowerBlue;
          ctx.fillRect(tx + 4, ty + 5, 2, 2);
          ctx.fillStyle = P.flowerWhite;
          ctx.fillRect(tx + 4, ty + 5, 1, 1);
        }
      }
    }

    // 3. Outer dark hedge border outside fence
    ctx.fillStyle = P.shadowGrass;
    ctx.fillRect(0, 0, PEN_WIDTH, 18);
    ctx.fillRect(0, 0, 20, PEN_HEIGHT);
    ctx.fillRect(PEN_WIDTH - 20, 0, 20, PEN_HEIGHT);
    ctx.fillRect(0, PEN_HEIGHT - 22, PEN_WIDTH, 22);

    // 4. Cozy woven nap cushion in top-left corner
    this.drawNapMat(ctx, 50, 48);

    // 5. Flagstone welcome mat at Trainer's Feet zone (bottom center)
    const matX = TRAINER_FEET.x - 42;
    const matY = PEN_BOUNDS.bottom - 14;
    ctx.fillStyle = P.ink;
    ctx.fillRect(matX - 1, matY - 1, 86, 34);
    ctx.fillStyle = P.stoneDark;
    ctx.fillRect(matX, matY, 84, 32);
    const stones = [
      [2, 2, 24, 13],
      [28, 2, 28, 13],
      [58, 2, 24, 13],
      [2, 17, 34, 13],
      [38, 17, 22, 13],
      [62, 17, 20, 13],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      ctx.fillStyle = P.stoneMid;
      ctx.fillRect(matX + sx, matY + sy, sw, sh);
      ctx.fillStyle = P.stoneLight;
      ctx.fillRect(matX + sx, matY + sy, sw - 1, 2);
      ctx.fillRect(matX + sx, matY + sy, 2, sh - 1);
      ctx.fillStyle = P.stoneHi;
      ctx.fillRect(matX + sx + 1, matY + sy + 1, 4, 1);
    }

    // 6. Cedar wooden fence around the playpen
    ctx.fillStyle = P.shadowGrass;
    ctx.fillRect(18, 22, PEN_WIDTH - 36, 6);
    ctx.fillRect(18, PEN_HEIGHT - 30, 128, 5);
    ctx.fillRect(PEN_WIDTH - 146, PEN_HEIGHT - 30, 128, 5);

    this.drawHorizontalRail(ctx, 18, 12, PEN_WIDTH - 36);
    this.drawHorizontalRail(ctx, 18, PEN_HEIGHT - 36, 128);
    this.drawHorizontalRail(ctx, PEN_WIDTH - 146, PEN_HEIGHT - 36, 128);
    this.drawVerticalRail(ctx, 14, 14, PEN_HEIGHT - 44);
    this.drawVerticalRail(ctx, PEN_WIDTH - 24, 14, PEN_HEIGHT - 44);

    for (let px = 12; px <= PEN_WIDTH - 22; px += 48) {
      this.drawFencePost(ctx, px, 6);
    }
    for (let py = 54; py <= PEN_HEIGHT - 56; py += 44) {
      this.drawFencePost(ctx, 12, py);
      this.drawFencePost(ctx, PEN_WIDTH - 26, py);
    }
    this.drawFencePost(ctx, 12, PEN_HEIGHT - 42);
    this.drawFencePost(ctx, 80, PEN_HEIGHT - 42);
    this.drawFencePost(ctx, 140, PEN_HEIGHT - 42);
    this.drawFencePost(ctx, PEN_WIDTH - 154, PEN_HEIGHT - 42);
    this.drawFencePost(ctx, PEN_WIDTH - 94, PEN_HEIGHT - 42);
    this.drawFencePost(ctx, PEN_WIDTH - 26, PEN_HEIGHT - 42);

    // 7. Overhanging leafy tree canopy in top-right corner casting the cool shade!
    this.drawCornerCanopy(ctx);

    this.bgCanvas = c;
    return c;
  }

  private drawCornerCanopy(ctx: CanvasRenderingContext2D): void {
    const P = SNES_PALETTE;
    const clusters: Array<[number, number, number]> = [
      [PEN_WIDTH - 24, 16, 22],
      [PEN_WIDTH - 48, 12, 16],
      [PEN_WIDTH - 14, 38, 15],
      [PEN_WIDTH - 36, 30, 14],
    ];
    const drawPixelDisc = (cx: number, cy: number, r: number, color: string) => {
      ctx.fillStyle = color;
      for (let dy = -r; dy <= r; dy++) {
        const span = Math.floor(Math.sqrt(r * r - dy * dy));
        ctx.fillRect(cx - span, cy + dy, span * 2, 1);
      }
    };
    for (const [cx, cy, r] of clusters) {
      drawPixelDisc(cx, cy, r, P.ink);
    }
    for (const [cx, cy, r] of clusters) {
      drawPixelDisc(cx, cy, r - 2, P.canopyDark);
      drawPixelDisc(cx - 1, cy - 2, r - 4, P.canopyMid);
      drawPixelDisc(cx - 3, cy - 4, Math.max(4, r - 9), P.canopyLight);
    }
    // Dappled leaf glints
    ctx.fillStyle = P.grassSun;
    ctx.fillRect(PEN_WIDTH - 52, 8, 2, 2);
    ctx.fillRect(PEN_WIDTH - 34, 12, 2, 1);
    ctx.fillRect(PEN_WIDTH - 20, 26, 2, 2);
  }

  private drawNapMat(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const P = SNES_PALETTE;
    ctx.fillStyle = P.shadowGrass;
    ctx.fillRect(cx - 14, cy - 7, 28, 18);
    ctx.fillStyle = P.ink;
    ctx.fillRect(cx - 13, cy - 9, 26, 18);
    ctx.fillStyle = P.napMatDark;
    ctx.fillRect(cx - 12, cy - 8, 24, 16);
    ctx.fillStyle = P.napMat;
    ctx.fillRect(cx - 11, cy - 7, 22, 13);
    ctx.fillStyle = P.napMatHi;
    ctx.fillRect(cx - 9, cy - 5, 18, 8);
    ctx.fillStyle = P.cream;
    ctx.fillRect(cx - 7, cy - 3, 2, 1);
    ctx.fillRect(cx - 2, cy - 3, 2, 1);
    ctx.fillRect(cx + 3, cy - 3, 2, 1);
  }

  private drawHorizontalRail(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    const P = SNES_PALETTE;
    ctx.fillStyle = P.ink;
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(x + 1, y + 7, w - 2, 2);
    ctx.fillStyle = P.woodMid;
    ctx.fillRect(x + 1, y + 3, w - 2, 4);
    ctx.fillStyle = P.woodLight;
    ctx.fillRect(x + 1, y + 1, w - 2, 2);
    ctx.fillStyle = P.woodHi;
    for (let gx = x + 6; gx < x + w - 8; gx += 18) {
      ctx.fillRect(gx, y + 2, 5, 1);
    }
  }

  private drawVerticalRail(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
    const P = SNES_PALETTE;
    ctx.fillStyle = P.ink;
    ctx.fillRect(x, y, 10, h);
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(x + 7, y + 1, 2, h - 2);
    ctx.fillStyle = P.woodMid;
    ctx.fillRect(x + 3, y + 1, 4, h - 2);
    ctx.fillStyle = P.woodLight;
    ctx.fillRect(x + 1, y + 1, 2, h - 2);
  }

  private drawFencePost(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const P = SNES_PALETTE;
    ctx.fillStyle = P.ink;
    ctx.fillRect(x, y, 14, 18);
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(x + 1, y + 1, 12, 16);
    ctx.fillStyle = P.woodMid;
    ctx.fillRect(x + 1, y + 1, 10, 14);
    ctx.fillStyle = P.woodLight;
    ctx.fillRect(x + 2, y + 2, 8, 5);
    ctx.fillStyle = P.woodHi;
    ctx.fillRect(x + 3, y + 2, 5, 2);
    ctx.fillStyle = P.woodDark;
    ctx.fillRect(x + 1, y + 7, 12, 1);
  }

  render(ctx: CanvasRenderingContext2D, world: PlaypenWorld, cursor: RenderCursor): void {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.ensureBackground(), 0, 0);

    // Subtle shimmering pollen motes in warm sunbeam zone
    for (let i = 0; i < 4; i++) {
      const mx = Math.round(SUN_ZONE.x + Math.sin(world.tick * 0.018 + i * 1.7) * 28);
      const my = Math.round(SUN_ZONE.y + Math.cos(world.tick * 0.022 + i * 2.1) * 22);
      ctx.fillStyle = 'rgba(255, 244, 180, 0.55)';
      ctx.fillRect(mx, my, 1, 1);
    }

    if (world.briar) this.drawBriar(ctx, world);

    if (cursor.inside && cursor.tool !== 'hand') {
      const cx = Math.round(cursor.x);
      const cy = Math.round(cursor.y);
      ctx.fillStyle = 'rgba(255, 250, 224, 0.45)';
      ctx.fillRect(cx - 5, cy - 1, 3, 2);
      ctx.fillRect(cx + 3, cy - 1, 3, 2);
      ctx.fillRect(cx - 1, cy - 5, 2, 3);
      ctx.fillRect(cx - 1, cy + 3, 2, 3);
    }

    // Draw treats
    for (const tr of world.treats) {
      this.drawTreat(ctx, tr.x, tr.y, tr.z);
    }

    // Depth-sorted entities (grass tufts, creature, ball)
    type DrawItem = { y: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const tuft of world.grassTufts) {
      queue.push({ y: tuft.y, draw: () => this.drawGrassTuft(ctx, tuft) });
    }

    if (world.ball.carried) {
      queue.push({
        y: world.creature.y,
        draw: () => {
          if (Math.sin(world.creature.heading) < -0.25) {
            this.drawBall(ctx, world);
            this.drawCreature(ctx, world);
          } else {
            this.drawCreature(ctx, world);
            this.drawBall(ctx, world);
          }
        },
      });
    } else {
      queue.push({ y: world.ball.y, draw: () => this.drawBall(ctx, world) });
      queue.push({ y: world.creature.y, draw: () => this.drawCreature(ctx, world) });
    }

    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    // Butterflies
    for (const bf of world.butterflies) {
      this.drawButterfly(ctx, bf.x, bf.y, bf.phase, bf.color);
    }

    this.effects ??= new PixelEffects();
    this.effects.draw(ctx, world);

    // Emote bubble above creature
    if (world.creature.emote !== 'none') {
      this.drawEmote(
        ctx,
        Math.round(world.creature.x),
        Math.round(world.creature.y - 22 - world.creature.z),
        world.creature.emote,
        world.tick
      );
    }

    // Trainer's Feet standing at bottom center porch
    this.drawTrainerFeet(ctx, world.trainerStepTimer);

    if (cursor.inside && (cursor.tool === 'hand' || world.creature.grabbedByHand)) {
      this.drawPixelHand(
        ctx,
        Math.round(cursor.x),
        Math.round(cursor.y),
        cursor.pressing || world.creature.grabbedByHand
      );
    }
  }

  private drawBriar(ctx: CanvasRenderingContext2D, world: PlaypenWorld): void {
    const patch = world.briar;
    if (!patch) return;
    const x = Math.round(patch.x);
    const y = Math.round(patch.y);
    this.briarSprite ??= this.makeBriarSprite();
    ctx.drawImage(this.briarSprite, x - BRIAR_RADIUS, y - BRIAR_RADIUS);
    if (patch.status === 'near') {
      const radius = BRIAR_RADIUS + (world.tick % 12 < 6 ? 1 : 3);
      ctx.fillStyle = '#ffdc59';
      for (let side = -1; side <= 1; side += 2) {
        ctx.fillRect(x + side * radius - 1, y - 3, 2, 6);
        ctx.fillRect(x - 3, y + side * radius - 1, 6, 2);
      }
    }
  }

  private makeBriarSprite(): HTMLCanvasElement {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = BRIAR_RADIUS * 2;
    const ctx = sprite.getContext('2d')!;
    const colors: Record<string, string> = {
      '#': '#341d37', b: '#702d4d', r: '#d64354', p: '#ff8968',
      g: '#276345', l: '#91bf5c', w: '#fff4ca', y: '#edb566',
    };
    const rows = [
      '........#.........',
      '...##..#w#...###..',
      '...#l#.#wy#.#ll#..',
      '...#gg#rpr##lg#...',
      '.##.#rprbrprg#.#..',
      '.#w#prb##brpr##w#.',
      '.#wy#b#g#bbrp#wy#.',
      '..#yrrgl##brrry#..',
      '.##brpr##w#prbb##.',
      '#ll#brpr#wy#b#glg#',
      '#gg#bbrpprrrgg###.',
      '.##w#rbbrrb##rpr#.',
      '..#wy#rg#b#w#br#..',
      '..#rrrgl#rwyrrb#..',
      '...#br##rprbb##...',
      '....##bbbrgg#.....',
      '......###gl#......',
      '.........##.......',
    ];
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '.') continue;
        ctx.fillStyle = colors[row[x]];
        ctx.fillRect(x * 2, y * 2, 2, 2);
      }
    });
    return sprite;
  }

  private drawGrassTuft(ctx: CanvasRenderingContext2D, tuft: GrassTuft): void {
    const P = SNES_PALETTE;
    const gx = Math.round(tuft.x);
    const gy = Math.round(tuft.y);
    const lean =
      tuft.swayTimer > 0
        ? Math.round(Math.sin((tuft.swayTimer / 22) * Math.PI * 3) * 2) * tuft.swayDir
        : 0;

    ctx.fillStyle = P.shadowGrass;
    ctx.fillRect(gx - 7, gy + 1, 14, 3);

    // Tall SNES grass blades with dark outline & bright tips
    const blades = [
      [-6, 7],
      [-3, 9],
      [0, 10],
      [3, 8],
      [5, 6],
    ];
    for (const [bx, h] of blades) {
      ctx.fillStyle = P.ink;
      ctx.fillRect(gx + bx + lean - 1, gy - h, 3, h + 2);
      ctx.fillStyle = P.grassDark;
      ctx.fillRect(gx + bx, gy - Math.floor(h * 0.5), 2, Math.floor(h * 0.5) + 1);
      ctx.fillStyle = P.grassLight;
      ctx.fillRect(gx + bx + lean, gy - h + 1, 2, Math.ceil(h * 0.6));
      ctx.fillStyle = P.grassSun;
      ctx.fillRect(gx + bx + lean, gy - h + 1, 1, 2);
    }
  }

  private drawTrainerFeet(ctx: CanvasRenderingContext2D, stepTimer: number): void {
    const P = SNES_PALETTE;
    const baseX = TRAINER_FEET.x;
    const baseY = PEN_HEIGHT - 16;
    const stepOffset = stepTimer > 0 ? Math.round(Math.sin((stepTimer / 18) * Math.PI) * 4) : 0;

    ctx.fillStyle = P.ink;
    ctx.fillRect(baseX - 15, baseY + 8, 12, 3);
    ctx.fillRect(baseX + 3, baseY + 8 - stepOffset, 12, 3);

    const drawShoe = (sx: number, sy: number) => {
      ctx.fillStyle = P.ink;
      ctx.fillRect(sx + 1, sy - 4, 8, 5);
      ctx.fillStyle = P.pantDark;
      ctx.fillRect(sx + 2, sy - 3, 6, 3);
      ctx.fillStyle = P.pantMid;
      ctx.fillRect(sx + 3, sy - 3, 4, 2);

      ctx.fillStyle = P.ink;
      ctx.fillRect(sx, sy, 10, 9);
      ctx.fillStyle = P.shoeDark;
      ctx.fillRect(sx + 1, sy + 1, 8, 7);
      ctx.fillStyle = P.shoeMid;
      ctx.fillRect(sx + 1, sy + 1, 7, 5);
      ctx.fillStyle = P.shoeHi;
      ctx.fillRect(sx + 2, sy + 2, 4, 2);
      ctx.fillStyle = P.shoeTrim;
      ctx.fillRect(sx + 1, sy + 6, 8, 2);
      ctx.fillRect(sx + 3, sy + 1, 3, 1);
      ctx.fillRect(sx + 3, sy + 3, 3, 1);
    };

    drawShoe(baseX - 14, baseY);
    drawShoe(baseX + 4, baseY - stepOffset);
  }

  private drawBall(ctx: CanvasRenderingContext2D, world: PlaypenWorld): void {
    const P = SNES_PALETTE;
    const b = world.ball;
    const bx = Math.round(b.x);
    const by = Math.round(b.y);
    const lift = Math.round(b.z);

    const shadowW = b.z > 8 ? 6 : 8;
    ctx.fillStyle = 'rgba(31, 22, 42, 0.35)';
    ctx.fillRect(bx - Math.floor(shadowW / 2), by + 2, shadowW, 3);

    const dy = by - lift;
    ctx.fillStyle = P.ink;
    ctx.fillRect(bx - 4, dy - 5, 8, 10);
    ctx.fillRect(bx - 5, dy - 4, 10, 8);

    ctx.fillStyle = P.ballMid;
    ctx.fillRect(bx - 4, dy - 3, 8, 6);
    ctx.fillRect(bx - 3, dy - 4, 6, 8);

    const stripeShift = Math.round(Math.sin(b.rollAngle) * 2);
    ctx.fillStyle = P.ballCream;
    ctx.fillRect(bx - 3, dy - 1 + stripeShift, 6, 2);

    ctx.fillStyle = P.ballDark;
    ctx.fillRect(bx - 3, dy + 2, 6, 2);
    ctx.fillStyle = P.ballHi;
    ctx.fillRect(bx - 3, dy - 3, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 2, dy - 3, 1, 1);
  }

  private drawTreat(ctx: CanvasRenderingContext2D, x: number, y: number, z: number): void {
    const P = SNES_PALETTE;
    const tx = Math.round(x);
    const ty = Math.round(y);
    const lift = Math.round(z);

    ctx.fillStyle = 'rgba(31, 22, 42, 0.3)';
    ctx.fillRect(tx - 3, ty + 2, 6, 2);

    const dy = ty - lift;
    ctx.fillStyle = P.ink;
    ctx.fillRect(tx - 4, dy - 3, 8, 6);
    ctx.fillRect(tx - 3, dy - 4, 6, 8);
    ctx.fillStyle = P.treatDark;
    ctx.fillRect(tx - 3, dy - 2, 6, 5);
    ctx.fillStyle = P.treatMid;
    ctx.fillRect(tx - 3, dy - 3, 6, 4);
    ctx.fillStyle = P.treatHi;
    ctx.fillRect(tx - 2, dy - 2, 3, 2);
    ctx.fillStyle = P.treatLeaf;
    ctx.fillRect(tx - 1, dy - 5, 3, 2);
  }

  renderStarterPreview(
    ctx: CanvasRenderingContext2D,
    creatureType: CreatureTypeId,
    tick: number
  ): void {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const cx = Math.floor(ctx.canvas.width / 2);
    const cy = Math.floor(ctx.canvas.height / 2) + 4;
    const mockState = {
      x: cx,
      y: cy,
      z: 0,
      vz: 0,
      heading: 0.9,
      speed: 0.6,
      holdingBall: false,
      grabCooldown: 0,
      emote: 'none' as const,
      emoteTimer: 0,
      animState: 'idle' as const,
      animTimer: 0,
      victorySpinTimer: 0,
      petGlowTimer: 0,
      resting: false,
      grabbedByHand: false,
      distractedTimer: 0,
      walkPhase: tick * 0.08,
      antennaPhase: tick * 0.1,
      blinkTimer: tick % 180 < 6 ? -1 : 40,
      bodyTemp: 0.5,
      meanEnergy: 1,
      meanFatigue: 0,
      burstLevel: 0.25,
      excitement: 0.45,
    };

    if (creatureType === 'fairy') {
      this.drawFairySprite(ctx, mockState, tick);
    } else if (creatureType === 'squid') {
      this.drawSquidSprite(ctx, mockState, tick);
    } else {
      this.drawBugSprite(ctx, mockState, tick);
    }
  }

  private drawCreature(ctx: CanvasRenderingContext2D, world: PlaypenWorld): void {
    const cType = world.brain.traits.creatureType ?? 'bug';
    if (cType === 'fairy') {
      this.drawFairySprite(ctx, world.creature, world.tick);
    } else if (cType === 'squid') {
      this.drawSquidSprite(ctx, world.creature, world.tick);
    } else {
      this.drawBugSprite(ctx, world.creature, world.tick);
    }
  }

  private drawBugSprite(
    ctx: CanvasRenderingContext2D,
    c: PlaypenWorld['creature'],
    tick: number
  ): void {
    const pal: CreaturePalette = CREATURE_PALETTES.bug;

    const wobbleShift =
      c.animState === 'wobble'
        ? Math.round(Math.sin(tick * 0.65) * 2)
        : c.animState === 'startle'
        ? Math.round(Math.sin(tick * 1.15) * 1.5)
        : c.animState === 'carried'
        ? Math.round(Math.sin(tick * 0.35) * 1)
        : 0;
    const danceBounce =
      c.animState === 'dance'
        ? Math.round(Math.abs(Math.sin(tick * 0.4)) * 3)
        : c.animState === 'twirl'
        ? 2
        : 0;
    const danceSway =
      c.animState === 'dance' ? Math.round(Math.cos(tick * 0.3) * 1.5) : 0;

    const cx = Math.round(c.x) + wobbleShift + danceSway;
    const cy = Math.round(c.y);
    const lift = Math.round(c.z) + danceBounce;
    const dy = cy - lift;

    const shadowW = c.grabbedByHand ? 9 : c.z > 4 || danceBounce > 1 ? 12 : 16;
    ctx.fillStyle = 'rgba(31, 22, 42, 0.38)';
    ctx.fillRect(cx - Math.floor(shadowW / 2), cy + 4, shadowW, 4);

    const cos = Math.cos(c.heading);
    const sin = Math.sin(c.heading);
    const facingHoriz = Math.abs(cos) >= Math.abs(sin);
    const dirX = cos >= 0 ? 1 : -1;
    const dirY = sin >= 0 ? 1 : -1;

    const walkStep =
      c.animState === 'carried'
        ? Math.sin(tick * 0.52) * 1.2
        : c.speed > 0.35 && !c.resting
        ? Math.sin(c.walkPhase)
        : 0;
    const fatigueDroop = c.meanFatigue > 0.55 ? 1 : 0;
    const perkLift = c.excitement > 0.55 || c.burstLevel > 0.55 ? -1 : 0;
    const squashY =
      c.resting || c.animState === 'bask' || c.animState === 'crouch'
        ? 2
        : c.animState === 'hide'
        ? 3
        : c.z > 1 || c.animState === 'startle'
        ? -1
        : Math.abs(walkStep) > 0.6
        ? -1
        : fatigueDroop;
    const antBob = Math.round(Math.sin(c.antennaPhase)) + fatigueDroop + perkLift;
    const isBlinking = c.blinkTimer < 0 || c.resting || c.animState === 'bask';
    const sleepy = c.meanFatigue > 0.68 || c.resting;

    const px = (rx: number, ry: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx + rx, dy + ry, w, h);
    };

    if (c.resting) {
      px(-8, -4, 16, 10, pal.outline);
      px(-9, -2, 18, 7, pal.outline);
      px(-7, -3, 14, 8, pal.dark);
      px(-7, -3, 13, 6, pal.mid);
      px(-5, -2, 9, 3, pal.light);
      px(-2, 0, 2, 2, pal.spot);
      px(3, -1, 2, 2, pal.spot);
      px(-5, 1, 3, 1, pal.outline);
      px(-6, 2, 2, 1, pal.cheek);
      px(-6, -5, 2, 2, pal.outline);
      px(-6, -5, 1, 1, pal.accent);
      return;
    }

    if (c.animState === 'hide') {
      // Curled moss-shell pill-bug peek!
      px(-8, 0, 16, 7, pal.outline);
      px(-7, 1, 14, 5, pal.dark);
      px(-6, 1, 12, 3, pal.mid);
      px(-4, 1, 8, 2, pal.light);
      px(-4, 2, 3, 2, pal.eyeWhite);
      px(1, 2, 3, 2, pal.eyeWhite);
      px(-3, 2, 1, 2, pal.outline);
      px(2, 2, 1, 2, pal.outline);
      px(-4, -3 + antBob, 2, 3, pal.outline);
      px(-4, -4 + antBob, 2, 2, pal.accent);
      px(2, -3 - antBob, 2, 3, pal.outline);
      px(2, -4 - antBob, 2, 2, pal.accent);
      return;
    }

    if (facingHoriz) {
      const f = dirX;
      const r = (ox: number, w: number) => (f > 0 ? ox : -ox - w);

      const legA = walkStep > 0.2 ? -1 : 0;
      const legB = walkStep < -0.2 ? -1 : 0;
      px(r(-7, 2), 4 + legA, 2, 3, pal.outline);
      px(r(-2, 2), 4 + legB, 2, 3, pal.outline);
      px(r(3, 2), 4 + legA, 2, 3, pal.outline);

      // Plump rounded moss-shell abdomen & wing-case highlight
      px(r(-10, 7), -5 + squashY, 7, 9, pal.outline);
      px(r(-9, 5), -4 + squashY, 5, 7, pal.dark);
      px(r(-9, 4), -4 + squashY, 4, 4, pal.mid);
      px(r(-11, 2), -2 + squashY + Math.round(walkStep), 2, 2, pal.accent);

      // Jewel-carapace thorax
      px(r(-5, 9), -7 + squashY, 9, 11, pal.outline);
      px(r(-4, 7), -6 + squashY, 7, 9, pal.dark);
      px(r(-4, 7), -6 + squashY, 7, 6, pal.mid);
      px(r(-3, 5), -5 + squashY, 5, 3, pal.light);
      px(r(-3, 6), 1 + squashY, 6, 2, pal.belly);
      px(r(-2, 2), -4 + squashY, 2, 2, pal.spot);

      // Rounded head & articulated leaf-paddle antennae
      px(r(1, 9), -9 + squashY, 9, 12, pal.outline);
      px(r(2, 7), -8 + squashY, 7, 10, pal.mid);
      px(r(3, 5), -7 + squashY, 5, 4, pal.light);
      px(r(4, 4), -1 + squashY, 4, 3, pal.belly);

      px(r(3, 2), -12 + squashY + antBob, 2, 4, pal.outline);
      px(r(2, 3), -14 + squashY + antBob, 3, 2, pal.accent);
      px(r(6, 2), -11 + squashY - antBob, 2, 3, pal.outline);
      px(r(6, 3), -13 + squashY - antBob, 3, 2, pal.accent);

      // Front mandibles reach out when holding the ball
      if (c.holdingBall) {
        px(r(9, 2), -1 + squashY, 2, 2, pal.outline);
        px(r(9, 1), -1 + squashY, 1, 1, pal.belly);
      }

      if (c.animState === 'bask') {
        px(r(5, 3), -5 + squashY, 3, 1, pal.outline);
        px(r(4, 1), -4 + squashY, 1, 1, pal.outline);
        px(r(8, 1), -4 + squashY, 1, 1, pal.outline);
      } else if (isBlinking) {
        px(r(5, 3), -4 + squashY, 3, 1, pal.outline);
      } else if (sleepy) {
        px(r(5, 3), -5 + squashY, 3, 3, pal.outline);
        px(r(6, 2), -3 + squashY, 2, 1, pal.eyeWhite);
      } else {
        px(r(5, 3), -6 + squashY, 3, 4, pal.outline);
        px(r(6, 1), -5 + squashY, 1, 2, pal.eyeWhite);
      }
      px(r(4, 2), -2 + squashY, 2, 1, pal.cheek);

      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(r(1, 1), -11, 1, 1, SNES_PALETTE.heart);
      }
    } else if (dirY > 0) {
      const legL = walkStep > 0.2 ? -1 : 0;
      const legR = walkStep < -0.2 ? -1 : 0;
      px(-7, 4 + legL, 3, 3, pal.outline);
      px(4, 4 + legR, 3, 3, pal.outline);

      px(-7, -9 + squashY, 14, 10, pal.outline);
      px(-6, -8 + squashY, 12, 8, pal.dark);
      px(-5, -8 + squashY, 10, 6, pal.mid);
      px(-3, -7 + squashY, 6, 2, pal.light);

      px(-8, -5 + squashY, 16, 10, pal.outline);
      px(-7, -4 + squashY, 14, 8, pal.mid);
      px(-5, -3 + squashY, 10, 4, pal.light);
      px(-5, 1 + squashY, 10, 3, pal.belly);

      px(-5, -11 + squashY + antBob, 2, 4, pal.outline);
      px(-6, -13 + squashY + antBob, 3, 2, pal.accent);
      px(3, -11 + squashY - antBob, 2, 4, pal.outline);
      px(3, -13 + squashY - antBob, 3, 2, pal.accent);

      if (isBlinking) {
        px(-5, -2 + squashY, 3, 1, pal.outline);
        px(2, -2 + squashY, 3, 1, pal.outline);
      } else {
        px(-5, -3 + squashY, 3, 3, pal.outline);
        px(2, -3 + squashY, 3, 3, pal.outline);
        px(-4, -3 + squashY, 1, 1, pal.eyeWhite);
        px(3, -3 + squashY, 1, 1, pal.eyeWhite);
      }
      px(-6, 0 + squashY, 2, 1, pal.cheek);
      px(4, 0 + squashY, 2, 1, pal.cheek);
      px(-1, 1 + squashY, 2, 1, pal.outline);
      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(-1, -13, 1, 1, SNES_PALETTE.heart);
      }
    } else {
      const legL = walkStep > 0.2 ? -1 : 0;
      const legR = walkStep < -0.2 ? -1 : 0;
      px(-7, 4 + legL, 3, 3, pal.outline);
      px(4, 4 + legR, 3, 3, pal.outline);

      px(-8, -8 + squashY, 16, 13, pal.outline);
      px(-7, -7 + squashY, 14, 11, pal.dark);
      px(-6, -7 + squashY, 12, 9, pal.mid);
      px(-4, -6 + squashY, 8, 4, pal.light);
      px(-4, -3 + squashY, 2, 2, pal.spot);
      px(2, -3 + squashY, 2, 2, pal.spot);
      px(-2, 3 + squashY, 4, 3, pal.outline);
      px(-1, 4 + squashY, 2, 2, pal.accent);
      px(-5, -11 + squashY + antBob, 2, 3, pal.outline);
      px(-6, -13 + squashY + antBob, 3, 2, pal.accent);
      px(3, -11 + squashY - antBob, 2, 3, pal.outline);
      px(3, -13 + squashY - antBob, 3, 2, pal.accent);
    }
  }

  private drawFairySprite(
    ctx: CanvasRenderingContext2D,
    c: PlaypenWorld['creature'],
    tick: number
  ): void {
    const pal: CreaturePalette = CREATURE_PALETTES.fairy;
    const flapSpeed =
      c.animState === 'dance' || c.animState === 'carried' || c.animState === 'twirl'
        ? 0.72
        : 0.36 + c.excitement * 0.26;
    const hoverBob = c.resting || c.animState === 'crouch' ? 0 : Math.round(Math.sin(tick * 0.14) * 1.5) + 2;
    const wobbleShift =
      c.animState === 'wobble'
        ? Math.round(Math.sin(tick * 0.65) * 2)
        : c.animState === 'startle'
        ? Math.round(Math.sin(tick * 1.15) * 1.5)
        : 0;
    const danceBounce =
      c.animState === 'dance'
        ? Math.round(Math.abs(Math.sin(tick * 0.42)) * 3)
        : c.animState === 'crouch'
        ? -2
        : c.animState === 'twirl'
        ? 2
        : 0;
    const wingFlap = c.resting ? 0 : Math.sin(tick * flapSpeed) > 0 ? -1 : 1;
    const fatigueDroop = c.meanFatigue > 0.55 ? 1 : 0;
    const starBob = Math.round(Math.sin(c.antennaPhase)) + fatigueDroop;

    const cx = Math.round(c.x) + wobbleShift;
    const cy = Math.round(c.y);
    const lift = Math.round(c.z) + hoverBob + danceBounce - fatigueDroop;
    const dy = cy - lift;

    ctx.fillStyle = 'rgba(31, 22, 42, 0.34)';
    ctx.fillRect(cx - (c.grabbedByHand ? 3 : 5), cy + 5, c.grabbedByHand ? 7 : 10, 3);

    const cos = Math.cos(c.heading);
    const sin = Math.sin(c.heading);
    const facingHoriz = Math.abs(cos) >= Math.abs(sin);
    const dirX = cos >= 0 ? 1 : -1;
    const dirY = sin >= 0 ? 1 : -1;
    const isBlinking = c.blinkTimer < 0 || c.resting || c.animState === 'bask';

    const px = (rx: number, ry: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx + rx, dy + ry, w, h);
    };

    if (c.resting) {
      px(-7, -5, 14, 11, pal.outline);
      px(-6, -4, 12, 9, pal.light);
      px(-5, -4, 10, 5, pal.belly);
      px(-3, -6, 6, 3, pal.spot);
      px(-3, 0, 2, 1, pal.outline);
      px(1, 0, 2, 1, pal.outline);
      px(-4, 1, 2, 1, pal.cheek);
      px(2, 1, 2, 1, pal.cheek);
      px(-8, -1, 3, 4, pal.wingOrFin);
      px(5, -1, 3, 4, pal.wingOrFin);
      return;
    }

    if (c.animState === 'hide') {
      px(-7, -4, 14, 10, pal.outline);
      px(-6, -3, 12, 8, pal.belly);
      px(-2, -6 + fatigueDroop, 4, 2, pal.spot);
      px(-4, -1, 3, 3, pal.outline);
      px(1, -1, 3, 3, pal.outline);
      px(-3, -1, 1, 2, pal.eyeWhite);
      px(2, -1, 1, 2, pal.eyeWhite);
      return;
    }

    if (facingHoriz) {
      const f = dirX;
      const r = (ox: number, w: number) => (f > 0 ? ox : -ox - w);

      // Fluttering two-tone fairy wing
      px(r(-11, 6), -5 + wingFlap, 6, 6, pal.outline);
      px(r(-10, 4), -4 + wingFlap, 4, 4, pal.wingOrFin);
      px(r(-9, 2), -3 + wingFlap, 2, 2, pal.wingGlint);

      // Bell-cloak body & tiny feet
      px(r(-4, 7), -2, 7, 7, pal.outline);
      px(r(-3, 5), -1, 5, 5, pal.mid);
      px(r(-2, 3), 0, 3, 3, pal.light);
      px(r(-3, 2), 5, 2, 2, pal.dark);
      px(r(1, 2), 5, 2, 2, pal.dark);

      if (c.holdingBall) {
        px(r(4, 3), -1, 3, 2, pal.belly);
      }

      // Oversized star-cap sprite head
      px(r(-6, 13), -13, 13, 12, pal.outline);
      px(r(-5, 11), -12, 11, 10, pal.light);
      px(r(-4, 10), -11, 9, 8, pal.belly);

      // Bobbing star-sprout crest
      px(r(-2, 5), -16 + starBob, 5, 3, pal.outline);
      px(r(-1, 3), -15 + starBob, 3, 2, pal.spot);
      px(r(0, 1), -16 + starBob, 1, 1, pal.accent);

      if (c.animState === 'bask') {
        px(r(1, 3), -7, 3, 1, pal.outline);
      } else if (isBlinking) {
        px(r(1, 3), -6, 3, 1, pal.outline);
      } else {
        px(r(1, 3), -9, 3, 4, pal.outline);
        px(r(2, 1), -8, 1, 2, pal.eyeWhite);
      }
      px(r(0, 2), -4, 2, 1, pal.cheek);
      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(r(0, 1), -18, 1, 1, SNES_PALETTE.heart);
      }
    } else if (dirY > 0) {
      px(-11, -5 + wingFlap, 5, 6, pal.outline);
      px(-10, -4 + wingFlap, 3, 4, pal.wingOrFin);
      px(-9, -3 + wingFlap, 1, 2, pal.wingGlint);
      px(6, -5 + wingFlap, 5, 6, pal.outline);
      px(7, -4 + wingFlap, 3, 4, pal.wingOrFin);
      px(8, -3 + wingFlap, 1, 2, pal.wingGlint);

      px(-4, -1, 8, 6, pal.outline);
      px(-3, 0, 6, 4, pal.mid);
      px(-2, 0, 4, 3, pal.light);
      px(-3, 5, 2, 2, pal.dark);
      px(1, 5, 2, 2, pal.dark);

      px(-7, -13, 14, 12, pal.outline);
      px(-6, -12, 12, 10, pal.light);
      px(-5, -11, 10, 8, pal.belly);
      px(-2, -16 + starBob, 4, 3, pal.outline);
      px(-1, -15 + starBob, 2, 2, pal.spot);

      if (isBlinking) {
        px(-4, -7, 3, 1, pal.outline);
        px(1, -7, 3, 1, pal.outline);
      } else {
        px(-4, -9, 3, 4, pal.outline);
        px(1, -9, 3, 4, pal.outline);
        px(-3, -8, 1, 2, pal.eyeWhite);
        px(2, -8, 1, 2, pal.eyeWhite);
      }
      px(-5, -4, 2, 1, pal.cheek);
      px(3, -4, 2, 1, pal.cheek);
      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(0, -18, 1, 1, SNES_PALETTE.heart);
      }
    } else {
      px(-11, -5 + wingFlap, 5, 6, pal.outline);
      px(-10, -4 + wingFlap, 3, 4, pal.wingOrFin);
      px(6, -5 + wingFlap, 5, 6, pal.outline);
      px(7, -4 + wingFlap, 3, 4, pal.wingOrFin);

      px(-4, -1, 8, 6, pal.outline);
      px(-3, 0, 6, 4, pal.dark);
      px(-7, -13, 14, 12, pal.outline);
      px(-6, -12, 12, 10, pal.mid);
      px(-4, -11, 8, 6, pal.light);
      px(-2, -16 + starBob, 4, 3, pal.outline);
      px(-1, -15 + starBob, 2, 2, pal.spot);
    }
  }

  private drawSquidSprite(
    ctx: CanvasRenderingContext2D,
    c: PlaypenWorld['creature'],
    tick: number
  ): void {
    const pal: CreaturePalette = CREATURE_PALETTES.squid;
    const jetSpeed = 0.22 + c.burstLevel * 0.16;
    const jetBob = c.speed > 0.35 && !c.resting ? Math.round(Math.sin(tick * jetSpeed) * 1.5) : 0;
    const wobbleShift =
      c.animState === 'wobble'
        ? Math.round(Math.sin(tick * 0.65) * 2)
        : c.animState === 'startle'
        ? Math.round(Math.sin(tick * 1.15) * 1.5)
        : 0;
    const danceBounce =
      c.animState === 'dance'
        ? Math.round(Math.abs(Math.sin(tick * 0.4)) * 3)
        : c.animState === 'crouch'
        ? -2
        : c.animState === 'twirl'
        ? 2
        : 0;
    const tentacleWave = c.resting
      ? 0
      : Math.round(
          Math.sin(tick * (c.animState === 'carried' ? 0.5 : 0.28 + c.burstLevel * 0.16))
        );
    const fatigueDroop = c.meanFatigue > 0.55 ? 1 : 0;

    const cx = Math.round(c.x) + wobbleShift;
    const cy = Math.round(c.y);
    const lift = Math.round(c.z) + danceBounce + (jetBob > 0 ? 1 : 0) - fatigueDroop;
    const dy = cy - lift;

    ctx.fillStyle = 'rgba(31, 22, 42, 0.36)';
    ctx.fillRect(cx - (c.grabbedByHand ? 4 : 6), cy + 5, c.grabbedByHand ? 8 : 12, 3);

    const cos = Math.cos(c.heading);
    const sin = Math.sin(c.heading);
    const facingHoriz = Math.abs(cos) >= Math.abs(sin);
    const dirX = cos >= 0 ? 1 : -1;
    const dirY = sin >= 0 ? 1 : -1;
    const isBlinking = c.blinkTimer < 0 || c.resting || c.animState === 'bask';

    const px = (rx: number, ry: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(cx + rx, dy + ry, w, h);
    };

    if (c.resting) {
      px(-8, -4, 16, 10, pal.outline);
      px(-7, -3, 14, 8, pal.dark);
      px(-6, -3, 12, 6, pal.mid);
      px(-4, -2, 6, 3, pal.light);
      px(3, -1, 2, 2, pal.spot);
      px(-4, 1, 3, 1, pal.outline);
      px(1, 1, 3, 1, pal.outline);
      px(-5, 2, 2, 1, pal.cheek);
      px(3, 2, 2, 1, pal.cheek);
      return;
    }

    if (c.animState === 'hide') {
      px(-8, -1, 16, 8, pal.outline);
      px(-7, 0, 14, 6, pal.dark);
      px(-6, 0, 12, 4, pal.mid);
      px(-4, 1, 3, 3, pal.eyeWhite);
      px(1, 1, 3, 3, pal.eyeWhite);
      px(-3, 2, 1, 2, pal.outline);
      px(2, 2, 1, 2, pal.outline);
      return;
    }

    if (facingHoriz) {
      const f = dirX;
      const r = (ox: number, w: number) => (f > 0 ? ox : -ox - w);

      // Floppy coral ear-fins (flare up when bursting!)
      const finPerk = c.burstLevel > 0.5 ? -1 : fatigueDroop;
      px(r(-5, 4), -13 + jetBob + finPerk, 4, 3, pal.outline);
      px(r(-4, 2), -12 + jetBob + finPerk, 2, 2, pal.wingOrFin);

      // Animated tentacles underneath
      px(r(-6, 3), 2 + tentacleWave, 3, 5, pal.outline);
      px(r(-5, 2), 2 + tentacleWave, 2, 4, pal.dark);
      px(r(-1, 3), 2 - tentacleWave, 3, 5, pal.outline);
      px(r(0, 2), 2 - tentacleWave, 2, 4, pal.mid);
      px(r(3, 3), 2 + tentacleWave, 3, 4, pal.outline);
      px(r(4, 2), 2 + tentacleWave, 2, 3, pal.light);

      if (c.holdingBall) {
        px(r(6, 3), -1, 3, 3, pal.mid);
      }

      // Plump rounded tide-puff squid mantle & face
      px(r(-7, 14), -11, 14, 14, pal.outline);
      px(r(-6, 12), -10, 12, 12, pal.dark);
      px(r(-6, 12), -10, 12, 9, pal.mid);
      px(r(-4, 7), -9, 7, 4, pal.light);
      px(r(-3, 2), -8, 2, 2, pal.spot);
      px(r(-2, 7), -1, 7, 3, pal.belly);

      if (c.animState === 'bask') {
        px(r(1, 3), -5, 3, 1, pal.outline);
      } else if (isBlinking) {
        px(r(1, 3), -4, 3, 1, pal.outline);
      } else {
        px(r(1, 4), -6, 4, 4, pal.outline);
        px(r(2, 2), -5, 2, 2, pal.eyeWhite);
      }
      px(r(0, 2), -2, 2, 1, pal.cheek);
      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(r(0, 1), -15, 1, 1, SNES_PALETTE.heart);
      }
    } else if (dirY > 0) {
      const finPerk = c.burstLevel > 0.5 ? -1 : fatigueDroop;
      px(-9, -11 + jetBob + finPerk, 3, 4, pal.outline);
      px(-8, -10 + jetBob + finPerk, 2, 2, pal.wingOrFin);
      px(6, -11 + jetBob + finPerk, 3, 4, pal.outline);
      px(6, -10 + jetBob + finPerk, 2, 2, pal.wingOrFin);

      px(-6, 2 + tentacleWave, 2, 5, pal.outline);
      px(-2, 2 - tentacleWave, 2, 5, pal.outline);
      px(1, 2 + tentacleWave, 2, 5, pal.outline);
      px(4, 2 - tentacleWave, 2, 5, pal.outline);
      px(-5, 2 + tentacleWave, 1, 4, pal.mid);
      px(-1, 2 - tentacleWave, 1, 4, pal.light);
      px(2, 2 + tentacleWave, 1, 4, pal.light);
      px(4, 2 - tentacleWave, 1, 4, pal.mid);

      px(-7, -11, 14, 14, pal.outline);
      px(-6, -10, 12, 12, pal.dark);
      px(-6, -10, 12, 10, pal.mid);
      px(-4, -9, 8, 4, pal.light);
      px(-4, -8, 2, 2, pal.spot);
      px(2, -8, 2, 2, pal.spot);
      px(-4, 0, 8, 2, pal.belly);

      if (isBlinking) {
        px(-4, -4, 3, 1, pal.outline);
        px(1, -4, 3, 1, pal.outline);
      } else {
        px(-5, -6, 4, 4, pal.outline);
        px(1, -6, 4, 4, pal.outline);
        px(-4, -5, 2, 2, pal.eyeWhite);
        px(2, -5, 2, 2, pal.eyeWhite);
      }
      px(-5, -1, 2, 1, pal.cheek);
      px(3, -1, 2, 1, pal.cheek);
      if (c.petGlowTimer > 0 && tick % 6 < 3) {
        px(0, -15, 1, 1, SNES_PALETTE.heart);
      }
    } else {
      px(-9, -11 + jetBob, 3, 4, pal.outline);
      px(-8, -10 + jetBob, 2, 2, pal.wingOrFin);
      px(6, -11 + jetBob, 3, 4, pal.outline);
      px(6, -10 + jetBob, 2, 2, pal.wingOrFin);

      px(-5, 2 + tentacleWave, 2, 4, pal.outline);
      px(-1, 2 - tentacleWave, 2, 4, pal.outline);
      px(3, 2 + tentacleWave, 2, 4, pal.outline);

      px(-7, -11, 14, 14, pal.outline);
      px(-6, -10, 12, 12, pal.dark);
      px(-5, -10, 10, 9, pal.mid);
      px(-3, -9, 6, 4, pal.light);
      px(-3, -7, 2, 2, pal.spot);
      px(1, -7, 2, 2, pal.spot);
    }
  }

  private drawButterfly(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    phase: number,
    color: string
  ): void {
    const bx = Math.round(x);
    const by = Math.round(y);
    const flap = Math.sin(phase * 2) > 0;

    ctx.fillStyle = 'rgba(31, 22, 42, 0.25)';
    ctx.fillRect(bx - 1, by + 7, 3, 1);

    ctx.fillStyle = SNES_PALETTE.ink;
    ctx.fillRect(bx, by - 1, 1, 3);
    ctx.fillStyle = color;
    if (flap) {
      ctx.fillRect(bx - 2, by - 2, 2, 3);
      ctx.fillRect(bx + 1, by - 2, 2, 3);
      ctx.fillStyle = '#fff5de';
      ctx.fillRect(bx - 2, by - 2, 1, 1);
      ctx.fillRect(bx + 2, by - 2, 1, 1);
    } else {
      ctx.fillRect(bx - 1, by - 1, 1, 2);
      ctx.fillRect(bx + 1, by - 1, 1, 2);
    }
  }

  private drawEmote(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    emote: EmoteKind,
    tick: number
  ): void {
    const P = SNES_PALETTE;
    const bob = Math.round(Math.sin(tick * 0.2)) * 1;
    const ey = y + bob;

    ctx.fillStyle = P.ink;
    ctx.fillRect(x - 6, ey - 10, 12, 10);
    ctx.fillRect(x - 7, ey - 9, 14, 8);
    ctx.fillRect(x - 2, ey, 3, 2);
    ctx.fillStyle = P.cream;
    ctx.fillRect(x - 6, ey - 9, 12, 8);
    ctx.fillRect(x - 1, ey - 1, 2, 2);

    switch (emote) {
      case 'alert':
        ctx.fillStyle = P.ballMid;
        ctx.fillRect(x - 1, ey - 8, 2, 4);
        ctx.fillRect(x - 1, ey - 3, 2, 1);
        break;
      case 'curious':
        ctx.fillStyle = P.woodMid;
        ctx.fillRect(x - 2, ey - 8, 4, 1);
        ctx.fillRect(x + 1, ey - 7, 1, 2);
        ctx.fillRect(x - 1, ey - 5, 2, 1);
        ctx.fillRect(x - 1, ey - 3, 2, 1);
        break;
      case 'love':
        ctx.fillStyle = P.heart;
        ctx.fillRect(x - 3, ey - 7, 2, 2);
        ctx.fillRect(x + 1, ey - 7, 2, 2);
        ctx.fillRect(x - 3, ey - 6, 6, 2);
        ctx.fillRect(x - 2, ey - 4, 4, 1);
        ctx.fillRect(x - 1, ey - 3, 2, 1);
        break;
      case 'happy':
        ctx.fillStyle = P.treatMid;
        ctx.fillRect(x - 1, ey - 8, 3, 1);
        ctx.fillRect(x + 1, ey - 7, 1, 4);
        ctx.fillRect(x - 1, ey - 4, 2, 2);
        ctx.fillStyle = P.gold;
        ctx.fillRect(x - 4, ey - 6, 1, 1);
        ctx.fillRect(x + 3, ey - 7, 1, 1);
        break;
      case 'warm':
        // Tiny pixel sun icon!
        ctx.fillStyle = P.gold;
        ctx.fillRect(x - 2, ey - 7, 4, 4);
        ctx.fillStyle = P.treatMid;
        ctx.fillRect(x, ey - 9, 1, 1);
        ctx.fillRect(x, ey - 2, 1, 1);
        ctx.fillRect(x - 4, ey - 5, 1, 1);
        ctx.fillRect(x + 3, ey - 5, 1, 1);
        break;
      case 'cool':
      case 'sleepy':
        ctx.fillStyle = P.stoneDark;
        ctx.fillRect(x - 4, ey - 7, 3, 1);
        ctx.fillRect(x - 3, ey - 6, 1, 1);
        ctx.fillRect(x - 4, ey - 5, 3, 1);
        ctx.fillRect(x + 1, ey - 8, 3, 1);
        ctx.fillRect(x + 2, ey - 7, 1, 1);
        ctx.fillRect(x + 1, ey - 6, 3, 1);
        break;
      case 'sweat':
        ctx.fillStyle = P.sweat;
        ctx.fillRect(x, ey - 8, 1, 2);
        ctx.fillRect(x - 1, ey - 6, 3, 3);
        ctx.fillRect(x, ey - 3, 1, 1);
        break;
      case 'grumpy':
        ctx.fillStyle = P.ballMid;
        ctx.fillRect(x - 3, ey - 7, 2, 1);
        ctx.fillRect(x + 1, ey - 7, 2, 1);
        ctx.fillRect(x - 2, ey - 5, 4, 1);
        ctx.fillRect(x - 3, ey - 4, 1, 1);
        ctx.fillRect(x + 2, ey - 4, 1, 1);
        break;
    }
  }

  private drawPixelHand(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pressing: boolean
  ): void {
    const P = SNES_PALETTE;
    const py = pressing ? y + 2 : y;
    ctx.fillStyle = P.ink;
    ctx.fillRect(x - 4, py - 5, 8, 10);
    ctx.fillRect(x - 5, py - 3, 10, 7);
    ctx.fillStyle = P.cream;
    ctx.fillRect(x - 3, py - 4, 6, 8);
    ctx.fillRect(x - 4, py - 2, 8, 5);
    ctx.fillStyle = P.stoneLight;
    ctx.fillRect(x - 2, py - 4, 1, 3);
    ctx.fillRect(x, py - 4, 1, 3);
    ctx.fillRect(x + 2, py - 4, 1, 3);
    ctx.fillRect(x - 3, py + 3, 6, 1);
  }
}
