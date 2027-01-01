import { day, el, mark, nth, PLAY, svg, today, written } from './dom.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function clipButton(clip, files, audio, copy) {
  const bars = clip.bars.map((h) => el('i', { style: `height:${Math.round(h * 100)}%` })), time = el('span', clock(clip.length)), wave = el('span.wave', { 'aria-hidden': 'true' }, bars);
  const b = el('button.clip', { type: 'button', 'aria-label': copy.clip.replace('{s}', Math.round(clip.length)) }, el('span.knob', svg(PLAY)), wave, time);
  let a, raf;
  const draw = () => { const k = a.currentTime / (a.duration || clip.length); bars.forEach((x, i) => x.classList.toggle('past', i / bars.length <= k)); time.textContent = clock(Math.max(0, (a.duration || clip.length) - a.currentTime)); if (!a.paused) raf = requestAnimationFrame(draw); };
  const stop = (resume = true) => { if (!b.classList.contains('playing')) return; a.pause(); a.currentTime = 0; cancelAnimationFrame(raf); b.classList.remove('playing'); bars.forEach((x) => x.classList.remove('past')); time.textContent = clock(clip.length); if (resume) audio.release(); };
  document.addEventListener('petal:stopclip', () => stop());
  b.addEventListener('click', () => {
    if (b.classList.contains('playing')) return stop();
    document.dispatchEvent(new Event('petal:stopclip'));
    if (!a) { a = new Audio(files[clip.file]); a.setAttribute('playsinline', ''); a.addEventListener('ended', () => stop()); }
    audio.hold(); b.classList.add('playing'); a.play().then(draw, () => stop());
  });
  return b;
}

