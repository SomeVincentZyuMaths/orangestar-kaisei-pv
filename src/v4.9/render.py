"""Build the native 60 Hz V4.9 score over the V4.7 film.
Run from the project root with ffmpeg, av, opencv-python-headless, pillow and pymupdf.
"""
import argparse
import os
from pathlib import Path
import subprocess
import time

import av
import cv2
import numpy as np

from engrave import draw
from score import ROOT, FRAMES, FPS, Score, tabs

SOURCE = ROOT/'output/V4/V4.7'
OUTPUT = ROOT/'output/V4/V4.9'
FILM = next(SOURCE.glob('*全片.mp4'), SOURCE/'快晴 V4.7 - 透光宽谱全片.mp4')
TARGET = OUTPUT/'快晴 V4.9 - 海风与和声全片.mp4'
REPLAY = OUTPUT/'快晴 V4.9 - 三吉他与贝斯纯合成回听.mp4'
AUDIO_RATE = 44100

def display(path):
    if os.name == 'nt':
        subprocess.Popen('explorer.exe /select,"'+str(path)+'"')

def check(path):
    with av.open(str(path)) as media:
        s = media.streams.video[0]
        if (s.codec_context.width,s.codec_context.height,s.average_rate,s.frames) != (1920,1080,FPS,FRAMES):
            raise ValueError(f'Unexpected master format: {s}, {s.frames} frames')
        a = media.streams.audio[0]
        if a.codec_context.channels != 2 or abs(float(a.duration*a.time_base)-FRAMES/FPS) > .04:
            raise ValueError('Unexpected audio duration or channel count')

def video_frames(media):
    st = media.streams.video[0]
    st.codec_context.thread_type = 'AUTO'
    return st

def bgr(frame):
    return frame.to_ndarray(format='bgr24',src_colorspace='ITU709')

def still(path,t):
    i = round(t*FPS)
    with av.open(str(path)) as media:
        st = video_frames(media)
        media.seek(int(i/(FPS*st.time_base)),stream=st)
        frame = next(f for f in media.decode(st) if round(f.time*FPS)>=i)
        if abs(frame.time-i/FPS)>.001:
            raise ValueError(f'No frame {i}')
        return bgr(frame)

def film(score,work,encoder,target=TARGET,composite=draw,source=FILM,between_frames=None):
    stage = work/'film.mp4'
    settings = ['-c:v','h264_nvenc','-preset','p5','-rc','vbr','-cq','16','-b:v','0']
    if encoder=='cpu':
        settings = ['-c:v','libx264','-preset','veryfast','-crf','16','-threads','8']
    elif score.fixed_scroll:
        settings = ['-c:v','h264_nvenc','-profile:v','high','-preset','p5','-rc','vbr',
                    '-cq','17','-b:v','15M','-maxrate','20M','-bufsize','16M',
                    '-rc-lookahead','20','-bf','0']
    cmd = ['ffmpeg','-nostdin','-y','-v','error','-f','rawvideo','-pix_fmt','bgr24',
           '-s','1920x1080','-r',str(FPS),'-i','pipe:0','-i',str(source),
           '-map','0:v','-map','1:a:0','-c:a','copy','-vf',
           'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',*settings,
           '-g','60','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
           '-metadata','title='+target.stem.replace(' - ',' · '),'-movflags','+faststart',str(stage)]
    start = time.monotonic()
    with av.open(str(source)) as media, subprocess.Popen(cmd,stdin=subprocess.PIPE) as enc:
        st = video_frames(media)
        pending = None
        for i,f in enumerate(media.decode(st)):
            if abs(f.time-i/FPS)>.001:
                raise ValueError(f'Discontinuous master at frame {i}')
            pixels = composite(bgr(f),score,i)
            if between_frames:
                if pending is not None:
                    between_frames(pending,pixels,i-1)
                    enc.stdin.write(memoryview(np.ascontiguousarray(pending)))
                pending = pixels
            else:
                enc.stdin.write(memoryview(np.ascontiguousarray(pixels)))
            if i%900==0:
                print(f'{i}/{FRAMES}  {i/FPS:.1f}s  {time.monotonic()-start:.1f}s elapsed',flush=True)
        if pending is not None:
            enc.stdin.write(memoryview(np.ascontiguousarray(pending)))
        enc.stdin.close()
        if enc.wait() or i+1!=FRAMES:
            raise RuntimeError('Incomplete encode')
    check(stage)
    os.replace(stage,target)
    display(target)
    print(target,flush=True)

def string_audio(score):
    # The sole audio input is the previous synthetic string performance.
    # Add one repeat of each event shown in the new Delay lane.
    dry = next(SOURCE.glob('*回听.mp4'))
    rate = AUDIO_RATE
    raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(dry),'-map','0:a:0',
                                   '-ar',str(rate),'-ac','2','-f','f32le','-'])
    samples = np.frombuffer(raw,'<f4').reshape(-1,2)[:round(FRAMES*rate/FPS)].copy()
    for a,b,n in score.delayed:
        j = round(a*rate)
        length = round((b-a)*rate)
        t = np.arange(length)/rate
        phase = 2*np.pi*440*2**((n-69)/12)*t
        wave = np.sin(phase)+.30*np.sin(2*phase)+.18*np.sin(3*phase)
        envelope = np.minimum(1,t/.006)*np.minimum(1,(length/rate-t)/.018)*(.46+.54*np.exp(-4*t))
        samples[j:j+length] += (wave*envelope)[:,None]*[.035,.088]
    samples *= .91/max(.01,float(np.max(abs(samples))))
    return samples

def mux_replay(samples,work,target,replay):
    stage = work/(replay.stem + '.partial.mp4')
    subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-i',str(target),'-f','f32le',
                    '-ar',str(AUDIO_RATE),'-ac','2','-i','pipe:0','-map','0:v:0','-map','1:a:0',
                    '-c:v','copy','-c:a','aac','-b:a','256k','-metadata',
                    'title='+replay.stem.replace(' - ',' · '),'-movflags','+faststart',str(stage)],
                   input=memoryview(samples).cast('B'),check=True)
    check(stage)
    os.replace(stage,replay)
    display(replay)
    print(replay,flush=True)

def audition(score,work,target=TARGET,replay=REPLAY):
    mux_replay(string_audio(score),work,target,replay)

def main():
    p = argparse.ArgumentParser()
    p.add_argument('work',type=Path)
    p.add_argument('--stills',nargs='+',type=float)
    p.add_argument('--encoder',choices=['nvenc','cpu'],default='nvenc')
    p.add_argument('--replay-only',action='store_true')
    args = p.parse_args()
    work = args.work.resolve()
    work.mkdir(parents=True,exist_ok=True)
    cv2.setNumThreads(3)
    check(FILM)
    score = Score(tabs(work))
    if args.stills:
        for t in args.stills:
            image = draw(still(FILM,t),score,round(t*FPS))
            cv2.imencode('.png',image)[1].tofile(work/f'frame-{t:g}.png')
            thumb = cv2.resize(image,(1280,720),interpolation=cv2.INTER_AREA)
            cv2.imencode('.jpg',thumb)[1].tofile(work/f'view-{t:g}.jpg')
        return
    OUTPUT.mkdir(parents=True,exist_ok=True)
    if not args.replay_only:
        film(score,work,args.encoder)
    check(TARGET)
    audition(score,work)

if __name__=='__main__':
    main()
