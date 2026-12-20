import type { ReactNode } from 'react';
import type { Role } from '@keyhold/contracts';
import { brand } from '@keyhold/brand';
import { Icon } from '../lib/icons';
import { groupsOf, labelFor, sectionsFor } from '../registry/modules';

const TABS: Record<string, string[]> = { tenant: ['rent', 'maintenance', 'messages'], owner: ['properties', 'rent', 'maintenance'] };

interface Props { role: Role; view: string; kicker: string; title: string; initials: string; onNavigate: (v: string) => void; onSignOut: () => void; children: ReactNode }

export function AppShell({ role, view, kicker, title, initials, onNavigate, onSignOut, children }: Props) {
  const secs = sectionsFor(role);
  const tabs = TABS[role] ?? ['properties', 'maintenance', 'rent'];
  const current = (v: string) => (v === view ? { 'aria-current': 'page' as const } : {});
  return (
    <div className="app">
      <nav className="rail" aria-label="All sections">
        <div className="brand serif"><Icon name="key" size={24} />{brand.name}</div>
        <button onClick={() => onNavigate('home')} {...current('home')}><Icon name="grid" />Dashboard</button>
        {groupsOf(secs).map((g) => (
          <div key={g} style={{ display: 'contents' }}>
            <div className="group">{g}</div>
            {secs.filter((s) => s.group === g).map((s) => (
              <button key={s.id} onClick={() => onNavigate(s.id)} {...current(s.id)}><Icon name={s.icon} />{labelFor(s, role)}</button>
            ))}
          </div>
        ))}
        <button className="signout" onClick={onSignOut}><Icon name="logout" />Sign out</button>
      </nav>
      <div>
        <header className="top">
          <div className="tx"><small>{kicker}</small><h1 className="serif">{title}</h1></div>
          <div className="avatar" aria-hidden="true">{initials}</div>
        </header>
        <main>{children}</main>
      </div>
      <nav className="tabs" aria-label="Main">
        <button onClick={() => onNavigate('home')} {...current('home')}><Icon name="grid" /><span>Home</span></button>
        {tabs.map((id) => { const s = secs.find((x) => x.id === id); return s && (
          <button key={id} onClick={() => onNavigate(id)} {...current(id)}><Icon name={s.icon} /><span>{labelFor(s, role).split(' ')[0]}</span></button>
        ); })}
        <button onClick={() => onNavigate('more')} {...current('more')}><Icon name="grid" /><span>More</span></button>
      </nav>
    </div>
  );
}
