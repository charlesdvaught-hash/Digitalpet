import type { PlaypenWorld } from '../engine/playpenWorld';
import type { ActiveTool } from './renderer';

interface Press {
  pointerId: number;
  x: number;
  y: number;
  tool: ActiveTool;
  onPet: boolean;
  carrying: boolean;
  dragBriar: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

export class YardInput {
  private press: Press | null = null;
  private readonly world: PlaypenWorld;
  private readonly onWake: () => void;

  constructor(world: PlaypenWorld, onWake: () => void) {
    this.world = world;
    this.onWake = onWake;
  }

  get pointerId(): number | null {
    return this.press?.pointerId ?? null;
  }

  begin(pointerId: number, x: number, y: number, tool: ActiveTool): void {
    if (this.press) return;
    const pet = this.world.creature;
    const onPet = Math.hypot(x - pet.x, y - pet.y) < 24;
    const press: Press = { pointerId, x, y, tool, onPet, carrying: false, dragBriar: tool === 'briar' && !onPet };
    this.press = press;
    if (onPet) {
      press.timer = setTimeout(() => this.pickUp(press), 160);
    } else {
      // Grass actions fire on contact. A press on the pet might still become a drag.
      this.useTool(tool, x, y, false);
    }
  }

  private useTool(tool: ActiveTool, x: number, y: number, onPet: boolean): void {
    if (tool === 'briar') {
      if (!onPet) this.world.placeBriar(x, y);
      return;
    }
    if (tool === 'hand') {
      const pet = this.world.creature;
      if (onPet) this.world.petCreature();
      else pet.heading = Math.atan2(y - pet.y, x - pet.x);
      return;
    }
    if (tool === 'ball') this.world.throwBall(x, y);
    else this.world.tossTreat(x, y);
    this.onWake();
  }

  private pickUp(press: Press): void {
    clearTimeout(press.timer);
    press.carrying = true;
    this.world.startGrab();
    this.onWake();
  }

  move(x: number, y: number): void {
    const press = this.press;
    if (press?.dragBriar) {
      this.world.moveBriar(x, y);
      return;
    }
    if (!press?.onPet) return;
    if (!press.carrying && Math.hypot(x - press.x, y - press.y) >= 4) {
      this.pickUp(press);
    }
    if (press.carrying) this.world.moveGrab(x, y);
  }

  release(x: number, y: number): void {
    const press = this.press;
    // A fast swipe can cross the carry threshold only on pointer-up.
    this.move(x, y);
    this.cancel();
    if (press?.onPet && !press.carrying) this.useTool(press.tool, x, y, true);
  }

  cancel(): void {
    const press = this.press;
    if (!press) return;
    clearTimeout(press.timer);
    if (press.carrying) this.world.endGrab();
    this.press = null;
  }
}
