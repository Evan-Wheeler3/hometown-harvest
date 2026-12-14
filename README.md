# Hometown Harvest

A cozy top-down pixel-art farming and life RPG set in a world generated from
real OpenStreetMap data — starting in downtown Franklin, Tennessee.

```bash
npm install
npm run dev      # play at http://localhost:5173
npm test
npm run build
npm run smoke    # headless boot check (needs the dev server running)
```

Open `http://localhost:5173/art.html?scale=3` to see every generated sprite.

Controls: WASD / arrow keys to walk, Shift to run, E or Space to use the
selected item or open a door, 1–8 or the mouse wheel to pick a hotbar item,
I for the backpack, Esc for the menu. On touch screens: the D-pad, Use and Run
buttons, tap the hotbar, and the Bag / Menu buttons.

How to play: till the farm north of downtown with the hoe, plant seeds, water
them every day (refill the can at the river or a pond), and sleep in the
farmhouse. Crops grow one stage per watered night. Sell the harvest and buy
more seeds at Riverbend Mercantile downtown (open 8 am to 8 pm). The game
saves when you sleep; the menu can also save, export and import save files.

See [CLAUDE.md](CLAUDE.md) for architecture and [ROADMAP.md](ROADMAP.md) for
milestones.

Map data © OpenStreetMap contributors, available under the
[Open Database License](https://www.openstreetmap.org/copyright).
