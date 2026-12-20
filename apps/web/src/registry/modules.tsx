// The single registry. Navigation, the More screen and the Add tile sheet are all built from it,
// so a new section is one entry here (see docs/architecture.md, Frontend architecture).
import type { Role } from '@keyhold/contracts';
import { brand } from '@keyhold/brand';
import { dollars } from '../lib/api';
import { Ring } from '../dashboard/Ring';
import type { SectionDef, TileDef, TileData } from './types';

const STAFF: Role[] = ['admin', 'manager', 'staff'];
const ALL: Role[] = ['admin', 'manager', 'staff', 'owner', 'tenant'];

export const sections: SectionDef[] = [
  { id: 'properties', label: { default: 'Properties', tenant: 'My home', owner: 'My properties' }, icon: 'build', group: 'Portfolio', roles: ALL, phase: 0, summary: 'Homes, units and who owns them' },
  { id: 'owners', label: 'Owners', icon: 'people', group: 'Portfolio', roles: STAFF, phase: 1, summary: 'Owner contacts and ownership shares' },
  { id: 'tenants', label: 'Tenants', icon: 'key', group: 'Portfolio', roles: [...STAFF, 'owner'], phase: 1, summary: 'Households, invites and lease status' },
  { id: 'maintenance', label: { default: 'Work orders', owner: 'Repairs', tenant: 'Repairs' }, icon: 'wrench', group: 'Operations', roles: ALL, phase: 1, summary: 'Requests, vendors, quotes and approvals' },
  { id: 'messages', label: 'Messages', icon: 'chat', group: 'Operations', roles: ALL, phase: 1, summary: 'Conversations with tenants, owners and vendors' },
  { id: 'documents', label: 'Documents', icon: 'folder', group: 'Operations', roles: ALL, phase: 1, summary: 'Leases, insurance, inspections and receipts' },
  { id: 'rent', label: { default: 'Ledger', tenant: 'Payments', owner: 'Money' }, icon: 'ledger', group: 'Money', roles: ALL, phase: 1, summary: 'Rent, charges, payments and the ledger' },
  { id: 'pending', label: 'Pending payments', icon: 'check', group: 'Money', roles: STAFF, phase: 1, summary: 'Zelle and check payments to verify' },
  { id: 'statements', label: 'Owner statements', icon: 'doc', group: 'Money', roles: [...STAFF, 'owner'], phase: 2, summary: 'Monthly statements and payouts' },
  { id: 'leases', label: 'Lease builder', icon: 'pen', group: 'Tools', roles: STAFF, phase: 2, summary: 'Build, send and sign leases' },
  { id: 'contracts', label: 'Contract builder', icon: 'doc', group: 'Tools', roles: STAFF, phase: 2, summary: 'Management and listing agreements' },
  { id: 'inspections', label: 'Inspection report', icon: 'clip', group: 'Tools', roles: STAFF, phase: 2, summary: 'Move in, move out and annual inspections' },
  { id: 'campaigns', label: 'Campaigns', icon: 'megaphone', group: 'Growth', roles: STAFF, phase: 4, summary: 'Listings and leads' },
  { id: 'analytics', label: 'Analytics', icon: 'chart', group: 'Growth', roles: STAFF, phase: 4, summary: 'Occupancy, collections and repair trends' },
  { id: 'plan', label: 'Plan and billing', icon: 'star', group: 'Settings', roles: ['admin', 'manager'], phase: 3, summary: `Your ${brand.name} plan and invoices` },
  { id: 'account', label: 'My account', icon: 'user', group: 'Settings', roles: ALL, phase: 3, summary: 'Profile, password and notifications' },
  { id: 'guide', label: 'User guide', icon: 'book', group: 'Settings', roles: ALL, phase: 3, summary: 'How everything works' },
];

const count = (d: TileData, f: (s: string) => boolean = () => true) => d.properties?.filter((p) => f(p.status)).length ?? 0;

