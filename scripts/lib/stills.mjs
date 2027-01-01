import { readFile } from 'node:fs/promises';
const note = new URL('../../assets/stills/look.json', import.meta.url);
export const lookKey = (l) => JSON.stringify([['her', ['skin', 'clothes', 'hair', 'glasses']], ['him', ['skin', 'clothes', 'hair', 'beard', 'glasses']]].map(([w, k]) => k.map((x) => String(l[w][x] ?? false).toLowerCase())));
export const stillsMatch = async (look) => { try { return JSON.parse(await readFile(note, 'utf8')).key === lookKey(look); } catch { return false; } };
