// One continuous move of about four seconds: the seal cracks, the flap lifts,
// the sheet slides out and grows until it is the letter page. The sheet is the
// real page from the start, only small, so nothing has to be swapped.
const clamp = (x) => Math.min(1, Math.max(0, x)), span = (t, a, b) => clamp((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
const inOut = (k) => k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, out = (k) => 1 - (1 - k) ** 3, inn = (k) => k * k;

export const LENGTH = 4200;

export function plan(front, back, letter) {
  const q = (s, el) => el.querySelector(s), env = q('.env-back', front).getBoundingClientRect(), vw = innerWidth, vh = Math.max(innerHeight, letter.offsetHeight);
  const ew = env.width, eh = env.height, sw = ew * 0.915, s0 = sw / vw, sh = Math.min(eh * 0.9, vh * s0), card = q('.card', letter).getBoundingClientRect();
  const y0 = Math.max(0, Math.min(vh - sh / s0, card.top - 14)), rest = Math.max(sh + 26, Math.min((innerHeight - eh) * 0.66, innerHeight - eh - 20));
  const pocket = q('.pocket', front), lid = q('.lid', front), halves = [...front.querySelectorAll('.half')], seal = q('.seal', front), form = q('#ask', front), rear = q('.env-rear', back), liner = q('.lining', back), shade = q('.sheet-shade', back);
  const base = env.top; form.style.transition = 'none';
  Object.assign(rear.style, { left: `${env.left}px`, top: `${env.top}px`, width: `${ew}px`, height: `${eh}px`, fontSize: `${ew / 34}px`, visibility: 'visible' });
  letter.style.transformOrigin = '0 0'; letter.style.willChange = 'transform, clip-path';
  let raised = false;

  return (k) => {
    const t = k * LENGTH / 1000;
    const down = inOut(span(t, 0.12, 1.25)), drop = inn(span(t, 2.75, 3.9)), dy = (rest - base) * down + drop * innerHeight * 0.34, fade = 1 - span(t, 3.35, 3.9);
    form.style.opacity = 1 - span(t, 0, 0.32); form.style.transform = `translateY(${span(t, 0, 0.4) * 14}px)`;
    for (const el of [pocket, lid, seal]) { el.style.translate = `0 ${dy}px`; el.style.opacity = fade; }
    rear.style.transform = `translateY(${dy}px)`; rear.style.opacity = fade;
    // the seal: a shiver, a crack, two halves falling away
    const shiver = t < 0.2 ? Math.sin(t * 90) * 0.05 * (1 - t / 0.2) : 0, open = out(span(t, 0.16, 0.5)), fall = span(t, 0.42, 1.15);
    halves.forEach((h, i) => { const s = i ? 1 : -1; h.style.transform = `translate(${s * (open * 0.42 + fall * 1.9) + shiver}em, ${fall * fall * 15 + open * 0.1}em) rotate(${s * (open * 5 + fall * 46)}deg)`; h.style.opacity = 1 - span(t, 0.82, 1.12); });
    // the flap, first its outside, then its lining
    const a = inOut(span(t, 0.55, 1.6)) * 180;
    lid.style.visibility = a < 90 ? 'visible' : 'hidden'; lid.style.transform = `perspective(60em) rotateX(${a}deg)`; lid.style.filter = `brightness(${1 - 0.09 * Math.sin(Math.min(a, 90) * Math.PI / 180)}) saturate(${1 + 0.35 * Math.sin(Math.min(a, 90) * Math.PI / 180)})`;
    liner.style.visibility = a < 90 ? 'hidden' : 'visible'; liner.style.transform = `perspective(60em) rotateX(${a - 180}deg)`; liner.style.filter = `brightness(${1 - 0.5 * Math.max(0, Math.cos((a - 90) * Math.PI / 180))})`;
    // the sheet
    const top = base + dy, up = inOut(span(t, 1.35, 2.72)), g = inOut(span(t, 2.5, 4.2)), s = lerp(s0, 1, g);
    const y = lerp(top + eh * 0.07 - up * (sh + eh * 0.07 + 5), 0, g), from = lerp(y0, 0, g), tall = lerp(sh / s0, vh, g), r = lerp(3 / s0, 0, g);
    letter.style.visibility = t > 1.3 ? 'visible' : 'hidden';
    letter.style.transform = `translate(${(vw - vw * s) / 2}px, ${y - from * s}px) scale(${s})`;
    letter.style.clipPath = `inset(${from}px 0 ${Math.max(0, vh - from - tall)}px 0 round ${r}px)`;
    Object.assign(shade.style, { visibility: t > 1.5 && g < 0.98 ? 'visible' : 'hidden', left: `${(vw - vw * s) / 2}px`, top: `${y}px`, width: `${vw * s}px`, height: `${tall * s}px`, opacity: up * (1 - g) });
    const out0 = t > 2.5 && y + tall * s * (1 - g) <= top + 6; if (out0 && !raised) { raised = true; letter.style.zIndex = 9; }
  };
}

export async function playOpening({ calm, frames, back, front, letter }) {
  if (calm) { letter.style.visibility = 'visible'; letter.style.zIndex = 9; letter.style.opacity = 0; await frames(500, (k) => { letter.style.opacity = k; }); } else {
    const draw = plan(front, back, letter);
    if (window.__petalManual) { window.petalOpen = draw; await new Promise((ok) => { window.petalOpened = ok; }); } else await frames(LENGTH, draw);
  }
  letter.removeAttribute('style');
}
