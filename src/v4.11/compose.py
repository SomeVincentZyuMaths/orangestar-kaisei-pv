"""Reprint the scrolling score at 60 fps over the V4.10 master and both replays."""
import argparse
from functools import lru_cache
import json
import os
from pathlib import Path
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v4.9'))
from render import check, display, film, still
from score import FPS, HEAD, LEFT, RIGHT, ROOT, Score, Sequence, tabs
from layout import ease
from engrave import (AA, HEAD_COLOR, MINT, SHADOW, WHITE, color, draw, lettering,
                     mix, ramp, rule, shine, text)

SOURCE = ROOT / 'output/V4/V4.10'
OUTPUT = ROOT / 'output/V4/V4.11'
MASTER = SOURCE / '快晴 V4.10 - 雨台灯火全片.mp4'
TARGET = OUTPUT / '快晴 V4.11 - 匀速流谱全片.mp4'
REPLAYS = [SOURCE / '快晴 V4.10 - 三吉他与贝斯纯合成回听.mp4',
           SOURCE / '快晴 V4.10 - Miku 风铃主旋律与三吉他贝斯回听.mp4']
STEP = 3
ACCENT = color('ffdc9b')
NAMES = ('C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B')


@lru_cache(maxsize=15)
def symbol(lane, radius):
    # Sample the same distance field on both axes, including the antialiased rim.
    x = np.arange(-9, 10, dtype='f')
    y = x[:, None]
    distance = np.hypot(x, y)
    if lane == 0:
        edge = distance - radius - .65
    elif lane == 1:
        edge = (np.abs(x) + np.abs(y) - radius - 1) / np.sqrt(2)
    elif lane == 2:
        edge = np.maximum(np.abs(np.abs(x) - np.abs(y)) / np.sqrt(2) - .78,
                          np.maximum(np.abs(x), np.abs(y)) - radius - .3)
    else:
        edge = np.minimum(distance - radius, abs(distance - radius - 3) - .7)
    return np.clip(.5 - edge, 0, 1).astype('f')[:, :, None]


def vocal_y(pitch):
    # Same 133 px row and register as the Three.js vocal staff.
    return 16 + (85 - (pitch - 54) * 2.52) * 99 / 98


def vocal_cues(pitch, speed):
    # Reuse the film's sung groups and corrected English word boundaries.
    js = """
    import fs from 'node:fs';
    import {buildScore} from './src/v3.1/score.mjs';
    const score = buildScore(JSON.parse(fs.readFileSync('src/build/alignment.json')));
    console.log(JSON.stringify(score));
    """
    lines = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))
    cues = []
    for line in lines:
        ends = line['starts'][1:] + [line['t1']]
        for j, (start, end) in enumerate(zip(line['starts'], ends)):
            jp = line['rows'][0][j]['text'].strip()
            reading = line['rows'][2][j]['text'].strip()
            window = pitch[int(np.ceil(start*100)):int(min(end, start+.32)*100)+1]
            voiced = window[window > 0]
            y = round(vocal_y(voiced[0])) if len(voiced) else 55
            cues.append((start, end, jp, reading, max(33, min(y, 94))))

    # Give adjacent words disjoint rectangles on the timeline. Long readings
    # can borrow empty space before the onset, then narrow only if necessary.
    starts = [round(cue[0]*speed) for cue in cues]
    packed = []
    for i, cue in enumerate(cues):
        start, end, jp, reading, y = cue
        onset = starts[i]
        left = (starts[i-1]+onset)//2+2 if i else onset-200
        right = (onset+starts[i+1])//2-2 if i+1<len(cues) else onset+200
        if jp == reading:
            natural = lettering(jp,23,True)[0].shape[1]
        else:
            natural = max(lettering(jp,22,'japanese')[0].shape[1],lettering(reading,19,True)[0].shape[1])
        width = min(natural, right-left)
        x = max(left, min(onset-round(width*.35), right-width)) + width//2
        packed.append((start, end, jp, reading, y, x-onset, width))
    return Sequence(packed,speed)


def smooth(values, sigma):
    # A centred kernel keeps the animation aligned to the original musical time.
    kernel = cv2.getGaussianKernel(6*sigma+1,sigma)
    columns = values.astype(float).reshape(len(values),-1)
    return cv2.filter2D(columns,-1,kernel,borderType=cv2.BORDER_REPLICATE).reshape(values.shape)


def open_lanes(times, events, speed):
    # Merge rests that are too short to fold and reopen outside the viewport.
    lead = (RIGHT-HEAD)/speed + .12
    trail = (HEAD-LEFT)/speed + .12
    fade = 1.3
    sections = []
    for a,b,*_ in events:
        if sections and a-sections[-1][1] < lead+trail+2*fade+.8:
            sections[-1][1] = max(b,sections[-1][1])
        else:
            sections.append([a,b])
    level = np.zeros_like(times)
    for a,b in sections:
        opening = ease(a-lead-fade,a-lead,times)
        closing = ease(b+trail,b+trail+fade,times)
        level = np.maximum(level,opening*(1-closing))
    return level


