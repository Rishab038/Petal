// Petals and bits of paper over the whole page, for a few seconds.
export function confetti(ART, seconds = 6.5) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, n = Math.min(170, 70 + W / 9);
  cv.className = 'confetti'; cv.width = W * k; cv.height = H * k; x.scale(k, k); document.body.append(cv);
  const pics = ['petal-1', 'petal-2', 'petal-3', 'blossom-1'].map((s) => { const i = new Image(); i.src = ART[s]; return i; }), paper = ['#E8B65C', '#FFF6EA', '#A51C47', '#F4A6BF', '#F7D58A'], r = Math.random;
  const bits = Array.from({ length: n }, (_, i) => ({ pic: i % 5 < 3 ? pics[i % 23 === 0 ? 3 : i % 3] : null, c: paper[i % paper.length], x: r() * W, y: -20 - r() * H * 0.9, s: 9 + r() * 13, v: 95 + r() * 130, w: 0.8 + r() * 1.8, p: r() * 7, a: r() * 7, t: (r() - 0.5) * 5 }));
  let last = performance.now(), age = 0;
  const go = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; age += dt; x.clearRect(0, 0, W, H); let left = false;
    for (const b of bits) {
      b.y += b.v * dt; b.p += b.w * dt; b.a += b.t * dt; if (b.y > H + 30) { if (age < seconds - 3) b.y = -25; else continue; } left = true; if (b.y < -25) continue;
      x.save(); x.translate(b.x + Math.sin(b.p) * 26, b.y); x.rotate(b.a); x.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(b.p * 1.7)));
      if (b.pic) x.drawImage(b.pic, -b.s, -b.s, b.s * 2, b.s * 2); else { x.fillStyle = b.c; x.fillRect(-b.s * 0.3, -b.s * 0.45, b.s * 0.6, b.s * 0.9); } x.restore();
    }
    if (left && age < seconds + 6) requestAnimationFrame(go); else cv.remove();
  };
  requestAnimationFrame(go);
}
