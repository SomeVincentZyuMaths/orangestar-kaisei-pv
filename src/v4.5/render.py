"""Composite V4.4 score ink over the V4.5 full-frame 3D plate."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import av
import cv2
import numpy as np

root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'src/v4.4'))
from layout import FPS,H,layout,ease

parser=argparse.ArgumentParser()
parser.add_argument('world',type=Path,help='render.mjs --version 4.2 --world-plate output')
parser.add_argument('work',type=Path)
parser.add_argument('--preview',type=float,help='song time of a single preview frame')
parser.add_argument('--plate-start',type=float,default=0,help='start time for a preview reel')
parser.add_argument('--v46',action='store_true',help='use red world plate, intersection lighting and end credits')
parser.add_argument('--v461',action='store_true',help='native 60fps apricot-ink master')
args=parser.parse_args()
fps=60 if args.v461 else FPS
args.v46=args.v46 or args.v461
work=args.work.resolve()
work.mkdir(parents=True,exist_ok=True)
previous=root/'output/V4/V4.4'
film=next(previous.glob('*全片.mp4'))
audition=next(previous.glob('*回听.mp4'))
with av.open(str(film)) as container:
    stream=container.streams.video[0]
    frames=stream.frames
    assert (stream.width,stream.height,stream.average_rate)==(1920,1080,30)

def channels(filename,n):
    return np.fromfile(root/filename,np.uint8,offset=12).reshape(-1,n)
music=channels('src/v4/arrangement.bin',12)
perf=channels('src/v4.1/performance.bin',6)
js="import fs from 'node:fs';import {buildScore} from './src/v3.1/score.mjs';console.log(JSON.stringify(buildScore(JSON.parse(fs.readFileSync('src/build/alignment.json')))));"
lyrics=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))
times,top,source,vocal,oldinst,bottom,_=layout(frames,music,perf,lyrics,[[],[],[]])
if args.v46:
    sys.path.insert(0,str(root/'src/v4.6'))
    from accents import ScoreAccents
    accents=ScoreAccents(root,work,frames*(fps//FPS),music,perf,lyrics,fps)
width=1920
cv2.setNumThreads(4)
ink_lut=np.rint(np.interp(np.arange(256),[0,4,15,30,58,93,255],[0,0,35,104,208,255,255])).astype(np.uint8)
halo_lut=np.rint(np.interp(np.arange(256),[0,18,55,100,255],[0,0,0.09,.34,.44])*255).astype(np.uint8)
horizontal=np.linspace(-1,1,120,dtype='f')
edges=(1-ease(.86,1,np.abs(horizontal)))[None,:]
tint=(35,29,16) # BGR: cool maritime ink.
kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))

def score_layer(scene,score,i):
    y=int(top[i])
    t=times[i]
    if y>=H or t>=246:return scene
    cut=score[y:]
    background=scene[y:]
    h=H-y
    fade=1-ease(238.6,244.0,t)
    if fade<=0:return scene
    # The outer gutters contain the original paper, including its vertical
    # gradient. Remove that colour before laying down the score on the new wash.
    gutter=np.median(cut[:,[10,18,24,33,42,52,61,1853,1863,1877,1893,1905],:],axis=1).astype(np.uint8)
    luma=cv2.cvtColor(cut,cv2.COLOR_BGR2GRAY)
    base=cv2.cvtColor(gutter[:,None,:],cv2.COLOR_BGR2GRAY)
    diff=cv2.subtract(luma,np.broadcast_to(base,luma.shape))
    # Rendered background can briefly enter the old screenshot during the coda.
    # At this point the native scoreboard is sliding out, and only its ink is needed.
    if t>238.4:
        cutoff=1-ease(52,78,base.astype('f'))
        diff=(diff*cutoff).astype(np.uint8)
    ink=cv2.LUT(diff,ink_lut).astype('f')*(float(fade)/255)
    outline=cv2.LUT(cv2.dilate(diff,kernel),halo_lut).astype('f')*(float(fade)/255)
    outline=cv2.GaussianBlur(outline,(3,3),.65)
    # Use the exact changing score geometry. The stronger wash follows the
    # guitar rows; spectrum and title remain lighter even on bright shots.
    join=float(ease(233.5,238.4,t))
    header=round(156*(1-join)+(vocal[i]-source[i])*join)
    strings=header+oldinst[i]-vocal[i]
    low_h=max(2,(h+7)//8)
    z=np.linspace(0,h-1,low_h,dtype='f')[:,None]
    band=ease(strings-60,strings+16,z)*(1-ease(bottom[i]-y-124,bottom[i]-y-48,z))
    vocal_zone=ease(header-25,header+18,z)*(1-ease(strings-16,strings+20,z))
    weight=.205+.185*band+.075*vocal_zone
    # Broad luminance adaptation avoids boxes around individual words or notes.
    light=cv2.cvtColor(cv2.resize(background,(120,low_h),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
    light=cv2.GaussianBlur(light,(0,0),4.2).astype('f')/255
    wash=np.clip(weight+.028*edges+.103*light, .20,.50)
    wash*=ease(0,22,z)*fade
    wash=cv2.resize(wash.astype('f'),(width,h))
    # A fine shadow is confined to the printed strokes; the 3D picture
    # remains visible across the empty portion of every lane.
    wash=1-(1-wash)*(1-outline)
    matte=np.empty_like(background)
    matte[:]=tint
    bed=cv2.blendLinear(background,matte,1-wash,wash)
    scene[y:]=cv2.blendLinear(bed,cut,1-ink,ink)
    return scene

def composite(scene,score,i):
    index=i*FPS//fps
    if args.v461 and i%2 and times[index]<238.4:
        # The score scroll advances 236.69 px/s. Keep the labels and playhead fixed.
        top_row=max(0,int(accents.starts[i-1]))
        last_row=min(H,int(bottom[index]))
        if last_row>top_row:
            score=score.copy()
            rows=score[top_row:last_row]
            x=round(266+.385*(1840-266))
            playhead=rows[:,x].copy()
            rows[:,x-1:x+2]=rows[:,x+2:x+3]
            rows[:,266:1836]=rows[:,270:1840].copy()
            rows[:,x]=playhead
    result=score_layer(scene,score,index)
    if args.v46:accents.draw(result,i)
    return result

def frame_at(path,seconds):
    with av.open(str(path)) as source:
        st=source.streams.video[0]
        source.seek(round(seconds/st.time_base),stream=st)
        for f in source.decode(st):
            if round(float(f.pts*st.time_base)*FPS)>=round(seconds*FPS):
                return f.to_ndarray(format='bgr24')
    raise RuntimeError('Missing requested frame')

def render():
    picture=work/'glass-picture.mp4'
    cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r',str(fps),'-i','pipe:0',
         '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','h264_nvenc','-preset','p5',
         '-rc','vbr','-cq','17','-b:v','0','-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',str(picture)]
    if args.v461:
        start=cmd.index('-c:v')
        end=cmd.index('-g')
        cmd[start:end]=['-c:v','libx264','-threads','6','-preset','veryfast','-crf','17']
    with av.open(str(args.world)) as world,av.open(str(film)) as score:
        ws,ss=world.streams.video[0],score.streams.video[0]
        assert abs(ws.frames/fps-ss.frames/FPS)<.033 and ws.width==ss.width==width and ws.height==ss.height==H
        ws.thread_type=ss.thread_type='AUTO'
        proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
        try:
            printed=score.decode(ss)
            for i,wf in enumerate(world.decode(ws)):
                if i%(fps//FPS)==0:
                    sf=next(printed)
                    assert abs(float(sf.pts*ss.time_base)-i/fps)<.002
                    ink_frame=sf.to_ndarray(format='bgr24')
                assert abs(float(wf.pts*ws.time_base)-i/fps)<.002
                result=composite(wf.to_ndarray(format='bgr24'),ink_frame,i)
                proc.stdin.write(memoryview(np.ascontiguousarray(result)))
                if i%(30*fps)==0:print('composited',i/fps,'s',flush=True)
            assert i+1==ws.frames
        finally:proc.stdin.close()
        if proc.wait():raise RuntimeError('Video encode failed')
    version='4.6.1' if args.v461 else '4.6' if args.v46 else '4.5'
    out=root/'output/V4'/('V'+version)
    out.mkdir(parents=True,exist_ok=True)
    for audio,title in [(film,'透光宽谱全片'),(audition,'三吉他与贝斯纯合成回听')]:
        target=out/f'快晴 V{version} - {title}.mp4'
        stage=work/'mux.mp4'
        subprocess.run(['ffmpeg','-y','-v','error','-i',str(picture),'-i',str(audio),'-map','0:v:0','-map','1:a:0',
                        '-c','copy','-metadata','title=快晴 · V'+version+' '+title,'-movflags','+faststart',str(stage)],check=True)
        os.replace(stage,target)
        subprocess.Popen('explorer.exe /select,"'+str(target)+'"')
if args.preview is None:render()
else:
    i=round(args.preview*fps)
    clean=frame_at(args.world,args.preview-args.plate_start)
    result=composite(clean,frame_at(film,args.preview),i)
    cv2.imencode('.jpg',result,[cv2.IMWRITE_JPEG_QUALITY,96])[1].tofile(str(work/f'glass-{i}.jpg'))
