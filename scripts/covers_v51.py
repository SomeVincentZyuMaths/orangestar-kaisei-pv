"""Compose eight upload covers from clean Three.js plates and the actual score."""
from functools import lru_cache
import argparse
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

from gallery_v51 import ROOT, OUTPUT, SCENES, clean_plates, frame, picture, preview

DEST = OUTPUT / '封面'
NAMES = ['群青掠海', '暮色航迹', '金鱼风铃', '三把吉他', '夏日三景', '灯塔来信', '晴空钟楼', '薄荷汽水']
PAPER = '#fff8de'
INK = '#112d50'
ORANGE = '#ff713d'
SIZE = (1920, 1080)
FONTS = Path('C:/Windows/Fonts')
MINCHO = ROOT/'src/assets/fonts/ShipporiMincho-Bold.ttf'
SERIF = FONTS/'georgiai.ttf'
SANS = FONTS/'NotoSansSC-VF.ttf'


@lru_cache(maxsize=48)
def font(face, size):
    result = ImageFont.truetype(str(face), size)
    if face == SANS:
        result.set_variation_by_axes([690])
    return result


def label(im, x, y, text, size, color, face=MINCHO, anchor='mm'):
    ImageDraw.Draw(im).text((x, y), text, font=font(face, size), fill=color, anchor=anchor)


def gradient(im, color, stops, vertical=False):
    n = im.height if vertical else im.width
    ramp = np.interp(np.linspace(0, 1, n), *zip(*stops))
    mask = Image.fromarray(np.rint(255*ramp).astype('uint8').reshape((-1, 1) if vertical else (1, -1)))
    im.paste(color, (0, 0, *im.size), mask.resize(im.size))


def sparkle(im, x, y, radius, color):
    # A four-pointed reflection with curved shoulders, like the glints on the sea.
    points = []
    for n in range(120):
        a = n * math.tau / 120
        points.append((x + .84*radius*math.cos(a)**3, y + radius*math.sin(a)**3))
    ImageDraw.Draw(im).polygon(points, color)


def credits(im, x, y, color, size=58):
    left, right = 'Orangestar', '初音ミク'
    small = round(.68*size)
    width = font(SERIF, size).getlength(left) + font(MINCHO, size).getlength(right)
    width += font(SERIF, small).getlength('feat.') + size*.9
    label(im, x-width/2, y, left, size, color, SERIF, 'lm')
    label(im, x-width/2+font(SERIF, size).getlength(left)+size*.43, y+3,
          'feat.', small, color, SERIF, 'lm')
    label(im, x+width/2, y-3, right, size, color, MINCHO, 'rm')


def voyage(im):
    gradient(im, '#002555', [(0, 0), (.42, 0), (.73, .56), (1, .80)], True)
    label(im, 750, 732, '快', 362, PAPER)
    label(im, 1166, 732, '晴', 362, PAPER)
    sparkle(im, 956, 715, 48, '#ffbc68')
    credits(im, 960, 967, 'white', 62)
    for x in [385, 1328]:
        ImageDraw.Draw(im).line((x, 968, x+207, 968), fill='#a1e9ff', width=2)
    return im


def sunset(im):
    gradient(im, '#ffe1c2', [(0, .25), (.5, .06), (.72, 0)])
    # The diagonal between the two glyphs continues in the direction of the wing.
    label(im, 334, 297, '快', 425, '#322557')
    label(im, 737, 435, '晴', 425, '#322557')
    sparkle(im, 585, 184, 61, '#ff6039')
    label(im, 660, 166, 'Kaisei', 73, '#782c46', SERIF, 'lm')
    gradient(im, '#191243', [(0, 0), (.61, 0), (.96, .76)], True)
    credits(im, 509, 917, PAPER, 66)
    return im


def chime(im):
    im = ImageOps.fit(im.crop((355, 19, 1735, 795)), SIZE, method=Image.Resampling.LANCZOS)
    gradient(im, '#081c31', [(0, .86), (.23, .67), (.60, 0)])
    label(im, 347, 316, '快', 392, PAPER)
    label(im, 347, 730, '晴', 392, PAPER)
    draw = ImageDraw.Draw(im)
    draw.line((605, 145, 605, 930), fill='#f6c886', width=3)
    for i, c in enumerate('初音ミク'):
        label(im, 697, 220+82*i, c, 73, PAPER)
    text = Image.new('RGBA', (400, 104))
    label(text, 200, 45, 'Orangestar', 62, '#ffcf87', SERIF)
    text = text.transpose(Image.Transpose.ROTATE_270)
    im.paste(text, (638, 552), text)
    return im


def score(im):
    # Preserve the exact spacing of the pitch, lead, echo and chord tracks.
    score = frame(110).crop((0, 469, 1920, 833))
    im = ImageOps.fit(im.crop((173, 280, 1920, 1080)), SIZE, method=Image.Resampling.LANCZOS,
                      centering=(.15, .5))
    gradient(im, '#031f41', [(.21, 0), (.45, .84), (.77, .98)])
    gradient(im, '#031f41', [(0, 0), (.50, 0), (.67, .66)], True)
    im.paste(score, (0, 716))
    ImageDraw.Draw(im).line((0, 716, 1920, 716), '#70ded9', width=4)
    label(im, 1115, 264, '快晴', 330, PAPER)
    label(im, 1620, 240, '编曲', 111, '#ffca73', SANS)
    label(im, 1620, 380, '可视化', 93, '#ffca73', SANS)
    credits(im, 1325, 555, '#c7f3ec', 64)
    return im


