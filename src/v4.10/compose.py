"""Rebuild the rain terrace and flying credit, then print the V4.10 score."""
import argparse
from contextlib import ExitStack
import importlib.util
import json
from pathlib import Path
import subprocess
import sys

import av
import cv2
import numpy as np

SRC = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SRC/'v4.9'))
from render import FILM, audition, bgr, check, film, still, video_frames
from engrave import draw, ramp
from score import FPS, FRAMES, ROOT, Score, tabs
from header import CARDS, Header

OUTPUT = ROOT/'output/V4/V4.10'
TARGET = OUTPUT/'快晴 V4.10 - 雨台灯火全片.mp4'
REPLAY = OUTPUT/'快晴 V4.10 - 三吉他与贝斯纯合成回听.mp4'
CREDIT = 'GPT-6.2/6.3-Astra in Codex CLI'
RAIN_START, RAIN_END = round(44.8*FPS), round(56.15*FPS)
CREDIT_START = 258*FPS


def make_plates(work):
    command = ['node','src/v3/render.mjs','--version','4.2','--fps',str(FPS),
               '--picture-reel','--work-dir',str(work/'reels')]
    subprocess.run([*command,'--rain-terrace','--apricot-world-plate','--start','44.8',
                    '--end','56.15','--out',str(work/'rain.mp4')],cwd=ROOT,check=True)
    subprocess.run([*command,'--coda-world-plate','--visual-credit',CREDIT,
                    '--start','258','--end','264.308027','--out',str(work/'credits.mp4')],
                   cwd=ROOT,check=True)


def printed_plate(work):
    # Reuse the original typography, spectrum and end-of-song envelope, all
    # sampled at absolute song time, even though only two short reels are new.
    spec = importlib.util.spec_from_file_location('v47',SRC/'v4.7/render.py')
    v47 = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(v47)
    script = """
        import fs from 'node:fs';
        import {buildScore} from './src/v3.1/score.mjs';
        import {withEnglish} from './src/v4.1/english.mjs';
        import {writeSpectrum} from './src/v3.6/spectrum.mjs';
        await writeSpectrum(process.argv[1],process.argv[2],160);
        const lyrics=JSON.parse(fs.readFileSync('src/build/alignment.json'));
        console.log(JSON.stringify(withEnglish(buildScore(lyrics))));
    """
    lyrics = json.loads(subprocess.check_output(
        ['node','--input-type=module','-e',script,str(next((ROOT/'music').glob('*.mp3'))),
         str(work/'spectrum.bin')],cwd=ROOT))
    base = v47.Score(work)
    cards = list(CARDS)
    cards[4] = (44.8,55.19,('视觉制作',CREDIT,'Three.js'),
                ('编曲可视化','三吉他 TAB','贝斯与和声为音高估计 · 通鼓为音色推断'))
    base.header = Header([],cards)
    return base, Header(lyrics)


def reel(stack,path,count):
    media = stack.enter_context(av.open(str(path)))
    stream = video_frames(media)
    video = stream.codec_context
    if (video.width,video.height,stream.average_rate,stream.frames)!=(1920,1080,FPS,count):
        raise ValueError(f'Wrong size, duration or frame rate in {path}')
    return media.decode(stream)


class Edition:
    def __init__(self,work,stack,preview):
        self.work = work
        self.base, self.header = printed_plate(work)
        self.preview = preview
        if not preview:
            self.rain = reel(stack,work/'rain.mp4',RAIN_END-RAIN_START)
            self.credits = reel(stack,work/'credits.mp4',FRAMES-CREDIT_START)

    def plate(self,index,opening):
        if self.preview:
            return still(self.work/('rain.mp4' if opening else 'credits.mp4'),index/FPS)
        frame = next(self.rain if opening else self.credits)
        if abs(frame.time-index/FPS)>.001:
            raise ValueError(f'Plate drift at {index}')
        return bgr(frame)

    def __call__(self,source,score,i):
        t = i/FPS
        if i>=CREDIT_START:
            return self.base.draw(self.plate(i-CREDIT_START,False),t)
        opening = RAIN_START<=i<RAIN_END
        if opening:
            image = self.base.draw(self.plate(i-RAIN_START,True),t)
            # Recover the light lettering and pitch trace from the short vocal
            # pickup. Using the old strip verbatim would duplicate the skyline.
            if t>=55.55:
                top = int(score.top[i])-133
                shade = image[top-180:top+133]
                opacity = ramp(55.55,55.91,t)
                edge = np.clip(np.arange(len(shade),dtype='f')/55,0,1)
                alpha = (edge*.52*opacity)[:,None,None]
                shade[:] = shade*(1-alpha)+np.array([47,35,19])*alpha
                staff = source[top:top+133]
                luminance = cv2.cvtColor(staff,cv2.COLOR_BGR2GRAY).astype('f')
                detail = luminance-cv2.GaussianBlur(luminance,(0,0),4.5)
                mask = np.clip((detail-17)/28,0,1)*np.clip((staff[:,:,1].astype('f')-123)/32,0,1)
                mask[:41,266:] = 0
                mask[:,266:820] = 0
                mask *= opacity
                mask = cv2.dilate(mask,np.ones((3,3),dtype='u1'))
                band = image[top:top+133]
                cv2.line(band,(872,8),(872,124),(132,149,152),1,cv2.LINE_AA)
                cv2.blendLinear(band,staff,1-mask,mask,dst=band)
                if t>=55.98:
                    ink,amount = self.header.frame(t)
                    area = image[top-156:top]
                    coverage = np.clip((ink.max(axis=2).astype('f')-self.header.blank.max(axis=2))/103,0,1)
                    coverage *= amount
                    cv2.blendLinear(area,ink,1-coverage,coverage,dst=area)
            source = image
        return draw(source,score,i,serif=True,clean_plate=opening)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('work',type=Path)
    parser.add_argument('--reuse-plates',action='store_true')
    parser.add_argument('--stills',nargs='+',type=float)
    parser.add_argument('--encoder',choices=['nvenc','cpu'],default='nvenc')
    args = parser.parse_args()
    work = args.work.resolve()
    work.mkdir(parents=True,exist_ok=True)
    check(FILM)
    cv2.setNumThreads(3)
    if not args.reuse_plates:
        make_plates(work)
    score = Score(tabs(work))
    with ExitStack() as stack:
        edition = Edition(work,stack,bool(args.stills))
        if args.stills:
            for t in args.stills:
                frame = edition(still(FILM,t),score,round(t*FPS))
                cv2.imencode('.png',frame)[1].tofile(work/f'view-{t:g}.png')
            return
        OUTPUT.mkdir(parents=True,exist_ok=True)
        film(score,work,args.encoder,TARGET,edition)
    audition(score,work,TARGET,REPLAY)


if __name__=='__main__':
    main()
