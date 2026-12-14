/**
 * Versioned saves in localStorage (or any Storage-like object). Every save
 * carries `version`; MIGRATIONS[n] upgrades a version-n save to n+1 on load,
 * so old saves keep working as the format grows. Export/import is the same
 * JSON as stored.
 */
import type { GameState } from './gameState.ts';
import { calendar } from './clock.ts';

export const SAVE_VERSION = 1;
export const SLOT_COUNT = 3;
export const SAVE_PREFIX = 'hh:save:';

export interface SaveV1 {
  version: 1;
  savedAt: string;
  state: GameState;
}
export type CurrentSave = SaveV1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A migration takes a save of version n and returns version n+1. */
// Saves from older versions have unknown shapes until migrated, hence unknown.
export type Migration = (save: Record<string, unknown>) => Record<string, unknown>;

/** Add an entry here whenever SAVE_VERSION goes up: MIGRATIONS[1] turns v1 into v2. */
export const MIGRATIONS: Record<number, Migration> = {};

export class SaveError extends Error {}

export function migrate(raw: unknown, migrations: Record<number, Migration> = MIGRATIONS, target = SAVE_VERSION): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') throw new SaveError('Not a save file.');
  let save = raw as Record<string, unknown>;
  let v = save.version;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new SaveError('Save has no version.');
  if (v > target) throw new SaveError(`This save is from a newer version of the game (v${v}).`);
  while (v < target) {
    const m = migrations[v];
    if (!m) throw new SaveError(`No migration from save v${v}.`);
    save = m(save);
    v += 1;
    save.version = v;
  }
  return save;
}

function validate(save: Record<string, unknown>): CurrentSave {
  const st = save.state as Partial<GameState> | undefined;
  if (!st || typeof st !== 'object' || !st.clock || !st.inventory || !st.farm || !st.player || typeof st.money !== 'number')
    throw new SaveError('Save file is missing game data.');
  return save as unknown as CurrentSave;
}

export function toSave(state: GameState, now = new Date()): CurrentSave {
  return { version: SAVE_VERSION, savedAt: now.toISOString(), state: structuredClone(state) };
}

export function serialize(state: GameState, now?: Date): string {
  return JSON.stringify(toSave(state, now));
}

export function parseSave(json: string): CurrentSave {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new SaveError('Save file is not valid JSON.');
  }
  return validate(migrate(raw));
}

export const slotKey = (slot: number) => `${SAVE_PREFIX}${slot}`;

export function writeSlot(storage: StorageLike, slot: number, state: GameState, now?: Date): void {
  storage.setItem(slotKey(slot), serialize(state, now));
}

export function readSlot(storage: StorageLike, slot: number): CurrentSave | null {
  const json = storage.getItem(slotKey(slot));
  return json ? parseSave(json) : null;
}

export function deleteSlot(storage: StorageLike, slot: number): void {
  storage.removeItem(slotKey(slot));
}

export interface SlotSummary {
  slot: number;
  empty: boolean;
  error?: string;
  label?: string;
  money?: number;
  savedAt?: string;
}

export function listSlots(storage: StorageLike, count = SLOT_COUNT): SlotSummary[] {
  const out: SlotSummary[] = [];
  for (let slot = 0; slot < count; slot++) {
    try {
      const s = readSlot(storage, slot);
      if (!s) {
        out.push({ slot, empty: true });
        continue;
      }
      const c = calendar(s.state.clock.day);
      const season = c.season[0].toUpperCase() + c.season.slice(1);
      out.push({ slot, empty: false, label: `Year ${c.year}, ${season} ${c.dayOfSeason}`, money: s.state.money, savedAt: s.savedAt });
    } catch (e) {
      out.push({ slot, empty: false, error: (e as Error).message });
    }
  }
  return out;
}
