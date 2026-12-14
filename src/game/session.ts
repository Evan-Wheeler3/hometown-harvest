/**
 * The running game: its state plus the slot it saves to. Shared by the
 * scenes through the registry. No Phaser here.
 */
import type { GameState } from '../systems/gameState.ts';
import { parseSave, readSlot, serialize, writeSlot, type StorageLike } from '../systems/save.ts';

export class Session {
  constructor(
    public state: GameState,
    public readonly slot: number,
    private readonly storage: StorageLike | null,
  ) {}

  /** Write to localStorage. Returns an error message on failure. */
  save(): string | null {
    if (!this.storage) return 'Saving is not available in this browser.';
    try {
      writeSlot(this.storage, this.slot, this.state);
      return null;
    } catch (e) {
      return `Could not save: ${(e as Error).message}`;
    }
  }

  exportJson(): string {
    return serialize(this.state);
  }

  static fromSlot(storage: StorageLike, slot: number): Session | null {
    const s = readSlot(storage, slot);
    return s ? new Session(s.state, slot, storage) : null;
  }

  /** Validate an imported file and store it in `slot`. Throws SaveError. */
  static importInto(storage: StorageLike, slot: number, json: string): Session {
    const s = parseSave(json);
    const session = new Session(s.state, slot, storage);
    const err = session.save();
    if (err) throw new Error(err);
    return session;
  }
}

/** localStorage, or null where it is blocked (some private modes). */
export function browserStorage(): StorageLike | null {
  try {
    const k = 'hh:probe';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    return null;
  }
}

/** Offer a JSON file download. */
export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ask the user for a file and resolve with its text (null if cancelled). */
export function pickTextFile(accept = '.json,application/json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      input.remove();
      if (!f) return resolve(null);
      f.text().then(resolve, () => resolve(null));
    });
    input.addEventListener('cancel', () => {
      input.remove();
      resolve(null);
    });
    document.body.appendChild(input);
    input.click();
  });
}
