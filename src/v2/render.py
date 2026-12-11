# /// script
# requires-python = ">=3.12"
# dependencies = ["moderngl>=5.12,<6", "numpy>=2,<3", "Pillow>=11,<14"]
# ///
"""Render the full MV or a section at its original audio timecode.

    uv run --no-project --python 3.12 src/v2/render.py
    uv run --no-project --python 3.12 src/v2/render.py --start 92 --end 110 --out clip.mp4

The twelve painted plates are original gpt-image-2 generations. Exact prompts are
in assets/art-direction.json. Two Poly Haven CC0 photographs light the 3D shots:
https://polyhaven.com/a/kloppenheim_01_puresky
https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
The local MP3 and alignment.json supply the Miku recording and its lyric timings.
"""
import argparse
import json
import math
import os
import subprocess
import tempfile
import time
from pathlib import Path
from uuid import uuid4

import moderngl as gl
import numpy as np
from PIL import Image

from lettering import Titles
from score import LENGTH, PLATES, REVEAL, camera, cue_at, ease, plate_move, weather
from world import ROOT, atlas, make_world

HERE=Path(__file__).resolve().parent
ASSETS=HERE/"assets"
PROJECT=ROOT.parent
AUDIO=PROJECT/"music/快晴 - Orangestar,初音ミク.mp3"
DEFAULT_OUTPUT=PROJECT/"output/V2/V2.0/快晴 - 雨后见海 (V2 无人篇).mp4"


def shader(name):
    root=HERE/"shaders"
    return (root/name).read_text(encoding="utf-8").replace('#include "common.glsl"',(root/"common.glsl").read_text(encoding="utf-8"))


