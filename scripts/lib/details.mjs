// Reads details.json, finds what is missing, and fills the preview with
// stand-ins. Every problem names the field it is about.
import { constants, copyFile, mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { normal } from '../../src/gate/normal.js';

export class Trouble extends Error { constructor(list) { super(list.join('\n')); this.list = list; } }
const todo = (v) => typeof v === 'string' && /^\s*todo\b/i.test(v), blank = (v) => typeof v !== 'string' || !v.trim();
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const realDate = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return false; const d = new Date(+m[1], m[2] - 1, +m[3]); return d.getMonth() === m[2] - 1 && d.getDate() === +m[3]; };
const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); }, nextSaturday = () => { const d = new Date(); d.setDate(d.getDate() + (6 - d.getDay() + 7) % 7 + 7); return iso(d); };

const PICTURES = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.avif', '.tif', '.tiff'], SOUNDS = ['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.wav', '.flac', '.mp4', '.mov'];
/** Finds the file even if the phone wrote IMG.JPG, 1.jpeg or 1.heic. */
async function locate(dir, name, kinds) {
  if (blank(name)) return null; const files = await readdir(dir).catch(() => []), low = name.toLowerCase(), stem = path.parse(low).name;
  const hit = files.find((f) => f === name) || files.find((f) => f.toLowerCase() === low) || files.find((f) => path.parse(f.toLowerCase()).name === stem && kinds.includes(path.extname(f).toLowerCase()));
  return hit ? path.join(dir, hit) : null;
}

/** details.json stays out of git, so a fresh copy of the project starts from the blank one. */
export async function ownDetails(root) {
  const file = path.join(root, 'details.json'); await mkdir(path.join(root, 'media'), { recursive: true });
  await copyFile(path.join(root, 'details.example.json'), file, constants.COPYFILE_EXCL).then(() => console.log('\n  Made a blank details.json for you to fill in.'), (e) => { if (e.code !== 'EEXIST') throw e; });
  return file;
}

export async function readDetails(file) {
  const text = await readFile(file, 'utf8').catch(() => { throw new Trouble([`${path.basename(file)} isn’t there.`]); });
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) {
    const at = /position (\d+)/.exec(e.message), line = at ? text.slice(0, +at[1]).split('\n').length : null;
    throw new Trouble([`details.json isn’t valid JSON${line ? ` around line ${line}` : ''}. Usually it’s a missing comma or quote.`]);
  }
}

/**
 * @returns {{ data, problems: string[], samples: string[] }} `problems` stop a
 * build; `samples` are the fields the preview filled in.
 */
