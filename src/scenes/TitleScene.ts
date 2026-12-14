/** Title screen: name, three save slots, import, and the OpenStreetMap credit. */
import Phaser from 'phaser';
import { P } from '../art/palette.ts';
import { CONFIG } from '../config.ts';
import { browserStorage, pickTextFile, Session } from '../game/session.ts';
import { newGame } from '../systems/gameState.ts';
import { deleteSlot, listSlots, parseSave, SLOT_COUNT, type SlotSummary } from '../systems/save.ts';
import { Button, FONT, UI } from '../ui/widgets.ts';
import type { MapData } from '../world/mapTypes.ts';
import { wakePoint } from '../world/spawn.ts';
import { SCENES, setSession } from './keys.ts';

export class TitleScene extends Phaser.Scene {
  private message = '';
  private confirmDelete: number | null = null;
  /** Screen centers of the slot buttons (used by the smoke test). */
  slotCenters: Array<{ x: number; y: number }> = [];

  constructor() {
    super(SCENES.title);
  }

  create(): void {
    this.message = '';
    this.confirmDelete = null;
    this.draw();
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.draw, this));
    // Enter or Space continues the most recent save (or starts slot 1).
    const quick = () => {
      const slots = this.slots();
      const recent = slots.filter((x) => !x.empty && !x.error).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))[0];
      this.play(recent?.slot ?? slots.find((x) => x.empty)?.slot ?? 0);
    };
    this.input.keyboard?.on('keydown-ENTER', quick);
    this.input.keyboard?.on('keydown-SPACE', quick);
    for (let i = 0; i < SLOT_COUNT; i++) this.input.keyboard?.on(`keydown-${['ONE', 'TWO', 'THREE'][i]}`, () => this.play(i));
  }

  private slots(): SlotSummary[] {
    const storage = browserStorage();
    return storage ? listSlots(storage) : Array.from({ length: SLOT_COUNT }, (_, slot) => ({ slot, empty: true }));
  }

  private play(slot: number): void {
    const storage = browserStorage();
    const map = this.cache.json.get(`map:${CONFIG.defaultRegion}`) as MapData;
    let session: Session | null = null;
    try {
      session = storage ? Session.fromSlot(storage, slot) : null;
    } catch (e) {
      this.message = `Slot ${slot + 1} can't be loaded: ${(e as Error).message}`;
      this.draw();
      return;
    }
    if (!session) {
      session = new Session(newGame((Date.now() ^ (slot * 7919)) >>> 0, map.region, wakePoint(map)), slot, storage);
      session.save();
    }
    setSession(this, session);
    this.scene.start(SCENES.world);
  }

  private async importTo(slot: number): Promise<void> {
    const json = await pickTextFile();
    if (!json) return;
    const storage = browserStorage();
    try {
      if (storage) Session.importInto(storage, slot, json);
      else {
        setSession(this, new Session(parseSave(json).state, slot, null));
        this.scene.start(SCENES.world);
        return;
      }
      this.message = `Imported into slot ${slot + 1}.`;
    } catch (e) {
      this.message = `Import failed: ${(e as Error).message}`;
    }
    this.draw();
  }

  private draw(): void {
    this.children.removeAll(true);
    const { width: w, height: h } = this.scale;
    const s = Math.max(0.85, Math.min(1.6, Math.min(w, h) / 420));
    this.add.rectangle(0, 0, w, h, 0x2b3a2a).setOrigin(0);
    // A field of furrows as a backdrop.
    const g = this.add.graphics();
    for (let y = h * 0.7; y < h; y += 10 * s) {
      g.fillStyle(0x6d4526, 1).fillRect(0, y, w, 4 * s);
      g.fillStyle(0x8a5a33, 1).fillRect(0, y + 4 * s, w, 6 * s);
    }
    g.fillStyle(0x6ea84e, 1).fillRect(0, h * 0.66, w, h * 0.05);
    const titleY = Math.max(50 * s, h * 0.16);
    this.add
      .text(w / 2, titleY, 'Hometown Harvest', { fontFamily: FONT, fontSize: `${Math.round(32 * s)}px`, fontStyle: 'bold', color: P.uiText, stroke: '#1d2419', strokeThickness: 6 * s })
      .setOrigin(0.5);
    this.add.text(w / 2, titleY + 32 * s, 'Franklin, Tennessee', { fontFamily: FONT, fontSize: `${Math.round(15 * s)}px`, color: P.uiAccent }).setOrigin(0.5);

    const slots = this.slots();
    const cardW = Math.min(w - 24, 360 * s);
    const cardH = 52 * s;
    const gap = 10 * s;
    const top = titleY + 62 * s;
    this.slotCenters = [];
    slots.forEach((sl, i) => {
      const x = (w - cardW) / 2;
      const y = top + i * (cardH + gap);
      const label = sl.empty ? `Slot ${i + 1}  ·  New game` : sl.error ? `Slot ${i + 1}  ·  Damaged save` : `Slot ${i + 1}  ·  ${sl.label}  ·  ${sl.money}g`;
      const main = new Button(this, label, () => this.play(i), { w: cardW - 96 * s, h: cardH, s, color: sl.empty ? 0x5a7a4a : UI.good, fontSize: 13 });
      main.setPosition(x, y);
      this.slotCenters.push({ x: x + (cardW - 96 * s) / 2, y: y + cardH / 2 });
      const imp = new Button(this, 'Import', () => void this.importTo(i), { w: 42 * s, h: cardH, s, color: UI.blue, fontSize: 9 });
      imp.setPosition(x + cardW - 90 * s, y);
      const del = new Button(
        this,
        this.confirmDelete === i ? 'Sure?' : 'Delete',
        () => {
          if (this.confirmDelete !== i) this.confirmDelete = i;
          else {
            const st = browserStorage();
            if (st) deleteSlot(st, i);
            this.confirmDelete = null;
            this.message = `Slot ${i + 1} deleted.`;
          }
          this.draw();
        },
        { w: 42 * s, h: cardH, s, color: UI.red, fontSize: 9 },
      );
      del.setPosition(x + cardW - 44 * s, y);
      if (sl.empty) del.setEnabled(false);
    });
    const after = top + SLOT_COUNT * (cardH + gap) + 6 * s;
    const hint = this.message || (this.sys.game.device.input.touch ? 'Tap a slot to play.' : 'Click a slot, or press Enter to continue.');
    this.add.text(w / 2, after, hint, { fontFamily: FONT, fontSize: `${Math.round(12 * s)}px`, color: P.uiText, align: 'center', wordWrap: { width: w - 40 } }).setOrigin(0.5, 0);
    this.add
      .text(w / 2, h - 10 * s, 'Map data © OpenStreetMap contributors', { fontFamily: 'sans-serif', fontSize: `${Math.round(10 * s)}px`, color: '#f6ecd2', backgroundColor: 'rgba(0,0,0,0.35)', padding: { x: 4, y: 2 } })
      .setOrigin(0.5, 1);
  }
}