def triptych(rain, day, dusk):
    im = Image.new('RGB', SIZE, '#f7f3e7')
    for i, (photo, focus) in enumerate([(rain,.85), (day,.39), (dusk,.65)]):
        cell = ImageOps.fit(photo, (600, 692), method=Image.Resampling.LANCZOS, centering=(focus, .5))
        im.paste(cell, (44+616*i, 43))
    label(im, 344, 886, '快晴', 279, INK)
    sparkle(im, 690, 895, 63, ORANGE)
    label(im, 823, 854, 'Orangestar', 111, INK, SERIF, 'lm')
    label(im, 830, 977, 'feat.', 55, INK, SERIF, 'lm')
    label(im, 955, 972, '初音ミク', 66, INK, MINCHO, 'lm')
    draw = ImageDraw.Draw(im)
    for i, shade in enumerate(['#cc8043', '#007dc6', '#42c7ba', '#5e5389', '#e8a150']):
        draw.rectangle((1508+72*i, 947, 1578+72*i, 988), shade)
    return im


def postcard(im):
    paper = Image.new('RGB', SIZE, '#fff6de')
    im = ImageOps.fit(im.crop((0, 0, 1340, 1080)), (1100, 986), method=Image.Resampling.LANCZOS)
    paper.paste(im, (47, 47))
    draw = ImageDraw.Draw(paper)
    draw.ellipse((1514, 130, 1774, 390), fill='#ff8759')
    label(paper, 1510, 422, '快晴', 312, '#174552')
    label(paper, 1510, 709, 'Orangestar', 88, '#174552', SERIF)
    label(paper, 1510, 828, 'feat. 初音ミク', 58, '#174552')
    for i in range(3):
        draw.line([(1340+x, 941+12*i+6*math.sin(.041*x)) for x in range(342)], '#338488', 3)
    return paper


def noon(im):
    # Keep the silhouette of the clock tower clear of the title.
    gradient(im, '#ffffff', [(0, .29), (.4, .08), (.77, 0)])
    label(im, 228, 239, '快', 367, '#0c4571')
    label(im, 628, 239, '晴', 367, '#0c4571')
    sparkle(im, 426, 226, 40, ORANGE)
    credits(im, 445, 473, '#073653', 61)
    return im


def mint(im):
    gradient(im, '#004c65', [(.43, 0), (.72, .54), (1, .88)])
    label(im, 1443, 498, '快晴', 359, PAPER)
    credits(im, 1440, 780, 'white', 62)
    draw = ImageDraw.Draw(im)
    for x, y, r in [(1620, 188, 46), (1702, 243, 19), (1552, 277, 13)]:
        draw.ellipse((x-r, y-r, x+r, y+r), outline=PAPER, width=4)
    return im


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    args = parser.parse_args()
    work = args.work.resolve()
    sources = ['sails', 'clouds', 'chime', 'turn', 'puddles', 'after', 'dusk', 'lighthouse', 'roofs', 'wing']
    clean_plates(work, [SCENES[name] for name in sources])

    def still(name):
        return picture(work, SCENES[name], SIZE[0])

    covers = [
        voyage(still('sails')), sunset(still('clouds')), chime(still('chime')), score(still('turn')),
        triptych(still('puddles'), still('after'), still('dusk')), postcard(still('lighthouse')),
        noon(still('roofs')), mint(still('wing')),
    ]
    DEST.mkdir(exist_ok=True, parents=True)
    sheet = Image.new('RGB', (2984, 1148), '#101e2d')
    for i, (cover, name) in enumerate(zip(covers, NAMES, strict=True)):
        code = f'{i+1:02}'
        path = DEST/f'{code} {name}.jpg'
        cover.save(path, quality=95, optimize=True, subsampling=0)
        with Image.open(path) as saved:
            preview(saved, 'cover-'+code, 1120, 89)
        x, y = 30+(i%4)*740, 120+(i//4)*520
        sheet.paste(cover.resize((704,396), Image.Resampling.LANCZOS), (x, y))
        label(sheet, x, y+434, code, 30, '#ffba75', SERIF, 'lm')
        label(sheet, x+66, y+434, name, 31, '#f7f4eb', SANS, 'lm')
    label(sheet, 30, 53, '快晴', 63, PAPER, MINCHO, 'lm')
    label(sheet, 214, 60, 'Orangestar   feat.  初音ミク', 36, '#cce6ed', MINCHO, 'lm')
    label(sheet, 2954, 60, 'V5.1    /    1920 × 1080', 34, '#f8c17b', SERIF, 'rm')
    sheet.save(DEST/'00 封面总览.jpg', quality=93, subsampling=0, optimize=True)


if __name__ == '__main__':
    main()
