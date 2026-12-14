/**
 * Data-driven mapping from OSM tags to gameplay building roles.
 *
 * Used at build time (scripts/build-map.ts) to give every building a role, and
 * at runtime to look up a role's services and look. Add content here; the
 * resolver below does not need to change.
 */

/** Things a building can offer. Systems in later milestones read these. */
export type BuildingService =
  | 'buys_ingredients'
  | 'recipe_quests'
  | 'tool_upgrades'
  | 'general_store'
  | 'sells_seeds'
  | 'buys_crops'
  | 'skill_books'
  | 'lore'
  | 'crop_unlocks'
  | 'festivals'
  | 'main_quest'
  | 'sells_dishes'
  | 'buys_dishes'
  | 'social_hub'
  | 'rare_seeds'
  | 'decorations'
  | 'npc_home'
  | 'bulletin_board'
  | 'buys_goods'
  | 'collectibles'
  | 'healing'
  | 'storage'
  | 'mail'
  | 'bed';

/** Roof color keys; see src/art/palette.ts ROOF_COLORS. */
export type RoofColor = 'red' | 'blue' | 'green' | 'brown' | 'slate' | 'plum' | 'teal' | 'tan';

/** Building art archetypes drawn by src/art/buildings.ts. */
export type BuildingStyle = 'house' | 'shop' | 'civic' | 'school' | 'chapel' | 'barn' | 'shed';

/** Awning stripe colors; see src/art/palette.ts AWNINGS. */
export type AwningColor = 'pink' | 'red' | 'green' | 'burgundy' | 'teal' | 'purple' | 'blue' | 'gold' | 'navy';

/** Shop-sign icons; see src/art/buildings.ts SIGN_ICONS. */
export type SignIcon = 'bread' | 'hammer' | 'basket' | 'book' | 'apple' | 'bell' | 'fork' | 'flower' | 'bag' | 'star' | 'cross' | 'letter' | 'paper' | 'crate';

export interface BuildingRoleDef {
  id: string;
  label: string;
  services: BuildingService[];
  roof: RoofColor;
  /**
   * Show the real OSM name on the map. True for civic landmarks (churches,
   * libraries, courthouses, museums); false for businesses, which get
   * fictional owners and in-game names.
   */
  showRealName: boolean;
  /** The building can be entered (interiors arrive in Milestone 3). */
  enterable: boolean;
  /** How the building is drawn. */
  style: BuildingStyle;
  awning?: AwningColor;
  sign?: SignIcon;
}

