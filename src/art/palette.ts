/**
 * The shared placeholder palette. Every generated sprite draws from these so
 * the look stays cohesive. Warm, soft, slightly desaturated.
 */
export const P = {
  ink: '#2a2321',
  shadow: 'rgba(30, 24, 20, 0.28)',

  grass: '#6ea84e',
  grassDark: '#5b9341',
  grassLight: '#86bd5f',
  flowerA: '#f3e6a0',
  flowerB: '#e99aa7',
  meadow: '#b3c06a',
  meadowDark: '#98a654',
  meadowLight: '#cdd585',
  park: '#7bbf5e',
  parkStripe: '#86c867',
  forest: '#4e7c3d',
  forestDark: '#3f6832',
  leafLitter: '#7d6a3b',

  canopy: '#3e8a45',
  canopyDark: '#2d6a38',
  canopyLight: '#5aa653',
  canopyAlt: '#5c8f3a',
  canopyAltDark: '#46722c',
  fruit: '#d8503f',
  trunk: '#6b4a2f',

  water: '#3f7fc4',
  waterDark: '#336aa8',
  waterLight: '#6aa3dc',
  foam: '#d3ebf6',

  road: '#5b5d66',
  roadDark: '#4b4d55',
  roadLight: '#696b74',
  curb: '#3e3f46',
  sidewalk: '#c8bea6',
  sidewalkJoint: '#aca28a',
  path: '#c9a46b',
  pathDark: '#b08b55',
  pebble: '#e0c393',
  pavement: '#8e9095',
  pavementDark: '#7f8186',
  plank: '#9b6b3f',
  plankDark: '#7a5230',
  railing: '#5a3d26',
  ballast: '#7c726a',
  tie: '#5a3d2a',
  rail: '#b9b9c2',
  sand: '#e2cd93',
  sandDark: '#cdb779',
  soil: '#8a5a33',
  soilDark: '#6d4526',
  soilLight: '#a06c41',

  wallCream: '#eadfc4',
  wallBrick: '#b8704e',
  wallWood: '#a57a52',
  window: '#86b8da',
  windowLight: '#c6e2f2',
  frame: '#4b3a2e',
  door: '#6e4429',
  doorDark: '#55331f',
  knob: '#e5c25a',

  skin: '#f0c39a',
  skinShade: '#d9a37a',
  hair: '#5a3a26',
  beanie: '#b8543a',
  beanieDark: '#933f2b',
  jacket: '#6f8a3c',
  jacketDark: '#57702d',
  pants: '#3e4a66',
  pantsDark: '#2f3850',
  boots: '#4a3020',
  eye: '#2a2321',

  uiPanel: 'rgba(43, 35, 30, 0.82)',
  uiText: '#f6ecd2',
  uiAccent: '#e7b75c',
} as const;

/** Roof colors by key (see BuildingRoleDef.roof). Order = tileset row order. */
export const ROOF_COLORS = {
  red: ['#b5523b', '#943f2d', '#cc6a50'],
  blue: ['#4f6fa8', '#3f598a', '#6987bd'],
  green: ['#5a8a4a', '#47703a', '#71a25e'],
  brown: ['#8a5a3a', '#6f472c', '#a2704c'],
  slate: ['#5e6677', '#4b5261', '#757e90'],
  plum: ['#7b4d77', '#623c5f', '#94648f'],
  teal: ['#3f8a86', '#316f6c', '#58a39e'],
  tan: ['#c49a5a', '#a67f45', '#d8b273'],
} as const;

export type RoofKey = keyof typeof ROOF_COLORS;
export const ROOF_KEYS = Object.keys(ROOF_COLORS) as RoofKey[];

export const WALL_STYLES = [P.wallCream, P.wallBrick, P.wallWood] as const;