class Renderer:
    def __init__(self,w,h):
        self.w,self.h=w,h
        self.c=c=gl.create_standalone_context(require=330)
        self.quad=c.buffer(np.array([(-1,-1),(1,-1),(-1,1),(1,1)],dtype='f4').tobytes())
        self.screen_programs={}
        for name in ("horizon","plate","finish"):
            prog=c.program(vertex_shader=shader("quad.vert"),fragment_shader=shader(name+".frag"))
            self.screen_programs[name]=(prog,c.simple_vertex_array(prog,self.quad,"vertex"))
        self.meshprog=c.program(vertex_shader=shader("world.vert"),fragment_shader=shader("world.frag"))
        data=make_world()
        self.meshbuf=c.buffer(data.tobytes())
        self.mesh=c.vertex_array(self.meshprog,[(self.meshbuf,"3f 3f 3f 1f 2f","vertex","normal","ink","kind","mapUV")])
        self.titles=Titles(c,c.program(vertex_shader=shader("type.vert"),fragment_shader=shader("type.frag")),self.quad)
        self.scene_tex=c.texture((w,h),3);self.scene_tex.filter=(gl.LINEAR,gl.LINEAR)
        self.scene=c.framebuffer([self.scene_tex],c.depth_renderbuffer((w,h)))
        self.final=c.framebuffer([c.renderbuffer((w,h),4)])
        self.sky=[self.texture(Image.open(ASSETS/n),repeat=True) for n in ("sun-sky.jpg","rain-sky.jpg")]
        self.signs=self.texture(atlas())
        self.art={n:self.texture(Image.open(ASSETS/(n+".png"))) for n in PLATES}
        self.c.blend_func=(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
        self.c.front_face="cw"

    def texture(self,img,repeat=False):
        im=img.convert("RGB")
        tex=self.c.texture(im.size,3,im.tobytes(),alignment=1)
        tex.build_mipmaps()
        tex.filter=(gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR)
        tex.repeat_x=repeat;tex.repeat_y=False
        return tex

    @staticmethod
    def set(prog,values):
        for key,val in values.items():
            if key in prog:prog[key].value=val

    def uniforms(self,t):
        day,rain,night,warm=weather(t)
        return dict(uTime=t,uDay=day,uRain=rain,uNight=night,uWarm=warm,uAspect=self.w/self.h)

    def scene3d(self,t,name,variant,u,uniforms):
        c=self.c
        eye,forward,right,up,lens=camera(name,variant,u,t)
        focal=math.tan(math.radians(lens)*.5)
        view=np.array([(*right,-right@eye),(*up,-up@eye),(*forward,-forward@eye),(0,0,0,1)],dtype='f4')
        near,far=.04,350.
        proj=np.array([(1/(focal*self.w/self.h),0,0,0),(0,1/focal,0,0),
                       (0,0,(far+near)/(far-near),-2*far*near/(far-near)),(0,0,1,0)],dtype='f4')
        uniforms.update(uEye=tuple(eye),uFront=tuple(forward),uRight=tuple(right),uUp=tuple(up),uFocal=focal,sunSky=1,rainSky=2)
        self.sky[0].use(1);self.sky[1].use(2)
        prog,vao=self.screen_programs["horizon"]
        self.set(prog,uniforms);vao.render(gl.TRIANGLE_STRIP)
        c.enable(gl.DEPTH_TEST)
        self.set(self.meshprog,uniforms);self.signs.use(3);self.meshprog["signs"].value=3
        self.meshprog["uMVP"].write(np.asarray((proj@view).T,dtype="f4").tobytes())
        self.mesh.render(gl.TRIANGLES)
        c.disable(gl.DEPTH_TEST)

    def frame(self,t):
        c=self.c;name,variant,u,start=cue_at(t)
        env=self.uniforms(t)
        self.scene.use();self.scene.clear(red=.1,green=.14,blue=.2,depth=1)
        c.disable(gl.BLEND|gl.DEPTH_TEST)
        if name in self.art:
            prog,vao=self.screen_programs["plate"]
            env.update(plateID=PLATES.index(name),framing=tuple(plate_move(variant,u)),
                       drift=(.006*(u-.5),.002*math.sin(math.pi*u)),painting=0)
            self.set(prog,env);self.art[name].use(0);vao.render(gl.TRIANGLE_STRIP)
        else:
            self.scene3d(t,name,variant,u,env)
        self.final.use();self.scene_tex.use(0)
        prog,vao=self.screen_programs["finish"]
        reveal=max((1-ease(a,a+dur,t))*float(t>=a)*peak for a,dur,peak in ((REVEAL,.53,.80),(205.53,.43,.64)))
        env.update(shot=0,uFade=ease(0,1.45,t),uClosing=ease(260.,LENGTH-.1,t),uReveal=reveal)
        self.set(prog,env);vao.render(gl.TRIANGLE_STRIP)
        c.enable(gl.BLEND);self.titles.draw_at(t);c.disable(gl.BLEND)
        return self.final.read(components=3,alignment=1)

    def image(self,t):
        return Image.frombytes("RGB",(self.w,self.h),self.frame(t)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)


def reading_track(start,end):
    lines=json.loads((ROOT/"build/alignment.json").read_text(encoding="utf-8"))
    def stamp(s):
        ms=round(s*1000);return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"
    blocks=[]
    for i,row in enumerate(lines):
        a=max(start,row["t0"])
        next_line=lines[i+1]["t0"] if i+1<len(lines) else LENGTH
        b=min(end,row["t1"]+.25,next_line)
        if a<b:
            blocks.append(f"{len(blocks)+1}\n{stamp(a-start)} --> {stamp(b-start)}\n{row['romaji']}\n")
    return "\n".join(blocks)


def render(renderer,out,start,end,fps,codec):
    duration=end-start
    first=round(start*fps);count=round(end*fps)-first
    if count<=0:raise ValueError("Empty video range")
    # Unique partial makes replacement atomic, even when rendering separate ranges concurrently.
    part=out.with_name(out.stem+"."+uuid4().hex[:10]+".partial.mp4")
    out.parent.mkdir(parents=True,exist_ok=True)
    quality=["-preset","p5","-rc","vbr","-cq","20","-b:v","0"] if codec=="h264_nvenc" else ["-preset","veryfast","-crf","18"]
    args=["ffmpeg","-hide_banner","-loglevel","error","-y","-f","rawvideo","-pixel_format","rgb24",
          "-video_size",f"{renderer.w}x{renderer.h}","-framerate",str(fps),"-i","pipe:0",
          "-ss",f"{first/fps:.8f}","-i",str(AUDIO),"-t",f"{duration:.8f}","-map","0:v:0","-map","1:a:0",
          "-vf","vflip,scale=out_color_matrix=bt709:flags=fast_bilinear,format=yuv420p",
          "-c:v",codec,*quality,"-g",str(fps*2),"-color_primaries","bt709","-colorspace","bt709","-color_trc","bt709",
          "-c:a","aac","-b:a","256k","-movflags","+faststart","-metadata","title=快晴 · 雨后见海","-metadata","artist=Orangestar feat. 初音ミク",str(part)]
    with tempfile.TemporaryDirectory(prefix="kaisei-track-") as tmp:
        reading=reading_track(first/fps,first/fps+duration)
        if reading:
            srt=Path(tmp)/"romaji.srt";srt.write_text(reading,encoding="utf-8")
            # MP4 enables the first subtitle track. The default selection should
            # show the in-picture bilingual design; the other selection adds the reading.
            clean=Path(tmp)/"in-picture.srt"
            clean.write_text("1\n00:00:00,000 --> 00:00:00,033\n\u200b\n",encoding="utf-8")
            at=args.index("-t")
            args[at:at]=["-f","srt","-i",str(clean),"-f","srt","-i",str(srt)]
            args[-1:-1]=["-map","2:s:0","-map","3:s:0","-c:s","mov_text","-disposition:s:0","default","-disposition:s:1","0",
                         "-metadata:s:s:0","handler_name=画内日文和中文","-metadata:s:s:1","language=jpn","-metadata:s:s:1","handler_name=Romaji"]
        encode(renderer,args,part,out,count,first,fps)


def encode(renderer,args,part,out,count,first,fps):
    proc=subprocess.Popen(args,stdin=subprocess.PIPE);then=time.monotonic()
    try:
        for k in range(count):
            proc.stdin.write(renderer.frame((first+k)/fps))
            if k and k%(fps*20)==0:
                print(f"{k}/{count} frames | {k/(time.monotonic()-then):.1f} fps",flush=True)
        proc.stdin.close()
        if proc.wait():raise RuntimeError("FFmpeg encoding failed")
        os.replace(part,out)
    finally:
        if proc.poll() is None:proc.kill();proc.wait()
        part.unlink(missing_ok=True)
    print(f"Saved {out} ({count} frames, {time.monotonic()-then:.1f}s)",flush=True)


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--size",default="1920x1080");ap.add_argument("--fps",type=int,default=30)
    ap.add_argument("--start",type=float,default=0);ap.add_argument("--end",type=float,default=LENGTH)
    ap.add_argument("--out",type=Path,default=DEFAULT_OUTPUT);ap.add_argument("--codec",choices=("h264_nvenc","libx264"),default="h264_nvenc")
    ap.add_argument("--stills",nargs="+",type=float);ap.add_argument("--still-dir",type=Path)
    args=ap.parse_args()
    if not(0<=args.start<args.end<=LENGTH+.001) or args.fps<1:ap.error("Invalid time range/fps")
    w,h=(int(x) for x in args.size.split("x"));r=Renderer(w,h)
    if args.stills:
        if args.still_dir is None:ap.error("--stills requires --still-dir")
        args.still_dir.mkdir(parents=True,exist_ok=True)
        for t in args.stills:r.image(t).save(args.still_dir/f"f-{t:07.3f}.jpg",quality=94)
    else:render(r,args.out,args.start,args.end,args.fps,args.codec)


if __name__=="__main__":
    main()