export const BUILDING_ROLES = {
  bakery: {
    id: 'bakery',
    label: 'Bakery & Café',
    services: ['buys_ingredients', 'recipe_quests', 'social_hub'],
    roof: 'tan',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'pink', sign: 'bread',
  },
  hardware: {
    id: 'hardware',
    label: 'Hardware Store',
    services: ['tool_upgrades', 'storage'],
    roof: 'slate',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'red', sign: 'hammer',
  },
  general_store: {
    id: 'general_store',
    label: 'General Store',
    services: ['general_store', 'sells_seeds', 'buys_crops'],
    roof: 'green',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'green', sign: 'basket',
  },
  library: {
    id: 'library',
    label: 'Library',
    services: ['skill_books', 'lore', 'crop_unlocks'],
    roof: 'brown',
    showRealName: true,
    enterable: true,
    style: 'civic', sign: 'book',
  },
  school: {
    id: 'school',
    label: 'School',
    services: ['skill_books', 'lore', 'crop_unlocks'],
    roof: 'red',
    showRealName: true,
    enterable: true,
    style: 'school', sign: 'apple',
  },
  town_hall: {
    id: 'town_hall',
    label: 'Town Hall',
    services: ['festivals', 'main_quest', 'bulletin_board'],
    roof: 'slate',
    showRealName: true,
    enterable: true,
    style: 'civic', sign: 'bell',
  },
  chapel: {
    id: 'chapel',
    label: 'Chapel',
    services: ['festivals', 'main_quest'],
    roof: 'plum',
    showRealName: true,
    enterable: true,
    style: 'chapel',
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant',
    services: ['buys_dishes', 'sells_dishes', 'social_hub'],
    roof: 'red',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'burgundy', sign: 'fork',
  },
  florist: {
    id: 'florist',
    label: 'Garden Shop',
    services: ['rare_seeds', 'decorations'],
    roof: 'teal',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'teal', sign: 'flower',
  },
  boutique: {
    id: 'boutique',
    label: 'Boutique',
    services: ['decorations', 'buys_goods'],
    roof: 'teal',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'purple', sign: 'bag',
  },
  museum: {
    id: 'museum',
    label: 'Museum',
    services: ['collectibles', 'lore'],
    roof: 'brown',
    showRealName: true,
    enterable: true,
    style: 'civic', sign: 'star',
  },
  clinic: {
    id: 'clinic',
    label: 'Clinic',
    services: ['healing'],
    roof: 'blue',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'blue', sign: 'cross',
  },
  civic: {
    id: 'civic',
    label: 'Civic Building',
    services: ['bulletin_board', 'mail'],
    roof: 'blue',
    showRealName: true,
    enterable: true,
    style: 'civic', sign: 'letter',
  },
  office: {
    id: 'office',
    label: 'Office',
    services: ['bulletin_board'],
    roof: 'slate',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'navy', sign: 'paper',
  },
  storefront: {
    id: 'storefront',
    label: 'Shop',
    services: ['buys_goods'],
    roof: 'tan',
    showRealName: false,
    enterable: true,
    style: 'shop', awning: 'gold', sign: 'crate',
  },
  home: {
    id: 'home',
    label: 'House',
    services: ['npc_home'],
    roof: 'red',
    showRealName: false,
    enterable: true,
    style: 'house',
  },
  farmhouse: {
    id: 'farmhouse',
    label: 'Your farmhouse',
    services: ['bed', 'storage'],
    roof: 'green',
    showRealName: false,
    enterable: true,
    style: 'house',
  },
  barn: {
    id: 'barn',
    label: 'Barn',
    services: ['storage'],
    roof: 'red',
    showRealName: false,
    enterable: true,
    style: 'barn',
  },
  shed: {
    id: 'shed',
    label: 'Shed',
    services: ['storage'],
    roof: 'brown',
    showRealName: false,
    enterable: false,
    style: 'shed',
  },
} satisfies Record<string, BuildingRoleDef>;

export type BuildingRoleId = keyof typeof BUILDING_ROLES;

/** A rule matches when every key in `match` is present with an allowed value ('*' = any). */
export interface BuildingRule {
  match: Record<string, string | string[]>;
  role: BuildingRoleId;
}

