"""Draw the two V5.1 sets in plan and elevation, and plot the first flight."""
import argparse
from functools import lru_cache
import json
import math
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from gallery_v51 import ROOT, OUTPUT, GALLERY, preview

PAPER = '#faf9f4'
INK = '#133954'
TEAL = '#00667a'
FAINT = '#a5b9bc'
RED = '#d84f29'
DIM = '#466a7a'
W, H = 3200, 2220


@lru_cache(maxsize=32)
def font(face, size):
    names = {'label': 'NotoSansSC-VF.ttf', 'mono': 'consola.ttf', 'title': 'NotoSerifSC-VF.ttf'}
    f = ImageFont.truetype('C:/Windows/Fonts/'+names[face], size)
    if face != 'mono':
        f.set_variation_by_axes([650 if face == 'title' else 530])
    return f


def words(d, xy, text, size=32, ink=INK, face='label', anchor='lm', halo=False):
    d.text(xy, text, font=font(face, size), anchor=anchor, fill=ink,
           stroke_width=5 if halo else 0, stroke_fill=PAPER)


def sheet(title, subtitle, code, note):
    board = Image.new('RGB', (W,H), PAPER)
    d = ImageDraw.Draw(board)
    d.rectangle((42,42,W-42,H-42), outline=FAINT, width=2)
    d.line((90,205,W-90,205), INK, 3)
    d.line((90,H-132,W-90,H-132), INK, 3)
    words(d, (94,118), '快晴', 88, INK, 'title')
    d.line((327,83,304,163), RED, 5)
    words(d, (364,122), title, 64, INK, 'title')
    words(d, (W-92,100), subtitle, 36, TEAL, 'mono', 'rm')
    words(d, (W-92,157), 'KAISEI    /    V5.1    /    '+code, 30, DIM, 'mono', 'rm')
    words(d, (90,H-88), note, 29, DIM)
    words(d, (W-90,H-88), 'Orangestar  feat.  初音ミク', 31, INK, 'title', 'rm')
    return board, d


def section(d, x, y, title, sub):
    d.rectangle((x,y-17,x+8,y+18), RED)
    words(d, (x+26,y), title, 40, INK, 'title')
    offset = font('title',40).getlength(title)
    words(d, (x+57+offset,y+4), sub, 28, DIM)


def inked(folder, name):
    # Trace depth breaks and adjacent material changes. The model's triangles
    # stay hidden inside smooth surfaces, including glass and the lantern roof.
    spec = json.loads((folder/'views.json').read_text())[name]
    h, w = spec['h'], spec['w']
    raw = np.memmap(folder/(name+'.bin'), dtype='<f4', mode='r', shape=(h,w,4))
    depth = raw[:,:,0].copy()
    rgb = cv2.convertScaleAbs(raw[:,:,1:], alpha=255)
    empty = depth == 0
    delta = depth-cv2.erode(depth, np.ones((3,3), np.uint8))
    edges = cv2.Canny(rgb, 60, 115)
    edges[delta > 4/spec['scale']] = 255
    edges[empty] = 0
    grey = cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY)
    fill = cv2.merge([grey]*3)
    fill = cv2.addWeighted(rgb,.65,fill,.35,0)
    tint = np.full_like(rgb,[255,252,240])
    fill = cv2.addWeighted(fill,.62,tint,.38,0)
    fill[empty] = [225,240,241] if name=='route' else [250,249,244]
    fill[edges>0] = (39,75,93)
    return Image.fromarray(fill), spec


def place(board, folder, name, at, scale):
    image, spec = inked(folder, name)
    ratio = scale/spec['scale']
    size = tuple(round(x*ratio) for x in image.size)
    board.paste(image.resize(size,Image.Resampling.LANCZOS), at)

    def position(x,y):
        return (round(at[0]+(x-spec['x0'])*scale), round(at[1]+(spec['y1']-y)*scale))
    return position


def circle(d, xy, radius, color, width=0):
    x,y = xy
    box = x-radius,y-radius,x+radius,y+radius
    if width:
        d.ellipse(box, outline=color, width=width)
    else:
        d.ellipse(box, fill=color)


def dimension(d, first, second, offset, value):
    vertical = first[0] == second[0]
    a,b = [(x+offset,y) if vertical else (x,y+offset) for x,y in [first,second]]
    d.line([a,b],DIM,2)
    for origin,(x,y) in zip((first,second),(a,b)):
        d.line([origin,(x,y)],DIM,2)
        d.line((x-10,y+10,x+10,y-10),INK,4)
    x, y = (a[0]+b[0])/2, (a[1]+b[1])/2
    if not vertical and abs(a[0]-b[0])<94:
        x = max(a[0],b[0])
        d.line((x,y,x+44,y),DIM,2)
        words(d,(x+55,y),value,31,INK,'mono','lm',True)
    else:
        words(d,(x,y),value,31,INK,'mono','mm',True)


