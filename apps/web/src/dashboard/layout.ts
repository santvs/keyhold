import type { Role } from '@keyhold/contracts';
import { tiles, tilesFor } from '../registry/modules';
import type { TileSize } from '../registry/types';

export interface PlacedTile { id: string; size: TileSize }

const DEFAULTS: Partial<Record<Role, string[]>> = {
  manager: ['occupancy', 'late-rent', 'work-orders', 'rent-roll', 'leases-ending', 'brief', 'portfolio', 'messages'],
  owner: ['portfolio', 'rent-roll', 'work-orders', 'leases-ending', 'messages'],
  tenant: ['my-home', 'work-orders', 'messages'],
};

export function defaultLayout(role: Role): PlacedTile[] {
  const ids = DEFAULTS[role] ?? DEFAULTS.manager!;
  const allowed = tilesFor(role);
  return ids.map((id) => allowed.find((t) => t.id === id)).filter((t) => !!t).map((t) => ({ id: t.id, size: t.defaultSize }));
}

export function addTile(layout: PlacedTile[], id: string, role: Role): PlacedTile[] {
  const def = tilesFor(role).find((t) => t.id === id);
  if (!def || layout.some((t) => t.id === id)) return layout;
  return [...layout, { id, size: def.defaultSize }];
}

export const removeTile = (layout: PlacedTile[], id: string) => layout.filter((t) => t.id !== id);

export function moveTile(layout: PlacedTile[], id: string, by: -1 | 1): PlacedTile[] {
  const i = layout.findIndex((t) => t.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= layout.length) return layout;
  const next = [...layout];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

const ORDER: TileSize[] = ['s', 'w', 'l'];
export const resizeTile = (layout: PlacedTile[], id: string) =>
  layout.map((t) => (t.id === id ? { ...t, size: ORDER[(ORDER.indexOf(t.size) + 1) % ORDER.length]! } : t));

// Saved in the browser for Phase 0; Phase 1 moves this to the dashboard_layouts table.
const key = (orgId: string, role: Role) => `keyhold.layout.${orgId}.${role}`;

export function loadLayout(orgId: string, role: Role): PlacedTile[] {
  try {
    const raw = localStorage.getItem(key(orgId, role));
    if (!raw) return defaultLayout(role);
    const known = new Set(tiles.map((t) => t.id));
    return (JSON.parse(raw) as PlacedTile[]).filter((t) => known.has(t.id) && ORDER.includes(t.size));
  } catch { return defaultLayout(role); }
}

export function saveLayout(orgId: string, role: Role, layout: PlacedTile[]) {
  try { localStorage.setItem(key(orgId, role), JSON.stringify(layout)); } catch { /* storage unavailable */ }
}

export function resetLayout(orgId: string, role: Role): PlacedTile[] {
  try { localStorage.removeItem(key(orgId, role)); } catch { /* storage unavailable */ }
  return defaultLayout(role);
}
