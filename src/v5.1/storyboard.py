"""Render a single V5.1 colour script with a waveform and timed grade changes."""
import argparse
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw

from color import GRADES, grade
from proofs import BACK, LABEL, OUTPUT, PAPER, ROOT, label, render, shot


DURATION = 264.308027
RELEASE = 101.174
ROUTE = 'CABDC'
INK = {'C': '#ffc682', 'A': '#66baff', 'B': '#7aead3', 'D': '#d7adff'}
STILLS = [3, 110, 131.6, 201.3, 261.7]
SYLLABLES = [(100.19, 'さ'), (100.492, 'よ'), (100.813, 'な'), (RELEASE, 'ら')]
CLEAR_SKY = 103.26
# The last close-up is taken just before the cut back to the terrace.
DISSOLVES = [
    ((126.03, 129.155, 132.28), '吉他间奏', '第一段人声收尾，海水由深蓝转青绿。', '白帆和纸翼依然明亮。'),
    ((169.01, 177.125, 185.24), '暮色渐深', '云底渐渐染紫，地平线泛起粉光。', '第二次副歌里，海面依然是蓝的。'),
    ((225.45, 232.92, 240.38), '灯塔与归途', '夕光从灯塔漫向海面，再落到纸翼上。', '这抹暖金呼应开头雨巷里的窗灯。'),
]
WIDTH, MARGIN = 3840, 80
RIGHT = WIDTH-MARGIN
TARGET = OUTPUT/'03 快晴 V5.1 全曲色彩分镜.jpg'


def clock(t, digits=2):
    minute, second = divmod(t, 60)
    return f'{int(minute):02}:{second:0{digits+3}.{digits}f}'


def ease(t, a, b):
    u = min(1, max(0, (t-a)/(b-a)))
    return u*u*(3-2*u)


def transition(t):
    # Follow the fast light front in light.glsl, then the slower exposure
    # rise of weather() in v3.6/direction.js.
    if t < DISSOLVES[0][0][0]:
        front = ease(t, RELEASE-.021, RELEASE+.021)
        exposure = ease(t, RELEASE, 101.55)
        return 'C', 'A', .76*front+.24*exposure
    for i, ((start, _, end), *_) in enumerate(DISSOLVES, 1):
        if t <= end:
            return ROUTE[i], ROUTE[i+1], ease(t, start, end)
    return 'C', 'C', 0


def tint(t):
    a,b,u = transition(t)
    left,right = [bytes.fromhex(INK[key][1:]) for key in (a,b)]
    return tuple(round(x+(y-x)*u) for x,y in zip(left,right))


def picture(work, t, width):
    a,b,u = transition(t)
    with Image.open(shot(work, 'originals', t)) as raw:
        size = (min(width*2,2560), min(width*2,2560)*9//16)
        source = np.asarray(raw.convert('RGB').resize(size, Image.Resampling.LANCZOS))
    # Both grades use this exact frame. The changing palette never blends
    # neighbouring moments of the flight, so the paper keeps a crisp edge.
    def look(key):
        return grade(source, GRADES[ord(key)-ord('A')])
    if 0 < u < 1:
        pixels = cv2.addWeighted(look(a),1-u,look(b),u,0)
    else:
        pixels = look(b if u == 1 else a)
    return Image.fromarray(pixels).resize((width,round(width*9/16)),Image.Resampling.LANCZOS)


def waveform(draw, center):
    audio = ROOT/'music/快晴 - Orangestar,初音ミク.mp3'
    rate = 12000
    raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(audio),'-ac','1',
                                   '-ar',str(rate),'-f','f32le','pipe:1'])
    signal = np.frombuffer(raw, dtype='<f4')
    if abs(len(signal)/rate-DURATION) > .05:
        raise ValueError('Audio length does not match the V5.1 timeline')
    span = RIGHT-MARGIN
    columns = span//4
    edges = np.linspace(0,len(signal),columns+1,dtype=int)
    power = np.sqrt(np.add.reduceat(signal*signal,edges[:-1])/np.diff(edges))
    # Emphasise variation within the limited dynamic range of the mastered mix.
    power = np.clip(power/np.percentile(power,99),0,1)**2.6
    for j,rms in enumerate(power):
        x = MARGIN+j*4
        height = max(1,round(59*rms))
        draw.rectangle((x,center-height,x+2,center+height),tint(DURATION*j/columns))
    for t in [0, RELEASE, *(part[0][0] for part in DISSOLVES), DURATION]:
        x = MARGIN+round(span*t/DURATION)
        anchor = 'lm' if t==0 else 'rm' if t==DURATION else 'mm'
        draw.line((x,center-65,x,center+72),fill='#e1e7ec',width=2)
        label(draw,x,center+107,clock(t,3 if t==RELEASE else 2),32,'mono',PAPER,anchor)


