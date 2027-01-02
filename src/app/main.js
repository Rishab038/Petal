// Everything after the envelope. Started by the gate once it is unlocked.
import { buildDays } from './days.js';
import { el } from './dom.js';
import { buildLetter } from './letter.js';
import { buildRoom } from './room.js';

export function start(data, petal) {
  const answer = petal.memory.read().answer, smooth = petal.calm ? 'auto' : 'smooth';
  let open = false, days, path, room;
  const unlock = () => { if (open) return; open = true; days ? days.show() : path.hidden = false; room.reveal(); if (answer === 'yes') room.resume(); };
  const letter = buildLetter(data, petal, {
    onEnd(go) { unlock(); if (go && !days) room.first(); if (go) (days || room).page.scrollIntoView({ behavior: smooth, block: 'start' }); },
    onTicket: answer === 'yes' ? () => { unlock(); requestAnimationFrame(() => room.toTicket()); } : null,
  });
  if (data.days.length) days = buildDays(data, petal);
  else document.querySelector('#page').append(path = el('div', { id: 'path', hidden: true, 'aria-hidden': 'true' }, [1, 2, 3, 1, 2, 3, 2].map((n) => el('img', { src: petal.ART[`petal-${n}`], alt: '' })))); // no photos: a few petals lead down to the globe
  room = buildRoom(data, petal);
  return { opened() {
    scrollTo(0, 0); letter.begin(); setTimeout(() => room.prepare(), window.__petalManual ? 0 : 900);
    if (__PREVIEW__) { const at = sessionStorage.petalAt; delete sessionStorage.petalAt; if (at > 0) { unlock(); setTimeout(() => scrollTo({ top: at, behavior: 'instant' }), 60); } } // an edit keeps your place
  } };
}
