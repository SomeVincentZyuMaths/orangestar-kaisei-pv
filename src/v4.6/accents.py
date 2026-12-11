"""Intersection lights use the V4.4 staff coordinates and transcription."""
import json
import subprocess
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from layout import BEAT, FIRST, FPS, H, ease, layout

CURSOR = round(266 + .385 * (1840 - 266))
COLORS = ['f6c982','eab497','a5dbcc','a6c6ed','e9a890','ddc986','adcbd7']


def credit_card(root, lines):
    card = Image.new('RGBA', (750, 186))
    draw = ImageDraw.Draw(card)
    for y, size, color, words in lines:
        font = ImageFont.truetype(str(root/'src/assets/fonts/ShipporiMincho-Regular.ttf'), size)
        draw.text((22,y), words, font=font, fill=color, stroke_width=1, stroke_fill='#273b40')
    pixels = np.array(card)
    return pixels[:,:,:3][:,:,::-1].copy(), pixels[:,:,3:4].astype('f')/255


class ScoreAccents:
    def __init__(self, root, work, frames, music, perf, lyrics,fps=FPS):
        path = work/'tab.json'
        subprocess.run([sys.executable,str(root/'src/v4.3/read_tab.py'),str(path)],check=True)
        tab = json.loads(path.read_text(encoding='utf-8'))
        self.fps=fps
        times, top, source, vocal, oldinst, bottom, activity = layout(frames,music,perf,lyrics,tab,fps)
        join = ease(233.5,238.4,times)
        self.starts = top + np.rint(156*(1-join)+(vocal-source)*join).astype(int) + oldinst-vocal
        self.bottom = bottom
        self.activity = activity
        self.music = music
        self.perf = perf
        self.events = [[] for _ in times]
        for lane, notes in enumerate(tab):
            pitches = [n for _,_,n,_ in notes]
            low, high = min(pitches), max(pitches)
            for beat,duration,pitch,_ in notes:
                start = FIRST+beat*BEAT
                end = start+duration*BEAT-2/((1840-266)/6.65)
                y = 104-round(90*(pitch-low)/max(1,high-low))
                for i in range(max(0,int(np.ceil(start*fps))),min(frames,int(np.floor(end*fps))+1)):
                    self.events[i].append((lane,y,.58+.42*np.exp(-(times[i]-start)/.11)))
        axis = np.arange(-12,13)
        rr = axis[:,None]**2+axis[None,:]**2
        self.mask = (.50*np.exp(-rr/49)+.49*np.exp(-rr/7))[:,:,None].astype('f')
        self.core = np.exp(-rr/5)[:,:,None].astype('f')
        self.colors = [np.array(list(bytes.fromhex(c))[::-1]) for c in COLORS]
        self.cards = [
            (244.4,251.4,credit_card(root,[(0,49,'#ffecd1','快晴'),(77,30,'#fff5e5','作詞・作曲　Orangestar'),(125,29,'#e6f3ef','歌唱　初音ミク')])),
            (251.6,260.9,credit_card(root,[(0,31,'#ffecd1','Guitar TAB　財前瑞樹'),(48,25,'#fff5e5','『快晴』三声部ギター TAB'),(105,30,'#e6f3ef','映像制作　GPT-6.2-Astra in Codex')]))]

    def draw(self, image, i):
        t = i/self.fps
        if t >= 240.6:
            for start,end,(rgb,alpha) in self.cards:
                if start <= t < end:
                    a = alpha*ease(start,start+.85,t)*(1-ease(end-.85,end,t))
                    patch = image[775:961,108:858]
                    patch[:] = patch*(1-a)+rgb*a
            return
        y = self.starts[i]
        band = self.bottom[i]-y
        if band <= 0:return
        reserve = np.array([46,24,24,25])*min(1,band/185)
        weights = np.array([1.06,1.12,1.])*self.activity[:,i]
        if weights.sum()<.01:weights=np.array([1.,1.,0.])
        bounds = np.rint(np.r_[0,np.cumsum(np.r_[(band-reserve.sum())*weights/weights.sum(),reserve])]).astype(int)
        events = list(self.events[i])
        k = int(np.floor(t*50))+1
        if k<len(self.music) and self.music[k,5]>=39 and self.music[k-1,5]>=34:
            pos = np.interp(t*50,[k-1,k],self.music[k-1:k+1,4])
            events.append((3,104-88*pos/255,.78))
        j = round(t*100)
        for lane in range(4,7):
            hits = np.flatnonzero(self.perf[max(0,j-9):j+1,lane-1])
            if len(hits):
                age = j-(max(0,j-9)+hits[-1])
                events.append((lane,60,1-age/10))
        for lane,pos,strength in events:
            height = bounds[lane+1]-bounds[lane]
            cy = y+bounds[lane]+round((pos+.5)*height/120-.5)
            if height<4 or not 12<=cy<H-12:continue
            patch = image[cy-12:cy+13,CURSOR-12:CURSOR+13]
            alpha = strength*self.mask
            color = self.colors[lane]*(1-self.core)+np.array([245,252,255])*self.core
            patch[:] = patch*(1-alpha)+color*alpha
