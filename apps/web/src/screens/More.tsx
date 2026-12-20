import { useState } from 'react';
import type { Role } from '@keyhold/contracts';
import { Icon } from '../lib/icons';
import { labelFor, sectionsFor } from '../registry/modules';

export function More({ role, onOpen, onSignOut }: { role: Role; onOpen: (id: string) => void; onSignOut: () => void }) {
  const [q, setQ] = useState('');
  const shown = sectionsFor(role).filter((s) => labelFor(s, role).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <label className="field"><span className="sr-only" style={{ position: 'absolute', left: -9999 }}>Search sections</span>
        <input aria-label="Search sections" placeholder="Search everything" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <ul className="list" aria-label="Sections" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {shown.map((s) => (
          <li key={s.id}><button className="row" onClick={() => onOpen(s.id)}>
            <span className="glyph"><Icon name={s.icon} size={20} /></span>
            <span className="tx"><div className="t">{labelFor(s, role)}</div><div className="s">{s.summary}</div></span>
          </button></li>
        ))}
      </ul>
      {shown.length === 0 && <div className="empty">Nothing matches "{q}".</div>}
      <div style={{ marginTop: 14 }}><button className="btn line wide" onClick={onSignOut}>Sign out</button></div>
    </>
  );
}
