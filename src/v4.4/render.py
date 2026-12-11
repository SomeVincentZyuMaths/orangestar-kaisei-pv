"""Render V4.4 from V4.3's full-length picture, score and two existing soundtracks.
Run from the project root with a task-specific scratch folder as argument.
Requires ffmpeg and Python packages av, numpy, opencv-python-headless, pillow, pymupdf.
"""
import argparse
import json
import os
import struct
import subprocess
import sys
from pathlib import Path

import av
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from layout import FPS,H,BEAT,FIRST,layout
from header import HEADER,Header

root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('work',type=Path)
parser.add_argument('--stills',nargs='+',type=float)
args=parser.parse_args()
work=args.work.resolve()
work.mkdir(parents=True,exist_ok=True)
source_dir=root/'output/V4/V4.3'
master=next(source_dir.glob('*全片*.mp4'))
listen=next(source_dir.glob('*回听*.mp4'))
out=root/'output/V4/V4.4'
W=1920
left,right=266,1840
speed=(right-left)/6.65
cursor=left+.385*(right-left)
def packed(path,magic,hz,cols):
    data=path.read_bytes()
    assert struct.unpack_from('<4sHHI',data)==(magic,hz,cols,(len(data)-12)//cols)
    return np.frombuffer(data[12:],np.uint8).reshape(-1,cols)
music=packed(root/'src/v4/arrangement.bin',b'KSA4',50,12)
perf=packed(root/'src/v4.1/performance.bin',b'KPF1',100,6)
notes_path=work/'tab.json'
subprocess.run([sys.executable,str(root/'src/v4.3/read_tab.py'),str(notes_path)],cwd=root,check=True)
tab=json.loads(notes_path.read_text())
js="import fs from 'node:fs';import {buildScore} from './src/v3.1/score.mjs';import {withEnglish} from './src/v4.1/english.mjs';console.log(JSON.stringify(withEnglish(buildScore(JSON.parse(fs.readFileSync('src/build/alignment.json'))))));"
lyrics=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))
head=Header(lyrics)
# These five through-camera prints are composed at the vanishing point, below
# the side-mounted prints in the source picture (v3.6/airtype.js).
through=[]
for start,group in [(75.50,2),(111.55,0),(169.01,0),(185.24,2),(217.90,0)]:
    line=next(l for l in lyrics if abs(l['t0']-start)<.01)
    through.append((line['starts'][group],line['t1']))
with av.open(str(master)) as src:
    stream=src.streams.video[0]
    frames=stream.frames
    assert (stream.width,stream.height,stream.average_rate)==(W,H,FPS)
t,top,source,vocaltop,oldinst,bottom,activity=layout(frames,music,perf,lyrics,tab)
coverage=(H-top)/H
assert abs(coverage.mean()-.618)<.0001 and coverage.max()<=.8005
names=['Lead TAB','Backing TAB','Third TAB','Bass est.','Kick','Snare','Hi-hat / Cym.']
def bgr(s):return tuple(bytes.fromhex(s)[::-1])
colors=list(map(bgr,['f6c982','eab497','a5dbcc','a6c6ed','e9a890','ddc986','adcbd7']))
fontdir=Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'
italic=ImageFont.truetype(str(fontdir/'georgiai.ttf'),27)
small=ImageFont.truetype(str(fontdir/'georgia.ttf'),19)
labels=[]
for k,name in enumerate(names):
    tile=Image.new('L',(180,40))
    d=ImageDraw.Draw(tile)
    face=italic if k<4 else small
    if face.getlength(name)>147:face=ImageFont.truetype(str(fontdir/'georgiai.ttf'),24)
    d.text((0,20),name,font=face,fill=255,anchor='lm')
    labels.append(np.asarray(tile,dtype=np.float32)[:,:,None]/255)

