"""An original coastal lane and harbour. All distances are in metres."""
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

TAU = math.tau
ROOT = Path(__file__).resolve().parents[1]
PAPER, INK, TIMBER = "#e7dfbf", "#233a49", "#694f40"
RED, STEEL, ZINC = "#e74d38", "#748787", "#acb4ab"
PLASTER, ASH, WHITE = "#dbd0af", "#a3a496", "#f2e8c9"
PLAIN, WOOD, WALL, ROOF, ROAD, SIGN, FLAG, GLASS, WATERMARK, ROCK, LAMP, FOLIAGE = range(12)


def grade(z):
    return 2.55 - 0.022 * z


def rgb(color):
    return tuple(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5))


class Mesh:
    def __init__(self):
        self.chunks = []

    def face(self, points, color, material=PLAIN, uv=None):
        points = np.asarray(points, dtype=float)
        n = np.cross(points[1] - points[0], points[2] - points[0])
        length = np.linalg.norm(n)
        if length < 1e-7:
            return
        n /= length
        coords = uv or ((0, 0), (1, 0), (1, 1), (0, 1))
        vertices = [(*p, *n, *rgb(color), material, *q) for p, q in zip(points, coords)]
        self.chunks.extend(vertices[k] for k in ((0, 1, 2) if len(points) == 3 else (0, 1, 2, 0, 2, 3)))

    def box(self, center, size, color, material=PLAIN):
        x,y,z=center
        a,b,c=(v/2 for v in size)
        q=[(x-a,y-b,z-c),(x+a,y-b,z-c),(x+a,y+b,z-c),(x-a,y+b,z-c),
           (x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y+b,z+c),(x-a,y+b,z+c)]
        for ids in ((3,2,1,0),(4,5,6,7),(0,4,7,3),(2,6,5,1),(3,7,6,2),(1,5,4,0)):
            self.face([q[i] for i in ids],color,material)

    def rod(self, a, b, radius, color, sides=6, material=PLAIN, end_radius=None):
        a,b=np.array(a,dtype=float),np.array(b,dtype=float)
        axis=b-a
        axis/=np.linalg.norm(axis)
        ortho=np.cross(axis,(0,1,0) if abs(axis[1])<.85 else (0,0,1))
        ortho/=np.linalg.norm(ortho)
        other=np.cross(axis,ortho)
        ring=[math.cos(TAU*j/sides)*ortho + math.sin(TAU*j/sides)*other for j in range(sides)]
        end_radius = radius if end_radius is None else end_radius
        for i,r in enumerate(ring):
            s=ring[(i+1)%sides]
            self.face([a+r*radius,a+s*radius,b+s*end_radius,b+r*end_radius],color,material)

    def wire(self,a,b,sag,radius=.022,color=INK):
        a,b=np.array(a),np.array(b)
        old=a
        for i in range(1,13):
            t=i/12
            pt=a+(b-a)*t-np.array([0,4*sag*t*(1-t),0])
            self.rod(old,pt,radius,color,4)
            old=pt

    def data(self):
        return np.array(self.chunks,dtype='f4')


def gable(m, x, z, y, w, d, h, tile):
    ridge=h*.26+.35
    for side in (-1,1):
        edge=x+side*(w*.5+.40)
        q=[(x,y+ridge,z-d/2-.4),(x,y+ridge,z+d/2+.4),(edge,y,z+d/2+.4),(edge,y,z-d/2-.4)]
        if side<0: q.reverse()
        m.face(q,tile,ROOF)
        m.box((edge,y-.065,z),(.12,.13,d+.86),INK)
        m.rod((edge,y-.12,z-d/2-.48),(edge,y-.12,z+d/2+.48),.055,ZINC)
    for end in (-1,1):
        v=z+end*d/2
        m.face([(x-w/2,y,v),(x+w/2,y,v),(x,y+ridge,v)],PAPER,WALL)
    m.rod((x,y+ridge+.03,z-d/2-.43),(x,y+ridge+.03,z+d/2+.43),.11,tile,8)


def window(m, side, x, y, z, w, h, shutter=False):
    def panel(off,dy,dz,depth,height,width,color,mat=PLAIN):
        m.box((x-side*off,y+dy,z+dz),(depth,height,width),color,mat)
    panel(.025,0,0,.14,h+.16,w+.16,TIMBER,WOOD)
    panel(.102,0,0,.045,h,w,"#688e91" if not shutter else "#727d7b",GLASS if not shutter else WOOD)
    if shutter:
        for k in range(1,int(h/.13)):
            panel(.14,-h/2+k*.13,0,.028,.019,w,"#505e62")
    else:
        for k in range(1,4):
            panel(.14,0,-w/2+w*k/4,.04,h,.036,INK)
        panel(.14,.03,0,.04,.045,w,INK)
    panel(.14,-h*.5-.12,0,.23,.065,w+.25,ZINC)


