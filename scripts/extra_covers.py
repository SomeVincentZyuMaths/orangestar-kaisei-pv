"""Make covers 04 and 05 from the clean world plate's 90–110s reels."""
import io
import sys
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

root=Path(__file__).resolve().parents[1]
reels=Path(sys.argv[1])
out=root/'output/V4/V4.6/封面'
out.mkdir(parents=True,exist_ok=True)
fontdir=root/'src/assets/fonts'
def still(index,t):
    data=subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(reels/f'shot-{index:02}.mp4'),
                                  '-frames:v','1','-f','image2pipe','-c:v','png','-'])
    return Image.open(io.BytesIO(data)).convert('RGB')
def lettering(image,xy,text,size,color,bold=False):
    font=ImageFont.truetype(str(fontdir/('ShipporiMincho-Bold.ttf' if bold else 'ShipporiMincho-Regular.ttf')),size)
    ImageDraw.Draw(image).text(xy,text,font=font,anchor='lt',fill=color)

arch=still(9,0)
silver=ImageOps.autocontrast(arch.convert('L'),cutoff=.5)
duotone=ImageOps.colorize(silver,'#093749','#dcfaf7',mid='#1fb1ca',midpoint=156)
arch=Image.blend(duotone,arch,.26)
lettering(arch,(95,825),'快晴',172,'#fafff5',True)
lettering(arch,(505,903),'Orangestar  feat. 初音ミク',55,'#edfffa')
arch.save(out/'04-雨后拱廊.jpg',quality=94,subsampling=0)

sea=ImageOps.fit(still(10,4.5).crop((0,174,1920,1080)),(1920,1080))
light=ImageOps.autocontrast(sea.convert('L'),cutoff=.3)
wash=ImageOps.colorize(light,'#113b59','#effffc',mid='#43c6dc',midpoint=164)
sea=Image.blend(sea,wash,.52)
lettering(sea,(96,90),'快晴',195,'#123e58',True)
lettering(sea,(110,321),'Orangestar  /  初音ミク',47,'#18475e')
sea.save(out/'05-青空灯塔.jpg',quality=94,subsampling=0)
