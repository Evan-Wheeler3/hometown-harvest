# Hometown Harvest — Roadmap

Each milestone ends with a playable build deployed to GitHub Pages and a short
summary: what works, what's next, what's needed from the team.

## Milestone 1 — Walk around real Franklin

**Goal:** open the Pages URL on a phone or desktop and walk downtown Franklin's
real street grid down to the Harpeth River, with collision and a following
camera.

Scaffold & tooling
- [x] Vite + TypeScript (strict) + Phaser 3 project, `npm run dev` works
- [x] Vitest configured, sample test passes
- [x] `tsc --noEmit` typecheck script; `tsx` for scripts
- [x] `.gitignore`, `.editorconfig`, README with quick start
- [x] CLAUDE.md and ROADMAP.md (this file)

CI / deploy
- [x] `ci.yml`: install, typecheck, test, build on push and PR
- [x] `deploy.yml`: build and publish to GitHub Pages from `main`
- [x] Vite `base: './'` so the build works under the repo sub-path

Map pipeline
- [x] `scripts/lib/regions.ts`: Franklin bbox (downtown Main St, Harpeth River,
      Pinkerton Park, Harlinsdale Farm), meters-per-tile, spawn hint
- [x] `scripts/fetch-osm.ts`: Overpass query, cache to `data/raw/`, `--force`,
      clear error pointing to the manual `.osm` fallback
- [x] `scripts/lib/osm.ts`: parse Overpass JSON and `.osm` XML into one shape
- [x] Projection + scaling to tile coordinates
- [x] Simplification and minimum-size rules for buildings; footprints squared
      into rectangles (`scripts/lib/rectify.ts`) for front-on building art
- [x] Rasterize roads (width by class), water, parks/woods, farmland, buildings
- [x] Bridges keep roads walkable over the river
- [x] Building classification via `src/data/buildingFunctions.ts` (full mapping
      from the brief, plus fallbacks), POI nodes merged into footprints
- [x] Door placement facing the nearest road
- [x] Street/river/park labels; forage, farm-plot and fishing areas
- [x] Emit `public/maps/franklin.json` (deterministic) and commit it
- [x] Tests: projection, rasterization, classification, door placement,
      Overpass + `.osm` parsing on a small fixture

Game
- [x] Asset manifest + procedural art: autotiled ground (grass, cobble road,
      brick sidewalk, dirt path, flagstone, soil, plank bridge, rail), animated
      water, depth-sorted trees/props, per-building facades by role
- [x] Procedural player sprite: 4 directions, walk frames
- [x] BootScene: generate textures, load map
- [x] WorldScene: tilemap from map JSON, building sprites, player, tile
      collision, camera follow with bounds, integer zoom
- [x] Street and landmark name labels drawn in-world
- [x] Unified input: keyboard (WASD/arrows) + touch
- [x] UIScene: touch D-pad (auto-shown on touch devices), action button stub,
      location readout ("Main Street"), OSM attribution
- [x] Responsive canvas: fits phone portrait/landscape and desktop
- [x] Smoke check in a headless browser: game boots, player moves, no console
      errors

## Milestone 2 — The farming loop

- [x] Clock system: minutes → hours → days, seasons (28 days), day/night tint
- [x] Energy; sleeping in the player's house ends the day and saves
- [x] Weather: sunny/rain (rain waters crops), forecast
- [x] Farm plot from the map's farmland area; tillable tiles; a generated
      farmhouse north of the plot (bed = sleep)
- [x] Tools: hoe, watering can, scythe/axe stubs; tool use animation
- [x] Crops data (`src/data/crops.ts`): seasons, growth stages, regrow, price
- [x] Till → plant → water → grow overnight → harvest; crop quality
- [x] Items data, inventory model, hotbar UI (tap to select on touch)
- [x] Inventory screen (drag on desktop, tap-to-swap on touch)
- [x] One general store (OSM supermarket/convenience) that sells seeds and buys crops
- [x] Money/HUD (gold, date, time, energy)
- [x] Save system: versioned schema, migrations, autosave on sleep,
      export/import JSON, multiple slots
- [x] Tests: clock, growth, inventory, shop pricing, save migrations

## Milestone 3 — A town with people

- [ ] Enter buildings: interior scene generated per role
- [ ] Building roles wired to OSM tags: shop inventories, buy lists, services
- [ ] NPC data: 5+ original characters (bio, home building, likes, schedule)
- [ ] Schedule system: NPCs walk between home, work and hangouts on the real
      street grid (A* pathfinding on the tile grid)
- [ ] Dialogue system: data-driven lines, conditions (season, weather, hearts,
      quest state), portraits
- [ ] Quest system: steps, triggers, rewards; quest log UI
- [ ] Starter main quest (town hall/place of worship hub) + 3 side quests
- [ ] Bulletin board with delivery requests
- [ ] Tests: schedules, pathfinding, quest state machine, dialogue conditions

## Milestone 4 — Depth

- [ ] Tool upgrades at the hardware store (time + gold + materials)
- [ ] Farm upgrades: sprinklers, fences, barn/coop stubs, house upgrade
- [ ] Crafting: recipes data, crafting menu
- [ ] Cooking: kitchen, recipes learned from bakery/library, dishes sold at restaurants
- [ ] Friendship: gifts, daily talk, heart levels, heart events (cutscenes from data)
- [ ] Festivals on the calendar, hosted at town hall/church/park
- [ ] Fishing on the Harpeth: cast, timing minigame (touch-friendly), fish data by season/time/weather
- [ ] Foraging spawns in parks/woods by season
- [ ] Skills (farming, foraging, fishing, cooking) with levels and perks
- [ ] Settings menu (volume, controls, touch layout, text speed), pause menu
- [ ] Audio hooks with placeholder sounds

## Milestone 5 — Wider world

- [ ] Character creator (body, skin, hair, clothes; procedural parts)
- [ ] House interior decorating; farm decorations and layout tools
- [ ] Brentwood region: fetch + build map, road connection north from Franklin
- [ ] Region transitions and a region-unlock condition
- [ ] Brentwood specialty shops and questline
- [ ] Mini-map from the real street layout, with labels and NPC markers
- [ ] Secrets and collectibles (hidden spots, a collection log)
- [ ] Polish: transitions, particles, juice, accessibility, performance pass on low-end phones
- [ ] Template for adding more neighboring towns, each with its own specialty

## Later / ideas

- [ ] More regions (Leiper's Fork, Spring Hill, Nolensville …)
- [ ] Animals, greenhouse, seasonal events tied to real local calendar
- [ ] Replace placeholder art via the manifest
