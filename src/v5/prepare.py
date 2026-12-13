"""Export V4.11's measured curves, event lists and two synthesized soundtracks."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

import numpy as np
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src/v4.11'))
from compose import RollingScore, smooth, tabs
from score import BEAT, FIRST, HARMONY, FPS
from header import CARDS


def make_fonts(work, text):
    src = ROOT / 'src/assets/fonts'
    chinese = Path(os.getenv('KAISEI_ZH_FONT', 'C:/Windows/Fonts/NotoSerifSC-VF.ttf'))
    for name, path in [('font', src / 'ShipporiMincho-Regular.ttf'),
                       ('bold', src / 'ShipporiMincho-Bold.ttf'), ('chinese', chinese)]:
        font = TTFont(path)
        options = subset.Options()
        options.name_IDs += [13, 14]
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(text=text)
        subsetter.subset(font)
        font.flavor = 'woff2'
        font.save(work / f'{name}.woff2')
    for family, folder in [('Shippori', 'shipporimincho'), ('Noto', 'notoserifsc')]:
        url = f'https://raw.githubusercontent.com/google/fonts/main/ofl/{folder}/OFL.txt'
        subprocess.run(['curl', '-fsSL', '--retry', '2', url, '-o', work / f'{family}-OFL.txt'], check=True)


def write_layout(work, score):
    # Store the moving register endpoints rather than one y value per key.
    columns = [score.top_float, score.height, score.echo_open, score.tom_open,
               score.release, *score.activity]
    for limits in score.pitch_limits:
        columns.extend(smooth(limits, 6).T)
    data = np.column_stack(columns).astype('<f4')
    assert data.shape == (len(score.times), 14) and np.isfinite(data).all()
    data.tofile(work / 'layout.bin')
    np.rint(score.pitch * 256).astype('<u2').tofile(work / 'voice.bin')
    shutil.copyfile(ROOT / 'src/v4/arrangement.bin', work / 'arrangement.bin')


def write_audio(work, audio):
    # Use the actual V4.11 AAC streams, preserving their edit lists and timing.
    folder = ROOT / 'output/V4/V4.11'
    for name, pattern in [('bells', '*Miku*回听.mp4'), ('strings', '*纯合成回听.mp4')]:
        source, = folder.glob(pattern)
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', source,
                        '-map', '0:a:0', '-map_metadata', '-1', '-c:a', 'copy',
                        '-movflags', '+faststart', work / f'{name}.m4a'], check=True)
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', audio,
                                   '-ac', '2', '-ar', '12000', '-f', 'f32le', '-'])
    samples = np.frombuffer(raw, '<f4')
    power = (samples[:len(samples)//400*400].reshape(-1, 400)**2).mean(axis=1)
    envelope = np.clip((10*np.log10(np.maximum(power, 1e-12)) + 78) / 78, 0, 1)
    np.rint(255*envelope).astype('u1').tofile(work / 'mix.bin')


def prepare(work, audio):
    score = RollingScore(tabs(work))
    timing = (work / 'timing.json').read_text(encoding='utf8')
    cards = CARDS.copy()
    cards[4] = (44.8, 55.19, ('视觉制作', json.loads(timing)['visualCredit'], 'Three.js'),
                ('编曲可视化', '三吉他 TAB', '贝斯与和声为音高估计 · 通鼓为音色推断'))
    events = dict(first=FIRST, beat=BEAT, speed=score.speed, fps=FPS, cards=cards,
                  guitars=[s.events for s in score.guitars], drums=score.drums.events,
                  chords=score.chords.events, echo=score.echo.events, harmony=HARMONY,
                  words=score.words.events, plucks=score.plucks.tolist())
    counts = [len(g) for g in events['guitars']] + [len(events[key]) for key in ('drums', 'chords', 'words')]
    if counts != [1066, 3558, 790, 2757, 227, 149]:
        raise ValueError(f'Unexpected V4.11 event counts {counts}')
    print('Lead, Backing, Third, drums, chords, words:', counts)
    document = json.dumps(events, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
    (work / 'events.json').write_text(document, encoding='utf8')
    write_layout(work, score)
    write_audio(work, audio)
    make_fonts(work, timing + document + '快晴初音ミク財前瑞樹♯♭・—')


if __name__ == '__main__':
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
