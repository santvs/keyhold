import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Role } from '@keyhold/contracts';
import { Icon } from '../lib/icons';
import { groupsOf, tiles, tilesFor } from '../registry/modules';
import type { TileData } from '../registry/types';
import { addTile, loadLayout, moveTile, removeTile, resetLayout, resizeTile, saveLayout, type PlacedTile } from './layout';
import { countUp } from './countUp';
import { Sheet } from '../shell/Sheet';

interface Props { orgId: string; role: Role; data: TileData; onOpen: (section: string) => void }

export function Dashboard({ orgId, role, data, onOpen }: Props) {
  const [layout, setLayout] = useState<PlacedTile[]>(() => loadLayout(orgId, role));
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [intro, setIntro] = useState(true);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => { setLayout(loadLayout(orgId, role)); setIntro(true); }, [orgId, role]);
  useEffect(() => { saveLayout(orgId, role, layout); }, [orgId, role, layout]);
  // One orchestrated entrance: stagger tiles and count figures up once the data has arrived.
  useLayoutEffect(() => {
    if (!intro || data.properties === null || !grid.current) return;
    countUp(grid.current);
    const t = setTimeout(() => setIntro(false), 1200);
    return () => clearTimeout(t);
  }, [intro, data.properties]);

  const placed = layout.map((p) => ({ p, def: tiles.find((t) => t.id === p.id) })).filter((x) => !!x.def);
  const available = tilesFor(role);

  return (
    <>
      <div className="dashbar">
        <p>{editing ? 'Move, resize or remove tiles. Add any tile you need.' : 'Your dashboard. Tap a tile to open it.'}</p>
        <div style={{ display: 'flex', gap: 8 }}>
          {editing && <button className="pill-btn" onClick={() => setLayout(resetLayout(orgId, role))}>Reset</button>}
          <button className={`pill-btn ${editing ? 'on' : ''}`} onClick={() => setEditing(!editing)}>
            {editing ? 'Done' : (<><Icon name="pen" size={16} />Edit</>)}
          </button>
        </div>
      </div>

      <div ref={grid} className={`grid ${editing ? 'editing' : ''} ${intro ? 'intro' : ''}`}>
        {placed.map(({ p, def }, i) => (
          <div key={p.id} className={`tile ${p.size} tone-${def!.tone} ${fresh === p.id ? 'new' : ''}`} style={{ ['--i' as string]: i }}
            role="button" tabIndex={0} aria-label={def!.label}
            onClick={() => !editing && onOpen(def!.opens)}
            onKeyDown={(e) => { if (!editing && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(def!.opens); } }}>
            <div className="label"><Icon name={def!.icon} />{def!.label}</div>
            {def!.render(data)}
            {def!.sample && !editing && <span className="sample">Sample until Phase 1</span>}
            {editing && (
              <div className="tile-controls" onClick={(e) => e.stopPropagation()}>
                <button aria-label={`Move ${def!.label} earlier`} disabled={i === 0} onClick={() => setLayout(moveTile(layout, p.id, -1))}><Icon name="left" /></button>
                <button aria-label={`Move ${def!.label} later`} disabled={i === placed.length - 1} onClick={() => setLayout(moveTile(layout, p.id, 1))}><Icon name="right" /></button>
                <button aria-label={`Change size of ${def!.label}`} onClick={() => setLayout(resizeTile(layout, p.id))}><Icon name="size" /></button>
                <button className="remove" aria-label={`Remove ${def!.label}`} onClick={() => setLayout(removeTile(layout, p.id))}><Icon name="minus" /></button>
              </div>
            )}
          </div>
        ))}
        <button className="addtile" style={{ ['--i' as string]: placed.length }} onClick={() => setAdding(true)}><Icon name="plus" size={26} />Add tile</button>
      </div>

      {adding && (
        <Sheet title="Add a tile" onClose={() => setAdding(false)}>
          <p style={{ color: 'var(--soft)', margin: '0 0 8px' }}>Any tile for your role can live on your dashboard.</p>
          {groupsOf(available).map((g) => (
            <div key={g}>
              <h4 style={{ margin: '14px 0 4px' }}>{g}</h4>
              {available.filter((t) => t.group === g).map((t) => {
                const on = layout.some((p) => p.id === t.id);
                return (
                  <div className="cat" key={t.id}>
                    <Icon name={t.icon} />
                    <span className="tx"><div className="t">{t.label}</div></span>
                    {on
                      ? <button className="added" onClick={() => setLayout(removeTile(layout, t.id))}>Added</button>
                      : <button onClick={() => { setLayout(addTile(layout, t.id, role)); setFresh(t.id); }}>Add</button>}
                  </div>
                );
              })}
            </div>
          ))}
        </Sheet>
      )}
    </>
  );
}
