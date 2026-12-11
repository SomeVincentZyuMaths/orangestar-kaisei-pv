"""Lyric layout, with fully scored screen positions for the two refrains."""
import json
from bisect import bisect_right
from functools import lru_cache
from pathlib import Path

import moderngl as gl
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from score import REVEAL, LENGTH, ease
from world import ROOT

ASSETS=ROOT/"assets/fonts"
SYS=Path("C:/Windows/Fonts")
FONTS={"ja":ASSETS/"ShipporiMincho-Bold.ttf","book":ASSETS/"ShipporiMincho-Regular.ttf",
       "zh":SYS/"LXGWWenKaiMono-Medium.ttf","latin":SYS/"georgiai.ttf","sans":SYS/"bahnschrift.ttf"}
WHITE="#fff9ea"; NAVY="#15374c"; PALE="#f0e3b7"; BLUE="#103b60"


@lru_cache(maxsize=72)
def font(role,size):
    return ImageFont.truetype(str(FONTS[role]),size)


def text_bitmap(text,style,size,fill,shadow,spacing):
    face=font(style,size)
    groups=list(text) if spacing else [text]
    widths=[face.getlength(g) for g in groups]
    margin=12
    width=round(sum(widths)+spacing*(len(groups)-1))+2*margin
    asc,desc=face.getmetrics()
    height=asc+desc+2*margin
    mask=Image.new("L",(width,height));d=ImageDraw.Draw(mask)
    x=margin
    for g,w in zip(groups,widths):
        d.text((x,margin+asc),g,font=face,fill=255,anchor="ls",stroke_width=0)
        x+=w+spacing
    bb=mask.getbbox()
    if not bb: return Image.new("RGBA",(1,1))
    box=(max(0,bb[0]-margin),max(0,bb[1]-margin),min(width,bb[2]+margin),min(height,bb[3]+margin))
    mask=mask.crop(box)
    base=Image.new("RGBA",mask.size)
    if shadow:
        sm=mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(2.8))
        shade=Image.new("RGBA",mask.size,shadow);shade.putalpha(sm.point(lambda a:int(a*.86)))
        base.alpha_composite(shade,(0,2))
    front=Image.new("RGBA",mask.size,fill);front.putalpha(mask);base.alpha_composite(front)
    return base


class Titles:
    def __init__(self,c,prog,quad):
        self.c=c;self.prog=prog;self.vao=c.simple_vertex_array(prog,quad,"vertex")
        self.cache={}
        self.lines=json.loads((ROOT/"build/alignment.json").read_text(encoding="utf-8"))
        self.times=[l["t0"] for l in self.lines]

    def raster(self,text,style,size,fill,shadow,spacing):
        key=(text,style,size,fill,shadow,spacing)
        if key not in self.cache:
            im=text_bitmap(*key)
            tex=self.c.texture(im.size,4,im.tobytes())
            tex.filter=(gl.LINEAR,gl.LINEAR);tex.repeat_x=False;tex.repeat_y=False
            self.cache[key]=tex
        return self.cache[key]

    def draw(self,text,style,size,x,y,alpha=1,align="left",fill=WHITE,shadow="#162d40",spacing=0,maxwidth=.89,scale=1.):
        if alpha<=.003 or not text:return
        tex=self.raster(text,style,size,fill,shadow,spacing)
        w=tex.width/1920*scale;h=tex.height/1080*scale
        adj=min(1.,maxwidth/w);w*=adj;h*=adj
        # x is the visible-ink anchor; account for the transparent margin.
        x-=w*.5 if align=="center" else (w-.005 if align=="right" else .005)
        tex.use(0)
        self.prog["rect"].value=(float(x),float(y),float(w),float(h))
        self.prog["alpha"].value=float(alpha)
        self.vao.render(gl.TRIANGLE_STRIP)

    def active(self,t):
        i=bisect_right(self.times,t)-1
        if i<0:return None
        line=self.lines[i]
        end=min(line["t1"]+.35,self.times[i+1] if i+1<len(self.times) else LENGTH)
        if t>=end:return None
        alpha=min(ease(line["t0"]-.018,line["t0"]+.12,t),1.-ease(end-.14,end,t))
        return i,line,alpha

    def draw_at(self,t):
        if .8<t<7.12:
            a=ease(.8,2.10,t)*(1-ease(6.1,7.12,t))
            self.draw("快 晴","ja",154,.080,.37,a,spacing=3)
            self.draw("Orangestar  feat.  初音ミク","book",32,.085,.557,a,spacing=1)
        if 259.15<t<263.96:
            a=ease(259.15,260.66,t)*(1-ease(263.08,263.96,t))
            self.draw("快 晴","ja",107,.105,.32,a,fill=BLUE,shadow=None)
            self.draw("Orangestar  feat.  初音ミク","book",29,.109,.455,a,fill=BLUE,shadow=None,spacing=1)
        if 100.19<=t<103.39:
            if t<REVEAL:
                n=1+(t>=100.492)+(t>=100.813)
                a=ease(100.19,100.27,t)
                self.draw("さよな"[:n],"ja",142,.112,.36,a,spacing=16)
            else:
                a=1-ease(103.05,103.39,t)
                pop=1.0+.047*(1-ease(REVEAL,REVEAL+.24,t))
                self.draw("さよなら","ja",142,.084,.234,a,spacing=9,scale=pop)
                self.draw("I love you","latin",70,.090,.405,a*ease(102.22,102.79,t),spacing=1)
                self.draw("再见了","zh",35,.091,.509,a*ease(REVEAL,REVEAL+.25,t))
            return
        active=self.active(t)
        if not active:return
        i,line,a=active
        if i==14:return
        if i==38:
            self.draw(line["ja"],"ja",101,.5,.26,a,"center",WHITE,"#16374a",4,.82)
            self.draw(line["zh"],"zh",37,.5,.41,a,"center",WHITE,"#16374a")
            return
        if i==35:
            self.draw(line["ja"],"latin",84,.085,.265,a,fill=WHITE,spacing=1)
            # The project translation repeats the identical English line.
            return
        if 15<=i<=21:
            anchor,x,y="left",.083,.32
            if 17<=i<=19:anchor,x,y="center",.5,.72
        elif i>=39:anchor,x,y="left",.080,.275
        elif i in (8,9,10,11,34):anchor,x,y="left",.085,.655
        else:anchor,x,y="center",.5,.733
        offset=.011*(1-ease(line["t0"],line["t0"]+.23,t))
        self.draw(line["ja"],"ja",58 if i<31 else 65,x,y+offset,a,anchor,WHITE,"#102c3f",2,.83)
        self.draw(line["zh"],"zh",34,x,y+.092+offset*.55,a,anchor,WHITE,"#132b3f",0,.83)
