/**
 * Renders the map as square chunk images created on demand around the camera
 * and freed when far away. Keeps memory flat on phones, however big the map.
 */
import Phaser from 'phaser';
import { CONFIG } from '../config.ts';
import type { GameMap } from './gameMap.ts';
import type { MapLabel } from './mapTypes.ts';
import { TileDrawer } from './tileDraw.ts';

interface Chunk {
  key: string;
  image: Phaser.GameObjects.Image;
  labels: Phaser.GameObjects.Text[];
}

const LABEL_STYLE: Record<MapLabel['kind'], { color: string; stroke: string; italic?: boolean; size: number }> = {
  street: { color: '#fff8e6', stroke: '#2a2321', size: 7 },
  water: { color: '#d6efff', stroke: '#1f4470', italic: true, size: 8 },
  park: { color: '#f3ffd9', stroke: '#2f5a2a', size: 8 },
  landmark: { color: '#ffe39a', stroke: '#3b2a17', size: 7 },
};

export class ChunkRenderer {
  private readonly chunks = new Map<string, Chunk>();
  private readonly drawer: TileDrawer;
  private readonly labelsByChunk = new Map<string, MapLabel[]>();
  private readonly size = CONFIG.chunkTiles;
  private textResolution = 4;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GameMap,
    tilesetKey: string,
    private readonly depth = -10,
  ) {
    const src = scene.textures.get(tilesetKey).getSourceImage() as CanvasImageSource;
    this.drawer = new TileDrawer(map, src);
    for (const l of map.data.labels) {
      const key = this.keyFor(Math.floor(l.x / this.size), Math.floor(l.y / this.size));
      let list = this.labelsByChunk.get(key);
      if (!list) this.labelsByChunk.set(key, (list = []));
      list.push(l);
    }
  }

  private keyFor(cx: number, cy: number) {
    return `${cx},${cy}`;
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
        const key = this.keyFor(cx, cy);
        if (!this.chunks.has(key)) this.chunks.set(key, this.build(cx, cy));
      }
    }
    // Free chunks two or more beyond the visible margin.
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

  private build(cx: number, cy: number): Chunk {
    const T = CONFIG.tile;
    const key = this.keyFor(cx, cy);
    const texKey = `chunk:${key}`;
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
    const image = this.scene.add.image(x0 * T, y0 * T, texKey).setOrigin(0, 0).setDepth(this.depth);
    return { key, image, labels: this.makeLabels(key) };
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
        .setOrigin(0.5, l.kind === 'landmark' ? 1.2 : 0.5)
        .setScale(1 / z)
        .setDepth(1_000_000)
        .setAlpha(0.92);
    });
  }

  private destroyChunk(c: Chunk) {
    const texKey = c.image.texture.key;
    c.image.destroy();
    for (const t of c.labels) t.destroy();
    this.scene.textures.remove(texKey);
  }

  destroy(): void {
    for (const c of this.chunks.values()) this.destroyChunk(c);
    this.chunks.clear();
  }
}
