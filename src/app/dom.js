/** Tiny helper: el('p.date', { title }, 'text', child) */
export function el(spec, ...rest) {
  const [tag, ...cls] = spec.split('.'), n = document.createElement(tag || 'div'); if (cls.length) n.className = cls.join(' ');
  for (const r of rest) {
    if (r == null || r === false) continue;
    if (typeof r === 'string' || r instanceof Node) n.append(r);
    else if (Array.isArray(r)) n.append(...r.filter(Boolean));
    else for (const [k, v] of Object.entries(r)) { if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v); }
  }
  return n;
}
export const svg = (markup, box = '0 0 24 24') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${markup}</svg>`; return t.content.firstChild; };
export const PLAY = '<path class="play" d="M8 5.6v12.8a1 1 0 0 0 1.54.84l9.8-6.4a1 1 0 0 0 0-1.68l-9.8-6.4A1 1 0 0 0 8 5.6Z"/><g class="pause"><rect x="6.5" y="5" width="3.8" height="14" rx="1.4"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.4"/></g>';

/** In the preview, mark what is only a stand-in. Left out of the real page. */
export const mark = (data, path) => (__PREVIEW__ && data.samples?.includes(path) ? { 'data-sample': '' } : null);

/** A timer the tests can move by hand. */
const queue = [], drop = (job) => queue.includes(job) && queue.splice(queue.indexOf(job), 1); let clock = 0;
export function later(seconds, fn) { if (window.__petalManual) { const job = { at: clock + seconds, fn }; queue.push(job); return () => drop(job); } const id = setTimeout(fn, seconds * 1000); return () => clearTimeout(id); }
export function tick(dt) { clock += dt; for (const j of queue.filter((q) => q.at <= clock)) if (drop(j)) j.fn(); }

/* dates are kept as plain days, so time zones can’t move them */
export const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12); };
export const nth = (a, b) => Math.round((b - a) / 864e5) + 1;
export const written = (d, year = true) => `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}${year ? ` ${d.getFullYear()}` : ''}`;