export async function check(raw, media, sampleDir) {
  const problems = [], samples = [], d = structuredClone(raw), need = (field, why) => problems.push(`${field} ${why}`), now = iso(new Date());
  const text = (obj, key, field, stand, optional = false) => {
    if (todo(obj[key])) { need(field, 'is still TODO.'); obj[key] = stand; samples.push(field); } else if (blank(obj[key])) { if (optional) { obj[key] = ''; return; } need(field, 'is empty.'); obj[key] = stand; samples.push(field); } else obj[key] = obj[key].trim();
  };
  d.lock ||= {}; d.ticket ||= {}; d.look ||= {}; d.days = Array.isArray(d.days) ? d.days : []; d.letter = Array.isArray(d.letter) ? d.letter : [];
  text(d, 'her', 'her', 'Meera'); text(d, 'him', 'him', 'Rishab');
  text(d.lock, 'question', 'lock.question', 'What’s the exact café we went to first?'); text(d.lock, 'hint', 'lock.hint', '', true);
  d.lock.any = typeof d.lock.answers === 'string' && d.lock.answers.trim().toLowerCase() === 'any'; // a question without one right answer
  const answers = d.lock.any ? [] : Array.isArray(d.lock.answers) ? d.lock.answers : [d.lock.answers];
  d.lock.answers = answers.filter((a, i) => { if (todo(a) || blank(a)) { need(`lock.answers[${i}]`, todo(a) ? 'is still TODO.' : 'is empty.'); return false; } if (!normal(a)) { need(`lock.answers[${i}]`, 'has no letters or numbers in it.'); return false; } return true; });
  if (!answers.length && !d.lock.any) need('lock.answers', 'needs at least one answer.'); if (!d.lock.answers.length && !d.lock.any) { d.lock.answers = ['The Paper Crane Café']; samples.push('lock.answers'); }
  if (!d.letter.length) { need('letter', 'needs at least one paragraph.'); d.letter = ['Your letter goes here.']; samples.push('letter.0'); } d.letter.forEach((_, i) => text(d.letter, i, `letter[${i}]`, 'This card is waiting for your words.'));
  text(d, 'question', 'question', 'Will you be my girlfriend?');

  const captions = ['The first evening neither of us checked the time', 'You laughed at the lamp post. I still don’t know why', 'We missed the last bus and walked instead', 'Rain, one umbrella, no complaints', 'You fell asleep before the good part'], gone = [141, 96, 38, 24, 9];
  if (d.days.length && (d.days.length < 3 || d.days.length > 5)) { need('days', `has ${d.days.length} photo${d.days.length > 1 ? 's' : ''}. It needs 3 to 5, or none: "days": [].`); while (d.days.length < 3) d.days.push({ photo: 'TODO', date: 'TODO', caption: 'TODO', line: '' }); d.days = d.days.slice(0, 5); }
  for (const [i, day] of d.days.entries()) {
    const f = `days[${i}]`; text(day, 'caption', `${f}.caption`, captions[i]); text(day, 'line', `${f}.line`, '', true);
    if (todo(day.date) || blank(day.date)) { need(`${f}.date`, 'is still TODO.'); day.date = ago(gone[i]); samples.push(`${f}.date`); } else if (!realDate(day.date)) { need(`${f}.date`, `is “${day.date}”. Write it as year-month-day, like 2026-03-14.`); day.date = ago(gone[i]); samples.push(`${f}.date`); } else if (day.date > now) need(`${f}.date`, `(${day.date}) is in the future.`);
    day.path = todo(day.photo) ? null : await locate(media, day.photo, PICTURES); if (!day.path) { need(`${f}.photo`, todo(day.photo) ? 'is still TODO.' : `points to media/${day.photo || '?'}, which isn’t there.`); day.path = path.join(sampleDir, `${i + 1}.webp`); samples.push(`${f}.photo`); }
    if (day.clip && !blank(day.clip.file)) {
      const c = day.clip; c.path = todo(c.file) ? null : await locate(media, c.file, SOUNDS); c.from = Math.max(0, Number(c.from) || 0);
      const s = Number(c.seconds) || 12; if (s > 15) console.warn(`  ${f}.clip.seconds is ${s}; clips are kept to 15 seconds.`); c.seconds = Math.min(15, Math.max(1, s));
      if (!c.path) { need(`${f}.clip.file`, `points to media/${c.file}, which isn’t there. Add it, or delete the clip.`); c.path = path.join(sampleDir, 'clip.mp3'); c.from = 0; samples.push(`${f}.clip`); }
    } else delete day.clip;
  }
  const order = d.days.map((x, i) => [x, i]).sort((a, b) => a[0].date.localeCompare(b[0].date) || a[1] - b[1]); d.days = order.map(([x]) => x);
  const moved = samples.map((s) => s.replace(/^days\[(\d)\]/, (_, i) => `days.${order.findIndex(([, k]) => k === +i)}`).replace(/^letter\[(\d)\]/, 'letter.$1'));

  const t = d.ticket; text(t, 'what', 'ticket.what', 'Dinner, just us'); text(t, 'place', 'ticket.place', 'The Lantern House, 12 Garden Lane'); text(t, 'note', 'ticket.note', '', true);
  const sampleHere = (k, v, why) => { need(`ticket.${k}`, why); t[k] = v; moved.push(`ticket.${k}`); };
  if (todo(t.date) || blank(t.date)) sampleHere('date', nextSaturday(), 'is still TODO.'); else if (!realDate(t.date)) sampleHere('date', nextSaturday(), `is “${t.date}”. Write it as year-month-day, like 2027-01-09.`); else if (t.date < now) need('ticket.date', `(${t.date}) has already passed.`);
  if (todo(t.time) || blank(t.time)) sampleHere('time', '19:30', 'is still TODO.'); else if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(t.time)) sampleHere('time', '19:30', `is “${t.time}”. Write it like 19:30.`);
  for (const k of ['what', 'place']) if (samples.includes(`ticket.${k}`)) moved.push(`ticket.${k}`);

  d.ping = String(d.ping || '').trim(); if (todo(d.ping)) { need('ping', 'is still TODO. Paste your webhook link, or leave it empty.'); d.ping = ''; }
  if (d.ping) { let u; try { u = new URL(d.ping); } catch { /* below */ } if (!u || !(u.protocol === 'https:' || u.hostname === 'localhost')) need('ping', 'isn’t a full https:// link.'); else if (/(^|\.)ntfy\.sh$/.test(u.hostname)) need('ping', 'uses ntfy.sh, which refuses messages from web pages. Use Zapier or Discord, see the README.'); }
  const wa = String(d.whatsapp || '').trim(); if (todo(wa)) { need('whatsapp', 'is still TODO. Add your number, or leave it empty.'); d.whatsapp = ''; } else { d.whatsapp = wa.replace(/[^\d]/g, '').replace(/^00/, ''); if (wa && (d.whatsapp.length < 8 || d.whatsapp.length > 15 || /^0/.test(wa))) need('whatsapp', `is “${wa}”. Use the full number with country code, like +91 98765 43210.`); }
  const hex = /^#[0-9a-f]{6}$/i, L = d.look, base = { her: { skin: '#B8794E', clothes: '#DF8C05', hair: 'braid', glasses: false }, him: { skin: '#B8794E', clothes: '#167A86', hair: 'short', beard: false, glasses: false } }, hair = { her: ['braid', 'open', 'short'], him: ['short', 'curly'] };
  for (const who of ['her', 'him']) { L[who] = { ...base[who], ...L[who] }; for (const k of ['skin', 'clothes']) if (!hex.test(L[who][k])) { need(`look.${who}.${k}`, `is “${L[who][k]}”. Use a colour like ${base[who][k]}.`); L[who][k] = base[who][k]; } if (!hair[who].includes(L[who].hair)) { need(`look.${who}.hair`, `is “${L[who].hair}”. Choose ${hair[who].join(', ')}.`); L[who].hair = base[who].hair; } }
  return { data: d, problems, samples: [...new Set([...samples, ...moved])] };
}
