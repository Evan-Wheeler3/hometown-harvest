/**
 * Renders the map as square chunk images created on demand around the camera
 * and freed when far away, plus the depth-sorted objects (buildings, trees,
 * props) and labels that live in those chunks. Keeps memory flat on phones.
 */
import Phaser from 'phaser';
import { drawBuildingArt } from '../art/buildings.ts';
import { OBJECT_ART } from '../art/objects.ts';
import { CONFIG } from '../config.ts';
import { getBuildingRole, type AwningColor } from '../data/buildingFunctions.ts';
import type { GameMap } from './gameMap.ts';
import type { MapBuilding, MapLabel } from './mapTypes.ts';
import type { Placement } from './props.ts';
import { TileDrawer } from './tileDraw.ts';

const GENERIC_AWNINGS: AwningColor[] = ['gold', 'green', 'red', 'teal', 'navy', 'burgundy', 'blue'];

interface Chunk {
  key: string;
  image: Phaser.GameObjects.Image;
  labels: Phaser.GameObjects.Text[];
}

type WorldObject = { kind: 'prop'; p: Placement } | { kind: 'building'; b: MapBuilding };

interface LiveObject {
  refs: number;
  go: Phaser.GameObjects.Image;
  texKey?: string;
}

const LABEL_STYLE: Record<MapLabel['kind'], { color: string; stroke: string; italic?: boolean; size: number }> = {
  street: { color: '#fff8e6', stroke: '#3b2a25', size: 7 },
  water: { color: '#e2f4ff', stroke: '#24507e', italic: true, size: 8 },
  park: { color: '#f6ffe3', stroke: '#2f5a2a', size: 8 },
  landmark: { color: '#ffe8a8', stroke: '#3b2a25', size: 7 },
};

