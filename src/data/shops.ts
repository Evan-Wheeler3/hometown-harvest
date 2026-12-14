/**
 * Shops, keyed by the building role that hosts them. Names are fictional.
 * `sellsSeedsInSeason` lists the in-season seeds of every crop in CROPS.
 */
import type { ItemKind } from './items.ts';

export interface ShopDef {
  id: string;
  name: string;
  /** Building roles (src/data/buildingFunctions.ts) where this shop opens. */
  roles: string[];
  greeting: string;
  /** Explicit stock (item ids), always on sale. */
  stock: string[];
  sellsSeedsInSeason: boolean;
  /** Item kinds this shop buys. */
  buys: ItemKind[];
  /** Opening hours in minutes since midnight. */
  opens: number;
  closes: number;
}

export const SHOPS = {
  general_store: {
    id: 'general_store',
    name: 'Riverbend Mercantile',
    roles: ['general_store'],
    greeting: 'Seeds for the season, and a fair price for whatever you grow.',
    stock: [],
    sellsSeedsInSeason: true,
    buys: ['crop', 'seed'],
    opens: 8 * 60,
    closes: 20 * 60,
  },
} satisfies Record<string, ShopDef>;

export function shopForRole(role: string): ShopDef | undefined {
  return Object.values(SHOPS as Record<string, ShopDef>).find((s) => s.roles.includes(role));
}
