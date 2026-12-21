import { useEffect, useRef, useState } from 'react';
import {
  CREATURE_TYPE_PRESETS,
  type CreatureTypeId,
} from '../engine/organoidBrain';
import { SnesPlaypenRenderer } from '../game/renderer';

interface TitleScreenProps {
  savedName: string | null;
  savedSessionCount: number;
  onContinue: () => void;
  onStartNew: (name: string, creatureType: CreatureTypeId) => void;
}

const DEFAULT_NAMES = ['Pip', 'Mochi', 'Bibble', 'Sprout', 'Clover', 'Pebble'];
const STARTER_ORDER: CreatureTypeId[] = ['bug', 'fairy', 'squid'];

const STARTER_BLURBS: Record<CreatureTypeId, string> = {
  bug: 'Thoughtful planner · locks in calm, steady routines',
  fairy: 'Spirited improviser · turns playful surprises into style',
  squid: 'Rhythmic dasher · lively surge bursts & cool shade',
};

function StarterPreviewCanvas({ creatureType }: { creatureType: CreatureTypeId }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const renderer = new SnesPlaypenRenderer();
    let rafId = 0;
    let tick = 0;

    const draw = () => {
      tick++;
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        renderer.renderStarterPreview(ctx, creatureType, tick);
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [creatureType]);

  return (
    <canvas
      ref={canvasRef}
      width={36}
      height={32}
      className="pixelated w-[72px] h-[64px] mx-auto"
    />
  );
}

export function TitleScreen({
  savedName,
  savedSessionCount,
  onContinue,
  onStartNew,
}: TitleScreenProps) {
  const [nameInput, setNameInput] = useState(
    () => DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)]
  );
  const [creatureType, setCreatureType] = useState<CreatureTypeId>('bug');

  return (
    <div className="min-h-screen w-full bg-[#181221] text-[#fbf6e8] flex items-center justify-center p-3 sm:p-6">
      <div className="w-full min-w-0 max-w-2xl bg-[#271e35] border-4 border-[#120d1a] rounded-xl p-4 sm:p-8 snes-bevel">
        <div className="text-center mb-7">
          <h1 className="font-pixel text-3xl text-[#ffd64d] tracking-tight text-balance">
            Little Wilds
          </h1>
          <p className="text-sm text-[#d8cfe6] mt-3 max-w-lg mx-auto leading-relaxed">
            Share a meadow with a living creature whose habits grow from your play.
            Throw the ball, watch what it tries, and respond with praise or treats.
          </p>
        </div>

        {savedName && (
          <div className="mb-6 pb-6 border-b border-[#3d3152]">
            <button
              type="button"
              onClick={onContinue}
              className="w-full py-3.5 px-5 bg-[#3ca38b] hover:bg-[#49b89e] text-[#140e1c] font-pixel text-sm rounded-lg border-2 border-[#120d1a] snes-bevel transition-colors cursor-pointer wrap-anywhere"
            >
              Continue with {savedName} · Visit {savedSessionCount + 1}
            </button>
          </div>
        )}

        <div className="space-y-5">
          <div>
            <label
              htmlFor="creature-name"
              className="block text-xs font-medium text-[#d8cfe6] mb-1.5"
            >
              Name Your New Companion
            </label>
            <input
              id="creature-name"
              type="text"
              maxLength={16}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Name your companion"
              className="w-full px-3.5 py-2.5 bg-[#181221] border-2 border-[#493b63] rounded-lg text-base text-[#fbf6e8] focus:outline-none focus:border-[#ffd64d]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#d8cfe6] mb-2">
              Choose a Companion
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {STARTER_ORDER.map((id) => {
                const preset = CREATURE_TYPE_PRESETS[id];
                const selected = creatureType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCreatureType(id)}
                    className={`flex flex-col items-center text-center p-3.5 rounded-lg border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#3d3152] border-[#ffd64d] text-[#fbf6e8]'
                        : 'bg-[#1f182c] border-[#3d3152] text-[#b8adc9] hover:border-[#6a588a]'
                    }`}
                  >
                    <StarterPreviewCanvas creatureType={id} />
                    <span className="font-pixel text-xs mt-2 text-[#fbf6e8]">
                      {preset.label}
                    </span>
                    <span className="text-[11px] text-[#ffd64d] mt-0.5">
                      {preset.species}
                    </span>
                    <span className="text-[11px] leading-snug text-[#b8adc9] mt-1.5">
                      {STARTER_BLURBS[id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartNew(nameInput.trim() || 'Pip', creatureType)}
            className="w-full mt-2 py-3.5 px-5 bg-[#e69c35] hover:bg-[#f2ad49] text-[#140e1c] font-pixel text-sm rounded-lg border-2 border-[#120d1a] snes-bevel transition-colors cursor-pointer whitespace-nowrap"
          >
            {savedName ? 'Start Fresh Companion' : 'Enter the Meadow'}
          </button>
        </div>
      </div>
    </div>
  );
}
