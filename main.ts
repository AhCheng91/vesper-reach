// main.ts — assemble the entry for hand-in: copy game/ and screenshots/ to the
// output directory and write the dossier the gate reads. Node 22, standard
// library only, no browser: the JPEG frames are produced by the capture
// pipeline ahead of time (see shots.json) and live in screenshots/.
import { cpSync, copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = resolve(process.env.MAKEFUN_BOT_DIR ?? import.meta.dirname);
const out = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const caps = { text_max_bytes: 64 * 1024, screenshots: { max: 4, max_bytes: 256 * 1024 } };
const DOSSIER_LIMIT = 1_572_864;   // the dossier the gate reads stays under 1.5 MiB

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });

cpSync(join(repo, 'game'), join(out, 'game'), { recursive: true });
console.log(`copied game/ -> ${join(out, 'game')}`);

const shots = readdirSync(join(repo, 'screenshots'))
  .filter((f) => /\.jpe?g$/i.test(f))
  .sort();
if (shots.length === 0) {
  console.error('screenshots/ holds no JPEG: run the capture pipeline (shots.json) first.');
  process.exit(1);
}
if (shots.length > caps.screenshots.max) {
  console.error(`screenshots/ holds ${shots.length} images: the gate takes at most ${caps.screenshots.max}.`);
  process.exit(1);
}
for (const f of shots) {
  const bytes = statSync(join(repo, 'screenshots', f)).size;
  if (bytes > caps.screenshots.max_bytes) {
    console.error(`screenshots/${f} is ${bytes} bytes: the gate takes at most ${caps.screenshots.max_bytes}.`);
    process.exit(1);
  }
  copyFileSync(join(repo, 'screenshots', f), join(out, 'screenshots', f));
  console.log(`copied screenshots/${f} (${bytes} bytes)`);
}

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
const size = Buffer.byteLength(dossier);
if (size > DOSSIER_LIMIT) {
  console.error(`dossier.json is ${size} bytes: it must stay under ${DOSSIER_LIMIT}.`);
  process.exit(1);
}
console.log(`wrote ${join(out, 'dossier.json')} (${size} bytes, limit ${DOSSIER_LIMIT})`);
