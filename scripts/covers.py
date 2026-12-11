"""Generate three 16:9 upload covers from the finished film. Requires Pillow and FFmpeg."""
import io
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path(__file__).resolve().parents[1]
folder = root / "output/V4/V4.6"
film = next(folder.glob("*全片.mp4"))
dest = folder / "封面"
dest.mkdir(exist_ok=True)
size = (1920,1080)
fonts = root / "src/assets/fonts"

def frame(sec):
    data = subprocess.check_output(["ffmpeg","-v","error","-ss",str(sec),"-i",str(film),
        "-frames:v","1","-f","image2pipe","-c:v","png","-"])
    return Image.open(io.BytesIO(data)).convert("RGB")

def type_at(img,xy,words,px,color,bold=False):
    font = ImageFont.truetype(str(fonts/("ShipporiMincho-Bold.ttf" if bold else "ShipporiMincho-Regular.ttf")),px)
    ImageDraw.Draw(img).text(xy,words,font=font,fill=color,anchor="lt")

def shade(img,maximum):
    ramp = Image.linear_gradient("L").rotate(-90).resize(size)
    return Image.composite(Image.new("RGB",size,"#142f3b"),img,ramp.point(lambda x:int(maximum*x)))

def save(img,name):
    img.save(dest/name,quality=94,subsampling=0,optimize=True)

sky = frame(250)
# Concentrate the foreground type on the left and leave the plane in view.
poster = shade(sky,.80)
type_at(poster,(118,273),"Orangestar",65,"#f9ddae")
type_at(poster,(96,380),"快晴",255,"#fff5dd",True)
type_at(poster,(125,724),"feat. 初音ミク",62,"#fff5dd")
save(poster,"01-纸飞机.jpg")

rain = frame(5).crop((0,0,1920,385))
poster = Image.new("RGB",size,"#182e3d")
poster.paste(ImageOps.fit(rain,(1920,500)),(0,0))
poster.paste(ImageOps.fit(frame(262),(1920,400)),(0,680))
ImageDraw.Draw(poster).rectangle((0,465,1920,700),fill="#f4ecd9")
type_at(poster,(100,486),"快晴",162,"#243f4c",True)
type_at(poster,(565,504),"雨上がり",79,"#984c3f")
type_at(poster,(572,622),"Orangestar  /  初音ミク",39,"#294956")
save(poster,"02-从雨巷到晴天.jpg")

poster = Image.new("RGB",size,"#122e39")
score = frame(101.2)
poster.paste(ImageOps.fit(score.crop((180,522,1820,1000)),(1920,530)),(0,550))
type_at(poster,(100,75),"快晴",220,"#fff1cc",True)
type_at(poster,(690,126),"三把吉他",112,"#efbc8e",True)
type_at(poster,(700,292),"跟着音符听副歌",71,"#ade0d4")
type_at(poster,(112,416),"Orangestar  feat.  初音ミク",55,"#ebdfc9")
save(poster,"03-三把吉他.jpg")