def note(d, point, end, text, reverse=False):
    x,y = end
    sign = -1 if reverse else 1
    d.line([point,(x-sign*36,y),(x,y)],INK,2)
    circle(d,point,8,RED)
    words(d,(x+sign*10,y-2),text,30,INK,'label','rm' if reverse else 'lm',True)


def hatch(d, a, b):
    x,y = a
    u,v = b
    d.rectangle((x,y,u,v), fill='#d7e4e4',outline=INK,width=3)
    for t in range(12, u-x+v-y, 14):
        d.line((x+min(t,u-x),y+max(0,t-(u-x)),x+max(0,t-(v-y)),y+min(v-y,t)),DIM,2)


def ruler(d, at, scale, count=5):
    x,y = at
    for n in range(count):
        d.rectangle((x+n*scale,y,x+(n+1)*scale,y+13), fill=INK if n%2==0 else PAPER, outline=INK,width=2)
    for n in [0,1 if scale >= 40 else count//2,count]:
        words(d,(x+n*scale,y-25),str(n),26,INK,'mono','mm')
    words(d,(x+count*scale+21,y+3),'m',26,INK,'mono')


def save(board, file, slug):
    dest = OUTPUT/'场景设计'
    dest.mkdir(parents=True, exist_ok=True)
    board.save(dest/(file+'.png'), optimize=True)
    preview(board, slug, W, 93)


def photo(board, name, at, width):
    path = GALLERY/f'scene-{name}.webp'
    with Image.open(path) as image:
        board.paste(image.resize((width,width*9//16), Image.Resampling.LANCZOS),at)


def terrace(folder, tracks):
    board, d = sheet('拱廊露台', 'OVERLOOK   /   ARCH & TERRACE', 'A-01',
                     '单位 m    ·    平台面标高 ±0.00    ·    斜线为剖切填充    ·    橙色扇形为镜头水平视野')
    d.line((1618,245,1618,2043),FAINT,2)
    section(d,103,279,'平面','切高 +2.55   /   上方朝海')
    section(d,1712,279,'正立面','从廊内望向海面')
    section(d,1712,1138,'左侧立面','左侧临海，右侧为机位')
    p = place(board,folder,'porch-plan',(175,390),84)
    f = place(board,folder,'porch-front',(1747,369),76)
    side = place(board,folder,'porch-side',(1770,1255),76)
    # The camera sees a shader mosaic. Recover its borders and rosettes in plan.
    for radius in (2.63,2.51):
        circle(d,p(-.04,-.15),round(radius*84),'#b59b76',3)
    for base,amplitude,n in [(2.15,.21,8),(.89,.18,6)]:
        line = []
        for a in np.linspace(0,math.tau,361):
            r=base+amplitude*math.cos(n*a)+(.05*math.cos(16*a) if n==8 else 0)
            line.append(p(-.04+r*math.cos(a),-.15+r*math.sin(a)))
        d.line(line, '#bcaa8d', 3)
    cam = tracks['terrace']
    x,_,z = cam['eye']
    yaw = math.atan2(cam['gaze'][0], -cam['gaze'][2])
    half = math.atan(16/9*math.tan(math.radians(cam['fov']/2)))
    points = [p(x,-z)] + [p(x+10.2*math.sin(a),10.2*math.cos(a)-z)
                          for a in np.linspace(yaw-half,yaw+half,120)] + [p(x,-z)]
    overlay = ImageDraw.Draw(board,'RGBA')
    overlay.polygon(points, (255,158,68,38))
    d.line(points,RED,3)
    for sign in (-1,1):
        # Intersect the two straight reveals of porch() with the plan cut.
        inner = 3.15-(2.55-2.3)*(.17/1.52)
        a,b = sorted([sign*inner,sign*5.85])
        hatch(d,p(a,-2.75),p(b,-3.58))
    dimension(d,p(-7.8,-9.5),p(7.8,-9.5),66,'15.60')
    dimension(d,p(-7.8,3.65),p(-7.8,-9.5),-61,'13.15')
    d.line([p(-7.8,3.65),p(0,3.65)],FAINT,1)
    dimension(d,p(-1.35,5.5),p(2.41,5.5),-43,'3.76')
    note(d,p(-2.55,3.12),p(-4.76,4.57),'花钵',True)
    note(d,p(5.6,2.59),p(6.12,3.95),'弧形栏杆')
    note(d,p(-1.98,-2.4),p(-4.0,-1.3),'黄铜吊灯',True)
    note(d,p(2.53,-.15),p(4.13,.80),'贝纹拼花')
    note(d,p(x,-z),p(-2.75,-7.32),'00:50  机位',True)
    note(d,p(4.2,-3.14),p(5.01,-5.15),'拱墙')
    circle(d,p(x,-z),16,RED,3)
    dimension(d,f(-3.39,0),f(3.39,0),106,'6.78')
    dimension(d,f(0,0),f(0,5.25),0,'5.25')
    dimension(d,f(5.32,0),f(5.32,6),258,'6.00')
    note(d,f(-1.98,2.19), f(-1.36,1.4), '灯心')
    note(d,f(-2.2,4.68), f(-4.38,5.96), '檐灯', True)
    hatch(d,side(-3.65,0),side(9.50,-.46))
    dimension(d,side(2.475,5.96),side(6.825,5.96),-62,'4.35')
    dimension(d,side(2.75,-.46),side(3.58,-.46),67,'0.83')
    note(d,side(2.4,2.19),side(.94,2.63),'吊灯',True)
    note(d,side(2.4,3.14),side(.72,4.12),'垂藤',True)
    note(d,side(z,cam['eye'][1]),side(7.04,2.13),'镜头')
    dimension(d,side(z,0),side(z,cam['eye'][1]),-60,'1.56')
    words(d,(103,1856),'00:46.80 — 00:56.15',35,TEAL,'mono')
    words(d,(103,1925),'相机在拱墙后方横移 0.56 m，向海面推进 0.48 m。')
    words(d,(103,1984),'吊灯离镜头近，越过远处屋脊的速度也更快。')
    ruler(d,(2451,1994),76)
    words(d,(1712,1987),'立面比例尺',30,DIM)
    ruler(d,(1030,1987),84)
    save(board,'01 拱廊露台三视图','plan-terrace')


def jetty(folder):
    board,d = sheet('灯塔与守塔屋','LIGHTHOUSE   /   BREAKWATER','A-02',
                    '单位 m    ·    海平面标高 ±0.00    ·    堤轴对正图纸长边    ·    图右侧截取至距灯塔轴线 26 m 处')
    d.line((2072,245,2072,2042),FAINT,2)
    section(d,106,266,'屋顶平面','防波堤前段')
    section(d,106,1193,'正立面','自外海看向救生圈一侧')
    section(d,2163,266,'端立面','从堤头看向守塔屋')
    p = place(board,folder,'jetty-plan',(109,343),56)
    f = place(board,folder,'jetty-front',(109,1269),56)
    side = place(board,folder,'jetty-side',(2183,343),56)
    norm = math.hypot(.92,.392)
    station = (15.7*.92+6.7*.392)/norm
    dimension(d,p(0,1.4),p(station,1.4),-325,f'{station:.2f}')
    dimension(d,p(0,-1.80),p(0,1.80),-206,'3.60')
    note(d,p(0,0),p(2,1.2),'塔轴')
    note(d,p(10.53,-2),p(11.13,-5.38),'救生圈')
    note(d,p(24,-2.64),p(22.18,-5.87),'检修梯',True)
    note(d,p(station,0),p(18,1.42),'守塔屋')
    note(d,p(6.72,4.35),p(8.38,5.51),'护堤石')
    d.line([f(-7,0),f(26,0)],TEAL,3)
    dimension(d,f(0,0),f(0,12.89),-284,'12.89')
    dimension(d,f(1.8,0),f(1.8,1.86),236,'1.86')
    dimension(d,f(1.07,6.06),f(1.07,7.55),187,'1.49')
    note(d,f(1.03,12.5), f(3.55,12.48),'风向旗')
    note(d,f(.76,10.55), f(3.55,10.73),'玻璃灯室')
    note(d,f(15.95,4.13),f(12.2,6.75),'条纹雨篷',True)
    note(d,f(17,6.1),f(18.88,8.29),'瓦屋脊')
    note(d,side(-.32,6.2),side(-2.16,8.25),'爬梯',True)
    note(d,side(1.32,9.98),side(2.02,10.51),'环廊栏杆')
    note(d,side(.33,3.16),side(2.58,4.9),'塔门')
    section(d,2163,1193,'03:57.50','镜头靠近堤头')
    photo(board,'lighthouse',(2163,1300),916)
    ruler(d,(2163,1962),56)
    words(d,(3090,1962),'三视图共同比例尺',29,DIM,'label','rm')
    save(board,'02 灯塔与守塔屋三视图','plan-jetty')


def path_lines(d, line, color, width=9):
    d.line(line,PAPER,width+6,joint='curve')
    d.line(line,color,width,joint='curve')


def flight(folder, tracks):
    board,d = sheet('「さよなら」出海航线', 'FIRST FLIGHT   /   01:34.50 – 02:12.27','M-01',
                    '平面位置与高度均取自正片逐帧数据    ·    船位取 01:50    ·    高度以海面为零点，单位 m')
    rows = tracks['flight']
    section(d,102,273,'俯视航线','从长椅起飞，越过钟楼，进入两艘帆船之间')
    p = place(board,folder,'route',(100,347),16)
    d.rectangle((100,347,2260,1691),outline=FAINT,width=2)
    for x,y,tag in [(1130,274,'纸飞机'),(1450,274,'摄影机')]:
        d.line((x,y,x+102,y), RED if x==1130 else TEAL, 9)
        words(d,(x+125,y),tag,32)
    def top(row, key):
        x,_,z = row[key]
        return p(-z,-x)
    def height(row, key):
        return (round(100+(row['t']-94.5)*2160/(rows[-1]['t']-94.5)),round(1980-14*row[key][1]))
    section(d,102,1743,'飞行高度','同一时刻竖直对读')
    for level in [0,5,10,15]:
        y = 1980-14*level
        d.line((100,y,2260,y),FAINT,1)
        words(d,(2277,y),str(level),24,DIM,'mono')
    for t in [94.5,101.174,104.64,110,117.5,123.3,130.65]:
        row = rows[round((t-94.5)*60)]
        x = height(row,'paper')[0]
        d.line((x,1770,x,1982),FAINT,2)
        stamp = f'{int(t//60):02}:{t%60:05.2f}'
        words(d,(x,2022),stamp,29,DIM,'mono','lm' if t==94.5 else 'mm')
    for row in rows[::90]:
        d.line((top(row,'eye'),top(row,'paper')), '#83a0ac', 2)
    for key,color in [('eye',TEAL),('paper',RED)]:
        path_lines(d,[top(row,key) for row in rows],color)
        path_lines(d,[height(row,key) for row in rows],color,6)
    for t in (103,108.4,115,121.1,126.2):
        i = round((t-94.5)*60)
        x,y = top(rows[i],'paper')
        dx,dy = np.subtract(top(rows[i+15],'paper'), top(rows[i-15],'paper'))
        length = math.hypot(dx,dy)
        u,v = dx/length,dy/length
        d.polygon([(x+17*u,y+17*v),(x-14*u-12*v,y-14*v+12*u),
                   (x-14*u+12*v,y-14*v-12*u)], RED)
    for t, text, dx,dy in [(94.5,'01:34.50   长椅',-67,-294),(101.174,'01:41.17   放晴',-177,286),
                          (104.64,'01:44.64   爬升',-129,-387),(110,'01:50   掠海',-190,-304),
                          (117.5,'01:57.50   转弯',98,167),(130.65,'02:10.65   回望',-161,240)]:
        row = rows[round((t-94.5)*60)]
        x,y = top(row,'paper')
        note(d,(x,y),(x+dx,y+dy),text)
        for key,col in [('eye',TEAL),('paper',RED)]:
            for coord in [top(row,key),height(row,key)]:
                circle(d,coord,11,col)
                circle(d,coord,5,PAPER)
    note(d,p(100,-14),p(90,-24),'灯塔',True)
    note(d,p(64,23.5),p(68,30),'橙帆')
    note(d,p(81.8,-2.3),p(87,5),'蓝帆')
    note(d,p(21,-10.4),p(25,-17),'钟楼')
    ruler(d,(1998,415),16,10)
    for i,(name,title) in enumerate([('before','01:40.95    穿过广场'),('sails','01:50.00    掠海'),('turn','01:57.50    侧倾')]):
        y=274+i*602
        section(d,2372,y,title,'')
        photo(board,name,(2372,y+74),724)
    save(board,'03 纸飞机与相机航线','flight-path')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    args = parser.parse_args()
    folder = args.work.resolve()/'plans'
    subprocess.run(['node','scripts/scene_views.mjs',str(folder)], cwd=ROOT, check=True)
    tracks = json.loads((folder/'tracks.json').read_text())
    terrace(folder, tracks)
    jetty(folder)
    flight(folder, tracks)


if __name__ == '__main__':
    main()
