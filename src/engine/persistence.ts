import { PlaypenWorld, type SerializedWorld } from './playpenWorld';

const STORAGE_KEY = 'digital_organoid_playpen_v1';
const ROSTER_KEY = 'little_wilds_roster_v1';
const MAX_ROSTER_SIZE = 12;

export interface RosterEntry {
  id: string;
  savedAt: number;
  world: SerializedWorld;
}

export function saveWorldToStorage(world: PlaypenWorld): boolean {
  try {
    const serialized = world.serialize();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialized));
    return true;
  } catch {
    return false;
  }
}

export function loadWorldFromStorage(): PlaypenWorld | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedWorld;
    if (!parsed || parsed.version !== 1 || !parsed.brain || !parsed.shaper) {
      return null;
    }
    return PlaypenWorld.deserialize(parsed);
  } catch {
    return null;
  }
}

export function hasSavedWorld(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function clearSavedWorld(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

export function loadRoster(): RosterEntry[] {
  try {
    const raw = localStorage.getItem(ROSTER_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RosterEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry) =>
        entry &&
        typeof entry.id === 'string' &&
        entry.world &&
        entry.world.version === 1 &&
        entry.world.brain
    );
  } catch {
    return [];
  }
}

function persistRoster(entries: RosterEntry[]): RosterEntry[] {
  const trimmed = entries.slice(0, MAX_ROSTER_SIZE);
  try {
    localStorage.setItem(ROSTER_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors cleanly
  }
  return trimmed;
}

export function saveToRoster(world: PlaypenWorld): RosterEntry[] {
  const existing = loadRoster();
  const serialized = world.serialize();
  const species = serialized.brain.traits?.creatureType ?? 'bug';
  const matchIdx = existing.findIndex(
    (e) =>
      e.world.name.toLowerCase() === serialized.name.toLowerCase() &&
      (e.world.brain.traits?.creatureType ?? 'bug') === species
  );

  const entry: RosterEntry = {
    id:
      matchIdx >= 0
        ? existing[matchIdx].id
        : `${species}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    savedAt: Date.now(),
    world: serialized,
  };

  if (matchIdx >= 0) {
    existing.splice(matchIdx, 1);
  }
  return persistRoster([entry, ...existing]);
}

export function deleteFromRoster(id: string): RosterEntry[] {
  const existing = loadRoster();
  return persistRoster(existing.filter((e) => e.id !== id));
}