def house(m, side, x, z, w, d, h, body, tile, rng, detailed=True):
    g=grade(z)-.18
    m.box((x,g+h/2,z),(w,h,d),body,WALL)
    m.box((x,g+.26,z),(w+.09,.53,d+.1),"#7f8580",WALL)
    gable(m,x,z,g+h+.02,w,d,h,tile)
    if not detailed: return
    wall=x-side*w/2
    window(m,side,wall,g+1.40,z+d*.20,d*.38,1.60,rng.random()<.45)
    doorz=z-d*.30
    m.box((wall-side*.055,g+1.09,doorz),(.14,2.18,1.32),TIMBER,WOOD)
    m.box((wall-side*.14,g+1.32,doorz),(.06,1.34,1.09),"#4d7478",GLASS)
    for k in (-1,0,1):
        m.box((wall-side*.19,g+1.28,doorz+k*.30),(.035,1.55,.036),INK)
    m.box((wall-side*.20,g+.025,doorz),(.53,.15,1.48),ASH,WALL)
    m.box((wall-side*.29,g+2.43,doorz),(.7,.10,1.86),tile,ROOF)
    if h>4.85:
        window(m,side,wall,g+h-1.48,z,d*.63,1.33)
        m.box((wall-side*.30,g+h-2.19,z),(.64,.085,d*.70),ZINC)
        for k in range(11):
            m.box((wall-side*.59,g+h-1.83,z-d*.34+d*.068*k),(.03,.72,.031),INK)
        m.box((wall-side*.59,g+h-1.45,z),(.052,.05,d*.72),INK)
    rz=z+d*.46
    m.rod((wall-side*.14,g+.17,rz),(wall-side*.14,g+h-.05,rz),.067,ZINC,8)
    for yy in (.46,h*.55,h-.20):
        m.box((wall-side*.12,g+yy,rz),(.27,.055,.20),INK)
    if rng.random()<.76:
        az=z+d*.30
        m.box((wall-side*.22,g+.75,az),(.42,.61,.92),"#c9c9b4")
        for k in range(5):
            m.box((wall-side*.436,g+.55+k*.076,az),(.018,.028,.68),"#7c8a86")
    for edge in (-1,1):
        m.box((wall-side*.045,g+h*.52,z+edge*(d/2-.09)),(.10,h*.95,.11),TIMBER,WOOD)


def pole(m,x,z,height=8.3):
    g=grade(z)
    m.rod((x,g,z),(x+.14,g+height,z-.04),.17,"#93988d",10,WALL,.095)
    m.rod((x+.01,g+.28,z),(x+.04,g+1.80,z),.175,"#354b50",10)
    for k in range(3):
        m.rod((x+.02,g+.44+k*.37,z),(x+.026,g+.51+k*.37,z),.18,"#e4be71",10)
    m.box((x,g+height-.54,z),(2.18,.12,.15),STEEL)
    for dx in (-.92,0,.92):
        m.rod((x+dx,g+height-.52,z),(x+dx,g+height-.18,z),.055,STEEL)
        for j in range(3):
            m.rod((x+dx,g+height-.44+.085*j,z),(x+dx,g+height-.38+.085*j,z),.125,PAPER,9)
    m.rod((x+.18,g+height-1.6,z),(x+.18,g+height-.82,z),.28,ZINC,10)
    m.rod((x-.49,g+height-1.5,z),(x+.10,g+height-.62,z),.035,INK)
    return x,g+height-.16,z


def sign_mesh(m, center,size,atlas_index,ex=(1,0,0)):
    x,y,z=center
    dx,dy,dz=ex
    width,height=size
    positions=[(x+dx*u*width*.5,y+v*height*.5,z+dz*u*width*.5) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))]
    row=atlas_index
    uv=[(u,(row+v)/3) for u,v in ((0,1),(1,1),(1,0),(0,0))]
    m.face(positions,WHITE,SIGN,uv)


