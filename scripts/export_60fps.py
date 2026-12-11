"""Motion-compensated 1080p60 edition from the two V4.6 masters. CPU only."""
import argparse
import os
import subprocess
from pathlib import Path

import av
import cv2
import numpy as np

root = Path(__file__).resolve().parents[1]
folder = root/'output/V4/V4.6'
parser = argparse.ArgumentParser()
parser.add_argument('work',type=Path)
work = parser.parse_args().work.resolve()
work.mkdir(parents=True,exist_ok=True)
destination = folder/'1080p60'
destination.mkdir(exist_ok=True)
film = next(folder.glob('*全片.mp4'))
audition = next(folder.glob('*回听.mp4'))
picture = work/'interpolated.mp4'
cv2.setNumThreads(4)
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
x,y = np.meshgrid(np.arange(1920,dtype='f'),np.arange(1080,dtype='f'))

def small(frame):
    return cv2.cvtColor(cv2.resize(frame,(640,360),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)

def half_frame(a,b,ga,gb):
    delta = cv2.absdiff(ga,gb)
    if delta.mean()>30 and (delta>25).mean()>.4:
        return a
    vectors = cv2.resize(flow.calc(ga,gb,None),(1920,1080),interpolation=cv2.INTER_LINEAR)*1.5
    before = cv2.remap(a,x-vectors[:,:,0],y-vectors[:,:,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    after = cv2.remap(b,x+vectors[:,:,0],y+vectors[:,:,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return cv2.addWeighted(before,.5,after,.5,0)

with av.open(str(film)) as source:
    st=source.streams.video[0]
    assert (st.width,st.height,st.average_rate)==(1920,1080,30)
    st.thread_type='AUTO'
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','60','-i','pipe:0',
         '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-threads','6',
         '-preset','veryfast','-crf','17','-g','120','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',str(picture)]
    encoder=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        previous=None
        for i,frame in enumerate(source.decode(st)):
            current=frame.to_ndarray(format='bgr24')
            gray=small(current)
            if previous is not None:
                encoder.stdin.write(memoryview(half_frame(previous,current,old_gray,gray)))
            encoder.stdin.write(memoryview(current))
            previous,old_gray=current,gray
            if i%900==0:print(f'{i//30}s',flush=True)
        assert i+1==st.frames
        encoder.stdin.write(memoryview(previous))
    finally:
        encoder.stdin.close()
        rc=encoder.wait()
    if rc:raise RuntimeError(f'Encoder exited {rc}')

for audio in (film,audition):
    target=destination/(audio.stem+' 1080p60.mp4')
    stage=work/'mux.mp4'
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(picture),'-i',str(audio),'-map','0:v:0','-map','1:a:0',
                    '-c','copy','-movflags','+faststart',str(stage)],check=True)
    os.replace(stage,target)
    subprocess.Popen('explorer.exe /select,"'+str(target)+'"')
