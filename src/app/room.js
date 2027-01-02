// The room the globe stands in: shaking, captions, the question, the ending.
import { Globe } from '../globe/scene.js';
import { confetti } from './confetti.js';
import { el, later, tick } from './dom.js';
import { shakeSense } from './shaken.js';
import { buildTicket } from './ticket.js';

const MANUAL = () => window.__petalManual;
const can3D = () => { if (new URLSearchParams(location.search).has('still')) return false; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } };

export function buildRoom(data, petal) {
  const { ART, calm, memory, ping, wait } = petal, c = data.copy;
  const canvas = el('canvas', { 'aria-hidden': 'true' }), show = el('div.show', canvas), tell = el('p.tell.out', { role: 'status', 'aria-live': 'polite' }), how = el('p.how', { role: 'status', hidden: true });
  const help = el('button.leaf.soft.nudge', { type: 'button', onclick: () => shake() }, c.shake), motion = el('button.leaf.soft.byhand', { type: 'button', hidden: true, onclick: askMotion }, c.motion), caption = el('div.caption', tell, how, el('div.row', motion, help));
  const page = el('section', { id: 'globe', hidden: true, tabindex: '0', role: 'group', 'aria-label': c.globeLabel }, el('div.sunlight', { 'aria-hidden': 'true' }), show, caption);
  document.querySelector('#page').append(page);

  let globe = null, stills = null, stage = 1, phase = 'shake', seen = false, started = false, cooling = false, W = 0, H = 0, ratio = 1, stopIdle = () => {}, choice, after;

  /* ---- where the globe sits for each moment */
  const wide = () => innerWidth >= 900;
  function place(seconds = 0) {
    if (!W) return; const safe = 56; let v;
    if (phase === 'ask') { // close in on the two of them; the foot always ends just above the words
      const shelf = choice.querySelector('.shelf'), grown = shelf ? (shelf.classList.contains('in') ? 50 : 0) - shelf.offsetHeight : 0, foot = H - choice.offsetHeight - grown + parseFloat(getComputedStyle(choice).paddingTop) - 15;
      const unit = Math.min((W * 1.34) / 6.5, (foot + H * 0.09) / 7.2); v = { x: (W - 6.5 * unit) / 2, y: foot - 7.2 * unit, w: 6.5 * unit, h: 7.2 * unit, tx: wide() ? 0.2 : 0.55 }; }
    else if (phase === 'yes' || phase === 'ticket') {
      if (wide()) v = { x: W * 0.02, y: 24, w: W * 0.5, h: H - 48 };
      else { const top = after.querySelector('.good').getBoundingClientRect().bottom - page.getBoundingClientRect().top + 8; const h = phase === 'ticket' ? gapHeight() : H - top - 14; v = { x: 6, y: top, w: W - 12, h }; }
    } else { const b = caption.offsetHeight + (wide() ? 62 : 26), t = wide() ? 24 : Math.min(safe, H * 0.08); v = { x: 8, y: t, w: W - 16, h: H - t - b }; }
    globe?.frame(v, seconds); if (stills) { const k = Math.min(v.w / 6.5, v.h / 7.2), w = 6.5 * k; stills.style.cssText = `left:${v.x + (v.w - w) / 2}px;top:${v.y + v.h / 2 - 3.6 * k}px;width:${w}px;height:${7.6 * k}px;font-size:${Math.min(0.2 * k, 3 * k / (data.her.length + data.him.length + 5))}px;transition:all ${seconds}s ease`; }
  }
  const gapHeight = () => Math.round(Math.min(innerWidth * 1.08, Math.max(270, innerHeight * 0.5)));
  function resize() { const w = show.clientWidth, h = show.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; page.style.setProperty('--globe-h', `${gapHeight()}px`); globe?.resize(W, H, ratio); place(); if (!running && show.classList.contains('ready')) paint(); }
  /** The first 3D picture takes a moment, so it waits until nothing else is moving, or until she gets here. */
  function first() { if (!globe || page.hidden || show.classList.contains('ready')) return; resize(); globe.step(0.03); show.classList.add('ready'); paint(); }

  /* ---- 3D, or still pictures where there is none */
  let running = false, last = 0, slow = 0, odd = false, broken = false;
  let proved = false;
  const paint = () => {
    if (!globe) return; globe.render(); if (proved || !W) return; proved = true;
    // some phones start 3D and then draw nothing: look at the first picture, and use the stills if it is empty
    const probe = document.createElement('canvas'), x = probe.getContext('2d', { willReadFrequently: true }); probe.width = probe.height = 24; x.drawImage(canvas, 0, 0, 24, 24);
    const px = x.getImageData(0, 0, 24, 24).data; let full = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 40 && px[i] + px[i + 1] + px[i + 2] > 30) full++;
    if (full < 24) useStills();
  };
  function loop(now) {
    if (!running) return; requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; if (document.hidden) return;
    carry = Math.min(carry + dt, 0.3); if (!globe.busy && phase !== 'yes' && (odd = !odd)) return; // at rest, every second frame is plenty
    while (carry > 0.001) { const s = Math.min(carry, 0.04); globe.step(s); carry -= s; } paint(); // small steps, so a slow phone still keeps time
    slow = dt > 0.027 ? slow + 1 : Math.max(0, slow - 0.5); if (globe && slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - 0.3); slow = 0; globe.resize(W, H, ratio); }
  }
  let carry = 0;
  const run = () => { if (!globe || running || MANUAL()) return; running = true; last = performance.now(); requestAnimationFrame(loop); }, rest = () => { running = false; };
  function useStills() {
    if (stills) return; broken = true; rest(); try { globe?.dispose(); } catch { /* already gone */ } globe = null; canvas.remove();
    stills = el('div.stills', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5, 6].map((n) => el('img', { src: data.files[`still-${n}`], alt: '' })), el('div.mist'), el('span.plate')); show.append(stills); show.classList.add('ready'); still(); place();
  }
  function still() { const dusk = page.classList.contains('dusk'); [...stills.querySelectorAll('img')].forEach((n, i) => n.classList.toggle('on', i === (dusk ? 5 : stage - 1))); stills.querySelector('.plate').textContent = dusk ? `${data.her} and ${data.him}` : c.plate; }

  async function prepare() { // runs while she reads the letter
    if (!can3D()) return useStills();
    try {
      await Promise.all(['600 40px Laila'].map((f) => document.fonts.load(f, `${data.her}${data.him}`)));
      const g = new Globe(canvas, { look: data.look, words: [c.plate, `${data.her} and ${data.him}`], font: 'Laila, "Noto Serif Devanagari", serif', reduced: calm });
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); useStills(); });
      await g.build(() => (MANUAL() ? Promise.resolve() : new Promise((ok) => setTimeout(ok, 24)))); if (broken) return;
      globe = g; g.onstage = (n) => { stage = n; }; ratio = Math.min(2, devicePixelRatio || 1); W = 0;
      if (phase === 'ticket') settled(); else if (seen) { first(); run(); } else if (!page.hidden) later(3, first);
    } catch (e) { console.warn(e); useStills(); }
  }
  /* ---- shaking */
  /** One line under the caption that says how. It goes away with the next shake. */
  const say = (line) => { how.textContent = line || ''; how.hidden = !line; caption.classList.toggle('first', stage === 1 && !!line); };
  const ways = () => (!touch ? c.how.mouse : felt ? c.how.both : c.how.swipe);
  /** The globe rocks by itself, to show that it can. */
  const rock = () => { if (calm || down || cooling) return; globe?.drag(0.5); later(0.17, () => globe?.drag(-0.42)); later(0.36, () => { if (!down) globe?.drag(0); }); };
  /** The figures change places behind the cloud. */
  function move(n, power) {
    if (globe) return globe.swap(n, power); if (!stills) return;
    stills.classList.add('shaking'); later(0.5, () => { stage = n; still(); }); later(0.9, () => stills.classList.remove('shaking'));
  }
  const captions = () => { shown = performance.now(); tell.textContent = c.captions[stage - 1] || ''; tell.classList.remove('out'); };
  function idle() { stopIdle(); help.classList.remove('in'); if (phase === 'shake') stopIdle = later(9, () => { if (phase === 'shake' && seen) { help.classList.add('in'); rock(); } }); }
  function shake(power = 1) {
    if (!started || cooling || phase !== 'shake' || (!globe && !stills)) { if (globe && (phase === 'ask' || phase === 'ticket')) globe.shake(power * 0.8); return; }
    if (globe && !globe.shake(power)) return;
    cooling = true; stopIdle(); help.classList.remove('in'); tell.classList.add('out'); later(0.4, () => say('')); navigator.vibrate?.(28);
    if (stills) move(Math.min(5, stage + 1));
    later(calm ? 1.1 : 2, function settle() { if (globe?.next) later(0.2, settle); else if (stage < 5) { captions(); cooling = false; idle(); } else { tell.textContent = ''; later(calm ? 0.1 : 0.9, ask); } });
  }
  let down = null, shown = 0;
  show.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, last: e.clientX, travel: 0, all: 0 }; });
  show.addEventListener('pointermove', (e) => {
    if (!down) return; const dx = e.clientX - down.x; if (Math.abs(dx) > 6 && !down.held) { down.held = true; try { show.setPointerCapture(e.pointerId); } catch { /* fine */ } }
    const d = Math.abs(e.clientX - down.last); down.travel += d; down.all += d; down.last = e.clientX; globe?.drag(dx / (W * 0.42)); idle();
    if (down.travel > Math.min(150, W * 0.3)) { down.travel = 0; shake(1); }
  });
  const up = () => { if (!down) return; const { travel, all } = down; down = null; globe?.drag(0); if (travel > 34) shake(0.85); else if (all < 9) { rock(); if (started && !cooling && phase === 'shake') help.classList.add('in'); } }; show.addEventListener('pointerup', up); show.addEventListener('pointercancel', () => { down = null; globe?.drag(0); });
  document.addEventListener('keydown', (e) => {
    if (!seen || phase !== 'shake' || e.altKey || e.ctrlKey || e.metaKey || (e.key === ' ' && e.target.closest?.('button, a, input') && !e.target.closest('#letter'))) return;
    if (e.key === ' ' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); globe?.drag(e.key === 'ArrowLeft' ? -0.5 : 0.5); later(0.12, () => globe?.drag(0)); shake(1); }
  });

  /* the real phone: iPhones ask first */
  let felt = false; const sense = shakeSense();
  const M = window.DeviceMotionEvent, asks = typeof M?.requestPermission === 'function', touch = matchMedia('(pointer: coarse)').matches;
  function feel(e) {
    const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
    if (!felt) { felt = motion.hidden = true; if (how.textContent === c.how.swipe) say(ways()); }
    const t = performance.now(), shaken = sense(a, t); if (!seen || !started || phase === 'yes') return;
    if (!down && !calm && globe) { const x = sense.hand[0]; globe.drag(Math.abs(x) > 2.5 ? x / 20 : 0); } // it rocks along in her hand
    if (shaken && !cooling && t - shown > 1100) shake(1.1); // long enough to read the line
  }
  async function askMotion() {
    let ok = false; try { ok = await M.requestPermission() === 'granted'; } catch { /* the same as a no */ }
    motion.hidden = true; if (phase !== 'shake') return; say(ok ? c.how.now : c.how.off);
    if (ok) later(2, () => { if (!felt && phase === 'shake' && !how.hidden) say(c.how.off); });
  }
  if (M && touch) addEventListener('devicemotion', feel); // stays silent on iPhones until she has said yes

  /* ---- the question: every No moves the two of them, and the last one is a yes */
  function ask() {
    phase = 'ask'; stopIdle(); caption.hidden = true; let noes = 0, busy = false, hide = () => {};
    const toast = el('div.toast'), shelf = el('div.shelf', { role: 'status' }, toast), nod = (on) => { toast.classList.toggle('in', on); shelf.classList.toggle('in', on); place(0.5); }, quip = (t) => { toast.textContent = t; nod(true); hide = later(3.4, () => nod(false)); };
    const yes = el('button.leaf.yes', { type: 'button', onclick: sayYes }, c.yes), no = el('button.leaf.soft.no', { type: 'button', onclick: () => {
      if (busy || phase !== 'ask') return; if (noes === 4) return sayYes(); noes++; hide();
      if (noes === 1) { no.classList.add('shy'); quip(c.toast); move(3); } // he slides to the far end
      else if (noes === 2) { nod(false); no.className = 'leaf soft no ask'; no.textContent = c.sure; pair.classList.add('long'); place(0.5); move(2); } // he gets up
      else if (noes === 3) { no.className = 'leaf soft no loose'; no.textContent = c.no; pair.className = 'pair slack'; quip(c.loose); move(4); } // the button hangs by one pin, he comes back
      else { busy = true; no.classList.add('fall'); nod(false); move(5); later(calm ? 0 : 0.5, () => { busy = false; no.className = 'leaf yes grown'; no.textContent = c.fine; pair.className = 'pair long'; place(0.5); }); }
    } }, c.no), pair = el('div.pair', yes, no);
    choice = el('div.choice', el('h2', data.question), shelf, pair); page.append(choice); place(calm ? 0 : 2); later(0.05, () => choice.classList.add('in'));
  }
  let sent = null;
  function sayYes() { if (phase !== 'ask') return; memory.write({ answer: 'yes' }); sent = ping('yes', c.pings.yes); finale(false); }

  /* ---- after yes */
  function finale(now) {
    phase = now ? 'ticket' : 'yes'; if (!now && globe && (globe.next || globe.stage) !== 5) globe.swap(5); stage = 5; started = true; stopIdle(); caption.hidden = true; const news = el('p'), good = el('div.good', { role: 'status', tabindex: '-1' }, el('h2', c.good), news), ticket = buildTicket(data, petal);
    choice?.classList.remove('in'); const old = choice; later(now ? 0 : 0.9, () => old?.remove());
    after?.remove(); after = el('div.after', good, el('div.gap', { 'aria-hidden': 'true' }), ticket); page.append(after); page.classList.add('dusk'); page.style.setProperty('--globe-h', `${gapHeight()}px`);
    const line = (ok) => { news.textContent = ok ? c.knows : c.tell; };
    if (now) {
      news.textContent = memory.read().told ? c.knows : c.tell; good.classList.add('in'); ticket.classList.add('in'); document.querySelector('#page').style.overflowAnchor = 'none';
      settled(); return;
    }
    line(false); news.style.visibility = 'hidden'; Promise.race([sent, wait(7000).then(() => false)]).then((ok) => { line(ok); memory.write({ told: ok }); news.style.visibility = ''; place(0.6); });
    if (!wide()) ticket.style.display = 'none';
    page.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    place(calm ? 0 : 1.9); if (stills) still(); globe?.nightfall();
    if (!calm) later(0.25, () => confetti(ART));
    later(0.9, () => { good.classList.add('in'); good.focus({ preventScroll: true }); });
    later(1.6, () => globe?.turnPlate());
    later(1.9, () => globe?.heart());
    later(globe ? 11.4 : 2.6, () => { phase = 'ticket'; ticket.style.display = ''; place(1.7); later(0.35, () => ticket.classList.add('in')); });
  }

  function settled() { if (globe) { globe.next = null; globe.seat(5); globe.nightfall(true); globe.turnPlate(true); W = 0; resize(); globe.step(0.03); paint(); show.classList.add('ready'); if (seen) run(); } else if (stills) { still(); place(); } }

  const eye = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting && e.intersectionRatio > 0.02; if (!seen) { rest(); stopIdle(); return; }
    resize(); first(); run(); if (!started && e.intersectionRatio > 0.45) { started = true; if (phase === 'shake') { captions(); say(ways()); motion.hidden = !asks || felt || !touch; idle(); later(0.9, rock); } } else if (started) idle();
  }, { threshold: [0, 0.03, 0.46, 0.8] });
  new ResizeObserver(() => resize()).observe(show); new ResizeObserver(() => { if (phase === 'shake') place(started ? 0.5 : 0); }).observe(caption);
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  if (__PREVIEW__ || MANUAL()) window.petalStep = (seconds) => { for (let t = 0; t < seconds - 1e-6; t += 1 / 30) { globe?.step(1 / 30); tick(1 / 30); } paint(); return { phase, stage, seen, cooling, three: !!globe }; };

  return {
    page, prepare,
    reveal() { if (!page.hidden) return; page.hidden = false; resize(); if (stills) place(); later(3, first); eye.observe(page); },
    first,
    /** She has said yes before: show how it ended. */
    resume() { finale(true); },
    toTicket() { const t = after?.querySelector('.rise'); (t || page).scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: wide() ? 'center' : 'start' }); },
  };
}
