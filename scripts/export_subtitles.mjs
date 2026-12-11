import { readFile, mkdir, mkdtemp, writeFile, rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildScore } from '../src/v3.1/score.mjs';
import { withEnglish } from '../src/v4.1/english.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'subtitles', 'v4.7');
const alignmentPath = path.join(root, 'src', 'build', 'alignment.json');
const alignment = JSON.parse(await readFile(alignmentPath, 'utf8'));
const score = withEnglish(buildScore(alignment));

function timestamp(ms) {
  const pad = (value, width = 2) => String(value).padStart(width, '0');
  return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60)
    + ':' + pad(Math.floor(ms / 1000) % 60) + ',' + pad(ms % 1000, 3);
}

let previousEnd = 0;
const cues = score.map(({ t0, t1, ja, romaji, zh, en }, index) => {
  const start = Math.round(t0 * 1000);
  const end = Math.round(t1 * 1000);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < previousEnd || end <= start) {
    throw new Error('Invalid subtitle timing at cue ' + (index + 1));
  }
  previousEnd = end;
  for (const text of [ja, romaji, zh, en]) {
    if (!text.trim() || /[\r\n]/u.test(text)) throw new Error('Invalid lyric at cue ' + (index + 1));
  }
  const header = (index + 1) + '\n' + timestamp(start) + ' --> ' + timestamp(end) + '\n';
  return { header, ja, romaji, zh, en };
});

const tracks = [
  ['kaisei-v4.7.zh-en.srt', 'zh', 'en'],
  ['kaisei-v4.7.ja-romaji.srt', 'ja', 'romaji'],
];
await mkdir(output, { recursive: true });
const staging = await mkdtemp(path.join(output, '.export-'));
try {
  for (const [filename, top, bottom] of tracks) {
    const blocks = cues.map(cue => cue.header + cue[top].trim() + '\n' + cue[bottom].trim());
    await writeFile(path.join(staging, filename), blocks.join('\n\n') + '\n', 'utf8');
  }
  for (const [filename] of tracks) {
    const target = path.join(output, filename);
    await rename(path.join(staging, filename), target);
    console.log(target + ' (' + cues.length + ' cues)');
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
