// npm run build: one self-contained dist/index.html, or a clear refusal.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { Trouble, check, ownDetails, readDetails } from './lib/details.mjs';
import { ROOT, makePage } from './lib/page.mjs';
import { stillsMatch } from './lib/stills.mjs';

const { values: v } = parseArgs({ options: { details: { type: 'string' }, media: { type: 'string' }, out: { type: 'string' } } });
const file = v.details ? path.resolve(v.details) : await ownDetails(ROOT), media = path.resolve(v.media || path.join(ROOT, 'media')), out = path.resolve(v.out || path.join(ROOT, 'dist'));
try {
  const { data, problems } = await check(await readDetails(file), media, path.join(ROOT, 'assets/samples'));
  if (problems.length) throw new Trouble(problems);
  const page = await makePage(data, { media });
  await mkdir(out, { recursive: true }); await writeFile(path.join(out, 'index.html'), page.html);
  console.log(`\n  Done: ${path.relative(process.cwd(), path.join(out, 'index.html'))} (${(page.bytes / 1048576).toFixed(1)} MB)\n`);
  console.log(`  Music: ${page.ownMusic ? 'your media/music.mp3' : 'the built-in loop (add media/music.mp3 to use your own)'}`);
  console.log(`  Ping: ${data.ping ? new URL(data.ping).hostname : 'none, so you won’t be told when she opens it or says yes'}`);
  if (data.lock.any) console.log('  Any answer opens the envelope, so anyone who has the link can read the letter.'); else if (!data.lock.hint) console.log('  Hint: none. lock.hint is shown after the second wrong answer.');
  if (!await stillsMatch(data.look)) console.log('  The still pictures (only for phones without 3D) show the default figures. Run “npm run stills” to redraw them with your look.');
  console.log('\n  Put the dist folder online over https, then open your link with ?test at the end to try it.\n');
} catch (e) {
  if (!(e instanceof Trouble)) { console.error(`\n  The build stopped: ${e.message}\n`); if (process.env.DEBUG) console.error(e); process.exit(1); }
  console.error(`\n  Not built yet. ${e.list.length === 1 ? 'One thing needs' : `${e.list.length} things need`} your attention in details.json:\n\n${e.list.map((p) => `    ${p}`).join('\n')}\n\n  See it with stand-ins meanwhile: npm run dev\n`); process.exit(1);
}
