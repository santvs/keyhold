import type { ReactNode } from 'react';
import type { PropertyDto, Role } from '@keyhold/contracts';
import type { IconName } from '../lib/icons';

export type TileSize = 's' | 'w' | 'l';
export type Tone = 'plain' | 'hero' | 'money' | 'repairs' | 'leases' | 'urgent' | 'assistant';

/** Live data a tile can read. Grows as modules ship. */
export interface TileData { properties: PropertyDto[] | null }

export interface TileDef {
  id: string;
  label: string;
  icon: IconName;
  group: string;
  tone: Tone;
  roles: Role[];
  defaultSize: TileSize;
  /** Section the tile opens. */
  opens: string;
  /** True while the tile shows sample figures because its module ships in a later phase. */
  sample?: boolean;
  render: (data: TileData) => ReactNode;
}

export interface SectionDef {
  id: string;
  /** One name, or a default plus each role's own wording. */
  label: string | ({ default: string } & Partial<Record<Role, string>>);
  icon: IconName;
  group: string;
  roles: Role[];
  /** Build phase that delivers the screen; 0 means it works today. */
  phase: 0 | 1 | 2 | 3 | 4;
  summary: string;
}
