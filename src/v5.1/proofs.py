"""Three.js colour proofs. Run with uv run --with pillow --with opencv-python-headless python -B src/v5.1/proofs.py WORK."""
import argparse
from functools import lru_cache
from pathlib import Path
import shutil
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from color import GRADES,grade

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'output/V5/V5.1'
SEA = [(108, '岬角'), (110, '掠海'), (237.5, '灯塔')]
SCENES = [(3, '雨巷'), (103.6, '放晴'), (110, '掠海'), (237.5, '灯塔'), (261.7, '尾奏')]
PAPER = '#f4f3ed'
LABEL = '#b4bec6'
GOLD = '#f7cd97'
BACK = '#16191d'
FONTS = Path('C:/Windows/Fonts')


def render(work, folder, shots):
    command = ['node', 'src/v3/render.mjs', '--version', '4.2', '--rain-terrace',
               '--picture-reel', '--clean-scene', '--size', '3840x2160', '--fps', '60',
               '--work-dir', str(work/'reels'), '--still-dir', str(work/folder),
               '--stills', ','.join(str(t) for t in shots)]
    if folder == 'originals':
        command.append('--summer-bay')
    editions = [ROOT/'output/V5/V5.0'/name for name in ('local','public')]
    required = ('timing.json','spectrum.bin','arrangement.bin')
    data = next((p for p in editions if all((p/name).is_file() for name in required)), None)
    if data:
        command.extend(['--scene-data', str(data)])
    elif (editions[0]/'spectrum.bin').is_file():
        command.extend(['--spectrum-file', str(editions[0]/'spectrum.bin')])
    three = next((p/'three' for p in editions if (p/'three/three.module.js').is_file()), None)
    if three:
        command.extend(['--three-dir', str(three)])
    subprocess.run(command, cwd=ROOT, check=True)


def shot(work, folder, t):
    matches = list((work/folder).glob(f'frame-*-{t}.png'))
    if len(matches) != 1:
        raise ValueError(f'Expected one still for {folder} at {t}s, got {matches}')
    return matches[0]


def stamp(t):
    minutes, seconds = divmod(t, 60)
    return f'{int(minutes):02}:{seconds:04.1f}'


@lru_cache(maxsize=24)
def font(style, size):
    if style == 'serif':
        face = ImageFont.truetype(str(FONTS/'NotoSerifSC-VF.ttf'), size)
        face.set_variation_by_axes([570])
        return face
    name = {'italic': 'georgiai.ttf', 'sans': 'msyh.ttc', 'mono': 'consola.ttf'}[style]
    return ImageFont.truetype(str(FONTS/name), size)


def label(draw, x, y, text, size, style='sans', color=PAPER, anchor='lm'):
    draw.text((x,y), text, font=font(style,size), fill=color, anchor=anchor)


def sheet(width, height, name, caption):
    canvas = Image.new('RGB', (width,height), BACK)
    draw = ImageDraw.Draw(canvas)
    label(draw, 60, 90, '快晴', 81, 'serif')
    label(draw, 270, 96, name, 43, 'serif')
    label(draw, width-228, 102, caption, 30, 'sans', LABEL, 'rm')
    label(draw, width-60, 99, 'V5.1', 47, 'italic', GOLD, 'rm')
    draw.line((60,175,width-60,175), '#444b53', 2)
    return canvas, draw


def place(canvas, path, x, y, width):
    with Image.open(path) as source:
        if source.width*9 != source.height*16:
            raise ValueError(f'Unexpected aspect ratio for {path}')
        canvas.paste(source.resize((width,width*9//16), Image.Resampling.LANCZOS), (x,y))


def sea_proof(work):
    directory = OUTPUT/'海上建模'
    directory.mkdir(parents=True, exist_ok=True)
    w, gap = 1536, 22
    h = w*9//16
    x, y = 248, 292
    width = x+2*w+gap+60
    board, draw = sheet(width, y+(h+gap)*len(SEA)+38, '海上建模与光影', '相同机位  /  相同时间')
    for j, title in enumerate(['V5.0', 'V5.1']):
        left = x+j*(w+gap)
        label(draw,left,232,title,43,'italic',GOLD if j else PAPER)
        label(draw,left+153,234,['原场景','新场景'][j],36,'serif')
    for i,(t,name) in enumerate(SEA):
        row = y+i*(h+gap)
        label(draw,60,row+h//2-30,name,45,'serif')
        label(draw,60,row+h//2+36,stamp(t),30,'mono',LABEL)
        current = shot(work,'originals',t)
        shutil.copyfile(current, directory/f'{i+1:02}  {name}  {stamp(t).replace(":","m")}s  V5.1.png')
        place(board,shot(work,'legacy',t),x,row,w)
        place(board,current,x+w+gap,row,w)
    board.save(OUTPUT/'01 快晴 V5.1 海上建模对照.jpg',quality=96,subsampling=0)


def palette(draw, x, y, width, j):
    preset = GRADES[j]
    label(draw,x,y,chr(65+j),47,'italic',GOLD)
    label(draw,x+66,y,preset.name,43,'serif')
    label(draw,x+280,y+3,preset.description,31,'sans',LABEL)
    for i,tone in enumerate(preset.tones[1:7]):
        left = x+width-6*37+i*37
        draw.rectangle((left,y-11,left+36,y+11),'#'+tone)


def color_proof(work):
    # Every column shares one transform across the five lighting conditions.
    w, gap = 960,18
    h = w*9//16
    x, y = 248,292
    width = x+len(GRADES)*(w+gap)-gap+60
    height = y+len(SCENES)*(h+gap)+42
    board, draw = sheet(width,height,'调色矩阵','横向看调色  /  纵向看分镜')
    for j in range(len(GRADES)):
        palette(draw,x+j*(w+gap),232,w,j)
    for i,(t,name) in enumerate(SCENES):
        row = y+i*(h+gap)
        label(draw,60,row+h//2-30,name,45,'serif')
        label(draw,60,row+h//2+36,stamp(t),30,'mono',LABEL)
        folder = OUTPUT/'调色候选'/f'{i+1:02}  {name}  {stamp(t).replace(":","m")}s'
        folder.mkdir(parents=True,exist_ok=True)
        with Image.open(shot(work,'originals',t)) as capture:
            source = np.asarray(capture.convert('RGB').resize((2560,1440),Image.Resampling.LANCZOS))
        for j,preset in enumerate(GRADES):
            frame = Image.fromarray(grade(source,preset))
            frame.save(folder/f'{chr(65+j)}  {preset.name}  V5.1.png',compress_level=2)
            board.paste(frame.resize((w,h),Image.Resampling.LANCZOS),(x+j*(w+gap),row))
        print(name,stamp(t),flush=True)
    board.save(OUTPUT/'02 快晴 V5.1 调色矩阵.jpg',quality=97,subsampling=0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('--reuse',action='store_true',help='Use existing 4K captures for these timestamps')
    args = parser.parse_args()
    cv2.setNumThreads(4)
    work = args.work.resolve()
    if not args.reuse:
        render(work, 'legacy', [t for t,_ in SEA])
        render(work, 'originals', sorted({t for t,_ in SEA+SCENES}))
    sea_proof(work)
    color_proof(work)


if __name__ == '__main__':
    main()
