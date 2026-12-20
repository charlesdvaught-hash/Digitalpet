import { useState } from 'react';
import { X, BookmarkPlus, Trash2, Play, Sparkles } from 'lucide-react';
import { CREATURE_TYPE_PRESETS } from '../engine/organoidBrain';
import { breedCompanions, type BreedOptions } from '../engine/breeding';
import {
  deleteFromRoster,
  loadRoster,
  saveToRoster,
  type RosterEntry,
} from '../engine/persistence';
import { PlaypenWorld } from '../engine/playpenWorld';

interface BreedRosterModalProps {
  currentWorld: PlaypenWorld;
  onClose: () => void;
  onSwitchWorld: (world: PlaypenWorld) => void;
}

const HYBRID_NAMES = ['Bramble', 'Twinkle', 'Puddle', 'Clover', 'Flicker', 'Pipkin'];

export function BreedRosterModal({
  currentWorld,
  onClose,
  onSwitchWorld,
}: BreedRosterModalProps) {
  const [roster, setRoster] = useState<RosterEntry[]>(() => loadRoster());
  const [parentAId, setParentAId] = useState<string>(() => roster[0]?.id ?? '');
  const [parentBId, setParentBId] = useState<string>(() => roster[1]?.id ?? roster[0]?.id ?? '');
  const [childName, setChildName] = useState(
    () => HYBRID_NAMES[Math.floor(Math.random() * HYBRID_NAMES.length)]
  );
  const [speciesChoice, setSpeciesChoice] = useState<BreedOptions['speciesChoice']>('random');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSaveCurrent = () => {
    const updated = saveToRoster(currentWorld);
    setRoster(updated);
    if (!parentAId && updated[0]) {
      setParentAId(updated[0].id);
    }
    if ((!parentBId || parentBId === parentAId) && updated[1]) {
      setParentBId(updated[1].id);
    } else if (!parentBId && updated[0]) {
      setParentBId(updated[0].id);
    }
    setStatusMessage(`Saved ${currentWorld.name} to your roster!`);
  };

  const handleRemove = (id: string) => {
    const updated = deleteFromRoster(id);
    setRoster(updated);
    if (parentAId === id) setParentAId(updated[0]?.id ?? '');
    if (parentBId === id) setParentBId(updated[1]?.id ?? updated[0]?.id ?? '');
  };

  const handlePlayEntry = (entry: RosterEntry) => {
    const restored = PlaypenWorld.deserialize(entry.world);
    onSwitchWorld(restored);
    onClose();
  };

  const handleBreed = () => {
    const entryA = roster.find((e) => e.id === parentAId);
    const entryB = roster.find((e) => e.id === parentBId);
    if (!entryA || !entryB) {
      setStatusMessage('Save at least two companions (or pick two parents) to hatch a hybrid.');
      return;
    }

    const childWorld = breedCompanions(entryA.world, entryB.world, {
      childName: childName.trim() || 'Sprout',
      speciesChoice,
    });
    onSwitchWorld(childWorld);
    onClose();
  };

  const canBreed = roster.length >= 2 && parentAId !== '' && parentBId !== '' && parentAId !== parentBId;

  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="breed-roster-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#271e35] border-4 border-[#120d1a] rounded-xl p-6 snes-bevel text-[#fbf6e8]">
        <div className="flex items-center justify-between mb-5">
          <h2 id="breed-roster-title" className="font-pixel text-lg text-[#ffd64d]">
            Keep &amp; Breed
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#3c2f50] hover:bg-[#4c3c66] border-2 border-[#120d1a] cursor-pointer"
            aria-label="Close keep and breed menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Save Current Companion */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1f182c] border-2 border-[#3d3152] rounded-lg p-3.5">
            <div>
              <div className="font-pixel text-xs text-[#fbf6e8]">{currentWorld.name}</div>
              <div className="text-xs text-[#b8adc9] mt-0.5">
                {CREATURE_TYPE_PRESETS[currentWorld.brain.traits.creatureType ?? 'bug'].label} · Visit{' '}
                {currentWorld.sessionCount}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSaveCurrent}
              className="flex items-center gap-2 px-3.5 py-2 bg-[#3ca38b] hover:bg-[#49b89e] text-[#140e1c] font-pixel text-xs rounded-lg border-2 border-[#120d1a] cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-4 h-4 shrink-0" />
              <span>Save to Roster</span>
            </button>
          </div>

          {statusMessage && (
            <p className="text-xs text-[#ffd64d]">{statusMessage}</p>
          )}

          {/* Saved Companions Roster */}
          <div>
            <h3 className="text-xs font-semibold text-[#ffd64d] mb-2">
              Saved Companions ({roster.length})
            </h3>
            {roster.length === 0 ? (
              <p className="text-xs text-[#b8adc9] leading-relaxed">
                Save companions here to switch between them anytime, or raise two and hatch a
                hybrid offspring that inherits a blend of their habits and quirks.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {roster.map((entry) => {
                  const cType = entry.world.brain.traits?.creatureType ?? 'bug';
                  const preset = CREATURE_TYPE_PRESETS[cType];
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 bg-[#1f182c] border-2 border-[#3d3152] rounded-lg px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#fbf6e8] truncate">
                          {entry.world.name}
                        </div>
                        <div className="text-[11px] text-[#b8adc9]">
                          {preset.label} ({preset.species}) · Visit {entry.world.sessionCount ?? 1}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePlayEntry(entry)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-[#3c2f50] hover:bg-[#4c3c66] border border-[#120d1a] rounded text-xs cursor-pointer whitespace-nowrap"
                          title="Bring into playpen"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Play</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(entry.id)}
                          className="p-1.5 bg-[#3c2f50] hover:bg-[#5e2f3d] border border-[#120d1a] rounded text-[#ff8a75] cursor-pointer"
                          title="Remove from roster"
                          aria-label={`Remove ${entry.world.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hatch a Hybrid */}
          <div className="pt-4 border-t border-[#3d3152] space-y-3">
            <h3 className="text-xs font-semibold text-[#ffd64d]">
              Hatch Hybrid Offspring
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#b8adc9] mb-1">Parent A</label>
                <select
                  value={parentAId}
                  onChange={(e) => setParentAId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#181221] border-2 border-[#493b63] rounded-lg text-xs text-[#fbf6e8]"
                >
                  <option value="">Choose companion...</option>
                  {roster.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.world.name} ({CREATURE_TYPE_PRESETS[e.world.brain.traits?.creatureType ?? 'bug'].label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#b8adc9] mb-1">Parent B</label>
                <select
                  value={parentBId}
                  onChange={(e) => setParentBId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#181221] border-2 border-[#493b63] rounded-lg text-xs text-[#fbf6e8]"
                >
                  <option value="">Choose companion...</option>
                  {roster.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.world.name} ({CREATURE_TYPE_PRESETS[e.world.brain.traits?.creatureType ?? 'bug'].label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#b8adc9] mb-1">Baby Name</label>
                <input
                  type="text"
                  maxLength={16}
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#181221] border-2 border-[#493b63] rounded-lg text-xs text-[#fbf6e8]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#b8adc9] mb-1">Inherited Look</label>
                <select
                  value={speciesChoice}
                  onChange={(e) => setSpeciesChoice(e.target.value as BreedOptions['speciesChoice'])}
                  className="w-full px-2.5 py-2 bg-[#181221] border-2 border-[#493b63] rounded-lg text-xs text-[#fbf6e8]"
                >
                  <option value="random">Surprise Mix (50/50)</option>
                  <option value="inherit_a">Like Parent A</option>
                  <option value="inherit_b">Like Parent B</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={!canBreed}
              onClick={handleBreed}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border-2 border-[#120d1a] font-pixel text-xs transition-colors whitespace-nowrap ${
                canBreed
                  ? 'bg-[#e69c35] hover:bg-[#f2ad49] text-[#140e1c] cursor-pointer'
                  : 'bg-[#352b47] text-[#8a7ea1] cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {roster.length < 2
                  ? 'Save 2 Companions to Breed'
                  : parentAId === parentBId
                  ? 'Choose Two Different Parents'
                  : 'Hatch Hybrid into Yard'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
