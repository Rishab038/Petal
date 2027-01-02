// Everything after the envelope. Started by the gate once it is unlocked.
import { buildDays } from './days.js';
import { buildLetter } from './letter.js';
import { buildRoom } from './room.js';

export function start(data, petal) {
  const answer = petal.memory.read().answer, smooth = petal.calm ? 'auto' : 'smooth';
  let open = false, days, room;
  const unlock = () => { if (open) return; open = true; days.show(); room.reveal(); if (answer === 'yes') room.resume(); };
  const letter = buildLetter(data, petal, {
    onEnd(go) { unlock(); if (go) days.page.scrollIntoView({ behavior: smooth, block: 'start' }); },
    onTicket: answer === 'yes' ? () => { unlock(); requestAnimationFrame(() => room.toTicket()); } : null,
  });
  days = buildDays(data, petal); room = buildRoom(data, petal);
  return { opened() {
    scrollTo(0, 0); letter.begin(); setTimeout(() => room.prepare(), window.__petalManual ? 0 : 900);
    if (__PREVIEW__) { const at = sessionStorage.petalAt; delete sessionStorage.petalAt; if (at > 0) { unlock(); setTimeout(() => scrollTo({ top: at, behavior: 'instant' }), 60); } } // an edit keeps your place
  } };
}
