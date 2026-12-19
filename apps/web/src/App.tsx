import { useCallback, useEffect, useState } from 'react';
import type { MeDto, PropertyDto, Role } from '@keyhold/contracts';
import { api, ApiFailure, session } from './lib/api';
import { AppShell } from './shell/AppShell';
import { Dashboard } from './dashboard/Dashboard';
import { labelFor, sections } from './registry/modules';
import { SignIn } from './screens/SignIn';
import { Properties } from './screens/Properties';
import { ComingSoon } from './screens/Section';
import { More } from './screens/More';

interface Session { me: MeDto; orgId: string; orgName: string; role: Role }

export function App() {
  const [sess, setSess] = useState<Session | null>(null);
  const [checking, setChecking] = useState(!!session.get());
  const [view, setView] = useState('home');
  const [props, setProps] = useState<PropertyDto[] | null>(null);

  const load = useCallback(async () => {
    if (!session.get()) { setChecking(false); return; }
    try {
      const me = await api<MeDto>('/me');
      const m = me.memberships[0];
      if (!m) throw new Error('No organization');
      setSess({ me, orgId: m.orgId, orgName: m.orgName, role: m.role });
      setProps(await api<PropertyDto[]>('/properties'));
    } catch (e) {
      if (e instanceof ApiFailure && e.status === 401) session.clear();
      setSess(null);
    } finally { setChecking(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const signOut = () => { session.clear(); setSess(null); setProps(null); setView('home'); };

  if (checking) return null;
  if (!sess) return <SignIn onSignedIn={() => { setChecking(true); void load(); }} />;

  const { me, role } = sess;
  const section = sections.find((s) => s.id === view);
  const title = view === 'home' ? (role === 'manager' || role === 'admin' ? 'Dashboard' : `Hi ${me.user.firstName}`)
    : view === 'more' ? 'Everything' : section ? labelFor(section, role) : '';

  return (
    <AppShell role={role} view={view} kicker={sess.orgName} title={title}
      initials={`${me.user.firstName[0] ?? ''}${me.user.lastName[0] ?? ''}`} onNavigate={setView} onSignOut={signOut}>
      <div key={view} className={view === 'home' ? '' : 'enter'}>
        {view === 'home' && <Dashboard orgId={sess.orgId} role={role} data={{ properties: props }} onOpen={setView} />}
        {view === 'more' && <More role={role} onOpen={setView} onSignOut={signOut} />}
        {view === 'properties' && <Properties role={role} items={props ?? []} onAdded={(p) => setProps([...(props ?? []), p])} />}
        {section && section.id !== 'properties' && <ComingSoon section={section} />}
      </div>
    </AppShell>
  );
}
