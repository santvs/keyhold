import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App';

// The API is the boundary: a tiny fake server answers the portal's requests.
type Handler = (body: any) => [number, unknown];
let routes: Record<string, Handler>;
const calls: { method: string; path: string; body: any }[] = [];

const props = [
  { id: 'p1', displayId: 'PROP-2026-0001', street: '2214 Cedar Hollow Ln', city: 'Maple Valley', state: 'WA', zipcode: '98038', type: 'house', bedrooms: 4, bathrooms: 2.5, rentCents: 345000, status: 'occupied' },
  { id: 'p2', displayId: 'PROP-2026-0002', street: '902 Pine Crest Dr', city: 'Issaquah', state: 'WA', zipcode: '98027', type: 'house', bedrooms: 3, bathrooms: 2, rentCents: 399000, status: 'available' },
];
const me = (role: string) => ({ user: { id: 'u1', email: 'a@x.test', firstName: 'Alex', lastName: 'Moreno' }, memberships: [{ orgId: 'o1', orgName: 'Evergreen Rentals', role }] });

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  routes = {
    'POST /api/auth/dev-token': (b) => [200, { token: `t-${b.email}`, role: 'manager', orgId: 'o1' }],
    'GET /api/me': () => [200, me('manager')],
    'GET /api/properties': () => [200, props],
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: url, body });
    const handler = routes[`${method} ${url}`];
    const [status, json] = handler ? handler(body) : [404, { error: 'not found' }];
    return new Response(JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } });
  }));
});

const signInAsManager = async () => {
  render(<App />);
  await userEvent.click(await screen.findByRole('button', { name: /Alex Moreno/ }));
  await screen.findByRole('heading', { name: 'Dashboard' });
};

describe('signing in', () => {
  it('asks a signed out person to sign in, then shows their dashboard', async () => {
    await signInAsManager();
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/api/auth/dev-token', body: { email: 'alex@evergreen.test' } });
    expect(screen.getByText('Evergreen Rentals')).toBeInTheDocument();
    expect(await screen.findByText('1 of 2 homes occupied')).toBeInTheDocument();
  });

  it('signs out', async () => {
    await signInAsManager();
    await userEvent.click(screen.getAllByRole('button', { name: 'Sign out' })[0]!);
    expect(await screen.findByRole('button', { name: /Alex Moreno/ })).toBeInTheDocument();
  });
});

describe('properties', () => {
  it('lists properties with their numbers and rent', async () => {
    await signInAsManager();
    await userEvent.click(screen.getAllByRole('button', { name: 'Properties' })[0]!);
    const list = await screen.findByRole('list', { name: 'Properties' });
    expect(within(list).getByText('2214 Cedar Hollow Ln')).toBeInTheDocument();
    expect(within(list).getByText(/PROP-2026-0001/)).toBeInTheDocument();
    expect(within(list).getByText(/\$3,450/)).toBeInTheDocument();
  });

  it('lets a manager add a property', async () => {
    routes['POST /api/properties'] = (b) => [201, { ...props[0], id: 'p3', displayId: 'PROP-2026-0003', street: b.street, city: b.city, rentCents: b.rent * 100, status: 'available' }];
    await signInAsManager();
    await userEvent.click(screen.getAllByRole('button', { name: 'Properties' })[0]!);
    await userEvent.click(await screen.findByRole('button', { name: 'Add property' }));
    const form = screen.getByRole('dialog', { name: 'Add a property' });
    await userEvent.type(within(form).getByLabelText('Street address'), '4410 SE 24th St');
    await userEvent.type(within(form).getByLabelText('City'), 'Sammamish');
    await userEvent.type(within(form).getByLabelText('ZIP code'), '98075');
    await userEvent.type(within(form).getByLabelText('Monthly rent'), '4600');
    await userEvent.click(within(form).getByRole('button', { name: 'Add property' }));
    expect(await screen.findByText('4410 SE 24th St')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST' && c.path === '/api/properties')!.body).toMatchObject({ street: '4410 SE 24th St', state: 'WA', zipcode: '98075', rent: 4600 });
  });

  it('shows what the API says is wrong next to the field', async () => {
    routes['POST /api/properties'] = () => [400, { error: 'Some fields need attention', fields: { zipcode: 'Enter a 5 digit ZIP code' } }];
    await signInAsManager();
    await userEvent.click(screen.getAllByRole('button', { name: 'Properties' })[0]!);
    await userEvent.click(await screen.findByRole('button', { name: 'Add property' }));
    const form = screen.getByRole('dialog', { name: 'Add a property' });
    await userEvent.type(within(form).getByLabelText('Street address'), '1 Main St');
    await userEvent.type(within(form).getByLabelText('City'), 'Kent');
    await userEvent.type(within(form).getByLabelText('ZIP code'), '9');
    await userEvent.click(within(form).getByRole('button', { name: 'Add property' }));
    expect(await within(form).findByText('Enter a 5 digit ZIP code')).toBeInTheDocument();
  });

  it('does not offer Add property to owners', async () => {
    routes['GET /api/me'] = () => [200, me('owner')];
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /Mark Ellison/ }));
    await userEvent.click((await screen.findAllByRole('button', { name: 'My properties' }))[0]!);
    await screen.findByRole('list', { name: 'Properties' });
    expect(screen.queryByRole('button', { name: 'Add property' })).not.toBeInTheDocument();
  });
});

describe('sections and More', () => {
  it('tells people when a section arrives', async () => {
    await signInAsManager();
    await userEvent.click(screen.getAllByRole('button', { name: 'Work orders' })[0]!);
    expect(await screen.findByText(/Arrives in Phase 1/)).toBeInTheDocument();
  });

  it('lists every section on More, with search', async () => {
    await signInAsManager();
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    const search = await screen.findByLabelText('Search sections');
    await userEvent.type(search, 'lease');
    const results = screen.getByRole('list', { name: 'Sections' });
    expect(within(results).getByText('Lease builder')).toBeInTheDocument();
    expect(within(results).queryByText('Owners')).not.toBeInTheDocument();
  });
});

describe('arriving from the public site', () => {
  it('links back to the site from sign in', async () => {
    render(<App />);
    const back = await screen.findByRole('link', { name: /back to the site/i });
    expect(back).toHaveAttribute('href', 'http://localhost:5175/');
  });

  it('explains the chosen plan when someone clicks Start free', async () => {
    window.history.replaceState(null, '', '/?start=Landlord');
    render(<App />);
    expect(await screen.findByRole('status')).toHaveTextContent(/Landlord/);
    window.history.replaceState(null, '', '/');
  });
});
