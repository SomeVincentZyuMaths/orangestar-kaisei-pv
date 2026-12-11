"""V4.7 uses native intro/coda plates and packet-copies the V4.6.1 middle."""
import argparse
import bisect
import json
import math
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import av
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'src/v4.4'))
from header import Header
from layout import BEAT,FIRST,ease

FPS=60
W,H=1920,1080
LEFT,RIGHT=266,1840
CURSOR=872
SPEED=(RIGHT-LEFT)/6.65
INTRO=3346
CODA=14175
TOTAL=15859
AA=cv2.LINE_AA
NAMES=['Lead TAB','Backing TAB','Third TAB','Bass est.','Kick','Snare','Hi-hat / Cym.']
COLORS=[tuple(bytes.fromhex(s)[::-1]) for s in ['f6c982','eab497','a5dbcc','a6c6ed','e9a890','ddc986','adcbd7']]

def run(*args):
    subprocess.run(list(map(str,args)),check=True,cwd=ROOT)

def checked_frames(path):
    with av.open(str(path)) as container:
        stream=container.streams.video[0]
        assert (stream.width,stream.height,stream.average_rate)==(W,H,FPS)
        return stream.frames

@lru_cache(maxsize=24)
def label(text,size):
    font=ImageFont.truetype('C:/Windows/Fonts/georgiai.ttf',size)
    image=Image.new('L',(240,40))
    ImageDraw.Draw(image).text((0,20),text,font=font,fill=255,anchor='lm')
    return np.asarray(image,dtype='f')[:,:,None]/255

def ink_text(frame,text,y,size,color,level=1):
    roi=frame[y-20:y+20,81:321]
    if roi.shape[:2]!=(40,240):return
    alpha=label(text,size)*level
    roi[:]=roi*(1-alpha)+np.asarray(color)*alpha

