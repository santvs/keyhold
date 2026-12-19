import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PropertyDto } from '@keyhold/contracts';
import { Dashboard } from '../src/dashboard/Dashboard';

const home = (street: string, status: PropertyDto['status'], rentCents: number): PropertyDto =>
  ({ id: street, displayId: 'PROP-2026-0001', street, city: 'Maple Valley', state: 'WA', zipcode: '98038', type: 'house', bedrooms: 4, bathrooms: 2.5, rentCents, status });
const data = { properties: [home('2214 Cedar Hollow Ln', 'occupied', 345000), home('902 Pine Crest Dr', 'available', 399000)] };

beforeEach(() => localStorage.clear());

describe('Dashboard', () => {
  it('shows live figures from the properties', () => {
    render(<Dashboard orgId="o1" role="manager" data={data} onOpen={() => {}} />);
    const occupancy = screen.getByRole('button', { name: 'Occupancy' });
    expect(within(occupancy).getByText('1 of 2 homes occupied')).toBeInTheDocument();
    expect(within(screen.getByRole('button', { name: 'Monthly rent roll' })).getByText('from occupied homes')).toBeInTheDocument();
  });

  it('opens the tile\'s section when tapped', async () => {
    const onOpen = vi.fn();
    render(<Dashboard orgId="o1" role="manager" data={data} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: 'Work orders' }));
    expect(onOpen).toHaveBeenCalledWith('maintenance');
  });

  it('removes a tile in edit mode and remembers it', async () => {
    const { unmount } = render(<Dashboard orgId="o1" role="manager" data={data} onOpen={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Morning brief' }));
    expect(screen.queryByRole('button', { name: 'Morning brief' })).not.toBeInTheDocument();
    unmount();
    render(<Dashboard orgId="o1" role="manager" data={data} onOpen={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Morning brief' })).not.toBeInTheDocument();
  });

  it('adds a tile from the Add tile sheet', async () => {
    render(<Dashboard orgId="o1" role="manager" data={data} onOpen={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove Messages' }));
    await userEvent.click(screen.getByRole('button', { name: /Add tile/ }));
    const sheet = screen.getByRole('dialog', { name: 'Add a tile' });
    const row = within(sheet).getByText('Messages').closest('.cat') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Add' }));
    expect(within(row).getByRole('button', { name: 'Added' })).toBeInTheDocument();
  });

  it('only offers tiles the role may use', async () => {
    render(<Dashboard orgId="o1" role="tenant" data={{ properties: [data.properties[0]!] }} onOpen={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Add tile/ }));
    const sheet = screen.getByRole('dialog', { name: 'Add a tile' });
    expect(within(sheet).queryByText('Late rent')).not.toBeInTheDocument();
    expect(within(sheet).queryByText('Occupancy')).not.toBeInTheDocument();
  });
});
