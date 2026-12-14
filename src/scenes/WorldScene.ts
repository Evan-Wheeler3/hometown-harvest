/** The walkable town: map chunks, animated water, the player and the camera. */
import Phaser from 'phaser';
import { PLAYER_DIRS, PLAYER_FEET_Y, PLAYER_FRAME_H, PLAYER_FRAMES_PER_DIR, type Dir } from '../art/player.ts';
import { CONFIG, zoomFor } from '../config.ts';
import { getBuildingRole } from '../data/buildingFunctions.ts';
import { moveBox, type Box } from '../systems/movement.ts';
import { ChunkRenderer } from '../world/chunkRenderer.ts';
import { GameMap } from '../world/gameMap.ts';
import { Locator } from '../world/locator.ts';
import { placeProps } from '../world/props.ts';
import type { MapData } from '../world/mapTypes.ts';
import { Terrain } from '../world/terrain.ts';
import { EVENTS, getIntents, SCENES } from './keys.ts';

const DIR_VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

export class WorldScene extends Phaser.Scene {
  private map!: GameMap;
  private chunks!: ChunkRenderer;
  private locator!: Locator;
  private player!: Phaser.GameObjects.Sprite;
  private water!: Phaser.GameObjects.TileSprite;
  private box!: Box;
  private facing: Dir = 'down';
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lastLocation = '';
  private locationTimer = 0;

  constructor() {
    super(SCENES.world);
  }

  create(): void {
    const data = this.cache.json.get(`map:${CONFIG.defaultRegion}`) as MapData;
    this.map = new GameMap(data);
    this.locator = new Locator(data.streets, data.areas, data.regionName);
    const T = CONFIG.tile;

    this.water = this.add.tileSprite(0, 0, 64, 64, 'water').setOrigin(0).setDepth(-20);
    this.chunks = new ChunkRenderer(this, this.map, placeProps(this.map));

    for (const dir of PLAYER_DIRS) {
      const row = PLAYER_DIRS.indexOf(dir) * PLAYER_FRAMES_PER_DIR;
      this.anims.create({
        key: `walk-${dir}`,
        frames: this.anims.generateFrameNumbers('player', { frames: [row + 1, row, row + 3, row] }),
        frameRate: 8,
        repeat: -1,
      });
    }
    const sx = (data.spawn.x + 0.5) * T;
    const sy = (data.spawn.y + 1) * T - 1;
    this.player = this.add.sprite(sx, sy, 'player', 0).setOrigin(0.5, PLAYER_FEET_Y / PLAYER_FRAME_H);
    const { w, h } = CONFIG.playerBox;
    this.box = { x: sx - w / 2, y: sy - h, w, h };

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.map.width * T, this.map.height * T);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.2, 0.2);
    cam.setBackgroundColor('#3f7fc4');
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.applyZoom, this));

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,SPACE,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    const intents = getIntents(this);
    for (const k of ['E', 'SPACE', 'ENTER']) this.keys[k].on('down', () => intents.pressAction());

    this.scene.launch(SCENES.ui);
    this.chunks.update(cam.worldView);
  }

  private applyZoom(): void {
    const z = zoomFor(this.scale.width, this.scale.height);
    this.cameras.main.setZoom(z);
    this.chunks.setTextResolution(z);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    const intents = getIntents(this);
    const k = this.keys;
    intents.keyboard = {
      x: (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0),
      y: (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0),
    };
    intents.keyboardRun = k.SHIFT.isDown;

    const move = intents.move;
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

    if (intents.consumeAction()) this.interact();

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

  /** Look at the tile in front of the player; doors and buildings answer. */
  private interact(): void {
    const T = CONFIG.tile;
    const [fx, fy] = DIR_VEC[this.facing];
    const cx = Math.floor(this.player.x / T);
    const cy = Math.floor((this.player.y - 3) / T);
    for (const dist of [1, 0]) {
      const tx = cx + fx * dist;
      const ty = cy + fy * dist;
      const b = this.map.buildingAt(tx, ty);
      if (!b) continue;
      const role = getBuildingRole(b.role);
      const name = b.name ?? role.label;
      const atDoor = !!b.door && Math.abs(b.door.x - tx) + Math.abs(b.door.y - ty) <= 1;
      const msg = atDoor
        ? role.enterable
          ? `${name}: the door is locked for now. (Interiors open in a later update.)`
          : `${name}: nothing to do here.`
        : b.door
          ? `${name}. The entrance is around the ${sideName(b.doorSide)} side.`
          : `${name}. No way in from here.`;
      this.game.events.emit(EVENTS.toast, msg);
      return;
    }
    const t = this.map.terrainAt(cx + fx, cy + fy);
    if (t === Terrain.WATER) this.game.events.emit(EVENTS.toast, 'The water looks deep. Fishing comes later.');
  }
}

function sideName(side: string | null): string {
  return side === 'n' ? 'north' : side === 's' ? 'south' : side === 'e' ? 'east' : side === 'w' ? 'west' : 'far';
}
