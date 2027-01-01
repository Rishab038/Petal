import { el, mark, svg } from './dom.js';

const sentences = (t) => t.match(/[^.!?…]+[.!?…]+["’”)]*\s*|[^.!?…]+$/g) || [t];
const DECOR = [['blossom-2', 'bloom', 'petal-1', 'loose'], ['blossom-3', 'bloom.b', 'petal-2', 'loose.b'], ['blossom-1', 'bloom.c', 'petal-3', 'loose.c'], ['bud', 'bloom.c', 'petal-1', 'loose']];

export function buildLetter(data, { ART, calm }, { onEnd, onTicket }) {
  const page = document.querySelector('#letter'), c = data.copy, n = data.letter.length;
  const cards = data.letter.map((text, i) => {
    const [big, a, small, b] = DECOR[i % DECOR.length];
    return el('li.card', { 'aria-label': `${i + 1} / ${n}` }, i === 0 && el('p.dear', `${data.her},`),
      el('p', mark(data, `letter.${i}`), sentences(text).map((s) => el('span.said', s))), el(`img.${a}`, { src: ART[big], alt: '' }), el(`img.${b}`, { src: ART[small], alt: '' }));
  });
  const track = el('ul.cards', { tabindex: '0', 'aria-label': c.letterLabel }, cards);
  const back = el('button.step-back', { type: 'button', 'aria-label': c.before, onclick: () => go(at - 1) }, svg('<path d="M14.500 5 8 12l6.500 7"/>'));
  const next = el('button.leaf', { type: 'button', onclick: () => (at === n - 1 ? onEnd(true) : go(at + 1)) }, c.next);
  const dots = cards.map(() => el('i', el('img', { src: ART['petal-1'], alt: '' })));
  page.append(track, el('div.turner', back, el('div.dots', { 'aria-hidden': 'true' }, dots), next));
  if (onTicket) page.append(el('div.again', el('button.link', { type: 'button', onclick: onTicket }, c.straight)));

  let at = -1, live = false; const read = new Set();
  const middle = (i) => cards[i].offsetLeft - (track.clientWidth - cards[i].offsetWidth) / 2;
  const go = (i) => { i = Math.max(0, Math.min(n - 1, i)); track.scrollTo({ left: middle(i), behavior: calm ? 'auto' : 'smooth' }); };
  const speak = (i) => { if (!live || read.has(i)) return; read.add(i); [...cards[i].querySelectorAll('.said')].forEach((s, k) => { s.style.transitionDelay = calm ? '0s' : `${0.25 + k * 1.05}s`; s.classList.add('in'); }); };
  const arrive = (i) => {
    if (i === at) return; at = i; back.disabled = i === 0; next.textContent = i === n - 1 ? c.goOn : c.next;
    dots.forEach((d, k) => d.classList.toggle('on', k === i)); speak(i); if (live && i === n - 1) onEnd(false);
  };
  const look = () => { const x = track.scrollLeft + track.clientWidth / 2; let best = 0, d = 1e9; cards.forEach((k, i) => { const e = Math.abs(k.offsetLeft + k.offsetWidth / 2 - x); if (e < d) { d = e; best = i; } }); arrive(best); };
  track.addEventListener('scroll', look, { passive: true });
  addEventListener('resize', () => { if (at > 0) track.scrollTo({ left: middle(at), behavior: 'auto' }); });
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    const r = page.getBoundingClientRect(); if (r.bottom < innerHeight * 0.55 || r.top > innerHeight * 0.45) return;
    e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1));
  });
  arrive(0);
  return { begin() { live = true; track.scrollLeft = 0; speak(0); if (n === 1) onEnd(false); } };
}
