/**
 * Counts numbers marked data-count up from zero once, on the dashboard's first appearance.
 * The real text is kept on the element, so a second start (React development mode runs effects
 * twice) restarts from the true value instead of a half counted one.
 */
const runs = new WeakMap<HTMLElement, number>();

export function countUp(root: HTMLElement) {
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    const target = (el.dataset.countTarget ??= el.textContent ?? '');
    const m = target.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    const [, pre = '', num = '0', post = ''] = m;
    const end = parseFloat(num.replace(/,/g, '')), dec = (num.split('.')[1] ?? '').length, t0 = performance.now();
    const run = (runs.get(el) ?? 0) + 1;
    runs.set(el, run);
    const step = (t: number) => {
      if (runs.get(el) !== run) return; // a newer run took over
      const k = Math.min(1, Math.max(0, (t - t0) / 900)), v = end * (1 - Math.pow(1 - k, 3));
      el.textContent = k >= 1 ? target : pre + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US')) + post;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
