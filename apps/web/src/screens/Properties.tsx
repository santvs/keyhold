import { useState, type FormEvent } from 'react';
import type { PropertyDto, Role } from '@keyhold/contracts';
import { api, ApiFailure, dollars } from '../lib/api';
import { Icon } from '../lib/icons';
import { Sheet } from '../shell/Sheet';

const STATUS_TONE = { occupied: 'var(--money)', available: 'var(--leases)', maintenance: 'var(--repairs)' } as const;

export function Properties({ role, items, onAdded }: { role: Role; items: PropertyDto[]; onAdded: (p: PropertyDto) => void }) {
  const [adding, setAdding] = useState(false);
  const canAdd = role === 'manager' || role === 'admin';
  return (
    <>
      {canAdd && <div style={{ marginBottom: 12 }}><button className="btn" onClick={() => setAdding(true)}><Icon name="plus" size={20} />Add property</button></div>}
      {items.length === 0
        ? <div className="empty">No properties yet.{canAdd ? ' Add your first one to get started.' : ''}</div>
        : (
          <ul className="list" aria-label="Properties" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {items.map((p) => (
              <li key={p.id} className="row">
                <span className="glyph"><Icon name="home" size={20} /></span>
                <span className="tx"><div className="t">{p.street}</div><div className="s">{p.city}, {p.state} · {p.displayId}{p.rentCents != null ? ` · ${dollars(p.rentCents)}/mo` : ''}</div></span>
                <span className="tag" style={{ ['--m' as string]: STATUS_TONE[p.status] }}>{p.status[0]!.toUpperCase() + p.status.slice(1)}</span>
              </li>
            ))}
          </ul>
        )}
      {adding && <AddProperty onClose={() => setAdding(false)} onAdded={(p) => { onAdded(p); setAdding(false); }} />}
    </>
  );
}

function AddProperty({ onClose, onAdded }: { onClose: () => void; onAdded: (p: PropertyDto) => void }) {
  const [form, setForm] = useState({ street: '', city: '', state: 'WA', zipcode: '', rent: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const body = { street: form.street, city: form.city, state: form.state, zipcode: form.zipcode, ...(form.rent ? { rent: Number(form.rent) } : {}) };
      onAdded(await api<PropertyDto>('/properties', { method: 'POST', body: JSON.stringify(body) }));
    } catch (err) {
      setErrors(err instanceof ApiFailure ? err.body.fields ?? { form: err.message } : { form: 'Could not save. Try again.' });
    } finally { setBusy(false); }
  }

  const field = (k: keyof typeof form, label: string, extra: Record<string, string> = {}, full = false) => (
    <label className={`field ${full ? 'full' : ''}`}>
      {label}
      <input id={`prop-${k}`} value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...extra} />
      {errors[k] && <span className="err">{errors[k]}</span>}
    </label>
  );

  return (
    <Sheet title="Add a property" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {errors.form && <div className="notice" role="alert">{errors.form}</div>}
        <div className="form-grid">
          {field('street', 'Street address', { autoComplete: 'address-line1' }, true)}
          {field('city', 'City', { autoComplete: 'address-level2' })}
          {field('state', 'State', { autoComplete: 'address-level1', maxLength: '2' })}
          {field('zipcode', 'ZIP code', { autoComplete: 'postal-code', inputMode: 'numeric' })}
          {field('rent', 'Monthly rent', { inputMode: 'decimal', placeholder: '3450' })}
        </div>
        <button className="btn wide" type="submit" disabled={busy}>Add property</button>
      </form>
    </Sheet>
  );
}