export class ChunkRenderer {
  private readonly chunks = new Map<string, Chunk>();
  private readonly drawer: TileDrawer;
  private readonly labelsByChunk = new Map<string, MapLabel[]>();
  private readonly objectsByChunk = new Map<string, number[]>();
  private readonly objects: WorldObject[] = [];
  private readonly live = new Map<number, LiveObject>();
  private readonly size = CONFIG.chunkTiles;
  private textResolution = 4;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
    props: Placement[],
  ) {
    const src = (key: string) => scene.textures.get(key).getSourceImage() as CanvasImageSource;
    this.drawer = new TileDrawer(map, src('groundTextures'), src('groundAutotiles'));
    for (const l of map.data.labels) this.index(this.labelsByChunk, this.keyAt(l.x, l.y), l);
    const T = CONFIG.tile;
    for (const p of props) {
      const id = this.objects.push({ kind: 'prop', p }) - 1;
      this.index(this.objectsByChunk, this.keyAt(p.x / T, p.y / T), id);
    }
    for (const b of map.data.buildings) {
      const id = this.objects.push({ kind: 'building', b }) - 1;
      const { x, y, w, h } = b.bounds;
      // A building lives in every chunk its footprint (plus roof) touches.
      for (let cy = Math.floor((y - 3) / this.size); cy <= Math.floor((y + h) / this.size); cy++)
        for (let cx = Math.floor(x / this.size); cx <= Math.floor((x + w) / this.size); cx++)
          this.index(this.objectsByChunk, `${cx},${cy}`, id);
    }
  }

  private index<V>(m: Map<string, V[]>, key: string, v: V) {
    let list = m.get(key);
    if (!list) m.set(key, (list = []));
    list.push(v);
  }

  private keyAt(tx: number, ty: number) {
    return `${Math.floor(tx / this.size)},${Math.floor(ty / this.size)}`;
  }

  /** Text is rendered at screen resolution and scaled down, so it stays crisp at any zoom. */
  setTextResolution(zoom: number): void {
    if (zoom === this.textResolution) return;
    this.textResolution = zoom;
    for (const c of this.chunks.values()) {
      for (const t of c.labels) t.destroy();
      c.labels = this.makeLabels(c.key);
    }
  }

  update(view: Phaser.Geom.Rectangle): void {
    const px = CONFIG.tile * this.size;
    const cx0 = Math.floor(view.x / px) - 1;
    const cy0 = Math.floor(view.y / px) - 1;
    const cx1 = Math.floor((view.x + view.width) / px) + 1;
    const cy1 = Math.floor((view.y + view.height) / px) + 1;
    const maxCx = Math.ceil(this.map.width / this.size) - 1;
    const maxCy = Math.ceil(this.map.height / this.size) - 1;
    for (let cy = Math.max(0, cy0); cy <= Math.min(maxCy, cy1); cy++) {
      for (let cx = Math.max(0, cx0); cx <= Math.min(maxCx, cx1); cx++) {
        const key = `${cx},${cy}`;
        if (!this.chunks.has(key)) this.chunks.set(key, this.build(cx, cy));
      }
    }
    for (const [key, c] of this.chunks) {
      const [cx, cy] = key.split(',').map(Number);
      if (cx < cx0 - 1 || cx > cx1 + 1 || cy < cy0 - 1 || cy > cy1 + 1) {
        this.destroyChunk(c);
        this.chunks.delete(key);
      }
    }
  }

  get activeChunkCount(): number {
    return this.chunks.size;
  }

  get liveObjectCount(): number {
    return this.live.size;
  }

  private build(cx: number, cy: number): Chunk {
    const T = CONFIG.tile;
    const key = `${cx},${cy}`;
    const texKey = `chunk:${key}`;
    if (this.scene.textures.exists(texKey)) this.scene.textures.remove(texKey);
    const tex = this.scene.textures.createCanvas(texKey, this.size * T, this.size * T)!;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    const x0 = cx * this.size;
    const y0 = cy * this.size;
    for (let ty = 0; ty < this.size; ty++) {
      const y = y0 + ty;
      if (y >= this.map.height) break;
      for (let tx = 0; tx < this.size; tx++) {
        const x = x0 + tx;
        if (x >= this.map.width) break;
        this.drawer.draw(ctx, x, y, tx * T, ty * T);
      }
    }
    tex.refresh();
    const image = this.scene.add.image(x0 * T, y0 * T, texKey).setOrigin(0, 0).setDepth(-10);
    for (const id of this.objectsByChunk.get(key) ?? []) this.acquire(id);
    return { key, image, labels: this.makeLabels(key) };
  }

  private acquire(id: number) {
    const existing = this.live.get(id);
    if (existing) {
      existing.refs++;
      return;
    }
    const T = CONFIG.tile;
    const obj = this.objects[id];
    if (obj.kind === 'prop') {
      const { p } = obj;
      const art = OBJECT_ART[p.frame];
      // Frames include a few px of shadow below the anchor point.
      const go = this.scene.add
        .image(p.x, p.y, 'objects', p.frame)
        .setOrigin(0.5, (art.h - art.baseInset) / art.h)
        .setDepth(p.layer === 'water' ? -15 : p.y);
      this.live.set(id, { refs: 1, go });
      return;
    }
    const { b } = obj;
    const role = getBuildingRole(b.role);
    const art = drawBuildingArt({
      w: b.bounds.w,
      h: b.bounds.h,
      style: role.style,
      roof: role.roof,
      // Generic shops vary their awning and carry no trade sign.
      awning: role.id === 'storefront' ? GENERIC_AWNINGS[b.index % GENERIC_AWNINGS.length] : role.awning,
      sign: role.id === 'storefront' ? undefined : role.sign,
      doorCol: b.door && b.doorSide === 's' ? b.door.x - b.bounds.x : null,
      seed: b.index * 7919 + 13,
    });
    const texKey = `bld:${b.index}`;
    if (this.scene.textures.exists(texKey)) this.scene.textures.remove(texKey);
    this.scene.textures.addCanvas(texKey, art.canvas);
    const go = this.scene.add
      .image(b.bounds.x * T + art.offsetX, b.bounds.y * T + art.offsetY, texKey)
      .setOrigin(0, 0)
      .setDepth((b.bounds.y + b.bounds.h) * T);
    this.live.set(id, { refs: 1, go, texKey });
  }

  private release(id: number) {
    const l = this.live.get(id);
    if (!l) return;
    if (--l.refs > 0) return;
    l.go.destroy();
    if (l.texKey) this.scene.textures.remove(l.texKey);
    this.live.delete(id);
  }

  private makeLabels(key: string): Phaser.GameObjects.Text[] {
    const T = CONFIG.tile;
    const z = this.textResolution;
    return (this.labelsByChunk.get(key) ?? []).map((l) => {
      const s = LABEL_STYLE[l.kind];
      return this.scene.add
        .text(l.x * T, l.y * T, l.text, {
          fontFamily: '"Trebuchet MS", Verdana, sans-serif',
          fontSize: `${s.size * z}px`,
          fontStyle: s.italic ? 'italic bold' : 'bold',
          color: s.color,
          stroke: s.stroke,
          strokeThickness: 3 * z,
        })
        .setOrigin(0.5, l.kind === 'landmark' ? 2.2 : 0.5)
        .setScale(1 / z)
        .setDepth(1_000_000)
        .setAlpha(0.9);
    });
  }

  private destroyChunk(c: Chunk) {
    const texKey = `chunk:${c.key}`;
    c.image.destroy();
    for (const t of c.labels) t.destroy();
    this.scene.textures.remove(texKey);
    for (const id of this.objectsByChunk.get(c.key) ?? []) this.release(id);
  }

  /** Free every chunk texture and object (call when the scene shuts down). */
  destroy(): void {
    for (const c of this.chunks.values()) this.destroyChunk(c);
    this.chunks.clear();
    for (const l of this.live.values()) {
      l.go.destroy();
      if (l.texKey && this.scene.textures.exists(l.texKey)) this.scene.textures.remove(l.texKey);
    }
    this.live.clear();
  }
}
