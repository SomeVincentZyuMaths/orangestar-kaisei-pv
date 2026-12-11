"""Re-render the V4.7 README figures from the scene, transcription and analysis."""

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
from bisect import bisect_right
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src/v4.7'))
from render import BEAT, COLORS, FIRST, Header, Score

W = 1440
LEFT, RIGHT = 194, W - 52
PAPER, MUTED, GRID = '#f3eee0', '#a4bfc0', '#355258'
GOLD, MINT, SEA = '#ffd08c', '#99e4cc', '#a6c6ed'
FONTS = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'Fonts'
LANE_COLORS = [tuple(reversed(c)) for c in COLORS]
# These two panels share the film's 6.65-second scrolling window.
ENSEMBLE_TIME = 239.55
WINDOW = (ENSEMBLE_TIME - 2.56, ENSEMBLE_TIME + 4.09)


@lru_cache(maxsize=32)
def face(size, style='mono'):
    path = {
        'mono': FONTS / 'consola.ttf',
        'italic': FONTS / 'georgiai.ttf',
        'title': FONTS / 'NotoSerifSC-VF.ttf',
        'ja': ROOT / 'src/assets/fonts/ShipporiMincho-Bold.ttf',
    }[style]
    return ImageFont.truetype(str(path), size)


def text(d, xy, value, size=24, ink=PAPER, style='mono', anchor='lm'):
    d.text(xy, value, font=face(size, style), fill=ink, anchor=anchor)


def stamp(t):
    minute, sec = divmod(round(t * 100), 6000)
    return f'{minute:02d}:{sec / 100:05.2f}'


def card(height, category, title, timing):
    image = Image.new('RGB', (W, height))
    d = ImageDraw.Draw(image)
    for y in range(height):
        k = y / height
        d.line((0, y, W, y), fill=(round(27 - 10 * k), round(51 - 16 * k), round(60 - 16 * k)))
    text(d, (48, 34), category, 22, MINT)
    text(d, (RIGHT, 34), timing, 23, MUTED, anchor='rm')
    text(d, (48, 88), title, 43, PAPER, 'title')
    d.line((48, 130, RIGHT, 130), fill=GRID, width=2)
    return image, d


def x_at(t, start, end):
    return LEFT + (RIGHT - LEFT) * (t - start) / (end - start)


