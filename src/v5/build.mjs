// The V5 player and V6 town share the verified score, font and audio pack.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { buildScore } from '../v3.1/score.mjs';
import { withEnglish } from '../v4.1/english.mjs';
import { writeSpectrum } from '../v3.6/spectrum.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const town = args.includes('--town');
const edition = town ? 'V6/V6.0' : 'V5/V5.0';
const audio = path.join(root, 'music/快晴 - Orangestar,初音ミク.mp3');
const packName = 'kaisei-v5-data.json.gz';
const packURL = 'https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/download/v5.0/' + packName;
const digest = '54b1486c2ab10fcd52c60cd37f53b34c452c89ed5ca7c70449148b30245cd396';
const media = [
  'timing.json', 'events.json', 'layout.bin', 'voice.bin', 'spectrum.bin', 'arrangement.bin', 'mix.bin',
  'font.woff2', 'bold.woff2', 'chinese.woff2', 'Shippori-OFL.txt', 'Noto-OFL.txt', 'bells.m4a', 'strings.m4a',
];
const checksum = bytes => createHash('sha256').update(bytes).digest('hex');

function argument(flag) {
  const i = args.indexOf(flag);
  if (i === -1) return;
  if (!args[i + 1] || args[i + 1].startsWith('--')) throw Error('Missing value for ' + flag);
  return path.resolve(args[i + 1]);
}

function run(command, params) {
  execFileSync(command, params, { cwd: root, stdio: 'inherit', windowsHide: true });
}

async function prepare(folder) {
  await mkdir(folder, { recursive: true });
  const alignment = JSON.parse(await readFile(path.join(root, 'src/build/alignment.json'), 'utf8'));
  const lines = withEnglish(buildScore(alignment));
  const timing = { lines, version: '4.2', rainTerrace: true, visualCredit: 'GPT-6.2/6.3-Astra in Codex CLI' };
  await writeFile(path.join(folder, 'timing.json'), JSON.stringify(timing));
  run('uv', ['run', '--no-project', '--with', 'av', '--with', 'opencv-python-headless', '--with', 'pillow',
    '--with', 'pymupdf', '--with', 'fonttools', '--with', 'brotli', 'python', '-B', 'src/v5/prepare.py', folder, audio]);
  await writeSpectrum(audio, path.join(folder, 'spectrum.bin'), 160);
  const data = {};
  for (const name of media) data[name] = (await readFile(path.join(folder, name))).toString('base64');
  const bytes = gzipSync(JSON.stringify(data), { level: 9 });
  await writeFile(path.join(folder, packName), bytes);
  console.log(packName, bytes.length, 'SHA256', checksum(bytes));
}

async function build() {
  const localPack = argument('--pack');
  const bytes = localPack ? await readFile(localPack) : execFileSync('curl',
    ['-fsSL', '--retry', '3', packURL], { maxBuffer: 48 * 1024 * 1024, windowsHide: true });
  if ((!localPack || town) && checksum(bytes) !== digest) throw Error('V5 data checksum mismatch');
  const data = JSON.parse(gunzipSync(bytes));
  const local = !args.includes('--public') && existsSync(audio);
  // Keep the public directory physically separate from the local recording.
  const destination = argument('--out') || path.join(root, 'output', edition, local ? 'local' : 'public');
  if (!local && existsSync(path.join(destination, 'original.mp3'))) throw Error('Choose a clean public directory');
  const three = argument('--three-dir');
  run(process.execPath, ['src/v3/render.mjs', '--web-dir', destination, '--version', '4.2',
    '--coda-world-plate', '--rain-terrace', ...(town ? ['--summer-bay', '--town'] : []), ...(three ? ['--three-dir', three] : [])]);
  for (const name of media) await writeFile(path.join(destination, name), Buffer.from(data[name], 'base64'));
  for (const name of ['index.html', 'player.css', 'player.js', 'glass.js', 'score.js', 'header.js']) {
    await copyFile(path.join(here, name), path.join(destination, name));
  }
  const cover = town ? 'v6/beacon.webp' : 'v5/paper-flight.webp';
  await copyFile(path.join(root, 'docs/preview', cover), path.join(destination, 'paper-flight.webp'));
  if (local) await copyFile(audio, path.join(destination, 'original.mp3'));
  if (town) {
    for (const file of ['explore.js', 'atlas.js', 'town.css']) {
      await copyFile(path.join(here, '../v6', file), path.join(destination, file));
    }
    for (const file of ['grade.js', 'grade.glsl']) {
      await copyFile(path.join(here, '../v5.1', file), path.join(destination, file));
    }
    run('uv', ['run', '--no-project', '--with', 'pillow', '--with', 'opencv-python-headless',
      'python', '-B', 'src/v5.1/export.py', destination, '--color-only']);
  }
  await writeFile(path.join(destination, 'edition.json'), JSON.stringify({ local, town }));
  console.log(edition, 'site:', destination);
}

const work = argument('--prepare');
if (work) await prepare(work);
else await build();
