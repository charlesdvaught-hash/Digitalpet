import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  PEN_WIDTH,
  PEN_HEIGHT,
  PlaypenWorld,
  type BriarStatus,
  type SerializedWorld,
} from './engine/playpenWorld';
import { OrganoidBrain, type CreatureTypeId } from './engine/organoidBrain';
import {
  loadWorldFromStorage,
  saveWorldToStorage,
} from './engine/persistence';
import { SnesPlaypenRenderer, type ActiveTool, type RenderCursor } from './game/renderer';
import { snesSound } from './game/sound';
import { YardInput } from './game/yardInput';
import { TitleScreen } from './components/TitleScreen';
import { ToolBench } from './components/ToolBench';
import { SideRail } from './components/SideRail';
import { JournalModal } from './components/JournalModal';
import { GuideModal } from './components/GuideModal';
import { BreedRosterModal } from './components/BreedRosterModal';

type ScreenState = 'TITLE_MENU' | 'PLAYING';

const briarHints: Record<BriarStatus, string> = {
  absent: 'Tap the grass ahead of your pet to plant briars.',
  waiting: 'Warn as your pet approaches, or watch quietly.',
  distant: 'Wait for the yellow marks. A distant warning teaches less.',
  early: 'That was early. Try waiting a little longer next time.',
  near: 'Briars ahead! Warn now or let your pet choose.',
  warned: 'Warning given. Watch which way your pet turns.',
  brushed: 'Ouch! Your pet brushed the thorns. Try a new spot.',
};

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('TITLE_MENU');
  const [savedSummary, setSavedSummary] = useState<{ name: string; sessions: number } | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>('ball');
  const [resting, setResting] = useState(false);
  const [briarStatus, setBriarStatus] = useState<BriarStatus>('absent');
  const [muted, setMuted] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [showBreedRoster, setShowBreedRoster] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [bugName, setBugName] = useState('Pip');

  const worldRef = useRef<PlaypenWorld | null>(null);
  const rendererRef = useRef<SnesPlaypenRenderer | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<YardInput | null>(null);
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

  const cancelGesture = useCallback(() => {
    inputRef.current?.cancel();
    cursorRef.current.pressing = false;
    cursorRef.current.inside = false;
  }, []);

  const enterPlaypen = useCallback((world: PlaypenWorld) => {
    cancelGesture();
    inputRef.current = new YardInput(world, () => setResting(false));
    snesSound.unlock();
    worldRef.current = world;
    if (!rendererRef.current) {
      rendererRef.current = new SnesPlaypenRenderer();
    }
    setBugName(world.name);
    setBriarStatus('absent');
    setActiveTool('ball');
    setResting(world.creature.resting);
    setScreen('PLAYING');
  }, [cancelGesture]);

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
    cancelGesture();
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
  }, [cancelGesture]);

  // Main 60Hz Playpen Simulation & SNES Pixel Render Loop
  useEffect(() => {
    if (screen !== 'PLAYING') return;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    const fixedDt = 1000 / 60;
    let autosaveCounter = 0;

    const frame = (now: number) => {
      if (document.hidden) return;
      const world = worldRef.current;
      const canvas = canvasRef.current;
      const renderer = rendererRef.current;

      if (world && canvas && renderer) {
        const dt = Math.max(0, Math.min(80, now - lastTime));
        lastTime = now;
        // Stretch the first 14 approach ticks to 1.4s for a touch decision.
        // Keep physics and brain integration at their usual fixed step.
        const coaching = world.briar?.status === 'near' && world.briar.coachingTicks <= 14;
        accumulator += coaching ? dt / 6 : dt;

        let steps = 0;
        while (accumulator >= fixedDt && steps < 4) {
          world.step();
          accumulator -= fixedDt;
          steps++;
          autosaveCounter++;
        }

        if (world.briar) setBriarStatus(world.briar.status);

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

    const suspend = () => {
      cancelAnimationFrame(rafId);
      cancelGesture();
      if (worldRef.current) saveWorldToStorage(worldRef.current);
    };
    const resume = () => {
      if (document.hidden) return;
      cancelAnimationFrame(rafId);
      lastTime = performance.now();
      accumulator = 0;
      rafId = requestAnimationFrame(frame);
    };
    const onVisibilityChange = () => document.hidden ? suspend() : resume();

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', cancelGesture);
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', resume);
    return () => {
      cancelAnimationFrame(rafId);
      cancelGesture();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', cancelGesture);
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', resume);
    };
  }, [screen, cancelGesture]);

  useEffect(() => {
    if (showJournal || showBreedRoster || showGuide) cancelGesture();
  }, [showJournal, showBreedRoster, showGuide, cancelGesture]);

  // Keyboard shortcuts while in Playpen
  useEffect(() => {
    if (screen !== 'PLAYING' || showJournal || showBreedRoster || showGuide) return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Only the lesson controls opt out of the yard's Space-to-praise shortcut.
      if (e.key === ' ' && e.target instanceof HTMLElement && e.target.closest('[data-briar-controls]')) return;
      if (e.key === '1') setActiveTool('ball');
      else if (e.key === '2') setActiveTool('hand');
      else if (e.key === '3' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) handlePraise();
      } else if (e.key === '4') setActiveTool('treat');
      else if (e.key === '5') handleToggleRest();
      else if (e.key === '6') handleDiscourage();
      else if (e.key === '7') setActiveTool('briar');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, showJournal, showBreedRoster, showGuide, handlePraise, handleDiscourage, handleToggleRest]);

  const updateCursor = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const cursor = cursorRef.current;
    cursor.x = ((event.clientX - rect.left) / rect.width) * PEN_WIDTH;
    cursor.y = ((event.clientY - rect.top) / rect.height) * PEN_HEIGHT;
    cursor.inside = cursor.x >= 0 && cursor.x < PEN_WIDTH && cursor.y >= 0 && cursor.y < PEN_HEIGHT;
    return cursor;
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    const input = inputRef.current;
    if (!input || !event.isPrimary || event.button !== 0 || input.pointerId !== null) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    snesSound.unlock();
    const cursor = updateCursor(event);
    cursor.pressing = true;
    input.begin(event.pointerId, cursor.x, cursor.y, activeTool);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const input = inputRef.current;
    if (!input || !event.isPrimary) return;
    if (input.pointerId !== null && input.pointerId !== event.pointerId) return;
    const cursor = updateCursor(event);
    input.move(cursor.x, cursor.y);
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const input = inputRef.current;
    if (input?.pointerId !== event.pointerId) return;
    const cursor = updateCursor(event);
    cursor.pressing = false;
    if (event.pointerType !== 'mouse') cursor.inside = false;
    input.release(cursor.x, cursor.y);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLCanvasElement>) => {
    if (inputRef.current?.pointerId === event.pointerId) cancelGesture();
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
      <div className="w-full max-w-[852px] flex flex-wrap items-center justify-between gap-1 px-1">
        <span className="font-pixel text-sm text-[#ffd64d] tracking-wide break-all">
          {bugName}
        </span>
        <span className="text-xs text-[#b8adc9]">
          Tap the yard to play · Hold your pet to carry
        </span>
      </div>

      {/* Main Playpen Viewport + Side Rail */}
      <div className="w-full max-w-[852px] flex flex-col md:flex-row items-center gap-4">
        <div className="w-full max-w-[792px] min-w-0 bg-[#120d1a] p-2 rounded-xl border-4 border-[#3c2f50] snes-bevel">
          <canvas
            ref={canvasRef}
            width={PEN_WIDTH}
            height={PEN_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
            onPointerLeave={() => { cursorRef.current.inside = false; }}
            onContextMenu={(event) => event.preventDefault()}
            className={`pixelated touch-none block w-full h-auto aspect-[16/10] rounded-md ${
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

      {(activeTool === 'briar' || briarStatus !== 'absent') && (
        <div data-briar-controls className="flex w-full max-w-[852px] items-center gap-2 bg-[#2a2038] rounded-xl p-2 text-sm">
          <span className="flex-1 px-1" aria-live="polite">{briarHints[briarStatus]}</span>
          <button
            type="button"
            disabled={briarStatus !== 'near' && briarStatus !== 'distant'}
            className="font-pixel text-xs min-h-11 rounded-lg px-3 bg-[#ffd64d] text-[#181221] disabled:bg-[#534562] disabled:text-[#d7cde8] enabled:cursor-pointer"
            onClick={() => worldRef.current?.warnBriar()}
          >
            Warn
          </button>
          <button
            type="button"
            className="min-h-11 rounded-lg px-3 bg-[#463658] cursor-pointer"
            onClick={() => {
              if (worldRef.current) worldRef.current.briar = null;
              setBriarStatus('absent');
              if (activeTool === 'briar') setActiveTool('ball');
            }}
          >
            Clear
          </button>
        </div>
      )}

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
