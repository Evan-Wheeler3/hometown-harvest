/**
 * The shared palette. Warm, soft and slightly saturated; outlines are a warm
 * dark brown rather than black. Every generated sprite draws from here.
 */
export const P = {
  outline: '#3b2a25',
  shadow: 'rgba(40, 28, 22, 0.28)',
  shadowSoft: 'rgba(40, 28, 22, 0.16)',

  grass: '#7cb85a',
  grassDark: '#679f48',
  grassDarker: '#568a3c',
  grassLight: '#93ca6a',
  grassHighlight: '#aad97e',
  flowerWhite: '#f8f1dc',
  flowerYellow: '#f4d35e',
  flowerPink: '#ee8fa6',
  flowerBlue: '#8ab6e8',
  flowerCenter: '#e0a33a',
  meadow: '#8cbf5c',
  meadowDark: '#6fa047',
  meadowTip: '#c9d77a',
  forest: '#5f9547',
  forestDark: '#4c7e3b',
  leafLitter: '#8a7440',

  canopyDark: '#2f6b3a',
  canopy: '#3f8a45',
  canopyMid: '#4f9c4c',
  canopyLight: '#6db456',
  canopyHighlight: '#8fcb63',
  canopyOutline: '#24492c',
  pine: '#2f6e4a',
  pineDark: '#24573b',
  pineLight: '#4a8f5e',
  trunk: '#7a5232',
  trunkDark: '#5a3a22',
  trunkLight: '#946640',
  fruit: '#e0533f',
  fruitLight: '#f38a6c',

  water: '#4a90c8',
  waterDark: '#3d7bb3',
  waterLight: '#66a8dc',
  sparkle: '#b9e0f6',
  foam: '#eaf6fb',
  bank: '#2f5f8f',
  mud: '#8b6a45',
  lily: '#5fa34a',
  lilyDark: '#447d36',

  dirt: '#c9a26b',
  dirtDark: '#b08654',
  dirtDarker: '#93693f',
  dirtLight: '#dcbb87',
  pebble: '#ead4a8',

  cobble: '#a39c92',
  cobbleDark: '#8b847b',
  cobbleLight: '#bab4aa',
  mortar: '#716a63',
  curb: '#cfc8bc',
  curbDark: '#6a645d',

  brick: '#c27858',
  brickDark: '#a86347',
  brickLight: '#d58f6e',
  brickMortar: '#8e5643',

  flag: '#cfc6b3',
  flagDark: '#b8ae9a',
  flagLight: '#ded7c6',
  flagJoint: '#9a907e',

  sand: '#ead59c',
  sandDark: '#d6be82',
  sandLight: '#f4e6ba',

  soil: '#8f5b37',
  soilDark: '#734628',
  soilDarker: '#5c3720',
  soilLight: '#a6704a',

  plank: '#b37c4a',
  plankDark: '#8f5e35',
  plankLight: '#c99460',
  railing: '#6e4527',

  ballast: '#8c827a',
  ballastDark: '#766d66',
  tie: '#6b4a35',
  rail: '#c6c6ce',

  glass: '#86bede',
  glassDark: '#5d97bd',
  glassLight: '#d4ecf7',
  trim: '#f6f0e2',
  trimShade: '#d9d0bd',
  iron: '#3e3a3a',
  ironLight: '#5e5858',
  lampGlow: '#ffe08a',
  wood: '#a8774a',
  woodDark: '#86592f',
  woodLight: '#c2925f',
  terracotta: '#c56a43',
  terracottaDark: '#9e5132',
  stone: '#b9b3a8',
  stoneDark: '#9a948a',
  stoneLight: '#d3cec5',

  uiPanel: 'rgba(43, 35, 30, 0.82)',
  uiText: '#f6ecd2',
  uiAccent: '#e7b75c',
} as const;

/** Roof colors by key (see BuildingRoleDef.roof): [base, dark, light]. */
export const ROOF_COLORS = {
  red: ['#b8553f', '#943f2e', '#d06d52'],
  blue: ['#5a77ab', '#465f8d', '#7392c2'],
  green: ['#5d8f4c', '#48733a', '#77a962'],
  brown: ['#8d5e3e', '#70482d', '#a77654'],
  slate: ['#66708a', '#525a70', '#808aa3'],
  plum: ['#82547c', '#674162', '#9c6d95'],
  teal: ['#3f8d88', '#31706c', '#5aa7a1'],
  tan: ['#c49a5c', '#a37d45', '#d9b376'],
} as const;

export type RoofKey = keyof typeof ROOF_COLORS;
export const ROOF_KEYS = Object.keys(ROOF_COLORS) as RoofKey[];

/** House siding colors: [base, shade]. */
export const SIDING = [
  ['#efe4c8', '#d8cba9'],
  ['#c9dbb2', '#acc293'],
  ['#f3dc9a', '#dcc27c'],
  ['#b9d3e6', '#98b6cc'],
  ['#f2f0ea', '#d6d2c6'],
  ['#e8c2b0', '#cfa592'],
] as const;

/** Downtown brick facades: [base, dark, mortar]. */
export const FACADE_BRICK = [
  ['#b8664a', '#9c523a', '#8a4a36'],
  ['#c98d5c', '#ad7546', '#966240'],
  ['#9e5a48', '#844838', '#713d31'],
  ['#d9c7a6', '#c2ae8a', '#a8957a'],
] as const;

/** Awning stripe colors: [stripe, alternate]. */
export const AWNINGS = {
  pink: ['#e98aa0', '#fbeef0'],
  red: ['#c9473b', '#f7ecdf'],
  green: ['#4f9a58', '#eef6e4'],
  burgundy: ['#8e3446', '#f3e3c8'],
  teal: ['#3f9a94', '#e9f6f2'],
  purple: ['#8a5aa6', '#f1e8f6'],
  blue: ['#4a7fc0', '#eaf1fa'],
  gold: ['#d9a33a', '#fbf1d8'],
  navy: ['#3e4f80', '#e6e9f3'],
} as const;

export type AwningKey = keyof typeof AWNINGS;
