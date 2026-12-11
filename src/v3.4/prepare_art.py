"""Derive projection plates and material samples from the project's V2 paintings.

Run with Pillow, NumPy and opencv-python. The renderer reads the prepared WebPs.
Contours use the 720 by 405 composition grid of the original paintings.
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "v2" / "assets"
DEST = HERE / "assets"


def painting(name):
    return Image.open(SOURCE / (name + ".png")).convert("RGB")


def layers(name, subject, silhouettes):
    plate = painting(name)
    sx, sy = plate.width / 720, plate.height / 405
    mask = Image.new("L", plate.size)
    pen = ImageDraw.Draw(mask)
    for outline in silhouettes:
        pen.polygon([(round(x*sx), round(y*sy)) for x, y in outline], fill=255)
    cut = plate.convert("RGBA")
    cut.putalpha(mask.filter(ImageFilter.GaussianBlur(.8)))
    cut.save(DEST / f"{name}-{subject}.webp", quality=95, method=6)
    # Only a narrow rim of the clean plate is uncovered by the tracking camera.
    # At its original position the cutout restores the original, sharp painting.
    src = np.asarray(plate)
    cover = cv2.dilate(np.asarray(mask), np.ones((3, 3), np.uint8))
    small = cv2.resize(src, None, fx=.45, fy=.45, interpolation=cv2.INTER_AREA)
    hole = cv2.resize(cover, (small.shape[1], small.shape[0]))
    clean = cv2.inpaint(small, hole, 5, cv2.INPAINT_TELEA)
    back = cv2.resize(clean, plate.size, interpolation=cv2.INTER_CUBIC)
    Image.fromarray(np.where(cover[..., None] > 0, back, src)).save(
        DEST / f"{name}-ground.webp", quality=94, method=6)


def make_sky():
    img = painting("release")
    # The ridge line marks the end of the cloud plate. The coastline, beacon
    # and sea below it are built and lit in 3D at their own depths.
    x, y = zip(*[(0,286),(175,285),(336,283),(370,281),(397,273),(426,275),
                 (447,268),(476,260),(501,253),(518,255),(541,260),(564,261),
                 (578,253),(593,251),(613,257),(635,250),(648,247)])
    width,height=round(img.width*.88),round(img.height*286/405)
    sx,sy=img.width/720,img.height/405
    u,v=np.meshgrid(np.arange(width,dtype=np.float32),np.linspace(0,1,height,dtype=np.float32))
    ridge=np.interp(u[0]/sx,x,y)[None,:]-8
    # Unroll the last stretch of cloud above the irregular painted ridge onto
    # a level horizon. Its foothills will be replaced by the modelled headland.
    sample_y=(286*v-(286-ridge)*v**3.5)*sy
    sky=cv2.remap(np.asarray(img),u,sample_y.astype(np.float32),cv2.INTER_CUBIC)
    Image.fromarray(sky).save(DEST / "cloudbank.webp", quality=95, method=6)


def material_atlas():
    # Cedar, salt-stained render, wet asphalt and the harbour's coarse stone.
    # Straighten each patch so grain follows the corresponding model axes.
    atlas = Image.new("RGB", (768, 768))
    samples = [
        ("alley", [(270,115),(341,151),(337,241),(269,251)]),
        ("alley", [(451,136),(507,125),(509,234),(452,250)]),
        ("alley", [(312,323),(419,318),(493,371),(304,383)]),
        ("release", [(591,373),(645,354),(669,384),(610,402)]),
    ]
    for i,(name,quad) in enumerate(samples):
        img = painting(name)
        points = np.float32([(x*img.width/720,y*img.height/405) for x,y in quad])
        mat = cv2.getPerspectiveTransform(points,np.float32([(0,0),(383,0),(383,383),(0,383)]))
        tile = Image.fromarray(cv2.warpPerspective(np.asarray(img),mat,(384,384)))
        atlas.paste(tile,((i%2)*384,(i//2)*384))
    atlas.save(DEST / "surfaces.webp", quality=94, method=6)


def botany():
    img=painting("rain")
    sx,sy=img.width/720,img.height/405
    atlas=Image.new("RGBA",(768,384))
    contours=[
        [(249,293),(253,271),(265,258),(272,242),(282,235),(289,229),
         (304,225),(314,213),(330,207),(342,200),(354,205),(370,202),
         (379,214),(393,217),(399,228),(405,236),(402,247),(411,252),
         (403,266),(393,273),(393,285),(378,292),(365,291),(353,305),
         (343,301),(333,316),(321,314),(312,323),(297,322),(282,332),
         (273,326),(267,334),(257,326),(252,312),(245,307)],
        [(500,181),(510,160),(525,139),(546,119),(567,107),(585,94),
         (602,83),(619,73),(644,63),(666,56),(694,54),(707,62),
         (696,78),(686,93),(667,106),(643,119),(630,131),(610,140),
         (589,146),(573,158),(556,164),(539,169),(520,180)],
    ]
    for j,contour in enumerate(contours):
        m=Image.new("L",img.size)
        q=[(round(x*sx),round(y*sy)) for x,y in contour]
        ImageDraw.Draw(m).polygon(q,fill=255)
        part=img.convert("RGBA")
        part.putalpha(m.filter(ImageFilter.GaussianBlur(1.1)))
        part=part.crop(m.getbbox()).resize((366,366),Image.Resampling.LANCZOS)
        atlas.paste(part,(384*j+9,9))
    atlas.save(DEST / "botany.webp",quality=96,method=6)


def elevations():
    atlas=Image.new("RGB",(1280,640))
    for j,(name,grid,quad) in enumerate([
        ("plaster",(640,360),[(296,7),(511,103),(511,291),(296,352)]),
        ("return",(720,405),[(308,99),(429,138),(429,247),(305,287)]),
    ]):
        img=painting(name)
        q=np.float32([(x*img.width/grid[0],y*img.height/grid[1]) for x,y in quad])
        mat=cv2.getPerspectiveTransform(q,np.float32([(0,0),(639,0),(639,639),(0,639)]))
        patch=cv2.warpPerspective(np.asarray(img),mat,(640,640),flags=cv2.INTER_CUBIC)
        atlas.paste(Image.fromarray(patch),(640*j,0))
    atlas.save(DEST / "elevations.webp",quality=95,method=6)


if __name__ == "__main__":
    DEST.mkdir(exist_ok=True)
    layers("rain","bloom",[
        [(354,405),(395,353),(406,313),(426,292),(456,281),(471,253),
         (488,245),(503,241),(516,222),(537,215),(555,219),(574,209),
         (586,192),(611,183),(627,163),(650,156),(670,148),(695,145),
         (720,154),(720,405)],
        [(447,68),(454,53),(471,40),(482,24),(504,20),(519,8),(542,0),
         (618,0),(601,10),(572,19),(556,38),(540,45),(528,41),(513,52),
         (496,51),(481,60),(466,61)],
        [(500,180),(508,166),(522,149),(531,128),(548,111),(562,101),
         (545,104),(559,83),(572,74),(582,56),(598,50),(605,39),(601,33),
         (623,27),(641,14),(660,5),(670,0),(720,0),(720,129),
         (692,128),(668,138),(664,129),(644,137),(622,142),(613,153),
         (598,153),(580,169),(564,175),(568,158),(549,168),(535,169),
         (518,182),(517,194),(511,201),(505,199),(501,195)],
    ])
    layers("bell","glass",[
        [(565,0),(575,0),(570,30),(576,35),(573,45),(564,48),(560,40)],
        [(566,42),(584,43),(606,51),(624,68),(636,89),(643,112),
         (642,136),(636,151),(625,166),(624,172),(614,177),(588,179),
         (577,177),(562,177),(558,196),(555,198),(552,201),(548,197),
         (551,179),(521,173),(520,178),(517,181),(512,177),(510,170),
         (501,163),(493,144),(487,126),(487,105),(492,85),(502,68),
         (517,55),(537,46)],
        [(556,196),(560,199),(575,237),(580,255),(585,289),(584,315),
         (550,325),(556,311),(565,283),(568,258),(562,240),(571,235),
         (555,209),(545,239),(551,243),(542,272),(528,307),(512,343),
         (482,390),(447,384),(415,390),(432,368),(458,341),(485,309),
         (502,279),(520,241),(528,236),(541,239)],
    ])
    make_sky()
    material_atlas()
    botany()
    elevations()