# Engrave a separate scroll for each voice. The vertical expansion is applied to the
# graphical staff only. Labels and the cursor keep a constant stroke and letter size.
ref_h=120
strip_w=int(np.ceil(speed*(frames/FPS+7)))+2
pre=round(cursor-left)
def sx(sec):return pre+round(sec*speed)
def tint(a,b,f):return tuple(round(x+(y-x)*f) for x,y in zip(a,b))
paper=bgr('11292f')
ink=[]
for k in range(7):
    # Each page is small enough for OpenCV's subpixel drawing coordinates.
    pgw=2048
    pages=[np.full((ref_h,pgw,3),paper,np.uint8) for _ in range((strip_w+pgw-1)//pgw)]
    def line(x,y,xx,yy,color,thick=1):
        for i in range(max(0,(min(x,xx)-thick)//pgw),min(len(pages),(max(x,xx)+thick)//pgw+1)):
            cv2.line(pages[i],(x-i*pgw,y),(xx-i*pgw,yy),color,thick,cv2.LINE_AA)
    for beat in range(-12,int(frames/FPS/BEAT)+15):
        x=sx(FIRST+beat*BEAT)
        line(x,0,x,ref_h-1,bgr('29444a') if beat%4==0 else bgr('1d373c'))
    if k<3:
        pitches=[n for _,_,n,_ in tab[k]]
        low,high=min(pitches),max(pitches)
        def yy(n):return 104-round(90*(n-low)/max(1,high-low))
        for octave in range(36,97,12):
            if low<octave<high:line(0,yy(octave),strip_w-1,yy(octave),bgr('263e42'))
        for b,d,n,string in tab[k]:
            x=sx(FIRST+b*BEAT);xx=max(x+1,sx(FIRST+(b+d)*BEAT)-2);y=yy(n)
            line(x,y+2,xx,y+2,tint(paper,colors[k],.23),3)
            line(x,y,xx,y,colors[k],2)
            line(x,y-2,x,y+2,tint(colors[k],(255,255,255),.28),2)
    elif k==3:
        for i in range(1,len(music)):
            if music[i,5]>=39 and music[i-1,5]>=34:
                line(sx((i-1)/50),104-round(88*int(music[i-1,4])/255),sx(i/50),104-round(88*int(music[i,4])/255),colors[k],3)
    else:
        for i in np.flatnonzero(perf[:,k-1]):
            x=sx(i/100);strength=perf[i,k-1]/255
            line(x,60,x+round(3+5*strength),60,tint(paper,colors[k],.55),4)
            # At final drum-lane height this is a compact bead, diamond, or cross.
            radius=round(8+5*strength)
            if k==4:line(x,60-radius,x,60+radius,colors[k],3)
            if k==5:
                line(x-3,60,x,60-radius,colors[k],2);line(x,60-radius,x+3,60,colors[k],2)
                line(x-3,60,x,60+radius,colors[k],2);line(x,60+radius,x+3,60,colors[k],2)
            if k==6:
                line(x-2,60-radius,x+2,60+radius,colors[k],2)
                line(x-2,60+radius,x+2,60-radius,colors[k],2)
    ink.append(np.concatenate(pages,axis=1))

def row_sizes(i,band):
    # Calm rests let sounding parts take the space. The full lane returns before its next note enters.
    reserve=np.array([46,24,24,25],float)
    if band<185:reserve*=band/185
    weights=np.array([1.06,1.12,1.0])*activity[:,i]
    if weights.sum()<.01:weights=np.array([1.,1.,0.])
    gh=(band-reserve.sum())*weights/weights.sum()
    return np.diff(np.rint(np.r_[0,np.cumsum(np.r_[gh,reserve])]).astype(int))

clock_face=Image.new('RGB',(189,48),'#11292f')
clock_pen=ImageDraw.Draw(clock_face)
clock_pen.text((52,21),'172',anchor='lm',font=ImageFont.truetype(str(fontdir/'georgia.ttf'),26),fill='#e3dfc9')
clock_pen.text((102,24),'BPM',anchor='lm',font=ImageFont.truetype(str(fontdir/'georgia.ttf'),14),fill='#b2ccca')
clock_ink=np.asarray(clock_face)[:,:,::-1].copy()
def geometry(i):
    u=np.clip((t[i]-233.5)/4.9,0,1)
    u=u*u*(3-2*u)
    hh=round(HEADER*(1-u)+(vocaltop[i]-source[i])*u)
    return hh,int(top[i]+hh+oldinst[i]-vocaltop[i])

def compose(frame,i):
    if t[i]>=240.6:return frame
    dst_y,src_y,old_y,bot=map(int,(top[i],source[i],oldinst[i],bottom[i]))
    # Keep the upper edge of the flying type in shot. The score has its own paper
    # surface, so the visible panorama can be framed independently of the header.
    image=frame.copy()
    hh,inst_y=geometry(i)
    if dst_y>0:
        # A low frame in the wet-floor intro gives way to headroom for the flying lyrics.
        through_weight=0
        for start,end in through:
            q=np.clip((t[i]-start+.45)/.7,0,1);r=np.clip((end+.8-t[i])/.65,0,1)
            through_weight=max(through_weight,q*q*(3-2*q)*r*r*(3-2*r))
        bottom_bias=.16+.69*max(max(0,1-t[i]/16),through_weight)
        crop=round(max(0,src_y-dst_y)*bottom_bias)
        image[:dst_y]=frame[crop:crop+dst_y]
    plate,opacity=head.frame(t[i])
    if 0<opacity<1:plate=cv2.addWeighted(plate,opacity,head.blank,1-opacity,0)
    if hh!=HEADER:plate=cv2.resize(plate,(W,max(1,hh)))
    y0=dst_y+hh
    image[dst_y:min(y0,H)]=plate[:max(0,min(hh,H-dst_y))]
    if y0<H and inst_y>y0:
        n=min(inst_y,H)-y0
        image[y0:y0+n]=frame[vocaltop[i]:vocaltop[i]+n]
    # Relocate the metronome intact in the score's spectrum gutter.
    if bot+52<=H:
        tick=clock_ink.copy()
        b=(t[i]+1/FPS-FIRST)/BEAT
        theta=.54*np.cos(np.pi*b)
        xx=round(27+29*np.sin(theta)); yy=round(37-29*np.cos(theta))
        cv2.ellipse(tick,(27,37),(29,29),0,239,301,bgr('9aafa9'),1,cv2.LINE_AA)
        cv2.line(tick,(27,37),(xx,yy),bgr('dcb985'),2,cv2.LINE_AA)
        cv2.circle(tick,(xx,yy),3,bgr('ecce92'),-1,cv2.LINE_AA)
        for j in range(4):
            tick[38:41,53+j*16:65+j*16]=bgr('e6c98d') if j==int(np.floor(b))%4 else bgr('627c78')
        image[bot+4:bot+52,78:267]=tick
    heights=row_sizes(i,bot-inst_y)
    y=inst_y
    scroll=round(t[i]*speed)
    for k,rh in enumerate(heights):
        if rh<1:continue
        if y>=H:break
        actual=min(rh,H-y)
        row=np.empty((rh,W,3),np.uint8)
        row[:]=paper
        row[:,left:right]=cv2.resize(ink[k][:,scroll:scroll+right-left],(right-left,rh),interpolation=cv2.INTER_AREA)
        row[0,80:right]=bgr('2c4348')
        h=min(rh,40);j=(rh-h)//2
        alpha=labels[k][(40-h)//2:(40-h)//2+h]*min(1,rh/26)
        row[j:j+h,107:287]=np.rint(row[j:j+h,107:287]*(1-alpha)+np.array(colors[k])*alpha).astype(np.uint8)
        row[max(0,rh//2-1):rh//2+1,80:95]=colors[k]
        x=round(cursor)
        row[:,x]=bgr('c6bc9c')
        image[y:y+actual]=row[:actual]
        y+=rh
    if t[i]>238.4:
        q=min(1,(t[i]-238.4)/2.2);q=q*q*(3-2*q)
        image=cv2.addWeighted(image,1-q,frame,q,0)
    return image

def print_metrics():
    print('frame count',frames,'mean',coverage.mean(),'max',coverage.max(),flush=True)
    for sec in (5,36,57,76.6,101.2,174,246):
        i=round(sec*FPS)
        print(sec,round(100*coverage[i],2),list(row_sizes(i,max(0,bottom[i]-geometry(i)[1]))[:3]),flush=True)

def stills():
    for sec in args.stills:
        i=round(sec*FPS)
        with av.open(str(master)) as src:
            s=src.streams.video[0];src.seek(int(sec/s.time_base),stream=s)
            for f in src.decode(s):
                j=round(float(f.pts*s.time_base)*FPS)
                if j>=i:
                    picture=compose(f.to_ndarray(format='bgr24'),j)
                    cv2.imencode('.jpg',picture,[cv2.IMWRITE_JPEG_QUALITY,95])[1].tofile(str(work/f'still-{i}.jpg'))
                    break

def encode():
    video=work/'picture.mp4'
    cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','30','-i','pipe:0',
         '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','h264_nvenc','-preset','p5',
         '-rc','vbr','-cq','17','-b:v','0','-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',str(video)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        with av.open(str(master)) as src:
            s=src.streams.video[0];s.thread_type='AUTO'
            count=0
            for i,f in enumerate(src.decode(s)):
                assert round(float(f.pts*s.time_base)*FPS)==i
                result=compose(f.to_ndarray(format='bgr24'),i)
                proc.stdin.write(memoryview(np.ascontiguousarray(result)))
                count+=1
                if i%900==0:print('encoded',i//FPS,'s',flush=True)
            assert count==frames
    finally:proc.stdin.close()
    if proc.wait():raise RuntimeError('picture encode failed')
    out.mkdir(parents=True,exist_ok=True)
    for source_file,title in [(master,'三吉他宽谱全片'),(listen,'三吉他与贝斯纯合成回听')]:
        staged=work/'mux.mp4'
        subprocess.run(['ffmpeg','-y','-v','error','-i',str(video),'-i',str(source_file),'-map','0:v:0','-map','1:a:0',
            '-c','copy','-metadata','title=快晴 · V4.4 '+title,'-movflags','+faststart',str(staged)],check=True)
        target=out/f'快晴 V4.4 - {title}.mp4'
        staged.replace(target)
        subprocess.Popen('explorer.exe /select,"'+str(target)+'"')
print_metrics()
if args.stills:stills()
else:encode()
