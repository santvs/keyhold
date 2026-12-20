import { describe, expect, it } from 'vitest';
import { addTile, defaultLayout, moveTile, removeTile, resizeTile, loadLayout, saveLayout } from '../src/dashboard/layout';

describe('dashboard layout', () => {
  it('starts each role with its own tiles', () => {
    expect(defaultLayout('manager').map((t) => t.id)).toContain('occupancy');
    expect(defaultLayout('tenant').map((t) => t.id)).toEqual(expect.arrayContaining(['my-home']));
    expect(defaultLayout('tenant').map((t) => t.id)).not.toContain('occupancy');
  });

  it('adds a tile once, at its default size, and refuses tiles the role cannot use', () => {
    const start = [{ id: 'portfolio', size: 's' as const }];
    const next = addTile(start, 'brief', 'manager');
    expect(next.at(-1)).toEqual({ id: 'brief', size: 'w' });
    expect(addTile(next, 'brief', 'manager')).toBe(next);
    expect(addTile(start, 'late-rent', 'tenant')).toBe(start);
  });

  it('moves, resizes and removes tiles', () => {
    const l = [{ id: 'a', size: 's' as const }, { id: 'b', size: 's' as const }, { id: 'c', size: 'w' as const }];
    expect(moveTile(l, 'c', -1).map((t) => t.id)).toEqual(['a', 'c', 'b']);
    expect(moveTile(l, 'a', -1)).toBe(l);
    expect(resizeTile(l, 'a').find((t) => t.id === 'a')!.size).toBe('w');
    expect(resizeTile(resizeTile(resizeTile(l, 'a'), 'a'), 'a').find((t) => t.id === 'a')!.size).toBe('s');
    expect(removeTile(l, 'b').map((t) => t.id)).toEqual(['a', 'c']);
  });

  it('remembers a layout per organization and role, and ignores tiles that no longer exist', () => {
    saveLayout('org1', 'manager', [{ id: 'brief', size: 'w' }, { id: 'retired-tile', size: 's' }]);
    expect(loadLayout('org1', 'manager')).toEqual([{ id: 'brief', size: 'w' }]);
    expect(loadLayout('org2', 'manager')).toEqual(defaultLayout('manager'));
  });
});