def atlas():
    im=Image.new("RGB",(768,432))
    d=ImageDraw.Draw(im)
    font=ROOT/"assets/fonts/ShipporiMincho-Bold.ttf"
    jp=ImageFont.truetype(str(font),74)
    small=ImageFont.truetype(str(font),43)
    for row,(bg,fg,label) in enumerate((("#21516a","#f7eccc","海 岸  →"),("#e9dfbc","#405b5b","汐 見 坂"),("#994737","#ffedd1","高 波 注 意"))):
        y=row*144
        d.rectangle((0,y,767,y+143),fill=bg)
        d.rounded_rectangle((10,y+9,757,y+133),12,outline=fg,width=3)
        d.text((384,y+68),label,font=jp if row<2 else small,fill=fg,anchor="mm")
        for x in (24,744):
            for yy in (20,124): d.ellipse((x-3,y+yy-3,x+3,y+yy+3),fill=fg)
    return im


def rocks(m,rng,x,y,z,sx,sy,sz):
    rings=[]
    for r,yy,rot in ((.78,-.44,.0),(1.0,.12,.17),(.56,.82,.27)):
        ring=[]
        for k in range(7):
            a=TAU*k/7+rot
            rr=r*rng.uniform(.84,1.13)
            ring.append((x+sx*rr*math.cos(a),y+sy*(yy+rng.uniform(-.13,.13)),z+sz*rr*math.sin(a)))
        rings.append(ring)
    for k in range(7):
        j=(k+1)%7
        for i in range(2):
            m.face([rings[i][k],rings[i+1][k],rings[i+1][j],rings[i][j]],rng.choice(("#4c6068","#667876","#62736e","#7d8a7f")),ROCK)
        m.face([rings[-1][k],(x,y+sy*.92,z),rings[-1][j]],"#849081",ROCK)


def pennant(m,x,y,z,length=.96):
    # UV.x doubles as distance from the lashing in the wind shader.
    for k in range(16):
        u,v=k/16,(k+1)/16
        pts=[(x+length*q,y-.13*q+d*length*(.155-.11*q),z) for q,d in ((u,-1),(v,-1),(v,1),(u,1))]
        m.face(pts,RED,FLAG,[(u,0),(v,0),(v,1),(u,1)])


