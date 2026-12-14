"""Rebuild the V5.1 stills, clean plates and archived covers for README.md."""
import argparse
from io import BytesIO
from pathlib import Path
import subprocess
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'src/v5.1'))
from proofs import OUTPUT, render
from storyboard import picture

GALLERY = ROOT / 'docs/preview/v5.1'
FILM = OUTPUT / '快晴 V5.1 - 全片.mp4'
FRAMES = {
    'rain': 3, 'lead': 40, 'sa': 100.2, 'yo': 100.55, 'na': 100.95, 'ra': 101.5,
    'flight': 110, 'solo': 142, 'rose': 196.5, 'smile': 220, 'beacon': 237.5,
    'return': 260, 'rest': 262,
}
SCENES = {
    'puddles': 3, 'flowers': 20, 'chime': 32, 'porch': 50, 'arcade': 89,
    'bench': 91.5, 'before': 100.95, 'after': 101.6, 'roofs': 103.26,
    'sails': 110, 'turn': 117.5, 'wing': 131.6, 'threshold': 151, 'stairs': 177,
    'blue-hour': 188, 'dusk': 207, 'clouds': 220, 'lighthouse': 237.5,
    'afterglow': 248, 'landing': 261.7,
}
BOARDS = {'harbour-study': 1, 'palettes': 2, 'colour-script': 3}


def preview(im, stem, width, quality=86):
    GALLERY.mkdir(parents=True, exist_ok=True)
    if im.width > width:
        im = im.resize((width, round(im.height*width/im.width)), Image.Resampling.LANCZOS)
    im.save(GALLERY / f'{stem}.webp', quality=quality, method=5)


def frame(t):
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-ss', str(t), '-i', str(FILM),
        '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24',
        '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-',
    ])
    return Image.open(BytesIO(data)).convert('RGB')


def clean_plates(work, times):
    missing = [t for t in times if not any((work/'originals').glob(f'frame-*-{t}.png'))]
    if missing:
        render(work, 'originals', missing)


def archives(work):
    folder = work/'legacy'
    for number in range(1, 6):
        name = f'cover-{number:02}'
        path = folder / f'{name}.jpg'
        if not path.exists():
            subprocess.run(['gh', 'release', 'download', 'v4.6', '--pattern', path.name,
                            '--dir', str(folder)], cwd=ROOT, check=True)
        with Image.open(path) as im:
            preview(im, f'v46-{name}', 960)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--only', choices=['film', 'scenes', 'studies', 'archives'])
    args = parser.parse_args()
    work = args.work.resolve()
    work.mkdir(exist_ok=True, parents=True)
    if args.only in (None, 'film'):
        for name, t in FRAMES.items():
            preview(frame(t), 'film-'+name, 1920, 89)
    if args.only in (None, 'scenes'):
        clean_plates(work, SCENES.values())
        for name, t in SCENES.items():
            preview(picture(work, t, 1920), 'scene-'+name, 1920)
    if args.only in (None, 'studies'):
        for name, index in BOARDS.items():
            path, = OUTPUT.glob(f'{index:02} *.jpg')
            with Image.open(path) as im:
                preview(im, name, 2880, 88)
    if args.only in (None, 'archives'):
        archives(work)


if __name__ == '__main__':
    main()
