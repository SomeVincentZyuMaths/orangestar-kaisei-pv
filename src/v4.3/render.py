"""Build V4.3 from the rendered V4.2 picture, the local TAB and score assets.
Run from the project root. Python dependencies: pymupdf, numpy, pillow, mido.
"""
import bisect
import json
import subprocess
import sys
import wave
from pathlib import Path

import mido
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path.cwd()
OUT = ROOT / 'output/V4/V4.3'
OUT.mkdir(parents=True, exist_ok=True)
WORK = Path(sys.argv[1])
WORK.mkdir(parents=True, exist_ok=True)
subprocess.run([sys.executable, str(Path(__file__).with_name('read_tab.py')), str(WORK/'notes.json')], check=True)
tracks = json.loads((WORK/'notes.json').read_text())
beat = 60/172
downbeat = .024 + 2*beat
duration = 264.32
names = ['Lead TAB', 'Backing TAB', 'Third TAB', 'Bass est.']
colors = ['#ffce88', '#e8a78d', '#a8dccb', '#a9c8ec']
def packed(path, magic, hz, channels):
    import struct
    data = path.read_bytes()
    assert struct.unpack_from('<4sHHI',data) == (magic,hz,channels,(len(data)-12)//channels)
    return np.frombuffer(data[12:],np.uint8).reshape(-1,channels)
music = packed(ROOT/'src/v4/arrangement.bin',b'KSA4',50,12)
perf = packed(ROOT/'src/v4.1/performance.bin',b'KPF1',100,6)

# MIDI keeps the score's bar 1 at tick zero, with independently selectable voices.
mid = mido.MidiFile(ticks_per_beat=480)
for k,notes in enumerate(tracks):
    lane = mid.add_track(names[k])
    if k==0: lane.append(mido.MetaMessage('set_tempo',tempo=mido.bpm2tempo(172)))
    lane.append(mido.Message('program_change',channel=k,program=[29,27,30][k]))
    messages=[]
    for b,d,n,string in notes:
        messages.extend([(round(b*480),1,n),(round((b+d)*480),0,n)])
    prev=0
    for tick,on,n in sorted(messages):
        lane.append(mido.Message('note_on' if on else 'note_off',note=n,velocity=85 if on else 0,channel=k,time=tick-prev))
        prev=tick
mid.save(OUT/'快晴 V4.3 - 三吉他 TAB.mid')

# Synthesize only the displayed string voices. Envelope/transients and tone are audition choices.
rate=32000
audio=np.zeros((round(duration*rate),2),np.float32)
for k,notes in enumerate(tracks):
    pan=[[.68,.40],[.35,.56],[.46,.69]][k]
    for b,d,n,_ in notes:
        start=round((downbeat+b*beat)*rate)
        length=round(d*beat*rate)
        t=np.arange(length)/rate
        phase=2*np.pi*440*2**((n-69)/12)*t
        tone=np.sin(phase)+[.30,.17,.25][k]*np.sin(2*phase)+[.18,.07,.12][k]*np.sin(3*phase)
        env=np.minimum(1,t/.006)*np.minimum(1,(length/rate-t)/.018)*(.46+.54*np.exp(-4*t))
        audio[start:start+length]+=(tone*env*[.38,.20,.28][k])[:,None]*pan
for i in range(0,len(music),50):
    a=np.arange(i*rate//50,min(len(audio),(i+50)*rate//50))
    if not len(a):continue
    idx=a/(rate/50)
    j=np.minimum(idx.astype(int),len(music)-1);nxt=np.minimum(j+1,len(music)-1);f=idx-j
    pitch=26+39*(music[j,4]*(1-f)+music[nxt,4]*f)/255
    energy=(music[j,5]*(1-f)+music[nxt,5]*f)/255
    phase=np.cumsum(2*np.pi*440*2**((pitch-69)/12)/rate)+(bass_phase if i else 0)
    bass_phase=phase[-1]%(2*np.pi)
    audio[a]+=(.33*(np.sin(phase)-.10*np.sin(3*phase))*energy*np.clip((energy-.13)/.06,0,1))[:,None]*[.52,.64]
audio*=.9/max(np.max(np.abs(audio)),.01)
wav=WORK/'strings.wav'
with wave.open(str(wav),'wb') as stream:
    stream.setparams((2,2,rate,0,'NONE',''))
    stream.writeframes((audio*32767).astype('<i2').tobytes())
del audio

# Match the V4.2 row edges exactly while its score collapses into the coda.
def smooth(x): x=max(0,min(1,x));return x*x*(3-2*x)
def rise(a,b,t): return smooth((t-a)/(b-a))
def windows(mask,hz):
    edges=np.diff(np.r_[0,mask.astype(int),0])
    merged=[]
    for a,b in zip(np.flatnonzero(edges==1)/hz,(np.flatnonzero(edges==-1)-1)/hz):
        if merged and a-merged[-1][1]<4:merged[-1][1]=b
        else:merged.append([a,b])
    spans=[]
    for i,(a,b) in enumerate(merged):
        left=a-min(6.65*.615+.08,.30*(a-(merged[i-1][1] if i else -99)))
        right=b+min(6.65*.385+.10,.20*((merged[i+1][0] if i+1<len(merged) else 999)-b))
        spans.append((left-.74,left,right,right+.74))
    return spans
activity=[windows(music[:,i]>35,50) for i in (1,5)]+[windows(perf[:,i]>0,100) for i in (3,4,5)]
def amount(k,t):
    for a,b,c,d in activity[k]:
        if a<=t<d:return rise(a,b,t)*(1-rise(c,d,t))*(1-rise(238.38+.12*(k+1),241.40+.12*(k+1),t))
    return 0

# An engraved strip sampled at the original timeline scale; polyphonic notes keep their own heights.
scale=1574/6.65
prefix=round(.385*1574)
h=195
ink=Image.new('RGB',(round(duration*scale)+1574,h),'#122c32')
pen=ImageDraw.Draw(ink)
row_edges=[0,36,72,108,141,159,177,195]
def xpos(t):return prefix+round(t*scale)
for b in range(-2,780):
    x=xpos(downbeat+b*beat)
    pen.line((x,0,x,h),fill='#315058' if b%4==0 else '#1c383f')
for y in row_edges[1:-1]:pen.line((0,y,ink.width,y),fill='#2d474c')
for k,notes in enumerate(tracks):
    low=min(n for _,_,n,_ in notes);high=max(n for _,_,n,_ in notes)
    for b,d,n,_ in notes:
        y=row_edges[k]+30-round((n-low)*24/max(1,high-low))
        x=xpos(downbeat+b*beat);end=xpos(downbeat+(b+d)*beat)
        pen.line((x,y,max(x+1,end-2),y),fill=colors[k],width=2)
        pen.ellipse((x-1,y-1,x+2,y+2),fill=colors[k])
for i in range(1,len(music)):
    if music[i,5]>=39 and music[i-1,5]>=34:
        pen.line((xpos((i-1)/50),137-28*int(music[i-1,4])/255,xpos(i/50),137-28*int(music[i,4])/255),fill=colors[3],width=2)
for k in range(3):
    for i in np.flatnonzero(perf[:,3+k]):
        x=xpos(i/100);y=row_edges[4+k]+8
        pen.ellipse((x-2,y-2,x+2,y+2),fill=['#edaa91','#ead394','#b9d4df'][k])
fontdir=Path('C:/Windows/Fonts')
label=Image.new('RGB',(1920,h),'#122c32')
draw=ImageDraw.Draw(label)
font=ImageFont.truetype(str(fontdir/'georgiai.ttf'),24)
small=ImageFont.truetype(str(fontdir/'georgia.ttf'),15)
for k,title in enumerate(names+['Kick','Snare','Hi-hat / Cym.']):
    y=(row_edges[k]+row_edges[k+1])//2
    color=(colors+['#edaa91','#ead394','#b9d4df'])[k]
    draw.line((80,y,95,y),fill=color,width=2)
    draw.text((107,y),title,font=font if k<4 else small,fill=color,anchor='lm')
base=next((ROOT/'output/V4/V4.2').glob('*全片*.mp4'))
film=OUT/'快晴 V4.3 - 三吉他谱面全片.mp4'
demo=OUT/'快晴 V4.3 - 三吉他与贝斯纯合成回听.mp4'
def export_complete(path):
    subprocess.Popen(['explorer.exe','/select,"'+str(path)+'"'])
# The picture above and below the score comes from the full-quality V4.2 master.
# FFmpeg receives only the changed band. Transparent pixels preserve moving row boundaries.
cmd=['ffmpeg','-y','-v','error','-i',str(base),'-f','rawvideo','-pix_fmt','rgba','-s','1920x306','-r','30','-i','pipe:0',
     '-filter_complex','[0:v][1:v]overlay=0:774:eof_action=pass:repeatlast=0[v]','-map','[v]','-map','0:a:0',
     '-c:v','h264_nvenc','-preset','p4','-rc','vbr','-cq','18','-b:v','0','-c:a','copy','-metadata','title=快晴 · V4.3 三吉他谱面','-movflags','+faststart',str(WORK/'film.mp4')]
proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for frame in range(30*245):
    t=frame/30
    heights=[amount(k,t)*v for k,v in enumerate((48,48,31,31,37))]
    bottom=970+718*rise(238.72,246,t)
    top=bottom-sum(heights)
    panel=Image.new('RGBA',(1920,306))
    if top<1080 and sum(heights)>1:
        template=label.copy()
        left=round(t*scale)
        template.paste(ink.crop((left,0,left+1574,h)),(266,0))
        ImageDraw.Draw(template).line((266+prefix,0,266+prefix,h),fill='#e1d6b6',width=2)
        height=round(bottom)-round(top)
        if height!=h:template=template.resize((1920,max(1,height)),Image.Resampling.BILINEAR)
        panel.paste(template,(0,round(top)-774))
    proc.stdin.write(panel.tobytes())
    if frame%1800==0: print('picture',int(t),'s',flush=True)
proc.stdin.close()
if proc.wait():raise RuntimeError('picture encode failed')
(WORK/'film.mp4').replace(film)
export_complete(film)
subprocess.run(['ffmpeg','-y','-v','error','-i',str(film),'-i',str(wav),'-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-c:a','aac','-b:a','256k','-metadata','title=快晴 · V4.3 纯合成回听','-movflags','+faststart',str(WORK/'demo.mp4')],check=True)
(WORK/'demo.mp4').replace(demo)
export_complete(demo)
