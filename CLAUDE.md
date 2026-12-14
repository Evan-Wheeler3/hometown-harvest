# CLAUDE.md — Hometown Harvest

A cozy top-down pixel-art farming/life RPG whose world is generated from real
OpenStreetMap data, starting in downtown Franklin, Tennessee. Runs in mobile
browsers (touch) and on desktop (keyboard). Deployed to GitHub Pages.

See `ROADMAP.md` for milestones and the task checklist.

## Ground rules

- **Everything original.** Art, characters, names, dialogue and music are made
  for this project. The cozy farming-sim genre is the inspiration; no assets,
  characters, names or text from existing games, and no lookalikes.
- **Real places, fictional people.** Street, river, park and landmark names come
  from OSM. Every NPC and business owner is fictional. Businesses get a role from
  their OSM tags, never a real owner's name or branding.
- **Data-driven.** Items, crops, NPCs, schedules, dialogue, quests, shops and
  building-tag mappings live in `src/data/`, not in scene code. Adding content
  should mean editing data, not systems.
- **Always playable.** Placeholder art is generated in code, so the game builds
  and runs with no binary assets. Art is swappable through one manifest.
- **Offline at runtime.** The game never calls Overpass. Processed maps are
  committed under `public/maps/`.

## Stack

- Phaser 3 + TypeScript (strict) + Vite
- Vitest for unit tests (game logic is plain TS so it is testable without Phaser)
- `tsx` runs the Node scripts in `scripts/`
- GitHub Actions: typecheck + test + build on every push/PR; deploy to GitHub
  Pages from `main`

## Commands

```bash
npm install
npm run dev          # Vite dev server (http://localhost:5173), --host for phone testing on LAN
npm test             # Vitest, single run
npm run test:watch
npm run typecheck    # tsc --noEmit
npm run build        # typecheck + production build to dist/
npm run preview      # serve dist/

npm run map:fetch -- franklin   # Overpass -> data/raw/franklin.json (cached)
npm run map:build -- franklin   # data/raw/* -> public/maps/franklin.json
npm run map -- franklin         # fetch (if not cached) + build
```

`map:fetch` skips the network when `data/raw/<region>.json` exists; pass
`--force` to refetch. If Overpass is unreachable, export the area from
openstreetmap.org (Export → Manual export, or JOSM) and save it as
`data/raw/<region>.osm`; `map:build` reads `.json` (Overpass) or `.osm` (XML).

## Layout

```
scripts/
  fetch-osm.ts          Overpass query per region, caches to data/raw/
  build-map.ts          raw OSM -> tile map JSON
  lib/                  pure pipeline code (shared with tests)
    regions.ts          region configs: bbox, meters-per-tile, spawn hint
    osm.ts              parse Overpass JSON / .osm XML into a common shape
    project.ts          lat/lon -> local tile coordinates
    simplify.ts         Douglas-Peucker, min-size filters
    rasterize.ts        lines (with width) and polygons onto the grid
    classify.ts         OSM tags -> terrain / building kind
data/raw/               cached Overpass results or manual .osm exports
public/maps/            processed maps, committed (<region>.json)
src/
  main.ts               Phaser game config, scene list
  config.ts             tile size, speeds, debug flags
  assets/manifest.ts    every texture/sound key -> generator or file path
  art/                  procedural pixel-art generators (canvas -> texture)
  data/                 content: buildingFunctions, items, crops, npcs, quests...
  world/                map types, loader, collision grid, tile ids
  systems/              pure game logic: clock, farming, inventory, save, ...
  scenes/               BootScene, WorldScene, UIScene (HUD + touch controls), ...
  ui/                   reusable UI widgets (dpad, buttons, panels, dialogs)
  input/                unified input: keyboard + touch -> intents
tests/                  Vitest specs mirroring src/ and scripts/lib/
.github/workflows/      ci.yml, deploy.yml
```

## Architecture

### Map pipeline (build time)

1. **Fetch.** `scripts/fetch-osm.ts <region>` sends one Overpass QL query for
   the region bbox (highways, waterways/water, landuse/leisure/natural areas,
   buildings, and shop/amenity/leisure POIs) and writes the raw response to
   `data/raw/<region>.json`.
2. **Normalize.** `scripts/lib/osm.ts` turns either Overpass JSON or `.osm` XML
   into `{ nodes, ways, relations }` with resolved geometry.
