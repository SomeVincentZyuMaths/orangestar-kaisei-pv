import {ease, makeHeader} from './header.js';

const left = 266, head = 872, right = 1840;
const gold = '#ffd284', mint = '#9de2ca', blue = '#a9d1ff', lilac = '#f5b9e0';
const white = '#fffbed', rule = '#bbdddd', shadow = 'rgba(10,32,43,.78)';
const strings = [gold, '#ffc8ad', mint], drums = ['#ffa684', '#ffdb91', '#bedde8', '#88f1db', '#86c6ff'];
const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const book = 'Georgia, "Times New Roman", serif';
const voiceY = key => 16 + (85 - (key - 54) * 2.52) * 99 / 98;

async function resource(name) {
  const response = await fetch('./' + name);
  if (!response.ok) throw Error('无法读取 ' + name);
  return name.endsWith('.json') ? response.json() : response.arrayBuffer();
}

export async function readScore() {
  const [events, layout, voice, spectrum, arrangement, mix] = await Promise.all(
    ['events.json', 'layout.bin', 'voice.bin', 'spectrum.bin', 'arrangement.bin', 'mix.bin'].map(resource));
  if (layout.byteLength !== 15859 * 14 * 4 || voice.byteLength < 26400 * 2 ||
      spectrum.byteLength < 7920 * 160 + 12 || arrangement.byteLength < 13200 * 12 + 12) {
    throw Error('谱面数据不完整，请重新加载');
  }
  return {events, layout: new Float32Array(layout), pitch: new Uint16Array(voice),
    bands: new Uint8Array(spectrum, 12), music: new Uint8Array(arrangement, 12), mix: new Uint8Array(mix)};
}

// Events are sorted by onset. Include long holds that begin off screen.
function sequence(events) {
  const longest = events.reduce((d, [a, b]) => Math.max(d, b - a), 0);
  return (from, until) => {
    let lo = 0, hi = events.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (events[mid][0] < from - longest) lo = mid + 1;
      else hi = mid;
    }
    let end = lo;
    while (end < events.length && events[end][0] <= until) end++;
    return events.slice(lo, end);
  };
}