def make_world():
    m=Mesh();rng=random.Random(81263)
    # The wet inclined lane ends at a raised promenade and an open breakwater.
    for x1,x2,col in ((-85,-3.62,"#a4a697"),(-3.62,3.62,"#656e71"),(3.62,85,"#aba99a")):
        m.face([(x1,grade(-127),-127),(x1,grade(-.45),-.45),(x2,grade(-.45),-.45),(x2,grade(-127),-127)],col,ROAD)
    for side in (-1,1):
        for z in np.arange(-118,-3.0,1.8):
            x=side*3.42
            m.box((x,grade(z)+.028,z),(.38,.085,1.78),"#989d91",WALL)
        for z in (-64,-48,-36,-23,-13,-6):
            x=side*3.29
            m.box((x,grade(z)+.076,z),(.34,.045,.55),INK)
            for k in range(7):
                m.box((x,grade(z)+.105,z-.23+k*.076),(.28,.02,.032),STEEL)
    for side in (-1,1):
        pos=-106.0 if side<0 else -101.0
        while pos < -7:
            d=rng.uniform(5.3,9);w=rng.uniform(4.8,7.0)
            x=side*(3.82+w/2+rng.uniform(0,.85))
            z=pos+d/2
            house(m,side,x,z,w,d,rng.choice((3.6,4.0,5.8,6.5)),rng.choice((PLASTER,"#aeaead","#d3bea3","#b3c3b1","#b4bebc")),rng.choice(("#4d6876","#405767","#53616b","#795d53")),rng)
            pos+=d+rng.uniform(.55,2.7)
        for z in np.arange(-103,-7,9.7):
            house(m,side,side*rng.uniform(16,22),z,rng.uniform(5.5,9),rng.uniform(5.3,8.2),rng.uniform(4.7,8.1),rng.choice((PLASTER,"#b8bbb2","#b4c8be")),"#526674",rng,False)
    for z in (-67,-42,-21):
        for k in (-1,1):
            x=k*2.57
            m.face([(x-.055,grade(z)+.035,z),(x-.055,grade(z+3)+.035,z+3),(x+.055,grade(z+3)+.035,z+3),(x+.055,grade(z)+.035,z)],"#d6ceae",WATERMARK)
    # A sun-faded plaster wing wall makes a real occluding edge for the reveal.
    m.box((-2.45,grade(-3.9)+2.14,-3.85),(4.05,4.28,.39),"#bcbdab",WALL)
    m.box((-2.45,grade(-3.9)+4.30,-3.85),(4.16,.105,.49),ZINC)
    for z in (-4.09,-3.62):
        sign_mesh(m,(-1.88,grade(-3.9)+2.05,z),(1.65,.43),0)
    sign_mesh(m,(-2.09,grade(-3.9)+1.52,-4.09),(.93,.25),1)
    loc=[pole(m,-2.95,z,h) for z,h in ((-95,8.9),(-69,8.55),(-43.5,9.4),(-21.0,8.8),(-4.1,8.45))]
    for a,b in zip(loc,loc[1:]):
        for dx in (-.92,0,.92):
            m.wire((a[0]+dx,a[1],a[2]),(b[0]+dx,b[1],b[2]),.67)
        m.wire((a[0],a[1]-1.50,a[2]),(b[0],b[1]-1.50,b[2]),.59,.032)
        m.wire((a[0],a[1]-.75,a[2]),(6,grade(a[2])+4.4,a[2]+3.3),.33,.02)
    # Seawall, rail breaks, expansion joints and stairs.
    m.box((0,1.25,.38),(106,2.48,2.25),"#9b9f96",WALL)
    m.box((0,2.50,.42),(106,.13,2.35),"#d7cfae",WALL)
    for x in range(-50,53,3):
        if -3<x<4: continue
        m.rod((x,2.54,1.30),(x,3.42,1.30),.048,"#667674",8)
        if x not in (-5,-2,1,52):
            for y in (2.83,3.36):m.rod((x,y,1.30),(x+3,y,1.30),.033,"#758784",8)
    for k in range(11):
        m.box((.5,2.43-k*.22,1.42+k*.37),(3.04,.27,.48),"#c5c3b1",WALL)
    for x in np.arange(-45,47,6):
        if abs(x)>5:
            for j in range(3):
                rocks(m,rng,x+rng.uniform(-1.2,1.2),.24,rng.uniform(2.2,4.6),rng.uniform(.8,1.42),rng.uniform(.55,1.1),rng.uniform(.65,1.25))
    # Two lengths of vermilion cloth fastened to one salt-stained wind pole.
    x,z=6.5,1.0
    m.rod((x,2.5,z),(x,6.67,z),.055,WHITE,10)
    m.rod((x,2.65,z),(x,3.38,z),.072,STEEL,10)
    pennant(m,x,6.45,z,1.46);pennant(m,x,6.08,z+.035,.79)
    m.rod((x,6.66,z),(x,6.77,z),.070,RED,8)
    # An offshore concrete mole with a red-capped harbour light.
    m.box((31,.48,46),(30,1.36,3.9),"#a0a49d",WALL)
    for k in range(28):
        rocks(m,rng,17+k*1.1,rng.uniform(.0,.3),43.8+rng.uniform(-.9,.5),1.4,1.2,1.15)
    lx,lz=18.2,46.0
    m.rod((lx,1.10,lz),(lx,5.75,lz),.91,WHITE,14,WALL,.63)
    m.rod((lx,3.75,lz),(lx,4.75,lz),.78,RED,14,PLAIN,.715)
    m.rod((lx,5.72,lz),(lx,5.91,lz),.99,INK,16)
    m.rod((lx,5.9,lz),(lx,6.63,lz),.48,"#fae3a3",12,LAMP)
    m.rod((lx,6.59,lz),(lx,7.03,lz),.69,RED,12,PLAIN,.06)
    for k in range(8):
        a=TAU*k/8
        xx=lx+.76*math.cos(a);zz=lz+.76*math.sin(a)
        m.rod((xx,5.87,zz),(xx,6.25,zz),.025,INK)
        m.rod((xx,6.25,zz),(lx+.76*math.cos(a+TAU/8),6.25,lz+.76*math.sin(a+TAU/8)),.024,INK)
    # Fronds of beach grass bend with the same wind as the two pennants.
    for cx,cz in ((-5,-5),(3.35,-12),(9,-.5),(-7,.5),(12,1),(-3.2,-32)):
        for k in range(55):
            x=cx+rng.uniform(-.6,.6);z=cz+rng.uniform(-.24,.24)
            h=rng.uniform(.24,.85);wide=rng.uniform(.015,.043);y=grade(z)+.06
            m.face([(x-wide,y,z),(x+wide,y,z),(x+rng.uniform(.02,.23),y+h,z+.05)],rng.choice(("#667749","#8f9655","#526d52")),FOLIAGE,[(0,0),(0,1),(1,.5)])
    return m.data()
