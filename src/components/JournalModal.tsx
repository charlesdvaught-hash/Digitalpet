import { useState, useRef, type ChangeEvent } from 'react';
import { X, Download, Upload } from 'lucide-react';
import { CREATURE_TYPE_PRESETS } from '../engine/organoidBrain';
import type { PlaypenWorld, SerializedWorld } from '../engine/playpenWorld';

interface JournalModalProps {
  world: PlaypenWorld;
  onClose: () => void;
  onRename: (newName: string) => void;
  onImportWorld: (data: SerializedWorld) => void;
}

export function JournalModal({
  world,
  onClose,
  onRename,
  onImportWorld,
}: JournalModalProps) {
  const [name, setName] = useState(world.name);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preset = CREATURE_TYPE_PRESETS[world.brain.traits.creatureType ?? 'bug'];
  const habits = world.shaper.describeHabits();
  const wiringNotes = world.brain.describeWiring();
  const prefTemp = world.brain.traits.preferredTemp;
  const tempNote =
    prefTemp > 0.56
      ? 'Loves basking in the warm sunlit clearing.'
      : prefTemp < 0.42
      ? 'Prefers the cool leafy shade corner.'
      : 'Comfortable roaming across both sun and shade.';

  const energyPct = Math.round(world.creature.meanEnergy * 100);
  const restNeed =
    world.creature.meanFatigue > 0.65
      ? 'Looking sleepy after lots of play'
      : world.creature.meanFatigue > 0.35
      ? 'Warming up nicely'
      : 'Fresh and energetic';

  const handleExport = () => {
    const json = JSON.stringify(world.serialize(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${world.name.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'companion'}_brain.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as SerializedWorld;
      if (!parsed || parsed.version !== 1 || !parsed.brain || !parsed.shaper) {
        setImportError('That file does not look like a saved companion brain.');
        return;
      }
      setImportError(null);
      onImportWorld(parsed);
      onClose();
    } catch {
      setImportError('Could not read that save file.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#271e35] border-4 border-[#120d1a] rounded-xl p-6 snes-bevel text-[#fbf6e8]">
        <div className="flex items-center justify-between mb-5">
          <h2 id="journal-title" className="font-pixel text-lg text-[#ffd64d]">
            Meadow Journal
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#3c2f50] hover:bg-[#4c3c66] border-2 border-[#120d1a] cursor-pointer"
            aria-label="Close journal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="rename-companion" className="block text-xs text-[#b8adc9] mb-1.5">
              {preset.label} · {preset.species} · Visit {world.sessionCount}
            </label>
            <div className="flex gap-2">
              <input
                id="rename-companion"
                type="text"
                maxLength={16}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-w-0 flex-1 px-3 py-2 bg-[#181221] border-2 border-[#493b63] rounded-lg text-base text-[#fbf6e8] focus:outline-none focus:border-[#ffd64d]"
              />
              <button
                type="button"
                onClick={() => onRename(name.trim() || world.name)}
                className="px-4 py-2 bg-[#3ca38b] hover:bg-[#49b89e] text-[#140e1c] font-pixel text-xs rounded-lg border-2 border-[#120d1a] cursor-pointer whitespace-nowrap"
              >
                Save
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[#3d3152]">
            <h3 className="text-xs font-semibold text-[#ffd64d] mb-2">
              Observed Habits &amp; Instincts
            </h3>
            <ul className="space-y-1.5 text-sm text-[#e3daf0]">
              {habits.map((note) => (
                <li key={note}>• {note}</li>
              ))}
              {wiringNotes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
              <li>• {tempNote}</li>
            </ul>
          </div>

          <div className="pt-3 border-t border-[#3d3152] flex items-center justify-between text-xs text-[#b8adc9]">
            <span>Condition: {restNeed}</span>
            <span className="tabular-nums">Energy {energyPct}%</span>
          </div>

          <div className="pt-3 border-t border-[#3d3152] flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-[#3c2f50] hover:bg-[#4c3c66] border-2 border-[#120d1a] rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Export Brain</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-[#3c2f50] hover:bg-[#4c3c66] border-2 border-[#120d1a] rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span>Load Brain</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importError && <p className="text-xs text-[#ff8a75]">{importError}</p>}
        </div>
      </div>
    </div>
  );
}