class Score:
    def __init__(self,work):
        self.tab=json.loads((work/'tab.json').read_text())
        self.notes=[[(FIRST+b*BEAT,FIRST+(b+d)*BEAT,n,s) for b,d,n,s in lane] for lane in self.tab]
        self.starts=[[n[0] for n in lane] for lane in self.notes]
        self.ranges={}
        for tail,(a,b) in enumerate([(0,60),(231,265)]):
            for k,lane in enumerate(self.notes):
                keys=[p for start,end,p,_ in lane if start<b and end>a]
                self.ranges[tail,k]=(min(keys)-1,max(keys)+1) if keys else (48,72)
        self.music=np.fromfile(ROOT/'src/v4/arrangement.bin',np.uint8,offset=12).reshape(-1,12)
        self.drum=np.fromfile(ROOT/'src/v4.1/performance.bin',np.uint8,offset=12).reshape(-1,6)
        self.spectrum=np.fromfile(work/'spectrum.bin',np.uint8,offset=12).reshape(-1,160)/255
        self.header=Header([])
        self.ends=[max(n[1] for n in lane) for lane in self.notes]
        self.ends+=[np.flatnonzero(self.music[:,5]>=39)[-1]/50]
        self.ends += [np.flatnonzero(self.drum[:,c])[-1]/100 for c in (3,4,5)]
        # Plot measured RMS down to -78 dB for the quiet release of the last chord.
        audio=next((ROOT/'music').glob('*.mp3'))
        raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(audio),'-ac','2','-ar','12000','-f','f32le','-'])
        x=np.frombuffer(raw,'<f4')
        power=np.mean(x[:len(x)//400*400].reshape(-1,400)**2,axis=1)
        self.env=np.clip((10*np.log10(np.maximum(power,1e-12))+78)/78,0,1)
        self.legato=[]
        lane=self.tab[0]
        for a,b,c in zip(lane,lane[1:],lane[2:]):
            if not 96<=a[0]<144:continue
            if a[3]==b[3]==c[3] and b[2]==a[2]+2 and c[2]==a[2] and abs(b[0]-a[0]-.25)<.001 and abs(c[0]-b[0]-.25)<.001:
                self.legato.append((FIRST+a[0]*BEAT,FIRST+c[0]*BEAT,a[2],b[2]))

    def rows(self,t,tail):
        sizes=np.array([74,85,62,42,24,24,24],float)
        if not tail:sizes[2]=0
        else:
            for k,end in enumerate(self.ends):
                sizes[k]*=1-ease(end+2.58,end+3.42,t)
        return np.rint(sizes).astype(int)

    def instruments(self,frame,t,tail,y,sizes):
        loc=lambda sec: round(CURSOR+(sec-t)*SPEED)
        for k,height in enumerate(sizes):
            if height<1:continue
            color=COLORS[k]
            middle=y+height//2
            if height>=13:
                ink_text(frame,NAMES[k],middle,25 if k<4 else 18,color,min(1,height/24))
                cv2.line(frame,(CURSOR,y),(CURSOR,y+height-1),(156,166,164),1,AA)
            if height<9:
                y+=height
                continue
            a=t-(CURSOR-LEFT)/SPEED;b=t+(RIGHT-CURSOR)/SPEED
            if k<3:
                lo,hi=self.ranges[tail,k]
                pitch=lambda p: y+round(5+(hi-p)/(hi-lo)*(height-11))
                # Include long notes that begin outside the visible interval.
                for start,end,n,_ in self.notes[k][max(0,bisect.bisect_left(self.starts[k],a)-40):bisect.bisect_right(self.starts[k],b)]:
                    if end<a:continue
                    l=max(LEFT,loc(start));r=min(RIGHT,max(loc(start)+1,loc(end)-2))
                    if r<l:continue
                    yy=pitch(n)
                    cv2.line(frame,(l,yy+1),(r,yy+1),(52,56,53),4,AA)
                    cv2.line(frame,(l,yy),(r,yy),color,2,AA)
                    if start>=a:cv2.circle(frame,(l,yy),2,color,-1,AA)
                    if start<=t<end:cv2.circle(frame,(CURSOR,yy),3,(232,249,255),-1,AA)
                if k==0 and not tail:
                    for start,end,low,high in self.legato:
                        if start<a or end>b:continue
                        l,r=loc(start),loc(end);yy=pitch(high)-2
                        cv2.ellipse(frame,((l+r)//2,yy),(max(1,(r-l)//2),3),0,180,360,color,1,AA)
            elif k==3:
                idx=np.arange(max(1,math.ceil(a*50)),min(len(self.music),math.floor(b*50)+1))
                valid=(self.music[idx,5]>=39)&(self.music[idx-1,5]>=34)
                pts=np.column_stack((np.rint(CURSOR+(idx/50-t)*SPEED),y+height-5-self.music[idx,4]/255*(height-10))).astype('int32')
                for group in np.split(np.flatnonzero(valid),np.flatnonzero(np.diff(np.flatnonzero(valid))>1)+1):
                    if len(group)>1:cv2.polylines(frame,[pts[group]],False,color,2,AA)
                near=np.flatnonzero(valid & (np.abs(idx-t*50)<=.5))
                if len(near):cv2.circle(frame,(CURSOR,int(pts[near[0],1])),2,(235,245,255),-1,AA)
            else:
                first=max(0,math.ceil(a*100));last=math.floor(b*100)+1
                for j in np.flatnonzero(self.drum[first:last,k-1])+first:
                    x=loc(j/100);active=0<=t-j/100<.08
                    cv2.circle(frame,(x,middle),3 if active else 2,(235,247,255) if active else color,-1,AA)
            y+=height

    def draw(self,frame,t):
        tail=t>=CODA/FPS
        sizes=self.rows(t,tail)
        instrument_y=955-sum(sizes)
        start=instrument_y if tail else instrument_y-156
        opacity=1-ease(262.45,264.19,t) if tail else ease(0,.75,t)
        if opacity<=0:return frame
        original=frame.copy() if opacity<1 else None
        h=H-start
        shade=np.interp(np.arange(h),[0,20,max(21,instrument_y-start+18),h-1],[0,.27,.44,.25]).astype('f')[:,None]
        roi=frame[start:]
        # A transparent ink wash under the lanes keeps the reflection and the plane visible.
        for c,target in enumerate([41,35,20]):
            roi[:,:,c]=roi[:,:,c]*(1-shade)+target*shade
        if not tail:
            card,level=self.header.frame(t)
            if level>0:
                alpha=np.clip((card.max(axis=2).astype('f')-self.header.blank.max(axis=2))/103,0,1)[:,:,None]*level
                region=frame[start:instrument_y]
                region[:]=region*(1-alpha)+card*alpha
        self.instruments(frame,t,int(tail),instrument_y,sizes)
        idx=min(len(self.spectrum)-1,int(t*30));f=t*30-idx
        vals=self.spectrum[idx]*(1-f)+self.spectrum[min(idx+1,len(self.spectrum)-1)]*f
        for i,v in enumerate(vals):
            if v<.006:continue
            x=LEFT+round((RIGHT-LEFT)*i/160)
            cv2.rectangle(frame,(x,1059-round(79*v)),(x+7,1059),(174,207,161),-1)
        ink_text(frame,'Spectrum',1040,20,(185,204,177))
        beat=(t+1/30-FIRST)/BEAT
        theta=.54*math.cos(math.pi*beat)
        cv2.line(frame,(95,1002),(95+round(25*math.sin(theta)),1002-round(25*math.cos(theta))),(141,204,235),3,AA)
        cv2.putText(frame,'172 BPM',(122,1001),cv2.FONT_HERSHEY_SIMPLEX,.55,(190,218,226),1,AA)
        if tail:
            ink_text(frame,'Mix level',925 if not sum(sizes) else instrument_y-15,16,(202,211,197))
            base=937 if not sum(sizes) else instrument_y-4
            idxs=np.arange(max(0,round((t-2.56)*60)),min(len(self.env),round((t+4.07)*60)))
            pts=np.column_stack((CURSOR+(idxs/60-t)*SPEED,base-20*self.env[idxs])).astype('int32')
            cv2.polylines(frame,[pts],False,(189,215,204),1,AA)
        if original is not None:cv2.addWeighted(frame,opacity,original,1-opacity,0,frame)
        return frame

def encode(work,score,film,start,count,plate,file):
    cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','60','-i','pipe:0',
         '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-threads','6',
         '-preset','veryfast','-crf','17','-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',str(work/file)]
    assert checked_frames(work/plate)==count
    enc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    with av.open(str(work/plate)) as bg,av.open(str(film)) as source:
        st=source.streams.video[0]
        position=CODA if start else INTRO-45
        source.seek(math.floor(position/FPS/st.time_base),stream=st)
        original=(f for f in source.decode(st) if round(f.time*FPS)>=position)
        try:
            for j,f in enumerate(bg.decode(video=0)):
                i=start+j;t=i/FPS
                image=score.draw(f.to_ndarray(format='bgr24'),t)
                if (start and j<60) or (not start and i>=position):
                    old=next(original)
                    assert round(old.time*FPS)==i
                    mix=ease(0,59,j) if start else 1-ease(position,INTRO-1,i)
                    image=cv2.addWeighted(image,mix,old.to_ndarray(format='bgr24'),1-mix,0)
                enc.stdin.write(memoryview(image))
        finally:enc.stdin.close()
    assert enc.wait()==0 and j+1==count

def main():
    p=argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    args=p.parse_args();work=args.work.resolve();work.mkdir(exist_ok=True,parents=True)
    cv2.setNumThreads(4)
    previous=ROOT/'output/V4/V4.6.1'
    film=next(previous.glob('*全片.mp4'));listen=next(previous.glob('*回听.mp4'))
    run(sys.executable,'src/v4.3/read_tab.py',work/'tab.json')
    audio=next((ROOT/'music').glob('*.mp3'))
    run('node','--input-type=module','-e',"import {writeSpectrum} from './src/v3.6/spectrum.mjs';await writeSpectrum(process.argv[1],process.argv[2],160)",audio,work/'spectrum.bin')
    run('ffmpeg','-v','error','-y','-i',film,'-map','0:v','-c','copy','-f','segment','-segment_times','55.766666,236.25','-reset_timestamps','1',work/'base-%d.mp4')
    assert checked_frames(work/'base-1.mp4')==CODA-INTRO
    score=Score(work)
    encode(work,score,film,0,INTRO,'intro.mp4','first.mp4')
    encode(work,score,film,CODA,TOTAL-CODA,'world.mp4','last.mp4')
    paths=zip(['first.mp4','base-1.mp4','last.mp4'],[INTRO,CODA-INTRO,TOTAL-CODA])
    manifest=work/'parts.txt'
    manifest.write_text(''.join(f"file {name}\nduration {n/FPS:.9f}\n" for name,n in paths),encoding='ascii')
    out=ROOT/'output/V4/V4.7';out.mkdir(exist_ok=True,parents=True)
    for audio,title in [(listen,'三吉他与贝斯纯合成回听'),(film,'透光宽谱全片')]:
        stage=work/'mux.mp4';target=out/f'快晴 V4.7 - {title}.mp4'
        run('ffmpeg','-v','error','-y','-f','concat','-safe','1','-i',manifest,'-i',audio,'-map','0:v','-map','1:a',
            '-c','copy','-metadata','title=快晴 · V4.7 '+title,'-movflags','+faststart',stage)
        assert checked_frames(stage)==TOTAL
        os.replace(stage,target)
        subprocess.Popen('explorer.exe /select,"'+str(target)+'"')

if __name__=='__main__':main()
