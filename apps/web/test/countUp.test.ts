import { afterEach, describe, expect, it, vi } from 'vitest';
import { countUp } from '../src/dashboard/countUp';

// Drive animation frames by hand. Browsers stamp a frame with its start time, which can be
// slightly earlier than performance.now() at the moment the animation was requested.
function frames() {
  const queue: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { queue.push(cb); return queue.length; });
  return (t: number) => { const run = queue.splice(0); run.forEach((cb) => cb(t)); };
}
afterEach(() => vi.unstubAllGlobals());

describe('countUp', () => {
  it('never shows a negative number, even when the first frame is stamped early', () => {
    const tick = frames();
    const root = document.createElement('div');
    root.innerHTML = '<span data-count>$3,450</span>';
    const now = performance.now();
    countUp(root);
    tick(now - 16);
    expect(root.textContent).not.toMatch(/-/);
    for (let t = now; t <= now + 1000; t += 100) tick(t);
    expect(root.textContent).toBe('$3,450');
  });

  it('ends on the real value when started twice in a row', () => {
    const tick = frames();
    const root = document.createElement('div');
    root.innerHTML = '<span data-count>75%</span>';
    const now = performance.now();
    countUp(root);
    tick(now + 300);
    countUp(root);
    for (let t = now + 300; t <= now + 2000; t += 100) tick(t);
    expect(root.textContent).toBe('75%');
  });
});
