// Write stereo 48 kHz s16le PCM to stdout: left guitar contour, right bass.
// Example: node audition.mjs | ffmpeg -f s16le -ar 48000 -ac 2 -i pipe:0 ...
import {readFileSync} from 'node:fs';
import {once} from 'node:events';

const score = readFileSync(new URL('../v4/arrangement.bin', import.meta.url));
const hz = score.readUInt16LE(4);
const channels = score.readUInt16LE(6);
const frames = score.readUInt32LE(8);
if (score.toString('ascii', 0, 4) !== 'KSA4' || hz !== 50 || channels !== 12 ||
    score.length !== 12 + frames * channels) throw Error('Unexpected arrangement format');

const rate = 48000, hop = rate / hz;
const value = (i, k) => score[12 + i * channels + k] / 255;
const voices = [
  {channel: 0, low: 43, span: 46, harmonics: [.70, 0, .20, 0, .10], phase: 0, gain: 0},
  {channel: 4, low: 26, span: 39, harmonics: [.87, 0, -.095, 0, .035], phase: 0, gain: 0}
];
for (let i = 0; i < frames; i++) {
  const next = Math.min(i + 1, frames - 1);
  const pcm = Buffer.alloc(hop * 4);
  for (const [side, voice] of voices.entries()) {
    const {channel: k, low, span, harmonics} = voice;
    const p = value(i, k), dp = value(next, k) - p;
    const energy = value(i, k + 1), de = value(next, k + 1) - energy;
    const onset = value(i, k + 2), da = value(next, k + 2) - onset;
    // Same segment visibility test as engravePage in v4.1/tracks.js.
    const visible = energy >= .13 && (energy + de - .12) / .73 >= .04;
    for (let j = 0; j < hop; j++) {
      const f = j / hop;
      const midi = low + span * (p + dp * f);
      voice.phase = (voice.phase + 440 * 2 ** ((midi - 69) / 12) / rate) % 1;
      const target = visible ? (energy + de * f) * (.75 + .25 * (onset + da * f)) : 0;
      voice.gain += .008 * (target - voice.gain);
      let sample = 0;
      for (let h = 0; h < harmonics.length; h++)
        sample += harmonics[h] * Math.sin(2 * Math.PI * (h + 1) * voice.phase);
      pcm.writeInt16LE(Math.round(24575 * voice.gain * sample), j * 4 + 2 * side);
    }
  }
  if (!process.stdout.write(pcm)) await once(process.stdout, 'drain');
}