/** Ordered: the first matching rule wins. Function tags before building types. */
export const BUILDING_RULES: BuildingRule[] = [
  { match: { shop: ['bakery', 'pastry', 'coffee', 'tea', 'deli', 'confectionery'] }, role: 'bakery' },
  { match: { amenity: ['cafe', 'ice_cream'] }, role: 'bakery' },
  { match: { shop: ['hardware', 'doityourself', 'trade', 'agrarian', 'farm'] }, role: 'hardware' },
  { match: { shop: ['supermarket', 'convenience', 'general', 'greengrocer', 'variety_store', 'grocery'] }, role: 'general_store' },
  { match: { amenity: 'library' }, role: 'library' },
  { match: { amenity: ['school', 'college', 'university', 'kindergarten'] }, role: 'school' },
  { match: { amenity: ['townhall', 'courthouse'] }, role: 'town_hall' },
  { match: { office: 'government' }, role: 'town_hall' },
  { match: { amenity: 'place_of_worship' }, role: 'chapel' },
  { match: { amenity: ['restaurant', 'pub', 'bar', 'fast_food', 'biergarten', 'food_court'] }, role: 'restaurant' },
  { match: { shop: ['florist', 'garden_centre'] }, role: 'florist' },
  { match: { tourism: ['museum', 'gallery'] }, role: 'museum' },
  { match: { amenity: ['theatre', 'cinema', 'arts_centre', 'community_centre'] }, role: 'museum' },
  { match: { historic: '*' }, role: 'museum' },
  { match: { amenity: ['clinic', 'doctors', 'dentist', 'pharmacy', 'hospital', 'veterinary'] }, role: 'clinic' },
  { match: { healthcare: '*' }, role: 'clinic' },
  { match: { amenity: ['post_office', 'fire_station', 'police', 'bank', 'animal_shelter'] }, role: 'civic' },
  { match: { shop: '*' }, role: 'boutique' },
  { match: { office: '*' }, role: 'office' },
  { match: { craft: '*' }, role: 'storefront' },
  { match: { building: ['church', 'chapel', 'cathedral', 'temple', 'mosque', 'synagogue', 'religious'] }, role: 'chapel' },
  { match: { building: ['school', 'kindergarten', 'college', 'university'] }, role: 'school' },
  { match: { building: ['civic', 'public', 'government', 'fire_station'] }, role: 'civic' },
  { match: { building: ['commercial', 'retail', 'kiosk', 'supermarket'] }, role: 'storefront' },
  { match: { building: ['office'] }, role: 'office' },
  {
    match: { building: ['house', 'residential', 'detached', 'apartments', 'semidetached_house', 'terrace', 'bungalow', 'cabin', 'dormitory', 'farm'] },
    role: 'home',
  },
  { match: { building: ['barn', 'farm_auxiliary', 'stable', 'cowshed', 'industrial', 'warehouse'] }, role: 'barn' },
  { match: { building: ['garage', 'garages', 'shed', 'carport', 'roof', 'hut', 'service', 'storage_tank'] }, role: 'shed' },
];

/** Untagged buildings off the main streets up to this size are homes. */
export const FALLBACK_HOME_MAX_AREA_M2 = 450;

function ruleMatches(rule: BuildingRule, tags: Record<string, string>): boolean {
  for (const [key, allowed] of Object.entries(rule.match)) {
    const value = tags[key];
    if (value === undefined || value === 'no') return false;
    if (allowed === '*') continue;
    if (Array.isArray(allowed) ? !allowed.includes(value) : allowed !== value) return false;
  }
  return true;
}

export interface RoleContext {
  /** The building fronts a main street (has sidewalk nearby). */
  nearMainStreet?: boolean;
}

export function resolveBuildingRole(tags: Record<string, string>, areaM2: number, ctx: RoleContext = {}): BuildingRoleId {
  for (const rule of BUILDING_RULES) {
    if (ruleMatches(rule, tags)) return rule.role;
  }
  // Untagged buildings: main-street ones are shops, small ones elsewhere homes.
  if (ctx.nearMainStreet) return 'storefront';
  return areaM2 <= FALLBACK_HOME_MAX_AREA_M2 ? 'home' : 'storefront';
}

export function getBuildingRole(id: string): BuildingRoleDef {
  return (BUILDING_ROLES as Record<string, BuildingRoleDef>)[id] ?? BUILDING_ROLES.storefront;
}

/** OSM tags that describe what a building is for; kept in the map file. */
export const FUNCTION_TAG_KEYS = [
  'building',
  'shop',
  'amenity',
  'office',
  'craft',
  'tourism',
  'leisure',
  'healthcare',
  'historic',
  'religion',
  'cuisine',
];

/** Area (non-building) functions: parks become forage zones and hangouts. */
export const AREA_RULES: Array<{ match: Record<string, string | string[]>; kind: 'park' | 'forage' | 'fishing' }> = [
  { match: { leisure: ['park', 'nature_reserve', 'garden'] }, kind: 'park' },
  { match: { natural: ['wood', 'scrub'] }, kind: 'forage' },
  { match: { landuse: ['forest', 'orchard'] }, kind: 'forage' },
  { match: { natural: 'water' }, kind: 'fishing' },
  { match: { waterway: ['riverbank', 'river'] }, kind: 'fishing' },
];

export function resolveAreaKind(tags: Record<string, string>): 'park' | 'forage' | 'fishing' | null {
  for (const rule of AREA_RULES) {
    if (ruleMatches({ match: rule.match, role: 'home' }, tags)) return rule.kind;
  }
  return null;
}
