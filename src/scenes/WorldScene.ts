/**
 * The walkable town: map chunks, animated water, the farm, the player and the
 * camera. Game rules live in src/systems; this scene feeds them input and time
 * and draws the result.
 */
import Phaser from 'phaser';
import { PLAYER_DIRS, PLAYER_FEET_Y, PLAYER_FRAME_H, PLAYER_FRAMES_PER_DIR, type Dir } from '../art/player.ts';
import { CONFIG, zoomFor } from '../config.ts';
import { getBuildingRole } from '../data/buildingFunctions.ts';
import { shopForRole } from '../data/shops.ts';
import { Session } from '../game/session.ts';
import { formatTime, isPastBedtime, tickClock } from '../systems/clock.ts';
import { endDay, newGame } from '../systems/gameState.ts';
import { selectSlot } from '../systems/inventory.ts';
import { moveBox, type Box } from '../systems/movement.ts';
import { useSelected, type UseContext, type UseResult } from '../systems/tools.ts';
import { ChunkRenderer } from '../world/chunkRenderer.ts';
import { FarmView } from '../world/farmView.ts';
import { GameMap } from '../world/gameMap.ts';
import { Locator } from '../world/locator.ts';
import type { MapBuilding, MapData } from '../world/mapTypes.ts';
import { placeProps } from '../world/props.ts';
import { wakePoint } from '../world/spawn.ts';
import { Terrain } from '../world/terrain.ts';
import { EVENTS, getIntents, getSession, SCENES, setSession } from './keys.ts';

const DIR_VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

export class WorldScene extends Phaser.Scene {
  private map!: GameMap;
  private data_!: MapData;
  private session!: Session;
  private chunks!: ChunkRenderer;
  private farmView!: FarmView;
  private locator!: Locator;
  private player!: Phaser.GameObjects.Sprite;
  private toolIcon!: Phaser.GameObjects.Image;
  private water!: Phaser.GameObjects.TileSprite;
  private box!: Box;
  private facing: Dir = 'down';
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lastLocation = '';
  private locationTimer = 0;
  private lastMinute = -1;
  /** Menus, dialogs or a sleep fade stop time and movement. */
  private modal = false;
  private sleeping = false;
  /** Movement lock while a tool swing plays (ms). */
  private busyMs = 0;
  private useCtx!: UseContext;

  constructor() {
    super(SCENES.world);
  }