def note_positions(score):
    # Resolve all heights in floating point. Rounding the top, each lane edge
    # and then the note separately can make a held note reverse direction.
    y = score.top_float + 40
    echo = 31*score.echo_open
    bottom = 863 - 34*score.tom_open - 18*score.release
    weights = score.activity.T * [1.04,1.17,1.]
    heights = (bottom-y-echo) / weights.sum(axis=1)
    edge1 = y + heights*weights[:,0]
    edge2 = edge1 + echo + heights*weights[:,1]
    edge2 += (779-edge2)*score.release
    lanes = [(y,edge1),(edge1+echo,edge2),(edge2,bottom)]
    keys = np.arange(128)
    result = []
    for lane,(start,stop) in enumerate(lanes):
        low,high = smooth(score.pitch_limits[lane],6).T
        settle = score.release if lane==2 else 0
        scale = (stop-start-12+settle)/(high-low)
        top = start+6-settle
        values = top[:,None] + (high[:,None]-keys)*scale[:,None]
        result.append(np.rint(values*16).astype(np.int16))
    return np.stack(result)


class RollingScore(Score):
    fixed_scroll = True
    speed = STEP * FPS

    def __init__(self, tab):
        super().__init__(tab)
        self.plate_top = self.top
        # Widen the visible time span without cutting delayed notes or forcing
        # a brief collapse between the opening lead and the first sung verse.
        self.activity = np.array([open_lanes(self.times,track.events,self.speed) for track in self.guitars])
        self.activity[:,self.times>251] = 1
        self.echo_open = open_lanes(self.times,self.echo.events,self.speed)
        self.tom_open = open_lanes(self.times,[e for e in self.drums.events if e[2]>=3],self.speed)
        opening = 133*ease(140.0,141.4,self.times)*(1-ease(142,143,self.times))
        plate_height = np.where(self.times<55,133,self.vocal_height)
        vocal = smooth(np.maximum(plate_height,opening),12)
        self.height = np.rint(vocal).astype(int)
        self.top_float = smooth(self.top-plate_height,4) + vocal
        self.top = np.rint(self.top_float).astype(int)
        self.note_y = note_positions(self)
        self.pitch = self.perf[:, 1] + self.perf[:, 0] / 256
        self.pitch[self.perf[:, 2] < .32 * 255] = 0
        self.words = vocal_cues(self.pitch,self.speed)
        self.trace = np.column_stack((np.rint(np.arange(len(self.pitch)) * self.speed / 100),
                                      np.rint(vocal_y(self.pitch)))).astype('i')
        self.breaks = np.flatnonzero(abs(np.diff(self.pitch)) >= 5.5) + 1

    def position(self, seconds, t):
        # Round each event once in world coordinates. Only the viewport moves.
        return HEAD + round(seconds * self.speed) - round(t * FPS) * STEP

    @staticmethod
    def drum_marker(frame, x, y, lane, radius, ink):
        alpha = symbol(lane, radius)
        tile = frame[y-9:y+10, x-9:x+10]
        tile[:] = tile * (1-alpha) + alpha * ink

    def lyrics(self, frame, t, y):
        for a, b, jp, latin, height, offset, width in self.words.visible(t):
            x = self.position(a, t) + offset
            english = jp == latin
            style = True if english else 'japanese'
            size = 23 if english else 22
            opacity = ramp(0, 38, min(x-LEFT, RIGHT-x) - width//2)
            if opacity <= 0:
                continue
            sung = ramp(a-.012, a+.018, t)
            active = sung * (1-ramp(b-.012, b+.061, t))
            ink = mix(mix(color('bbddd3'), WHITE, sung), ACCENT, active)
            text(frame,x,y+height-17,jp,size,ink,style,opacity,center=True,max_width=width)
            if not english:
                ink = mix(mix(color('abceca'), MINT, sung), ACCENT, active)
                text(frame,x,y+height+17,latin,19,ink,True,opacity,center=True,max_width=width)

    def vocal(self, frame, i, y):
        t = i / FPS
        for key in (60, 72, 84):
            row = y + round(vocal_y(key))
            rule(frame, LEFT, row, RIGHT, color('405961'))
            text(frame,229,row,f'C{key//12-1}',14,HEAD_COLOR)
        rule(frame,79,y+49,93,MINT,2)
        text(frame,105,y+49,'初音ミク',27,MINT,'japanese')
        cv2.line(frame,(HEAD,y+5),(HEAD,y+132),HEAD_COLOR,1,AA)

        # Absolute trace samples, split at breaths and octave jumps. The mint
        # curve, words, drum hits and chords all share the same integer origin.
        origin = HEAD - STEP*i
        a = max(0, round((LEFT-origin)*100/self.speed))
        b = min(len(self.pitch), round((RIGHT-origin)*100/self.speed)+1)
        lo, hi = self.breaks.searchsorted([a+1,b])
        cuts = [a, *self.breaks[lo:hi], b]
        points = self.trace[a:b] + np.array([origin,y],dtype='i')
        runs = [points[j-a:k-a] for j,k in zip(cuts,cuts[1:]) if k-j>1 and self.pitch[j]]
        cv2.polylines(frame,runs,False,SHADOW,5,AA)
        cv2.polylines(frame,runs,False,MINT,2,AA)
        p = self.pitch[round(t*100)]
        if p:
            key = round(p)
            text(frame,106,y+82,NAMES[key%12]+str(key//12-1),20,MINT)
            shine(frame,HEAD,y+round(vocal_y(p)),MINT,.92)
        self.lyrics(frame,t,y)

    def surface(self, frame, i, bottom):
        t = i / FPS
        top = int(self.top[i])
        pickup = ramp(55.26,55.55,t)
        height = round(self.height[i]*pickup)
        old_height = round(self.vocal_height[i]*pickup)
        start = min(top-height, int(self.plate_top[i])-old_height)
        # Recover the local colour of the glass without retaining any moving
        # ink. Fixed sampling dimensions prevent flicker as lanes fold.
        area = frame[start-7:bottom+6]
        edge = area[:12].copy()
        foot = area[-6:].copy()
        small = cv2.resize(area,(100,24),interpolation=cv2.INTER_AREA)
        small = cv2.GaussianBlur(small,(7,5),1.4)
        small = cv2.convertScaleAbs(small,alpha=.85,beta=1)
        area[:] = cv2.resize(small,(1920,len(area)),interpolation=cv2.INTER_LINEAR)
        for band, original in [(area[:12],edge),(area[-6:][::-1],foot[::-1])]:
            for j in range(len(band)):
                amount = ramp(0,len(band),j)
                cv2.addWeighted(band[j],amount,original[j],1-amount,0,dst=band[j])

        # Fade against clean glass, never against the previous printed row.
        opacity = ramp(55.55,55.91,t) * ramp(90,130,height)
        if opacity <= 0:
            return
        y = top-133
        background = frame[y:top].copy() if opacity < 1 else None
        self.vocal(frame,i,y)
        if background is not None:
            frame[y:top-height] = background[:133-height]
            row = frame[top-height:top]
            cv2.addWeighted(row,opacity,background[-height:],1-opacity,0,dst=row)


def composite(frame, score, index):
    draw(frame,score,index,serif=True,clean_plate=True)
    t = index/FPS
    if .03 < t < 251.65:
        # A short shutter on moving ink cuts strobing on high-contrast edges.
        # Protect the playhead and static labels. Filter drum symbols equally
        # in both directions so the Kick and Snare retain their proportions.
        top = int(score.top[index])
        if t >= 55.55:
            top -= int(score.height[index])
        for left,right in [(LEFT-6,HEAD-2),(HEAD+3,RIGHT+6)]:
            ink = frame[top:900,left:right]
            cv2.GaussianBlur(ink,(3,1),.68,dst=ink)
            drums = frame[900:968,left:right]
            cv2.GaussianBlur(drums,(3,3),.61,dst=drums)
    return frame


def interpolate_meter(frame, following, index):
    # Only the inherited middle reel holds each spectrum reading for two
    # frames. The intro and paper-plane epilogue already update at 60 Hz.
    if 56*FPS <= index < 236*FPS and index%2:
        band = frame[974:1064,76:1846]
        next_band = following[974:1064,76:1846]
        cv2.addWeighted(band,.5,next_band,.5,0,dst=band)


def replay(audio, work):
    target = OUTPUT / audio.name.replace('V4.10', 'V4.11')
    stage = work / 'replay.mp4'
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',str(TARGET),'-i',str(audio),
                    '-map','0:v:0','-map','1:a:0','-c','copy','-metadata',
                    'title='+target.stem.replace(' - ',' · '),'-movflags','+faststart',str(stage)],check=True)
    check(stage)
    os.replace(stage,target)
    display(target)
    print(target,flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work',type=Path)
    parser.add_argument('--stills',nargs='+',type=float)
    parser.add_argument('--encoder',choices=['nvenc','cpu'],default='nvenc')
    parser.add_argument('--replays-only',action='store_true')
    args = parser.parse_args()
    work = args.work.resolve()
    work.mkdir(parents=True,exist_ok=True)
    cv2.setNumThreads(3)
    if not args.replays_only:
        check(MASTER)
        score = RollingScore(tabs(work))
        if args.stills:
            for t in args.stills:
                i = round(t*FPS)
                pixels = composite(still(MASTER,i/FPS),score,i)
                cv2.imencode('.png',pixels)[1].tofile(work/f'new{t:g}.png')
            return
        OUTPUT.mkdir(parents=True,exist_ok=True)
        film(score,work,args.encoder,TARGET,composite,source=MASTER,between_frames=interpolate_meter)
    check(TARGET)
    for audio in REPLAYS:
        check(audio)
        replay(audio,work)


if __name__ == '__main__':
    main()