3. **Project & scale.** Equirectangular projection around the bbox center, then
   `metersPerTile` (per region, default ~4–5 m) converts to tile coordinates.
   Real distances are compressed so a block is a few seconds' walk, not a
   minute. Tunable in `regions.ts`.
4. **Simplify.** Douglas-Peucker on lines/polygons; tiny buildings merged or
   dropped; small buildings grown to a minimum enterable size.
5. **Rasterize** in priority order onto a grid of terrain ids:
   grass (base) → farmland/meadow → park/forest → water → roads/paths
   (width by `highway` class; bridges over water stay walkable) → buildings.
6. **Classify buildings.** Each building footprint picks up tags from itself
   and from POI nodes inside it. `src/data/buildingFunctions.ts` maps tags to a
   role (shop, tool upgrades, library, …) with fallbacks. A door tile is placed
   on the side facing the nearest road.
7. **Emit** `public/maps/<region>.json`:
   ```ts
   {
     version, region, width, height, tileSize, metersPerTile, bbox,
     terrain: string,          // base64 Uint8Array, one terrain id per tile
     buildings: [{ id, osmId, name?, tags, role, rect|polygon, door }],
     labels: [{ text, x, y, kind }],   // street / river / park names
     areas: [{ kind, name?, bounds }], // forage zones, farm plot, fishing water
     spawn: { x, y },
     attribution: "© OpenStreetMap contributors"
   }
   ```
   The pipeline is deterministic: same raw input → byte-identical output.

### Runtime

- **BootScene** builds every texture listed in `assets/manifest.ts` (procedural
  generator or loaded file), loads the region map JSON, then starts the world.
- **WorldScene** builds a Phaser tilemap from `terrain` (tile index = terrain id
  plus autotile variant), places building sprites, owns the player, camera
  follow with bounds, and collision against a grid derived from terrain.
  Movement is grid-aware but smooth (pixel movement, tile collision).
- **UIScene** runs on top: HUD, touch D-pad + action buttons (shown on touch
  devices or when toggled), menus. Talks to WorldScene through the game event
  bus, never by reaching into its internals.
- **Input** (`src/input/`) turns keyboard (WASD/arrows, E/Space, Esc) and touch
  into one intent stream: `move(dx, dy)`, `action`, `menu`. Scenes read
  intents, not raw keys.
- **Systems** (`src/systems/`) are plain TS with no Phaser import; scenes call
  them and render their state. This is where tests concentrate.
- **Saves**: `systems/save.ts` serializes a `SaveV<n>` object to localStorage
  under `hh:save:<slot>`. Every save has `version`; `migrations[n]` upgrades
  n → n+1 on load. Export/import is the same JSON as a downloaded file.

### Art and the asset manifest

`src/assets/manifest.ts` is the single list of art and audio. Each entry is
either `{ kind: 'generated', generator: 'tiles/grass', ... }` or
`{ kind: 'file', url: 'assets/tiles.png', frameWidth: 16 }`. To replace
placeholder art, add the file under `public/assets/` and change the entry;
nothing else changes. Generators in `src/art/` draw on a canvas with a shared
small palette (`src/art/palette.ts`) so the placeholder look stays cohesive.
Base tile size is 16 px, rendered at an integer zoom with `pixelArt: true`.

## Conventions

- TypeScript strict; no `any` without a comment saying why.
- Files `camelCase.ts`; classes `PascalCase`; content ids `snake_case`
  (`item:parsnip` style ids are not used, just `parsnip`).
- Data files export typed constants (`satisfies` a schema type) so bad content
  fails `npm run typecheck`.
- Systems take state in, return new state or mutate a passed object; no
  globals, no Phaser. Time comes from the clock system, randomness from a
  seeded RNG passed in.
- Each new system or pipeline step gets Vitest tests.
- Small, logical commits with imperative messages (`Add Overpass fetch script`).
- Keep scenes thin: if a scene method grows game rules, move them to a system.

## Deploy

`deploy.yml` builds on push to `main` and publishes `dist/` with
`actions/deploy-pages`. Vite `base` is `./` so the build works under
`https://<user>.github.io/hometown-harvest/`. One-time setup: repo Settings →
Pages → Source: **GitHub Actions**.

## Attribution

Map data © OpenStreetMap contributors, ODbL. The credit is shown on the title
screen and in settings, and stored in every map file.
