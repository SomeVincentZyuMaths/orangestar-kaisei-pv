"""V5.1 offline print on Windows with Chromium D3D11, hardware AVC and FFmpeg.

uv run --no-project --with pillow --with opencv-python-headless python -B src/v5.1/export.py D:/temp/codex/kaisei-print
"""
import argparse
import json
import math
import os
from pathlib import Path
import subprocess
import time

import numpy as np

from color import GRADES, tone_map
from storyboard import DURATION, OUTPUT, ROOT, transition

FPS = 60
FRAMES = math.ceil(FPS * DURATION)
LOCAL = ROOT / 'output/V5/V5.0/local'
AUDIO = ROOT / 'music/快晴 - Orangestar,初音ミク.mp3'


def prepare_color(folder):
    folder.mkdir(parents=True, exist_ok=True)
    grades = []
    curves = np.ones((len(GRADES), 4096, 4), dtype='<f4')
    for index, g in enumerate(GRADES):
        grades.append(dict(index=index, cool=g.cool_shift, warm=g.warm_shift, glow=g.glow,
                           chroma=g.chroma, contrast=g.contrast, vignette=g.vignette))
        curves[index, :, :3] = tone_map(g)
    curves.tofile(folder / 'curves.bin')
    (folder / 'grades.json').write_text(json.dumps(grades), encoding='utf-8')
    palette = np.empty((FRAMES, 3), dtype='<f4')
    for frame in range(FRAMES):
        a, b, mix = transition(frame / FPS)
        if mix == 1:
            a, mix = b, 0
        palette[frame] = ord(a)-65, ord(b)-65, mix
    palette.tofile(folder / 'palette.bin')


def render(args, options):
    cmd = ['node', 'src/v3/render.mjs', '--version', '4.2', '--coda-world-plate',
           '--rain-terrace', '--summer-bay', '--picture-reel', '--size', '1920x1080',
           '--fps', str(FPS), '--three-dir', str(args.data/'three'), '--score-dir', str(args.data),
           '--spectrum-file', str(args.data/'spectrum.bin'), '--grade-dir', str(args.work/'color'),
           '--work-dir', str(args.work/'render')]
    if args.town:
        cmd.append('--town')
    subprocess.run(cmd + options, cwd=ROOT, check=True)


def validate(path, count, audio=False):
    command = ['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(path)]
    tracks = json.loads(subprocess.check_output(command))['streams']
    video = tracks[0]
    if (video['width'], video['height'], video['avg_frame_rate'], int(video['nb_frames'])) != (
            1920, 1080, '60/1', count):
        raise ValueError(f'Unexpected video stream in {path}: {video}')
    if audio and (len(tracks) != 2 or tracks[1]['codec_name'] != 'aac'
                  or abs(float(tracks[1]['duration']) - DURATION) > 1/FPS):
        raise ValueError(f'Unexpected audio in {path}')


def render_part(args, start, stop):
    path = args.work / f'picture-{start:05}-{stop:05}.mp4'
    if args.resume and path.exists():
        validate(path, stop-start)
        return path
    end = DURATION if stop == FRAMES else stop / FPS
    options = ['--start', str(start/FPS), '--end', str(end), '--out', str(path)]
    for attempt in range(2):
        try:
            render(args, options)
            validate(path, stop-start)
            return path
        except (subprocess.CalledProcessError, ValueError):
            if attempt:
                raise
            print('Retrying with a fresh WebGL context', flush=True)


def mux(args, parts):
    cuts = args.work / 'cuts.ffconcat'
    cuts.write_text('ffconcat version 1.0\n' + ''.join(f'file {p.name}\n' for p in parts), encoding='ascii')
    output = ROOT / 'output/V6/V6.0' if args.town else OUTPUT
    version = '6.0' if args.town else '5.1'
    output.mkdir(parents=True, exist_ok=True)
    for title, audio in [('三吉他与贝斯纯合成回听', args.data/'strings.m4a'),
                         ('Miku 风铃主旋律与三吉他贝斯回听', args.data/'bells.m4a'),
                         ('全片', AUDIO)]:
        name = f'快晴 V{version} - {title}'
        temp = args.work / (name + '.mp4')
        dest = output / temp.name
        codec = ['-c:a', 'aac', '-b:a', '320k'] if audio == AUDIO else ['-c:a', 'copy']
        subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '1',
                        '-i', str(cuts), '-i', str(audio), '-map', '0:v:0', '-map', '1:a:0',
                        '-c:v', 'copy', *codec, '-metadata', 'title='+name,
                        '-metadata', 'artist=Orangestar feat. 初音ミク',
                        '-movflags', '+faststart+write_colr', str(temp)], check=True)
        validate(temp, FRAMES, audio=True)
        os.replace(temp, dest)
        print(dest, flush=True)
        if os.name == 'nt':
            select = """
            $renderedVideo = $env:KAISEI_EXPORTED_VIDEO
            $videoFile = Get-Item -LiteralPath $renderedVideo -ErrorAction Stop
            Start-Process -FilePath 'explorer.exe' -ArgumentList ('/select,"{0}"' -f $videoFile.FullName) -WindowStyle Normal
            """
            subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', select],
                           env={**os.environ, 'KAISEI_EXPORTED_VIDEO': str(dest)}, check=True,
                           creationflags=subprocess.CREATE_NO_WINDOW)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--town', action='store_true', help='Render the connected V6 town')
    parser.add_argument('--clean', action='store_true', help='Capture stills without lyrics and score')
    parser.add_argument('--color-only', action='store_true', help='Write colour data for the website')
    parser.add_argument('--data', type=Path)
    parser.add_argument('--stills', help='Comma-separated song times in seconds')
    parser.add_argument('--sample', type=float, nargs=2, metavar=('START', 'END'))
    parser.add_argument('--resume', action='store_true', help='Reuse verified reels of the same source revision')
    args = parser.parse_args()
    args.work = args.work.resolve()
    default_data = ROOT / 'output/V6/V6.0/local' if args.town else LOCAL
    args.data = (args.data or default_data).resolve()
    if args.color_only:
        prepare_color(args.work)
        return
    prepare_color(args.work/'color')
    if args.stills:
        options = ['--stills', args.stills, '--still-dir', str(args.work/'stills')]
        if args.clean:
            options.append('--clean-scene')
        render(args, options)
        return
    if args.sample:
        render_part(args, *(round(t*FPS) for t in args.sample))
        return
    for source in [AUDIO, args.data/'strings.m4a', args.data/'bells.m4a']:
        if not source.is_file():
            raise FileNotFoundError(source)
    parts = []
    begin = time.monotonic()
    # Keep the whole ascent and the farewell in one uninterrupted camera pass.
    cuts = [0, round(87.90*FPS), round(169.01*FPS), FRAMES]
    for start, stop in zip(cuts, cuts[1:]):
        parts.append(render_part(args, start, stop))
        print(f'{stop}/{FRAMES}   {time.monotonic()-begin:.1f} s', flush=True)
    mux(args, parts)


if __name__ == '__main__':
    main()