  create(): void {
    const data = this.cache.json.get(`map:${CONFIG.defaultRegion}`) as MapData;
    this.data_ = data;
    this.map = new GameMap(data);
    this.locator = new Locator(data.streets, data.areas, data.regionName);
    this.modal = false;
    this.sleeping = false;
    this.lastMinute = -1;
    const T = CONFIG.tile;

    // A session normally comes from the title screen; start a scratch game otherwise.
    let session = getSession(this);
    if (!session) {
      session = new Session(newGame(Date.now() % 1e9, data.region, wakePoint(data)), 0, null);
      setSession(this, session);
    }
    this.session = session;
    const st = session.state;

    this.water = this.add.tileSprite(0, 0, 64, 64, 'water').setOrigin(0).setDepth(-20);
    this.chunks = new ChunkRenderer(this, this.map, placeProps(this.map));
    this.farmView = new FarmView(this, st.farm);
    this.farmView.sync();

    for (const dir of PLAYER_DIRS) {
      const key = `walk-${dir}`;
      if (this.anims.exists(key)) continue;
      const row = PLAYER_DIRS.indexOf(dir) * PLAYER_FRAMES_PER_DIR;
      this.anims.create({ key, frames: this.anims.generateFrameNumbers('player', { frames: [row + 1, row, row + 3, row] }), frameRate: 8, repeat: -1 });
    }
    this.facing = st.player.facing;
    this.player = this.add.sprite(st.player.x, st.player.y, 'player', 0).setOrigin(0.5, PLAYER_FEET_Y / PLAYER_FRAME_H);
    const { w, h } = CONFIG.playerBox;
    this.box = { x: st.player.x - w / 2, y: st.player.y - h, w, h };
    this.toolIcon = this.add.image(0, 0, 'farm', 'icon_hoe').setVisible(false).setOrigin(0.5, 1);

    this.useCtx = {
      tillable: (x, y) => this.map.terrainAt(x, y) === Terrain.FARM && !this.map.isBlocked(x, y) && !this.isUnderPlayer(x, y),
      isWater: (x, y) => this.map.terrainAt(x, y) === Terrain.WATER && this.map.inBounds(x, y),
    };

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.map.width * T, this.map.height * T);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.2, 0.2);
    cam.setBackgroundColor('#3f7fc4');
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,SPACE,ENTER,ESC,I,TAB,Q') as Record<string, Phaser.Input.Keyboard.Key>;
    const intents = getIntents(this);
    for (const k of ['E', 'SPACE', 'ENTER']) this.keys[k].on('down', () => !this.modal && intents.pressAction());
    this.keys.ESC.on('down', () => intents.pressMenu());
    for (const k of ['I', 'TAB']) this.keys[k].on('down', () => intents.pressInventory());
    kb.addCapture('TAB');
    kb.on('keydown', (e: KeyboardEvent) => {
      if (this.modal) return;
      const n = Number(e.key);
      if (n >= 1 && n <= 8) this.selectHotbar(n - 1);
    });
    this.keys.Q.on('down', () => !this.modal && this.selectHotbar(st.inventory.selected + 1));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (!this.modal && dy) this.selectHotbar(this.session.state.inventory.selected + Math.sign(dy));
    });

    const ev = this.game.events;
    const onModal = (open: boolean) => (this.modal = open);
    const onSleep = () => this.sleep(false);
    const onQuit = () => this.quit();
    ev.on(EVENTS.modal, onModal);
    ev.on(EVENTS.sleep, onSleep);
    ev.on(EVENTS.quit, onQuit);
    this.events.once('shutdown', () => {
      ev.off(EVENTS.modal, onModal);
      ev.off(EVENTS.sleep, onSleep);
      ev.off(EVENTS.quit, onQuit);
      this.scale.off('resize', this.applyZoom, this);
      this.farmView.destroy();
      this.chunks.destroy();
    });

    this.scene.launch(SCENES.ui);
    this.chunks.update(cam.worldView);
    cam.fadeIn(400);
  }

  private applyZoom(): void {
    const z = zoomFor(this.scale.width, this.scale.height);
    this.cameras.main.setZoom(z);
    this.chunks.setTextResolution(z);
  }

  private selectHotbar(slot: number): void {
    selectSlot(this.session.state.inventory, slot);
    this.changed();
  }

  private changed(): void {
    this.game.events.emit(EVENTS.state);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const intents = getIntents(this);
    const st = this.session.state;
    const k = this.keys;
    intents.keyboard = {
      x: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      y: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
    };
    intents.keyboardRun = k.SHIFT.isDown;
    const frozen = this.modal || this.sleeping;
    this.busyMs = Math.max(0, this.busyMs - deltaMs);

    // ---- time
    if (!frozen) {
      tickClock(st.clock, deltaMs);
      if (st.clock.minute !== this.lastMinute) {
        this.lastMinute = st.clock.minute;
        this.changed();
      }
      if (isPastBedtime(st.clock)) {
        this.sleep(true);
        return;
      }
    }

    // ---- movement
    const move = frozen || this.busyMs > 0 ? { x: 0, y: 0 } : intents.move;
    const speed = intents.run ? CONFIG.runSpeed : CONFIG.walkSpeed;
    const T = CONFIG.tile;
    if (move.x !== 0 || move.y !== 0) {
      moveBox(this.box, move.x * speed * dt, move.y * speed * dt, T, (tx, ty) => this.map.isBlocked(tx, ty));
      if (Math.abs(move.x) > Math.abs(move.y)) this.facing = move.x > 0 ? 'right' : 'left';
      else this.facing = move.y > 0 ? 'down' : 'up';
      this.player.anims.play(`walk-${this.facing}`, true);
      this.player.anims.timeScale = intents.run ? 1.6 : 1;
    } else {
      this.player.anims.stop();
      this.player.setFrame(PLAYER_DIRS.indexOf(this.facing) * PLAYER_FRAMES_PER_DIR);
    }
    this.player.setPosition(Math.round(this.box.x + this.box.w / 2), Math.round(this.box.y + this.box.h));
    this.player.setDepth(this.player.y);
    st.player.x = this.box.x + this.box.w / 2;
    st.player.y = this.box.y + this.box.h;
    st.player.facing = this.facing;

    // A press during a tool swing waits for the swing to finish; menus swallow it.
    if (frozen) intents.consumeAction();
    else if (this.busyMs <= 0 && intents.consumeAction()) this.act();

    // ---- view
    const cam = this.cameras.main;
    const view = cam.worldView;
    this.chunks.update(view);
    // Water layer covers the view; tile offset drifts slowly for a gentle current.
    const wx = Math.floor(view.x / 32) * 32 - 32;
    const wy = Math.floor(view.y / 32) * 32 - 32;
    this.water.setPosition(wx, wy).setSize(view.width + 96, view.height + 96);
    this.water.tilePositionX = (this.time.now / 180) % 32;
    this.water.tilePositionY = Math.sin(this.time.now / 1400) * 2;

    this.locationTimer -= deltaMs;
    if (this.locationTimer <= 0) {
      this.locationTimer = 250;
      const here = this.locator.describe(this.player.x / T, (this.player.y - 4) / T);
      if (here !== this.lastLocation) {
        this.lastLocation = here;
        this.game.events.emit(EVENTS.location, here);
      }
    }
  }

  /** The tile the player stands on, and the one in front. */
  private tiles(): { cx: number; cy: number; tx: number; ty: number } {
    const T = CONFIG.tile;
    const [fx, fy] = DIR_VEC[this.facing];
    const cx = Math.floor(this.player.x / T);
    const cy = Math.floor((this.player.y - 3) / T);
    return { cx, cy, tx: cx + fx, ty: cy + fy };
  }

  /** Does the player's box overlap this tile? */
  private isUnderPlayer(x: number, y: number): boolean {
    const T = CONFIG.tile;
    const b = this.box;
    return b.x < (x + 1) * T && b.x + b.w > x * T && b.y < (y + 1) * T && b.y + b.h > y * T;
  }

  /** Use: doors and buildings first, then the selected item on the tile ahead. */
  private act(): void {
    const { cx, cy, tx, ty } = this.tiles();
    for (const [x, y] of [[tx, ty], [cx, cy]]) {
      const b = this.map.buildingAt(x, y);
      if (b) return this.useBuilding(b, x, y);
    }
    const st = this.session.state;
    const r = useSelected(st, tx, ty, this.useCtx);
    this.showUse(r, tx, ty);
    if (r.ok) this.farmView.sync();
    if (r.message) this.game.events.emit(EVENTS.toast, r.message);
    else if (!r.ok && r.action === 'none' && this.map.terrainAt(tx, ty) === Terrain.WATER && !r.item)
      this.game.events.emit(EVENTS.toast, 'The water looks deep. Fishing comes later.');
    this.game.events.emit(EVENTS.used, r);
    this.changed();
  }

  private useBuilding(b: MapBuilding, x: number, y: number): void {
    const role = getBuildingRole(b.role);
    const name = b.name ?? role.label;
    const atDoor = !!b.door && Math.abs(b.door.x - x) + Math.abs(b.door.y - y) <= 1;
    const say = (m: string) => this.game.events.emit(EVENTS.toast, m);
    if (!atDoor) {
      say(b.door ? `${name}. The entrance is around the ${sideName(b.doorSide)} side.` : `${name}. No way in from here.`);
      return;
    }
    if (role.services.includes('bed')) {
      this.game.events.emit(EVENTS.askSleep);
      return;
    }
    const shop = shopForRole(b.role);
    if (shop) {
      const m = this.session.state.clock.minute;
      if (m < shop.opens || m >= shop.closes) say(`${shop.name} is closed. Open ${formatTime(shop.opens)} to ${formatTime(shop.closes)}.`);
      else this.game.events.emit(EVENTS.openShop, shop.id);
      return;
    }
    say(role.enterable ? `${name}: the door is locked for now. (Interiors open in a later update.)` : `${name}: nothing to do here.`);
  }

  /** A quick swing of the tool, or produce popping up after a harvest. */
  private showUse(r: UseResult, tx: number, ty: number): void {
    if (!r.item) return;
    const T = CONFIG.tile;
    const icon = this.toolIcon;
    this.tweens.killTweensOf(icon);
    icon.setFrame(`icon_${r.item}`).setVisible(true).setAlpha(1).setAngle(0).setScale(1);
    if (r.action === 'harvest' || r.action === 'eat') {
      const x = r.action === 'harvest' ? (tx + 0.5) * T : this.player.x;
      const y = r.action === 'harvest' ? (ty + 1) * T - 4 : this.player.y - 18;
      icon.setPosition(x, y).setDepth(this.player.depth + 50);
      this.tweens.add({ targets: icon, y: y - 16, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => icon.setVisible(false) });
      return;
    }
    this.busyMs = 260;
    const [fx, fy] = DIR_VEC[this.facing];
    const x = this.player.x + fx * 9;
    const y = this.player.y - 8 + fy * 6;
    const left = this.facing === 'left';
    icon.setPosition(x, y).setFlipX(left).setDepth(this.facing === 'up' ? this.player.depth - 1 : this.player.depth + 1);
    icon.setAngle(left ? 40 : -40);
    this.tweens.add({ targets: icon, angle: left ? -30 : 30, duration: 160, ease: 'Quad.easeIn', yoyo: false, onComplete: () => this.time.delayedCall(90, () => icon.setVisible(false)) });
  }

  /** End the day: fade out, grow crops, wake up at the farmhouse, autosave. */
  private sleep(passedOut: boolean): void {
    if (this.sleeping) return;
    this.sleeping = true;
    const cam = this.cameras.main;
    cam.fadeOut(passedOut ? 900 : 600, 10, 12, 30);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const st = this.session.state;
      const wake = wakePoint(this.data_);
      const report = endDay(st, passedOut, wake);
      const { w, h } = CONFIG.playerBox;
      this.box = { x: wake.x - w / 2, y: wake.y - h, w, h };
      this.facing = wake.facing;
      this.player.setPosition(wake.x, wake.y);
      cam.centerOn(wake.x, wake.y);
      this.farmView.sync();
      const err = this.session.save();
      this.game.events.emit(EVENTS.dayStarted, report);
      if (err) this.game.events.emit(EVENTS.toast, err);
      this.changed();
      this.time.delayedCall(250, () => {
        cam.fadeIn(700);
        this.sleeping = false;
      });
    });
  }

  private quit(): void {
    this.scene.stop(SCENES.ui);
    this.scene.start(SCENES.title);
  }
}

function sideName(side: string | null): string {
  return side === 'n' ? 'north' : side === 's' ? 'south' : side === 'e' ? 'east' : side === 'w' ? 'west' : 'far';
}