export function makeScore(canvas, lines, {events, layout, pitch, bands, music, mix}) {
  const ctx = canvas.getContext('2d', {alpha: true});
  const header = makeHeader(ctx, lines, events.cards);
  const {first, beat, fps, speed} = events;
  const voices = sequence(events.words), chords = sequence(events.chords), hits = sequence(events.drums);
  const guitar = events.guitars.map(sequence), delay = sequence(events.echo);
  const plucks = new Set(events.plucks);
  const frame = new Float64Array(14);
  let t, from, until;
  const x = time => head + (time - t) * speed;

  function line(x0, y0, x1, y1, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function dot(px, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function light(y, color, alpha = 1) {
    const glow = ctx.createRadialGradient(head, y, 0, head, y, 15);
    glow.addColorStop(0, white);
    glow.addColorStop(.22, color);
    glow.addColorStop(1, color + '00');
    ctx.save();
    ctx.globalAlpha *= alpha;
    dot(head, y, 15, glow);
    dot(head, y, 2, white);
    ctx.restore();
  }
  function text(value, px, y, color, size, align = 'left', max = 1000, face = 'italic') {
    ctx.font = face === 'ja' ? '700 ' + size + 'px FilmMincho, serif' : face + ' ' + size + 'px ' + book;
    ctx.textAlign = align;
    ctx.strokeStyle = shadow;
    ctx.lineWidth = 3;
    ctx.strokeText(value, px, y, max);
    ctx.fillStyle = color;
    ctx.fillText(value, px, y, max);
  }
  function heading(value, y, color, size = 22) {
    line(79, y, 93, y, shadow, 5);
    line(79, y, 93, y, color, 2.5);
    text(value, 105, y + 1, color, size, 'left', 149);
  }
  function clip() {
    ctx.beginPath();
    ctx.rect(left, 0, right - left, 1080);
    ctx.clip();
  }
  function trace(hz, count, getY, color, gap = Infinity, width = 2.4) {
    const start = Math.max(0, Math.floor(from * hz)), stop = Math.min(count, Math.ceil(until * hz) + 1);
    ctx.beginPath();
    let last;
    for (let i = start; i < stop; i++) {
      const y = getY(i);
      if (y !== undefined) {
        if (last === undefined || Math.abs(last - y) > gap) ctx.moveTo(x(i / hz), y);
        else ctx.lineTo(x(i / hz), y);
      }
      last = y;
    }
    ctx.strokeStyle = shadow;
    ctx.lineWidth = width + 3;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function vocal(top, opacity) {
    if (opacity < .005) return;
    ctx.save();
    ctx.globalAlpha *= opacity;
    const y = top - 133;
    for (const key of [60, 72, 84]) {
      const row = y + voiceY(key);
      line(left, row, right, row, '#c6eeff38');
      text('C' + (key / 12 - 1), 228, row, rule, 14);
    }
    line(79, y + 49, 93, y + 49, mint, 2);
    text('初音ミク', 105, y + 49, mint, 27, 'left', 114, 'ja');
    const key = pitch[Math.round(t * 100)] / 256;
    if (key) {
      const note = Math.round(key);
      text(names[note % 12] + (Math.floor(note / 12) - 1), 106, y + 82, mint, 20);
    }
    if (events.harmony.some(([a, b]) => a <= until && b >= from)) {
      text('Harmony est.', 105, top - 23, lilac, 19);
    }
    clip();
    trace(100, pitch.length, i => pitch[i] ? y + voiceY(pitch[i] / 256) : undefined, mint, 14);
    if (key) light(y + voiceY(key), mint);
    for (const [a, b] of events.harmony) {
      if (a > until || b < from) continue;
      const row = y + voiceY(72);
      line(x(a), row, x(b), row, shadow, 5);
      line(x(a), row, x(b), row, lilac, 2);
      dot(x(a), row, 3, lilac);
      text('C5', x((a + b) / 2), row + 20, lilac, 18, 'center');
      if (a <= t && t < b) light(row, lilac);
    }
    for (const [a, b, jp, reading, h, shift, width] of voices(from - 1, until + 1)) {
      const center = x(a) + shift;
      const amount = ease(0, 38, Math.min(center - left, right - center) - width / 2);
      if (!amount) continue;
      ctx.save();
      ctx.globalAlpha *= amount;
      const active = a <= t && t < b;
      text(jp, center, y + h - 17, active ? gold : a < t ? white : '#c5e5df',
        22, 'center', width, jp === reading ? 'italic' : 'ja');
      if (jp !== reading) text(reading, center, y + h + 17, active ? gold : mint, 19, 'center', width);
      ctx.restore();
    }
    ctx.restore();
  }

  function voicing(y) {
    heading('Voicing', y + 19, gold, 24);
    ctx.save();
    clip();
    for (const [a, b, title] of chords(from, until)) {
      const start = x(a), span = (b - a) * speed - 4, active = a <= t && t < b;
      if (span < 3) continue;
      const ink = active ? gold : '#e0ebe8';
      if (active) {
        ctx.fillStyle = '#e39a463e';
        ctx.fillRect(start, y + 3, span, 32);
      }
      line(start, y + 35, start + span, y + 35, ink, active ? 2.2 : 1.2);
      dot(start, y + 35, active ? 3 : 2, ink);
      const count = Math.ceil((span + 4) / 800);
      for (let i = 0; i < count; i++) {
        const center = start + span * (i + .5) / count;
        ctx.save();
        ctx.globalAlpha *= ease(0, 36, Math.min(center - left, right - center));
        text(title, center, y + 17, active ? white : ink, span > 110 ? 26 : 21, 'center', span);
        ctx.restore();
      }
      if (active) light(y + 35, gold);
    }
    ctx.restore();
  }

  function stringsRow(lane, top, bottom) {
    const h = bottom - top, echo = lane === -1;
    if (h < 8) return;
    ctx.save();
    ctx.globalAlpha *= ease(8, 25, h);
    const ink = echo ? '#8ddcf3' : strings[lane];
    const label = echo ? 'Delay  1/4' : ['Lead TAB', 'Backing TAB', 'Third TAB'][lane];
    heading(label, top + h / 2, ink, Math.min(echo ? 19 : 23, h - 2));
    clip();
    const low = echo ? 67 : frame[8 + 2 * lane], high = echo ? 79 : frame[9 + 2 * lane];
    const padding = echo ? 4 : 6, settle = lane === 2 ? frame[4] : 0;
    const py = note => top + padding - settle + (high - note) * (h - 2 * padding + settle) / (high - low);
    const notes = (echo ? delay : guitar[lane])(from, until);
    if (echo) ctx.setLineDash([6, 4]);
    for (let i = 0; i < notes.length; i++) {
      const [a, b, note] = notes[i];
      const start = x(a), end = x(b) - (echo ? 4 : 2);
      if (end < left || end <= start) continue;
      const y = py(note), active = a <= t && t < b;
      line(start, y + .65, end, y + .65, shadow, echo ? 3 : 4.8);
      line(start, y, end, y, active ? white : ink, echo ? 1.6 : 2.3);
      dot(start, y, 2.1, ink);
      if (active) light(y, ink, .65 + .35 * Math.exp((a - t) * 10));
      if (lane !== 0 || i + 2 >= notes.length) continue;
      const middle = notes[i + 1], last = notes[i + 2];
      if (middle[2] === note + 2 && last[2] === note && Math.abs(middle[0] - a - .25 * beat) < .002
          && Math.abs(last[0] - a - .5 * beat) < .002) {
        ctx.beginPath();
        ctx.ellipse((start + x(last[0])) / 2, Math.max(top + 4, py(middle[2]) - 3),
                    (x(last[0]) - start) / 2, 3, 0, Math.PI, 2 * Math.PI);
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function rhythm(y, bassHeight, extra) {
    const bassY = i => music[12 * i + 5] >= 39 ? y + bassHeight - 4 - music[12 * i + 4] / 255 * (bassHeight - 8) : undefined;
    heading('Bass est.', y + bassHeight / 2, blue, 21);
    const start = y + bassHeight;
    const rows = [start + 11, start + 34, start + 57 + extra, start + 40 + extra / 2, start + 52 + extra / 2];
    ['Kick', 'Snare', 'Hi-hat / Cym.'].forEach((name, i) => heading(name, rows[i], drums[i], 18));
    if (extra > 8) {
      ctx.save();
      ctx.globalAlpha *= ease(8, 26, extra);
      heading('Toms est.', start + 46 + extra / 2, mint, 19);
      ctx.restore();
    }
    ctx.save();
    clip();
    trace(50, music.length / 12, bassY, blue);
    for (let i = Math.ceil(from * 50); i <= until * 50; i++) {
      if (plucks.has(i)) dot(x(i / 50), bassY(i), music[i * 12 + 6] > 180 ? 3 : 2, blue);
    }
    const current = bassY(Math.round(t * 50));
    if (current !== undefined) light(current, blue, .8);
    for (const [a, b, lane, velocity] of hits(from, until)) {
      if (lane >= 3 && extra < 18) continue;
      const px = x(a), row = rows[lane], r = 2.4 + 2.2 * velocity, color = drums[lane];
      ctx.beginPath();
      if (lane === 1) {
        ctx.moveTo(px, row - r - 1);
        ctx.lineTo(px + r + 1, row);
        ctx.lineTo(px, row + r + 1);
        ctx.lineTo(px - r - 1, row);
        ctx.closePath();
      } else if (lane === 2) {
        ctx.moveTo(px - r, row - r);
        ctx.lineTo(px + r, row + r);
        ctx.moveTo(px + r, row - r);
        ctx.lineTo(px - r, row + r);
      } else {
        ctx.arc(px, row, r, 0, Math.PI * 2);
      }
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      if (lane === 2) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
      if (lane >= 3) {
        ctx.beginPath();
        ctx.arc(px, row, r + 3, 0, Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      if (a <= t && t < b) light(row, color, 1 - (t - a) / (b - a));
    }
    ctx.restore();
  }

  function footer(top, fade) {
    if (t > 235.5) {
      ctx.save();
      ctx.globalAlpha *= ease(235.5, 237, t);
      const y = top - 4 + (941 - top) * fade;
      heading('Mix level', y - 12, rule, 18);
      clip();
      trace(60, mix.length, i => y - 20 * mix[i] / 255, '#c5e6d9', Infinity, 1.8);
      ctx.restore();
    }
    const phase = (t + 1 / 30 - first) / beat;
    const angle = .54 * Math.cos(Math.PI * phase);
    const end = 95 + Math.sin(angle) * 26;
    line(95, 1002, end, 1002 - Math.cos(angle) * 26, gold, 3.6);
    dot(95, 1002, 3, gold);
    text('172 BPM', 122, 996, white, 19, 'left', 106, 'normal');
    for (let j = 0; j < 4; j++) {
      const on = Math.floor(phase) % 4 === j;
      dot(131 + j * 19, 1014, on ? 3.5 : 2.5, on ? gold : '#c4dad887');
    }
    text('Spectrum', 80, 1041, '#bdeada', 20);
    const sample = Math.min(t * 30, bands.length / 160 - 1);
    const index = Math.floor(sample), next = Math.min(index + 1, bands.length / 160 - 1);
    ctx.fillStyle = '#8ad9bdc9';
    ctx.strokeStyle = '#0a3546b0';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 160; i++) {
      const v = bands[index * 160 + i] * (1 - sample + index) + bands[next * 160 + i] * (sample - index);
      if (v > 1) ctx.rect(left + i * (right - left) / 160, 1059, 8.6, -79 * v / 255);
    }
    ctx.stroke();
    ctx.fill();
  }

  return time => {
    t = time;
    from = t - (head - left) / speed;
    until = t + (right - head) / speed;
    const sample = Math.min(layout.length / 14 - 1, t * fps);
    const index = Math.floor(sample), next = Math.min(index + 1, layout.length / 14 - 1);
    for (let j = 0; j < 14; j++) {
      const a = layout[index * 14 + j];
      frame[j] = a + (layout[next * 14 + j] - a) * (sample - index);
    }
    const [y, height, echo, tom, release, lead, back, third] = frame;
    const top = y - height * ease(55.26, 55.55, t);
    const fade = ease(255, 256.75, t);
    const level = ease(.03, .74, t) * (1 - ease(262.45, 264.19, t));
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.globalAlpha = level;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.textBaseline = 'middle';
    const title = header(t, top);
    if (fade < 1 && level > 0) {
      ctx.save();
      ctx.globalAlpha *= 1 - fade;
      ctx.translate(0, fade * 88);
      for (let k = Math.ceil((from - first) / beat); k <= (until - first) / beat; k++) {
        const px = x(first + k * beat);
        line(px, y, px, 968, k % 4 ? '#badbd718' : '#badbd73d');
      }
      line(head, top + 4, head, 968, '#e4f6edbf', 1.5);
      vocal(y, ease(55.55, 55.91, t) * ease(90, 130, height));
      voicing(y);
      const bottom = 863 - 34 * tom - 18 * release;
      const available = bottom - y - 40 - 31 * echo;
      const unit = available / Math.max(.001, 1.04 * lead + 1.17 * back + third);
      const edge = y + 40 + 1.04 * lead * unit;
      const second = edge + 31 * echo;
      const last = (second + 1.17 * back * unit) * (1 - release) + 779 * release;
      stringsRow(0, y + 40, edge);
      stringsRow(-1, edge, second);
      stringsRow(1, second, last);
      stringsRow(2, last, bottom);
      rhythm(bottom, 37 + 5 * release, 34 * tom);
      ctx.restore();
    }
    footer(top, fade);
    return {top: top + fade * 88, header: title, staff: level * (1 - fade), level};
  };
}
