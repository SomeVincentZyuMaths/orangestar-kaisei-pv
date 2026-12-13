"""Typeset the film's existing four lyric parts on a compact bilingual score header."""
import bisect
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HEADER=156
FONT=Path('C:/Windows/Fonts')
ASSETS=Path(__file__).resolve().parents[1]/'assets/fonts'
FACE={'ja':ASSETS/'ShipporiMincho-Bold.ttf','zh':FONT/'NotoSerifSC-VF.ttf',
      'roman':FONT/'georgiai.ttf','latin':FONT/'georgia.ttf'}
PAPER='#f4f1e7'
GOLD='#ffd08c'
MUTED='#d2e1dd'
CARDS=[
 (.48,11.48,('','快晴','Kaisei'),('作詞・作曲','Orangestar','')),
 (11.48,22.48,('歌唱','初音ミク','Hatsune Miku'),('收录专辑','Re:Start','初音未来十周年纪念专辑 · Disc 1, Track 07')),
 (22.48,33.64,('主旋律参考 / UST','ままま、いろあい','《快晴》UTAU 翻唱 · sm31860823'),('人声音高','初音专辑录音','Demucs 分离人声，结合 Praat 与谐波分析')),
 (33.64,44.80,('吉他扒谱','財前瑞樹','三把吉他 TAB 与分轨演奏'),('贝斯与鼓谱参考','はぎ / Daichi Drums','五弦贝斯 TAB · 全曲鼓谱演奏')),
 (44.80,55.83,('视觉制作','GPT-6.2-Astra in Codex','Three.js'),('编曲可视化','三吉他 TAB','贝斯为音高估计 · 鼓组为起音检测')),
 (126.37,133.4,('間奏','Guitar solo',''),('','','')),
 (222.75,230.45,('間奏','Guitar solo',''),('','',''))]
@lru_cache(maxsize=128)
def font(name,size):
    face=ImageFont.truetype(str(FACE[name]),size)
    if name=='zh':face.set_variation_by_axes([560])
    return face

def row(draw,parts,x,y,width,name,size,active,ink=PAPER):
    texts=[p['text'] for p in parts]
    joined=''.join(texts)
    f=font(name,size)
    length=f.getlength(joined)
    if length>width:f=font(name,max(10,int(size*width/length)))
    for p in parts:
        draw.text((x,y),p['text'],font=f,fill=GOLD if active in p['groups'] else ink,anchor='ls')
        x+=f.getlength(p['text'])

def chunk(s):return [{'text':s,'groups':[]}]
def smooth(v):
    v=min(1,max(0,v));return v*v*(3-2*v)

class Header:
    def __init__(self,lines,cards=CARDS):
        self.cards=cards
        self.lines=lines
        self.times=[l['t0'] for l in lines]
        # A continuous ink wash separates the score from the moving 3D perspective.
        y=np.linspace(0,1,HEADER)[:,None,None]
        rgb=(1-y)*[28,51,61]+y*[17,39,48]
        self.paper=Image.fromarray(np.broadcast_to(rgb,(HEADER,1920,3)).astype('uint8').copy())
        self.blank=np.asarray(self.paper)[:,:,::-1].copy()
        self.underlines=[]
        for line in lines:
            parts=[p['text'] for p in line['rows'][0]]
            width=font('ja',57).getlength(''.join(parts))
            face=font('ja',max(10,int(57*1050/width))) if width>1050 else font('ja',57)
            x=80
            spans=[]
            for part in parts:
                span=face.getlength(part)
                start=x+face.getlength(part[:len(part)-len(part.lstrip())])
                spans.append((start,x+span))
                x+=span
            self.underlines.append(spans)
    @lru_cache(maxsize=18)
    def plate(self,kind,index,active):
        im=self.paper.copy()
        d=ImageDraw.Draw(im)
        if kind=='lyric':
            ja,zh,ro,en=self.lines[index]['rows']
            row(d,ja,80,78,1050,'ja',57,active)
            row(d,ro,81,129,1050,'roman',33,active,MUTED)
            row(d,zh,1189,64,649,'zh',44,active)
            words=[{'text':(' ' if i else '')+w,'groups':p['groups']} for p in en for i,w in enumerate(p['text'].split())]
            for j,w in enumerate(words):
                w['text']=(' ' if j else '')+w['text'].strip()
            f=font('roman',31)
            if f.getlength(''.join(p['text'] for p in words))<=646:
                row(d,words,1190,117,646,'roman',31,active,MUTED)
            else:
                def width(seq):return f.getlength(''.join(p['text'] for p in seq).strip())
                def penalty(i):
                    a,b=width(words[:i]),width(words[i:])
                    return 12*max(0,max(a,b)-646)+abs(a-b)+(40 if words[i-1]['groups']==words[i]['groups'] else 0)
                cut=min(range(1,len(words)),key=penalty) if len(words)>1 else len(words)
                right=[dict(p) for p in words[cut:]]
                if right:right[0]['text']=right[0]['text'].lstrip()
                row(d,words[:cut],1190,103,646,'roman',30,active,MUTED)
                row(d,right,1190,137,646,'roman',30,active,MUTED)
        else:
            for idx,(label,main,sub) in enumerate(self.cards[index][2:]):
                x,w=(80,1050) if idx==0 else (1189,649)
                row(d,chunk(label),x,32,w,'zh',20,-1,'#a6c2c2')
                face='latin' if main.isascii() else ('ja' if idx==0 and index!=4 else 'zh')
                row(d,chunk(main),x,99,w,face,63 if idx==0 else 44,-1)
                row(d,chunk(sub),x+1,136,w,'roman' if sub.isascii() else 'zh',23,-1,MUTED)
        d.line((1156,24,1156,134),fill='#39505a')
        return np.asarray(im)[:,:,::-1].copy()
    def frame(self,t):
        i=bisect.bisect_right(self.times,t)-1
        if i+1<len(self.lines) and self.times[i+1]-.17<=t and (i<0 or self.times[i+1]-self.lines[i]['t1']>.48):i+=1
        if i>=0:
            l=self.lines[i];end=min(l['t1']+.32,self.times[i+1] if i+1<len(self.lines) else 999)
            if t<end:
                active=bisect.bisect_right(l['starts'],t)-1 if t<l['t1'] else -1
                opacity=smooth((t-l['t0']+.17)/.185) if i==0 or l['t0']-self.lines[i-1]['t1']>.48 else 1
                if end-l['t1']>.18:opacity*=1-smooth((t-l['t1']-.05)/(end-l['t1']-.05))
                plate=self.plate('lyric',i,active)
                if active>=0:
                    stop=l['starts'][active+1] if active+1<len(l['starts']) else l['t1']
                    a,b=self.underlines[i][active]
                    phase=smooth((t-l['starts'][active])/max(.001,stop-l['starts'][active]))
                    plate=plate.copy()
                    plate[89:91,round(a):round(a+(b-a)*(.1+.9*phase))]=[140,208,255]
                return plate,opacity
        for i,(a,b,_,_) in enumerate(self.cards):
            if a<=t<b:return self.plate('card',i,-1),smooth((t-a)/.7)*smooth((b-t)/.65)
        return self.blank,0