export const tiles: TileDef[] = [
  {
    id: 'occupancy', label: 'Occupancy', icon: 'build', group: 'Highlights', tone: 'hero', roles: STAFF, defaultSize: 'l', opens: 'properties',
    render: (d) => {
      const total = count(d), occupied = count(d, (s) => s === 'occupied');
      const pct = total ? Math.round((occupied / total) * 100) : 0;
      return (<>
        <div><div className="big serif" style={{ fontSize: 60 }} data-count>{pct}%</div><div className="sub">{occupied} of {total} homes occupied</div></div>
        <div className="split" style={{ alignItems: 'center' }}><div className="sub">{total - occupied} available or in maintenance</div><Ring pct={pct} /></div>
      </>);
    },
  },
  {
    id: 'my-home', label: 'Your home', icon: 'home', group: 'Highlights', tone: 'hero', roles: ['tenant'], defaultSize: 'w', opens: 'properties',
    render: (d) => {
      const home = d.properties?.[0];
      return home ? (<><div className="big serif" data-count>{dollars(home.rentCents)}</div><div className="sub">Monthly rent · {home.street}, {home.city}</div></>) : <div className="sub">No home linked yet</div>;
    },
  },
  {
    id: 'portfolio', label: 'Properties', icon: 'build', group: 'Portfolio', tone: 'plain', roles: [...STAFF, 'owner'], defaultSize: 's', opens: 'properties',
    render: (d) => (<><div className="value serif" data-count>{count(d)}</div><span className="sub">{count(d, (s) => s === 'available')} available</span></>),
  },
  {
    id: 'rent-roll', label: 'Monthly rent roll', icon: 'wallet', group: 'Money', tone: 'money', roles: [...STAFF, 'owner'], defaultSize: 's', opens: 'rent',
    render: (d) => {
      const cents = d.properties?.filter((p) => p.status === 'occupied').reduce((s, p) => s + (p.rentCents ?? 0), 0) ?? 0;
      return (<><div className="value serif" data-count>{dollars(cents)}</div><span className="sub">from occupied homes</span></>);
    },
  },
  {
    id: 'late-rent', label: 'Late rent', icon: 'alert', group: 'Money', tone: 'urgent', roles: STAFF, defaultSize: 's', opens: 'rent', sample: true,
    render: () => (<><div className="value serif">2</div><span className="sub">$7,550 open</span></>),
  },
  {
    id: 'work-orders', label: 'Work orders', icon: 'wrench', group: 'Operations', tone: 'repairs', roles: [...STAFF, 'owner', 'tenant'], defaultSize: 's', opens: 'maintenance', sample: true,
    render: () => (<><div className="value serif">9</div><span className="sub">1 emergency</span></>),
  },
  {
    id: 'leases-ending', label: 'Leases ending', icon: 'pen', group: 'Leasing', tone: 'leases', roles: [...STAFF, 'owner'], defaultSize: 's', opens: 'leases', sample: true,
    render: () => (<><div className="value serif">5</div><span className="sub">in the next 60 days</span></>),
  },
  {
    id: 'brief', label: 'Morning brief', icon: 'spark', group: 'Assistant', tone: 'assistant', roles: STAFF, defaultSize: 'w', opens: 'messages', sample: true,
    render: () => <b style={{ fontWeight: 500 }}>Two rents are late and one repair is waiting on an owner. Everything else is on track.</b>,
  },
  {
    id: 'messages', label: 'Messages', icon: 'chat', group: 'Operations', tone: 'plain', roles: ALL, defaultSize: 's', opens: 'messages', sample: true,
    render: () => (<><div className="value serif">1</div><span className="sub">unread</span></>),
  },
];

export const labelFor = (s: SectionDef, role: Role) => (typeof s.label === 'string' ? s.label : s.label[role] ?? s.label.default);
export const sectionsFor = (role: Role) => sections.filter((s) => s.roles.includes(role));
export const tilesFor = (role: Role) => tiles.filter((t) => t.roles.includes(role));
export const groupsOf = <T extends { group: string }>(items: T[]) => [...new Set(items.map((i) => i.group))];
