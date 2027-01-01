// Music. iPhones only allow sound that starts inside a tap, so the player is
// made in her first tap, even if the song itself is still on its way.
let player, want = false, held = false, song = null;
const pill = () => document.querySelector('#sound');

function silence() { // a tenth of a second of nothing, to unlock the player
  const n = 800, b = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
const show = () => { const b = pill(), on = want && !held; b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Pause the music' : 'Play the music'); };
const play = () => player?.play()?.catch(() => { /* she can press the pill */ });

export function prepare(arrived) { // turn the embedded text into a file as soon as it is here
  arrived.then(() => { if (song) return; const s = atob(document.querySelector('#music').textContent.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); song = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' })); });
}

export function begin(G, arrived) {
  if (player) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
  player = new Audio(); player.loop = true; player.setAttribute('playsinline', ''); want = true;
  player.src = song || silence(); play(); show();
  if (!song) { prepare(arrived); arrived.then(() => { player.src = song; if (want && !held && !document.hidden) play(); }); }
}

export const audio = {
  /** After a refresh: wait for the next tap anywhere. */
  arm(G, arrived) {
    prepare(arrived); show();
    const go = (e) => { if (player) return; begin(G, arrived); if (e.target.closest?.('#sound')) e.stopPropagation(); };
    document.addEventListener('click', go, { capture: true, once: true });
  },
  hold() { held = true; player?.pause(); show(); },
  release() { held = false; if (want) play(); show(); },
  get playing() { return want && !held; },
};
document.querySelector('#sound').addEventListener('click', () => { if (!player) return; if (held) { document.dispatchEvent(new Event('petal:stopclip')); } want = !want; want ? play() : player.pause(); show(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { player?.pause(); document.dispatchEvent(new Event('petal:stopclip')); } else if (want && !held) play(); });