def beat_grid(d, start, end, top, bottom):
    for n in range(
        math.ceil((start - FIRST) / BEAT - 1e-7), math.floor((end - FIRST) / BEAT + 1e-7) + 1
    ):
        x = x_at(FIRST + n * BEAT, start, end)
        d.line((x, top, x, bottom), fill=GRID if n % 4 else '#62807e', width=1 if n % 4 else 2)
        text(
            d,
            (x, top - 18),
            str(n // 4 + 1) + '.1' if n % 4 == 0 else str(n % 4 + 1),
            19,
            MUTED,
            anchor='mm',
        )


def marker(d, x, top, bottom):
    d.line((x, top, x, bottom), fill='#f1e1bb', width=2)
    d.polygon([(x - 6, top), (x + 6, top), (x, top + 8)], fill=GOLD)


def lead_loop(score, out):
    start = FIRST + 112 * BEAT  # first beat of bar 29
    end = start + 4 * BEAT
    x = lambda t: x_at(t, start, end)
    notes = [(a, b, p, s) for a, b, p, s in score.notes[0] if start <= a < end]
    links = [(a, b, hi) for a, b, lo, hi in score.legato if start <= a < end]
    image, d = card(472, 'LEAD GUITAR  /  TAB', '第 29 小节的击弦与勾弦', 'BAR 029   /   0.5x')
    beat_grid(d, start, end, 181, 445)
    pitch_y = lambda p: 284 - (p - 70) * 11
    for p, name in [(77, 'F5'), (75, 'Eb5'), (72, 'C5'), (70, 'Bb4')]:
        y = pitch_y(p)
        text(d, (LEFT - 18, y), name, 19, MUTED, anchor='rm')
        d.line((LEFT, y, RIGHT, y), fill=GRID)
    for a, b, high in links:
        y = pitch_y(high) - 5
        d.arc((x(a) + 3, y - 17, x(b) + 3, y + 15), 180, 360, fill=GOLD, width=2)
    for a, b, p, string in notes:
        y = pitch_y(p)
        d.rounded_rectangle((x(a), y - 3, x(b) - 3, y + 3), radius=3, fill=GOLD)
    for string, name in enumerate(['1st   E4', '2nd   B3']):
        y = 360 + string * 54
        text(d, (48, y), name, 22, MUTED)
        d.line((LEFT, y, RIGHT, y), fill='#708881', width=2)
    for a, b, p, string in notes:
        y = 360 + string * 54
        d.rectangle((x(a) - 18, y - 15, x(a) + 18, y + 15), fill='#152a32')
        text(d, (x(a), y), str(p - (64, 59)[string]), 27, PAPER, anchor='mm')
    frames = []
    count = 56
    for i in range(count):
        t = start + i / count * (end - start)
        frame = image.copy()
        draw = ImageDraw.Draw(frame)
        marker(draw, x(t), 180, 445)
        for a, b, p, string in notes:
            if a <= t < b:
                xx, yy = x(t), pitch_y(p)
                draw.ellipse((xx - 5, yy - 5, xx + 5, yy + 5), fill='#fff9e9')
                text(
                    draw,
                    (x(a), 360 + string * 54),
                    str(p - (64, 59)[string]),
                    27,
                    GOLD,
                    anchor='mm',
                )
        frames.append(frame)
    frames[0].save(
        out / 'lead-bar-29.gif',
        save_all=True,
        append_images=frames[1:],
        duration=50,
        loop=0,
        optimize=True,
        disposal=1,
    )


def ensemble(score, out):
    t = ENSEMBLE_TIME
    start, end = WINDOW
    image, d = card(570, 'GUITAR ENSEMBLE  /  TAB', '三把吉他的音符怎样叠在一起', stamp(t))
    beat_grid(d, start, end, 187, 535)
    xx = x_at(t, start, end)
    marker(d, xx, 187, 535)
    for k, name in enumerate(['Lead', 'Backing', 'Third']):
        y = 191 + 115 * k
        text(d, (48, y + 48), name, 31, LANE_COLORS[k], 'italic')
        lo, hi = score.ranges[1, k]
        for a, b, p, _ in score.notes[k]:
            if b <= start or a >= end:
                continue
            yy = y + 6 + (hi - p) / (hi - lo) * 89
            l, r = x_at(max(start, a), start, end), x_at(min(b, end), start, end)
            d.line((l, yy, max(l + 1, r - 2), yy), fill=LANE_COLORS[k], width=4)
            if a <= t < b:
                d.ellipse((xx - 4, yy - 4, xx + 4, yy + 4), fill='#fff8e7')
        d.line((48, y + 108, RIGHT, y + 108), fill=GRID)
    image.save(out / 'three-guitars.png', optimize=True)


def rhythm(score, out):
    t = ENSEMBLE_TIME
    start, end = WINDOW
    image, d = card(504, 'RHYTHM SECTION  /  AUDIO ESTIMATES', '贝斯音高与三类鼓点', stamp(t))
    # The film advances the pendulum by one 30 Hz tick against the score clock.
    beat = (t + 1 / 30 - FIRST) / BEAT
    angle = 0.54 * math.cos(math.pi * beat)
    pivot = (RIGHT - 190, 105)
    tip = (pivot[0] + 37 * math.sin(angle), pivot[1] - 37 * math.cos(angle))
    d.arc(
        (pivot[0] - 37, pivot[1] - 37, pivot[0] + 37, pivot[1] + 37), 239, 301, fill=MUTED, width=2
    )
    d.line((pivot, tip), fill=GOLD, width=4)
    d.ellipse((tip[0] - 3, tip[1] - 3, tip[0] + 3, tip[1] + 3), fill=PAPER)
    text(d, (RIGHT, 89), f'{60 / BEAT:.0f} BPM', 29, GOLD, anchor='rm')
    beat_grid(d, start, end, 188, 469)
    text(d, (48, 244), 'Bass', 32, SEA, 'italic')
    prev = None
    for i in range(math.ceil(start * 50), math.floor(end * 50) + 1):
        p, energy = score.music[i, 4:6]
        pt = (x_at(i / 50, start, end), 284 - float(p) / 255 * 98)
        if prev and energy >= 39 and score.music[i - 1, 5] >= 34:
            d.line((prev, pt), fill=SEA, width=4)
        prev = pt
    for k, name in enumerate(['Kick', 'Snare', 'Hi-hat / Cym.']):
        y = 333 + k * 53
        text(d, (48, y), name, 23, LANE_COLORS[4 + k], 'italic')
        d.line((LEFT, y, RIGHT, y), fill=GRID)
        for j in range(math.ceil(start * 100), math.floor(end * 100) + 1):
            strength = score.drum[j, k + 3] / 255
            if strength:
                xx = x_at(j / 100, start, end)
                r = 3 + 3 * strength
                d.ellipse((xx - r, y - r, xx + r, y + r), fill=LANE_COLORS[4 + k])
    marker(d, x_at(t, start, end), 188, 469)
    image.save(out / 'bass-and-drums.png', optimize=True)


def vocal(score, out):
    build = """import fs from 'node:fs';
import {buildScore} from './src/v3.1/score.mjs';
import {withEnglish} from './src/v4.1/english.mjs';
console.log(JSON.stringify(withEnglish(buildScore(JSON.parse(fs.readFileSync('src/build/alignment.json'))))));"""
    lines = json.loads(
        subprocess.check_output(['node', '--input-type=module', '-e', build], cwd=ROOT)
    )
    line = next(l for l in lines if l['t0'] == 100.19)
    t, start, end = 100.95, 100.05, 102.26
    image, d = card(568, 'VOCAL  /  HATSUNE MIKU', '「さよなら」四个音节的起伏', stamp(t))
    plate, _ = Header(lines).frame(t)
    lyrics = Image.fromarray(plate[:, :, ::-1]).resize((W, 117), Image.Resampling.LANCZOS)
    image.paste(lyrics, (0, 145))
    y = lambda p: 481 - (p - 72) * 12
    for p, label in [(72, 'C5'), (76, 'E5'), (80, 'Ab5')]:
        text(d, (LEFT - 21, y(p)), label, 22, MUTED, anchor='rm')
        d.line((LEFT, y(p), RIGHT, y(p)), fill=GRID)
    for j, a in enumerate(line['starts']):
        if not start <= a < end:
            continue
        xx = x_at(a, start, end)
        ink = GOLD if j == bisect_right(line['starts'], t) - 1 else MUTED
        text(d, (xx, 303), line['rows'][0][j]['text'].strip(), 30, ink, 'ja', anchor='mm')
        text(d, (xx, 339), line['rows'][2][j]['text'].strip(), 23, ink, 'italic', anchor='mm')
        d.line((xx, 360, xx, 505), fill=GRID)
    prev = None
    for i in range(math.ceil(start * 100), math.floor(end * 100) + 1):
        lo, hi, confidence = map(int, score.drum[i, :3])
        pitch = hi + lo / 256
        xx = x_at(i / 100, start, end)
        if not pitch or confidence / 255 <= 0.32:
            prev = None
            continue
        if prev and abs(pitch - prev[1]) < 5.5:
            d.line((prev[0], y(prev[1]), xx, y(pitch)), fill=MINT, width=4)
        prev = xx, pitch
    marker(d, x_at(t, start, end), 355, 510)
    text(d, (48, 535), 'F0  /  100 Hz', 22, MUTED)
    image.save(out / 'sayonara-vocal.png', optimize=True)


def coda(score, out):
    t, start, end = 254.6, 252, 264
    image, d = card(526, 'CODA  /  MIX ANALYSIS', '最后一个和弦的余响', stamp(t))
    text(d, (48, 214), 'Spectrum', 28, MINT, 'italic')
    x_width = (RIGHT - LEFT) / 160
    bins = score.spectrum[round(t * 30)]
    for i, level in enumerate(bins):
        x = LEFT + i * x_width
        if level > 0.006:
            d.rectangle((x, 257 - 94 * level, x + x_width - 2, 257), fill=MINT)
    d.line((LEFT, 258, RIGHT, 258), fill=GRID)
    for hz, label in [(40, '40 Hz'), (1000, '1 kHz'), (14600, '14.6 kHz')]:
        x = LEFT + math.log(hz / 40) / math.log(14600 / 40) * (RIGHT - LEFT)
        text(
            d,
            (x, 278),
            label,
            19,
            MUTED,
            anchor='lm' if hz == 40 else 'rm' if hz == 14600 else 'mm',
        )
    for db in [0, -30, -60]:
        y = 334 - db / 78 * 125
        text(d, (LEFT - 15, y), f'{db} dBFS', 18, MUTED, anchor='rm')
        d.line((LEFT, y, RIGHT, y), fill=GRID)
    samples = range(round(start * 60), round(end * 60) + 1)
    points = [(x_at(i / 60, start, end), 459 - 125 * float(score.env[i])) for i in samples]
    d.line(points, fill='#e8c791', width=3)
    marker(d, x_at(t, start, end), 319, 461)
    for sec in [252, 255, 258, 261, 264]:
        text(d, (x_at(sec, start, end), 485), stamp(sec)[:5], 20, MUTED, anchor='mm')
    image.save(out / 'coda-decay.png', optimize=True)


def world(work, out):
    times = [5.5, 103.5]
    subprocess.run(
        [
            'node',
            'src/v3/render.mjs',
            '--version',
            '4.2',
            '--apricot-world-plate',
            '--stills',
            ','.join(map(str, times)),
            '--size',
            '960x540',
            '--still-dir',
            str(work),
            '--spectrum-file',
            str(work / 'spectrum.bin'),
            '--work-dir',
            str(work),
        ],
        cwd=ROOT,
        check=True,
    )
    image = Image.new('RGB', (1920, 612), '#172d36')
    draw = ImageDraw.Draw(image)
    for i, (t, label) in enumerate(zip(times, ['雨巷 · 路面的倒影', '放晴 · 飞过海港'])):
        with Image.open(work / f'frame-{i:02d}-{t}.png') as view:
            image.paste(view, (960 * i, 0))
        text(draw, (960 * i + 30, 576), label, 30, PAPER, 'title')
        text(draw, (960 * i + 928, 576), stamp(t), 24, MUTED, anchor='rm')
    image.save(out / 'rain-to-harbour.webp', quality=90, method=6)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        '--work-dir', required=True, type=Path, help='Parent directory for temporary render inputs'
    )
    p.add_argument('--out', type=Path, default=ROOT / 'docs/preview')
    args = p.parse_args()
    args.work_dir.mkdir(parents=True, exist_ok=True)
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.work_dir, prefix='detail-') as tmp:
        work = Path(tmp).resolve()
        staged = work / 'figures'
        staged.mkdir()
        subprocess.run(
            [sys.executable, '-B', 'src/v4.3/read_tab.py', work / 'tab.json'], cwd=ROOT, check=True
        )
        audio = ROOT / 'music/快晴 - Orangestar,初音ミク.mp3'
        spectrum = "import {writeSpectrum} from './src/v3.6/spectrum.mjs';await writeSpectrum(process.argv[1],process.argv[2],160);"
        subprocess.run(
            ['node', '--input-type=module', '-e', spectrum, audio, work / 'spectrum.bin'],
            cwd=ROOT,
            check=True,
        )
        score = Score(work)
        lead_loop(score, staged)
        ensemble(score, staged)
        vocal(score, staged)
        rhythm(score, staged)
        coda(score, staged)
        world(work, staged)
        for path in sorted(staged.iterdir()):
            dest = args.out / path.name
            # Keep an existing preview intact if the output is on another volume.
            with tempfile.NamedTemporaryFile(dir=args.out, delete=False, suffix='.tmp') as f:
                temp = Path(f.name)
            try:
                temp.write_bytes(path.read_bytes())
                temp.replace(dest)
            finally:
                temp.unlink(missing_ok=True)
            print(dest)


if __name__ == '__main__':
    main()
