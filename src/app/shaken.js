// Tells a real shake of the phone from walking, tilting and a knock.
// Give it every motion reading: acceleration with gravity in m/s², time in ms.
// A slow average stands for gravity; what is left is the hand. Three strong
// changes of direction within about a second are a shake, however often the
// phone reports.
export function shakeSense({ strong = 8, within = 1100, turns = 3 } = {}) {
  let rest = null, last = 0, way = null, at = []; const hand = [0, 0, 0];
  const sense = (a, t) => {
    const now = [a.x, a.y, a.z]; if (!rest || t - last > 1000) { rest = now; last = t; way = null; at = []; hand.fill(0); return false; }
    const k = 1 - Math.exp((last - t) / 450); last = t;
    for (let i = 0; i < 3; i++) { rest[i] += (now[i] - rest[i]) * k; hand[i] = now[i] - rest[i]; }
    while (at.length && t - at[0] > within) at.shift(); if (!at.length) way = null;
    if (Math.hypot(...hand) < strong) return false;
    const turned = !way || way[0] * hand[0] + way[1] * hand[1] + way[2] * hand[2] < 0;
    if (!turned || (at.length && t - at.at(-1) < 50)) return false; // the same push, or the rattle after a knock
    way = [...hand]; at.push(t); if (at.length < turns) return false;
    at = []; way = null; return true;
  };
  sense.hand = hand; return sense;
}
