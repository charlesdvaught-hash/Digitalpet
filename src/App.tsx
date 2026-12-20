import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  PEN_WIDTH,
  PEN_HEIGHT,
  PlaypenWorld,
  type SerializedWorld,
} from './engine/playpenWorld';
import { OrganoidBrain, type CreatureTypeId } from './engine/organoidBrain';
import {
  loadWorldFromStorage,
  saveWorldToStorage,
} from './engine/persistence';
import { SnesPlaypenRenderer, type ActiveTool, type RenderCursor } from './game/renderer';
import { snesSound } from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { ToolBench } from './components/ToolBench';
import { SideRail } from './components/SideRail';
import { JournalModal } from './components/JournalModal';
import { GuideModal } from './components/GuideModal';
import { BreedRosterModal } from './components/BreedRosterModal';

type ScreenState = 'TITLE_MENU' | 'PLAYING';

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('TITLE_MENU');
  const [savedSummary, setSavedSummary] = useState<{ name: string; sessions: number } | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('ball');
  const [resting, setResting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [showBreedRoster, setShowBreedRoster] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [bugName, setBugName] = useState('Pip');

  const worldRef = useRef<PlaypenWorld | null>(null);
  const rendererRef = useRef<SnesPlaypenRenderer | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    grabbed: boolean;
    startX: number;
    startY: number;
    timer: number | null;
    toolAtDown: ActiveTool;
  }>({
    active: false,
    grabbed: false,
    startX: 0,
    startY: 0,
    timer: null,
    toolAtDown: 'ball',
  });
  const cursorRef = useRef<RenderCursor>({
    x: PEN_WIDTH / 2,
    y: PEN_HEIGHT / 2,
    inside: false,
    tool: 'ball',
    pressing: false,
  });

  // Check for existing saved session on load
  useEffect(() => {
    const existing = loadWorldFromStorage();
    if (existing) {
      setSavedSummary({ name: existing.name, sessions: existing.sessionCount - 1 });
    }
  }, []);

  useEffect(() => {
    cursorRef.current.tool = activeTool;
  }, [activeTool]);

  const enterPlaypen = useCallback((world: PlaypenWorld) => {
    snesSound.unlock();
    worldRef.current = world;
    if (!rendererRef.current) {
      rendererRef.current = new SnesPlaypenRenderer();
    }
    setBugName(world.name);
    setResting(world.creature.resting);
    setScreen('PLAYING');
  }, []);

  const handleContinue = () => {
    const loaded = loadWorldFromStorage();
    if (loaded) {
      enterPlaypen(loaded);
    }
  };

  const handleStartNew = (name: string, creatureType: CreatureTypeId) => {
    const seed = Date.now();
    const brain = new OrganoidBrain(240, { creatureType }, seed);
    const fresh = new PlaypenWorld({ name, seed, brain });
    saveWorldToStorage(fresh);
    enterPlaypen(fresh);
  };

  const handlePraise = useCallback(() => {
    snesSound.unlock();
    worldRef.current?.praise();
  }, []);

  const handleDiscourage = useCallback(() => {
    snesSound.unlock();
    worldRef.current?.discourage();
    setResting(false);
  }, []);

  const handleTossTreatNearPet = useCallback(() => {
    snesSound.unlock();
    worldRef.current?.tossTreat();
  }, []);

  const handleToggleRest = useCallback(() => {
    snesSound.unlock();
    if (!worldRef.current) return;
    const isNowResting = worldRef.current.toggleRest();
    setResting(isNowResting);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    snesSound.muted = next;
    setMuted(next);
  }, [muted]);

  const handleSaveAndExit = useCallback(() => {
    if (worldRef.current) {
      saveWorldToStorage(worldRef.current);
      setSavedSummary({
        name: worldRef.current.name,
        sessions: worldRef.current.sessionCount,
      });
    }
    setShowJournal(false);
    setShowBreedRoster(false);
    setShowGuide(false);
    setScreen('TITLE_MENU');
  }, []);

  // Main 60Hz Playpen Simulation & SNES Pixel Render Loop
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const fixedDt = 1000 / 60;
    let autosaveCounter = 0;

    const frame = (now: number) => {
      const world = worldRef.current;
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;

      if (world && canvas && renderer) {
        const dt = Math.min(80, now - lastTime);
        lastTime = now;
        accumulator += dt;

        let steps = 0;
        while (accumulator >= fixedDt && steps < 4) {
          world.step();
          accumulator -= fixedDt;
          steps++;
          autosaveCounter++;
        }

        // Sync audio events
        const audioEvents = world.consumeAudioEvents();
        for (const ev of audioEvents) {
          snesSound.play(ev);
        }

        // Keep Nap button label synced if bug wakes up rested automatically
        if (world.tick % 20 === 0) {
          setResting(world.creature.resting);
        }

        // Periodic autosave (~every 5 seconds)
        if (autosaveCounter >= 300) {
          autosaveCounter = 0;
          saveWorldToStorage(world);
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderer.render(ctx, world, cursorRef.current);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && worldRef.current) {
        saveWorldToStorage(worldRef.current);
      }
    };
    const onBeforeUnload = () => {
      if (worldRef.current) {
        saveWorldToStorage(worldRef.current);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [screen]);

  // Keyboard shortcuts while in Playpen
  useEffect(() => {
    if (screen !== 'PLAYING' || showJournal || showBreedRoster || showGuide) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1') setActiveTool('ball');
      else if (e.key === '2') setActiveTool('hand');
      else if (e.key === '3' || e.key === ' ') {
        e.preventDefault();
        handlePraise();
      } else if (e.key === '4') setActiveTool('treat');
      else if (e.key === '5') handleToggleRest();
      else if (e.key === '6') handleDiscourage();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showJournal, showBreedRoster, showGuide, handlePraise, handleDiscourage, handleToggleRest]);

  const finishDragOrTap = useCallback((releasePt?: { x: number; y: number }) => {
    cursorRef.current.pressing = false;
    const drag = dragRef.current;
    if (!drag.active) return;

    if (drag.timer !== null) {
      window.clearTimeout(drag.timer);
      drag.timer = null;
    }

    const world = worldRef.current;
    const wasGrabbed = drag.grabbed;
    const pt = releasePt ?? { x: drag.startX, y: drag.startY };
    const tool = drag.toolAtDown;

    drag.active = false;
    drag.grabbed = false;

    if (!world) return;
    if (wasGrabbed) {
      world.endGrab();
    } else if (tool === 'hand') {
      world.petCreature();
    } else if (tool === 'ball') {
      world.throwBall(pt.x, pt.y);
      setResting(false);
    } else if (tool === 'treat') {
      world.tossTreat(pt.x, pt.y);
      setResting(false);
    }
  }, []);

  useEffect(() => {
    const onWinMouseUp = () => finishDragOrTap();
    window.addEventListener('mouseup', onWinMouseUp);
    return () => window.removeEventListener('mouseup', onWinMouseUp);
  }, [finishDragOrTap]);

  const toPenCoords = (e: MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: PEN_WIDTH / 2, y: PEN_HEIGHT / 2 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * PEN_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * PEN_HEIGHT,
    };
  };

  const handleCanvasMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    const pt = toPenCoords(e);
    cursorRef.current.x = pt.x;
    cursorRef.current.y = pt.y;
    cursorRef.current.inside = true;

    const drag = dragRef.current;
    const world = worldRef.current;
    if (!drag.active || !world) return;

    if (!drag.grabbed && Math.hypot(pt.x - drag.startX, pt.y - drag.startY) >= 4) {
      if (drag.timer !== null) {
        window.clearTimeout(drag.timer);
        drag.timer = null;
      }
      drag.grabbed = true;
      world.startGrab();
      setResting(false);
    }

    if (drag.grabbed) {
      world.moveGrab(pt.x, pt.y);
    }
  };

  const handleCanvasMouseDown = (e: MouseEvent<HTMLCanvasElement>) => {
    snesSound.unlock();
    cursorRef.current.pressing = true;
    const world = worldRef.current;
    if (!world) return;

    const pt = toPenCoords(e);
    const dist = Math.hypot(pt.x - world.creature.x, pt.y - world.creature.y);

    // Click and hold directly on the companion to pick up & drag anywhere in the yard
    if (dist < 24) {
      if (dragRef.current.timer !== null) {
        window.clearTimeout(dragRef.current.timer);
      }
      dragRef.current = {
        active: true,
        grabbed: false,
        startX: pt.x,
        startY: pt.y,
        toolAtDown: activeTool,
        timer: window.setTimeout(() => {
          if (dragRef.current.active && !dragRef.current.grabbed && worldRef.current) {
            dragRef.current.grabbed = true;
            worldRef.current.startGrab();
            setResting(false);
          }
        }, 160),
      };
      return;
    }

    if (activeTool === 'ball') {
      world.throwBall(pt.x, pt.y);
      setResting(false);
    } else if (activeTool === 'treat') {
      world.tossTreat(pt.x, pt.y);
      setResting(false);
    } else if (activeTool === 'hand') {
      // Gentle tap on grass attracts curious glance
      world.creature.heading = Math.atan2(pt.y - world.creature.y, pt.x - world.creature.x);
    }
  };

  const handleCanvasMouseUp = (e: MouseEvent<HTMLCanvasElement>) => {
    const pt = toPenCoords(e);
    finishDragOrTap(pt);
  };

  const handleRename = (newName: string) => {
    if (!worldRef.current) return;
    worldRef.current.name = newName;
    setBugName(newName);
    saveWorldToStorage(worldRef.current);
  };

  const handleImportWorld = (data: SerializedWorld) => {
    const restored = PlaypenWorld.deserialize(data);
    saveWorldToStorage(restored);
    enterPlaypen(restored);
  };

  const handleSwitchWorld = (nextWorld: PlaypenWorld) => {
    saveWorldToStorage(nextWorld);
    enterPlaypen(nextWorld);
  };

  if (screen === 'TITLE_MENU') {
    return (
      <TitleScreen
        savedName={savedSummary?.name ?? null}
        savedSessionCount={savedSummary?.sessions ?? 0}
        onContinue={handleContinue}
        onStartNew={handleStartNew}
      />
    );
  }

  return (
    <main className="min-h-screen w-full bg-[#181221] text-[#fbf6e8] flex flex-col items-center justify-center p-4 gap-3.5 select-none">
      {/* Quiet, minimal top line */}
      <div className="w-full max-w-[960px] flex items-center justify-between px-1">
        <span className="font-pixel text-sm text-[#ffd64d] tracking-wide">
          {bugName}
        </span>
        <span className="text-xs text-[#b8adc9]">
          Click yard to play · Praise right after good moments
        </span>
      </div>

      {/* Main Playpen Viewport + Side Rail */}
      <div className="flex flex-col md:flex-row items-center gap-4">
        <div className="bg-[#120d1a] p-2 rounded-xl border-4 border-[#3c2f50] snes-bevel">
          <canvas
            ref={canvasRef}
            width={PEN_WIDTH}
            height={PEN_HEIGHT}
            onMouseMove={handleCanvasMouseMove}
            onMouseLeave={() => {
              cursorRef.current.inside = false;
              cursorRef.current.pressing = false;
            }}
            onMouseDown={handleCanvasMouseDown}
            onMouseUp={handleCanvasMouseUp}
            className={`pixelated block w-[min(92vw,768px)] aspect-[16/10] rounded-md ${
              activeTool === 'hand' ? 'cursor-none' : 'cursor-crosshair'
            }`}
          />
        </div>

        <SideRail
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenJournal={() => setShowJournal(true)}
          onOpenBreedRoster={() => setShowBreedRoster(true)}
          onOpenGuide={() => setShowGuide(true)}
          onSaveAndExit={handleSaveAndExit}
        />
      </div>

      {/* Bottom Bench of Toys & Tools */}
      <ToolBench
        activeTool={activeTool}
        resting={resting}
        onSelectTool={setActiveTool}
        onPraise={handlePraise}
        onDiscourage={handleDiscourage}
        onTossTreatNearPet={handleTossTreatNearPet}
        onToggleRest={handleToggleRest}
      />

      {showJournal && worldRef.current && (
        <JournalModal
          world={worldRef.current}
          onClose={() => setShowJournal(false)}
          onRename={handleRename}
          onImportWorld={handleImportWorld}
        />
      )}

      {showBreedRoster && worldRef.current && (
        <BreedRosterModal
          currentWorld={worldRef.current}
          onClose={() => setShowBreedRoster(false)}
          onSwitchWorld={handleSwitchWorld}
        />
      )}

      {showGuide && <GuideModal onClose={() => setShowGuide(false)} />}
    </main>
  );
}
