/** Dev-only page (npm run dev, then /art.html): every generated sprite, scaled up. */
import { drawBuildingArt } from '../art/buildings.ts';
import { generateFarmAtlas } from '../art/farming.ts';
import { generateGroundAutotiles, generateGroundTextures, generateWater } from '../art/ground.ts';
import { generateObjectAtlas } from '../art/objects.ts';
import { generatePlayer } from '../art/player.ts';
import { BUILDING_ROLES, type BuildingRoleDef } from '../data/buildingFunctions.ts';

const root = document.getElementById('root')!;
const scale = Number(new URLSearchParams(location.search).get('scale') ?? 3);

function show(title: string, canvases: HTMLCanvasElement[], dark = false) {
  const h = document.createElement('h2');
  h.textContent = title;
  root.appendChild(h);
  const row = document.createElement('div');
  if (dark) row.className = 'dark';
  for (const c of canvases) {
    c.style.width = `${c.width * scale}px`;
    c.style.height = `${c.height * scale}px`;
    row.appendChild(c);
  }
  root.appendChild(row);
}

const tex = generateGroundTextures();
show('Ground textures', [tex, generateWater()]);
show('Autotiles', [generateGroundAutotiles(tex)]);
show('Objects', [generateObjectAtlas().canvas]);
show('Farming: soil, crops, icons', [generateFarmAtlas().canvas]);
show('Player', [generatePlayer()]);
const roles = Object.values(BUILDING_ROLES) as BuildingRoleDef[];
show(
  'Buildings',
  roles.map((r, i) =>
    drawBuildingArt({
      w: r.style === 'shed' ? 3 : r.style === 'house' ? 4 + (i % 2) : 5 + (i % 3),
      h: r.style === 'shed' ? 3 : 4,
      style: r.style,
      roof: r.roof,
      awning: r.awning,
      sign: r.sign,
      doorCol: 2,
      seed: i * 31 + 5,
    }).canvas,
  ),
);
