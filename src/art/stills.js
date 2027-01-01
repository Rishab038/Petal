// Draws the still pictures (for phones without 3D) and the sample photos.
import { Globe } from '../globe/scene.js';

const still = (g) => { for (let t = 0; t < 0.2; t += 1 / 30) g.step(1 / 30); };
window.stills = async (look, photos) => {
  const canvas = document.createElement('canvas'), W = 780, H = 864, LOW = 48, g = new Globe(canvas, { look, words: ['', ''], font: 'serif' }), out = {};
  await g.build(); g.resize(W, H + LOW, 1); g.frame({ x: 0, y: 0, w: W, h: H });
  const take = () => { g.render(); return canvas.toDataURL('image/png'); };
  for (let n = 1; n <= 5; n++) { g.seat(n); still(g); out[n] = take(); }
  g.nightfall(true); g.turnPlate(true); g.heart(); for (let t = 0; t < 5; t += 1 / 30) g.step(1 / 30); out[6] = take();
  if (!photos) return { stills: out };

  const s = new Globe(document.createElement('canvas'), { look, words: ['', ''], font: 'serif' }); await s.build();
  for (const o of s.globe.children) if (o.renderOrder === 0 && o.isGroup && o.children.some((c) => [-5, 10, 30].includes(c.renderOrder))) o.visible = false;
  const shots = [
    { w: 960, h: 1200, stage: 4, at: [2.2, 0.3, 8.5], to: [0.55, -0.2, 0], fov: 17, sky: ['#F9D9CF', '#F3B9C0'] },
    { w: 1200, h: 900, stage: 2, at: [-1.5, 0.5, 9], to: [0.3, -0.1, 0], fov: 19, sky: ['#DCE9EE', '#F7DFD6'] },
    { w: 960, h: 1200, stage: 1, at: [-2.2, -0.9, 6.5], to: [-0.5, 0.95, 0], fov: 21, sky: ['#BFD9EA', '#F3E4DE'], whirl: 1.9 },
    { w: 1200, h: 900, stage: 5, at: [0.9, -0.2, 6.2], to: [0.62, -0.18, 0], fov: 15, sky: ['#F4BAC5', '#F7DDCE'] },
    { w: 960, h: 1200, stage: 5, at: [2.6, 0.2, 9], to: [0.75, 0.25, 0], fov: 19, sky: ['#4A2150', '#C65C74'], dusk: true },
  ], pics = [];
  for (const p of shots) {
    s.resize(p.w, p.h, 1); s.seat(p.stage); if (p.dusk) s.nightfall(true); if (p.whirl) { s.petals.throwUp(0.8); for (let t = 0; t < p.whirl; t += 1 / 30) s.step(1 / 30); } still(s);
    const c = s.camera; c.clearViewOffset(); c.near = 0.5; c.fov = p.fov; c.aspect = p.w / p.h; c.position.set(...p.at); c.lookAt(...p.to); c.updateProjectionMatrix(); s.post.render(s.scene, c);
    const flat = document.createElement('canvas'), x = flat.getContext('2d'); flat.width = p.w; flat.height = p.h; const b = x.createLinearGradient(0, 0, 0, p.h); b.addColorStop(0, p.sky[0]); b.addColorStop(1, p.sky[1]); x.fillStyle = b; x.fillRect(0, 0, p.w, p.h); x.drawImage(s.canvas, 0, 0, p.w, p.h); pics.push(flat.toDataURL('image/png'));
  }
  return { stills: out, pics };
};