def annotated(board, work, t, x, y, width, word=''):
    photo = picture(work,t,width)
    draw = ImageDraw.Draw(photo,'RGBA')
    for dy in range(145):
        alpha = round(197*(1-dy/145)**1.55)
        draw.line((0,photo.height-1-dy,width,photo.height-1-dy),fill=(5,11,20,alpha))
    baseline = photo.height-53
    if word:
        if word.isascii():
            label(draw,35,baseline-19,word,78,'italic')
        else:
            label(draw,28,baseline-6,word,68,'serif')
    label(draw,width-30,baseline,clock(t,3 if word else 2),37,'mono',PAPER,'rm')
    board.paste(photo,(x,y))


def change(draw, x, y, a, b):
    label(draw,x,y,a,68,'italic',INK[a])
    draw.line((x+76,y+8,x+161,y+8),fill=LABEL,width=3)
    draw.line((x+142,y-6,x+161,y+8,x+142,y+22),fill=LABEL,width=3)
    label(draw,x+191,y,b,68,'italic',INK[b])


def compose(work):
    board = Image.new('RGB',(WIDTH,3890),BACK)
    draw = ImageDraw.Draw(board)
    label(draw,MARGIN,102,'快晴',107,'serif')
    label(draw,368,114,'全曲色彩分镜',53,'serif')
    label(draw,RIGHT-222,113,'Orangestar  feat.  初音ミク',40,'serif',LABEL,'rm')
    label(draw,RIGHT,110,'V5.1',56,'italic',PAPER,'rm')
    for j,(key,t) in enumerate(zip(ROUTE,STILLS)):
        x=MARGIN+j*740
        board.paste(picture(work,t,720),(x,221))
        draw.rectangle((x,626,x+719,632),fill=INK[key])
        label(draw,x+9,698,key,65,'italic',INK[key])
        label(draw,x+91,699,GRADES[ord(key)-ord('A')].name,47,'serif')
        label(draw,x+680,701,clock(t),35,'mono',LABEL,'rm')
    waveform(draw,852)
    draw.line((MARGIN,1020,RIGHT,1020),'#41464e',2)
    change(draw,MARGIN,1092,'C','A')
    label(draw,380,1098,'「さよなら」',58,'serif')
    label(draw,RIGHT,1098,'前三个音，光沿着湿石板铺开。唱到「ら」，天就晴了。',42,'sans',PAPER,'rm')
    for j,(t,word) in enumerate(SYLLABLES):
        annotated(board,work,t,MARGIN+(j%2)*924,1176+(j//2)*524,904,word)
    annotated(board,work,CLEAR_SKY,1928,1176,1832,'I love you')
    for j,(times,title,line1,line2) in enumerate(DISSOLVES):
        y = 2264+j*536
        draw.line((MARGIN,y-27,RIGHT,y-27),'#41464e',2)
        change(draw,MARGIN,y+76,ROUTE[j+1],ROUTE[j+2])
        label(draw,MARGIN+306,y+83,f'{times[2]-times[0]:.2f} s',40,'mono',LABEL)
        label(draw,MARGIN,y+189,title,58,'serif')
        label(draw,MARGIN,y+305,line1,40,'sans')
        label(draw,MARGIN,y+373,line2,40,'sans')
        for k,t in enumerate(times):
            annotated(board,work,t,1160+872*k,y,856)
    OUTPUT.mkdir(parents=True,exist_ok=True)
    board.save(TARGET,quality=97,subsampling=0)
    print(TARGET)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('--reuse',action='store_true')
    args=parser.parse_args()
    work=args.work.resolve()
    cv2.setNumThreads(4)
    if not args.reuse:
        samples = [*STILLS,*(t for t,_ in SYLLABLES),CLEAR_SKY]
        samples.extend(t for times,*_ in DISSOLVES for t in times)
        render(work,'originals',sorted(samples))
    compose(work)