export function buildDays(data, { ART, audio, calm }) {
  const c = data.copy, page = el('section', { id: 'days', hidden: true }, el('h2.only-read', c.daysLabel)), list = el('div.timeline'), first = day(data.days[0].date), now = nth(first, today());
  const count = el('div.count', { 'aria-hidden': 'true' }), wood = el('div.wood'), branch = el('div.branch', { 'aria-hidden': 'true' }, wood, count);
  const items = data.days.map((d, i) => {
    const w = clamp(d.size[0] / d.size[1], 0.76, 1.36), img = el('img', { src: data.files[d.photo], alt: d.caption, width: d.size[0], height: d.size[1], decoding: 'async', draggable: 'false' });
    return el('article.day', el('div.print', { style: `--tilt:${[-1.8, 1.5, -1.1, 2, -1.6][i % 5]}deg` }, el('div.film', mark(data, `days.${i}.photo`), { style: `aspect-ratio:${w.toFixed(3)}` }, img)),
      el('p.date', mark(data, `days.${i}.date`), written(day(d.date))), el('h3', mark(data, `days.${i}.caption`), d.caption), d.line && el('p.line', d.line), d.clip && el('div', mark(data, `days.${i}.clip`), clipButton(d.clip, data.files, audio, c)));
  });
  items.push(el('article.day', el('div.print.blank', { style: '--tilt:1.3deg' }, el('div.film', el('img', { src: ART.bud, alt: '' }))), el('p.date', c.today.replace('{n}', now)), el('h3', c.noPhoto)));
  list.append(branch, ...items); page.append(list); document.querySelector('#page').append(page);

  let tall = 0, stops = [], flowers = [], path = () => 42, tip = 0;
  const layout = () => {
    if (page.hidden) return; tall = list.clientHeight; const wide = innerWidth >= 900, W = branch.clientWidth, mid = wide ? W / 2 : 40, box = list.getBoundingClientRect().top;
    path = (y) => mid + Math.sin(y / 173 + 0.6) * (wide ? 15 : 8) + Math.sin(y / 61) * 3.2 + Math.sin(y / 397 + 2) * (wide ? 9 : 5);
    const marks = items.map((n) => { const r = n.querySelector('.print').getBoundingClientRect(); return r.top - box + Math.min(r.height * 0.42, 150); });
    stops = [[0, 1], ...marks.map((y, i) => [y, i < data.days.length ? nth(first, day(data.days[i].date)) : now])]; const end = marks[marks.length - 1];
    // the bark: a tapering ribbon with a light side, a dark side and some scars
    const r = (y) => 1.6 + 5.4 * Math.pow(Math.max(0, 1 - y / (end + 30)), 0.7), L = [], R = [], hi = []; for (let y = -46; y <= end; y += 9) { const x = path(y), k = r(Math.max(0, y)) + 0.5 * Math.sin(y / 13) + 0.35 * Math.sin(y / 5.1); L.push(`${(x - k).toFixed(1)} ${y}`); R.unshift(`${(x + k).toFixed(1)} ${y}`); hi.push(`${(x - k * 0.38).toFixed(1)} ${y}`); }
    let twigs = '', scars = ''; flowers.forEach((f) => f.node.remove()); flowers = [];
    const bloom = (x, y, name, size, turn, at = y, delay = 0) => { const node = el('img.flower', { src: ART[name], alt: '', style: `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${size}px;--r:${turn}deg;--d:${calm ? 0 : delay}s` }); branch.append(node); flowers.push({ node, at }); };
    const twig = (y, side, len, rise) => { const x = path(y), ex = x + side * len, ey = y + rise; twigs += `<path d="M${x} ${y}Q${x + side * len * 0.35} ${y + rise * 0.15} ${ex} ${ey}" stroke-width="2.600"/>`; return [ex, ey]; };
    marks.forEach((y, i) => {
      if (i === marks.length - 1) { bloom(path(y) + 3, y + 4, 'bud', 34, 172, y); return; }
      const s = wide ? (i % 2 ? 1 : -1) : 1, [ax, ay] = twig(y - 26, s, wide ? 40 : 24, 20), [bx, by] = twig(y + 14, -s, wide ? 30 : 17, 24);
      bloom(path(y) + s * 5, y + 2, 'blossom-1', 46, i * 40, y, 0); bloom(ax, ay - 2, 'blossom-2', 37, 30 + i * 50, y, 0.16); bloom(bx, by, 'blossom-3', 30, -20 + i * 35, y, 0.3); bloom(path(y + 46) + s * 6, y + 46, 'bud', 21, s * 120, y + 40, 0.35);
    });
    for (let k = 1; k < stops.length - 1; k++) { const [a] = stops[k], [b] = stops[k + 1], m = (a + b) / 2 + 20, s = k % 2 ? 1 : -1; if (b - a < 260) continue; const [x, y] = twig(m, s, wide ? 34 : 18, 26); bloom(x, y, 'bud', 22, s > 0 ? 130 : 220, m, 0.1); bloom(path(m - 80) - s * 3, m - 80, 'petal-2', 13, 60 * s, m - 80); }
    for (let y = 30; y < end; y += 47 + (y * 7 % 31)) { const x = path(y), k = r(y); if (k > 2.4) scars += `M${(x - k * 0.5).toFixed(1)} ${y}q${(k * 0.5).toFixed(1)} 2.200 ${(k * 0.95).toFixed(1)} 0`; }
    wood.replaceChildren(svg(`<defs><linearGradient id="bark" x1="0" x2="1"><stop offset="0" stop-color="#8A5A48"/><stop offset=".55" stop-color="#5E372F"/><stop offset="1" stop-color="#3E211F"/></linearGradient></defs><g fill="none" stroke="#5E372F" stroke-linecap="round">${twigs}</g><path d="M${L.join('L')}L${R.join('L')}Z" fill="url(#bark)"/><path d="M${hi.join('L')}" fill="none" stroke="#C79A82" stroke-opacity=".5" stroke-width="1.100"/><path d="${scars}" fill="none" stroke="#2f1716" stroke-opacity=".55" stroke-width="1.200"/>`, `0 0 ${W} ${tall}`));
    wood.firstChild.setAttribute('width', W); wood.firstChild.setAttribute('height', tall);
    draw(true);
  };
  const draw = (jump) => {
    if (page.hidden || !tall) return; const top = list.getBoundingClientRect().top, end = stops[stops.length - 1][0], want = clamp(innerHeight * 0.64 - top, 0, end);
    if (calm || innerHeight - top > tall + 400) tip = calm ? end : want; else tip = jump ? Math.max(Math.min(tip, end), want) : Math.max(tip, want); // the branch keeps what it has grown
    wood.style.clipPath = `inset(-50px -60px ${Math.max(0, tall - tip).toFixed(1)}px -60px)`;
    let n = now; for (let i = 1; i < stops.length; i++) if (tip <= stops[i][0]) { const [a, p] = stops[i - 1], [b, q] = stops[i]; n = Math.round(p + (q - p) * clamp((tip - a) / (b - a || 1), 0, 1)); break; }
    count.textContent = c.day.replace('{n}', n); const x = path(tip), w = count.offsetWidth; count.style.transform = `translate(${clamp(x - w / 2, 5, 400).toFixed(1)}px, ${(tip + 3).toFixed(1)}px)`;
    for (const f of flowers) f.node.classList.toggle('out', tip >= f.at - 1);
  };
  let due = false; const onScroll = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; draw(); }); } };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', layout);
  const eye = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const img = e.target.querySelector('img'), show = () => e.target.classList.add('seen'); eye.unobserve(e.target); img.decode ? img.decode().then(show, show) : show(); }), { threshold: 0.45 });
  return { show() { if (!page.hidden) return; page.hidden = false; items.forEach((i) => eye.observe(i.querySelector('.print').parentNode)); layout(); new ResizeObserver(() => { if (list.clientHeight !== tall) layout(); }).observe(list); }, page };
}
