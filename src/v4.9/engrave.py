"""Draw the V4.9 staff at the master clock, in the V4.7 score area."""
from functools import lru_cache
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from score import BEAT, FIRST, FPS, HARMONY, HEAD, LEFT, RIGHT, SPEED

AA = cv2.LINE_AA
FONT = Path('C:/Windows/Fonts')

def color(hex_code):
    return tuple(bytes.fromhex(hex_code)[::-1])

GOLD, PEACH, MINT, BLUE = map(color, ['ffd284', 'ffc8ad', '9de2ca', 'a9d1ff'])
ECHO, LILAC, WHITE = map(color, ['8ddcf3','f5b9e0','fffbed'])
DRUMS = [color(c) for c in ('ffa684','ffdb91','bedde8','88f1db','86c6ff')]
SHADOW = color('173039')
GRID = color('455e69')
HEAD_COLOR = color('b7d2d3')

def mix(a, b, f):
    return tuple(round(x+(y-x)*f) for x,y in zip(a,b))

def ramp(a,b,t):
    u = min(1.,max(0.,(t-a)/(b-a)))
    return u*u*(3-2*u)

@lru_cache(maxsize=512)
def lettering(words, size, italic, max_width=None):
    if italic == 'japanese':
        font = Path(__file__).resolve().parents[1]/'assets/fonts/ShipporiMincho-Bold.ttf'
        runs = [(words,font,size,0)]
    elif italic == 'chord':
        # Georgia has no accidentals. Keep them on the same baseline as the root.
        runs = [(words[0], 'georgiai.ttf',size,0)]
        tail = words[1:]
        if tail.startswith(('♭','♯')):
            runs.append((tail[0],'seguisym.ttf',size,-1))
            tail=tail[1:]
        if tail:
            runs.append((tail,'georgiai.ttf',round(size*.84),-1))
    else:
        runs = [(words,'georgiai.ttf' if italic else 'seguisym.ttf',size,0)]
    spans = [(part,ImageFont.truetype(str(FONT/file),s),dy) for part,file,s,dy in runs]
    width = sum(font.getlength(part) for part,font,_ in spans)
    canvas = Image.new('L',(math.ceil(width)+10,size*2))
    pen = ImageDraw.Draw(canvas)
    x = 4
    for part,font,dy in spans:
        pen.text((x,size+dy),part,font=font,fill=255,anchor='lm')
        x += font.getlength(part)
    alpha = np.asarray(canvas, dtype='f')/255
    if max_width and alpha.shape[1] > max_width:
        alpha = cv2.resize(alpha, (max_width, alpha.shape[0]), interpolation=cv2.INTER_AREA)
    return alpha[:,:,None], cv2.dilate(alpha,np.ones((3,3),'u1'))[:,:,None]

def text(image, x, y, words, size, ink, italic=False, opacity=1., center=False, max_width=None):
    if opacity <= .01:
        return
    alpha,outline = lettering(words,size,italic,max_width)
    h,w = alpha.shape[:2]
    x = int(round(x))-(w//2 if center else 4)
    y = int(round(y))-h//2
    if x<0 or y<0 or x+w>image.shape[1] or y+h>image.shape[0]:
        return
    roi = image[y:y+h,x:x+w]
    edge = outline*(.66*opacity)
    face = alpha*opacity
    roi[:] = (roi*(1-edge)+SHADOW*edge)*(1-face)+ink*face

def rule(image,x,y,right,ink,width=1):
    cv2.line(image,(x,y),(right,y),ink,width,AA)

def heading(image,y,title,ink,size=22,opacity=1.):
    if opacity > .05:
        rule(image,79,y,93,mix(GRID,ink,opacity),2)
        text(image,105,y,title,size,ink,True,opacity)

def dot(image,x,y,ink,r=3):
    cv2.circle(image,(x,y),r,ink,-1,AA)

@lru_cache(maxsize=24)
def glow(ink):
    x = np.arange(-15,16)
    rr = x[:,None]**2+x[None,:]**2
    alpha = (.42*np.exp(-rr/65)+.57*np.exp(-rr/11)).astype('f')[:,:,None]
    core = np.exp(-rr/14).astype('f')[:,:,None]
    return alpha, np.asarray(ink,dtype='f')*(1-core)+np.asarray(WHITE,dtype='f')*core

def shine(frame,x,y,ink,gain):
    alpha,lit = glow(ink)
    area = frame[y-15:y+16,x-15:x+16]
    weight = alpha*gain
    area[:] = area*(1-weight)+lit*weight
    if gain>.52:
        dot(frame,x,y,WHITE,2)

def glass(frame, top, bottom, t):
    # Reconstruct a low-frequency version of the moving scene under the old
    # printed ink. Restrict the wash to the instrument area; no opaque matte.
    pad = 9
    area = frame[top-pad:bottom+pad]
    small = cv2.resize(area, (96, max(8,len(area)//17)), interpolation=cv2.INTER_AREA)
    soft = cv2.GaussianBlur(small,(5,5),1.15)
    luma = cv2.cvtColor(soft,cv2.COLOR_BGR2GRAY).astype('f')
    factor = (.84-.33*np.clip((luma-39)/125,0,1))[:,:,None]
    soft = np.clip(soft*factor+np.array([10,7,3]),0,255).astype('u1')
    wash = cv2.resize(soft,(1920,len(area)), interpolation=cv2.INTER_LINEAR)
    for j in range(pad):
        weight = j/pad
        for idx in (j,len(area)-1-j):
            cv2.addWeighted(wash[idx],weight,area[idx],1-weight,0,dst=wash[idx])
    area[:] = wash

def grid(frame,score,top,bottom,t):
    first = math.floor((t-FIRST-(HEAD-LEFT)/score.speed)/BEAT)
    last = math.ceil((t-FIRST+(RIGHT-HEAD)/score.speed)/BEAT)
    for beat in range(first,last+1):
        x = score.position(FIRST+beat*BEAT,t)
        if LEFT<=x<RIGHT:
            col = frame[top:bottom,x:x+1]
            amount = .15 if beat%4==0 else .052
            cv2.addWeighted(col,1-amount,np.full_like(col,HEAD_COLOR),amount,0,dst=col)
    cv2.line(frame,(HEAD,top),(HEAD,bottom),HEAD_COLOR,1,AA)

def chords(frame, score, t, y, serif):
    heading(frame,y+19,'Voicing',GOLD,24)
    for start,end,title in score.chords.visible(t):
        x0,x1 = score.position(start,t),score.position(end,t)
        left,right = max(LEFT,x0),min(RIGHT,x1-4)
        if right-left<3:
            continue
        active = start<=t<end
        ink = GOLD if active else color('d6e2e0')
        if active:
            part=frame[y+3:y+35,left:right]
            cv2.addWeighted(part,.80,np.full_like(part,color('d29149')),.20,0,dst=part)
        rule(frame,left,y+35,right,ink,2 if active else 1)
        if x0>=LEFT:
            dot(frame,left,y+35,ink,3 if active else 2)
        size = 24 if x1-x0>=114 else 19
        if x1-x0<100 and len(title)>5:
            size = 17
        style = 'chord' if serif else False
        if serif:
            size += 2
            while size>14 and lettering(title,size,style)[0].shape[1]>=x1-x0-4:
                size-=1
        width = lettering(title,size,style)[0].shape[1]
        if score.fixed_scroll:
            # Repeat the label on long pedal tones. Anchor every copy in song
            # space, even when the start or end is outside the viewport.
            count = max(1, math.ceil((x1-x0)/800))
            for j in range(count):
                x = x0 + round((j+.5)*(x1-x0-4)/count)
                opacity = ramp(0,28,min(x-LEFT,RIGHT-x)-width/2)
                text(frame,x,y+17,title,size,WHITE if active else ink,style,opacity,center=True)
        elif right-left > width:
            x = (left+right)//2
            text(frame,x,y+17,title,size,WHITE if active else ink,style,center=True)
        if active:
            shine(frame,HEAD,y+35,GOLD,1)

def guitar(frame,score,t,lane,y,h):
    if h<10:
        return
    ink = (GOLD, PEACH, MINT)[lane]
    title = ('Lead TAB','Backing TAB','Third TAB')[lane]
    heading(frame,y+h//2,title,ink,min(23,h-2),ramp(10,28,h))
    frame_id = round(t*FPS)
    lo,hi = score.pitch_limits[lane][frame_id]
    settle = float(score.release[frame_id]) if lane==2 else 0
    def pitch(n):
        if score.fixed_scroll:
            return int(score.note_y[lane,frame_id,n])
        return y+round(6-settle+(hi-n)*(h-12+settle)/max(1,hi-lo))
    notes = score.guitars[lane].visible(t)
    for i,(start,end,note) in enumerate(notes):
        a,b = score.position(start,t),score.position(end,t)-2
        x,r = max(LEFT,a),min(RIGHT,b)
        if r<=x:
            continue
        pos = pitch(note)
        on = start<=t<end
        if score.fixed_scroll:
            # Preserve the fractional ordinate when a register or lane changes.
            yy = round(pos/16)
            accent = ramp(start-.025,start+.025,t)*(1-ramp(end-.025,end+.025,t))
            cv2.line(frame,(x*16,pos+16),(r*16,pos+16),SHADOW,4,AA,4)
            cv2.line(frame,(x*16,pos),(r*16,pos),mix(ink,WHITE,accent),2,AA,4)
            if a>=LEFT:
                cv2.circle(frame,(x*16,pos),32,ink,-1,AA,4)
        else:
            yy = pos
            rule(frame,x,yy+1,r,SHADOW,4)
            rule(frame,x,yy,r,WHITE if on else ink,2)
            if a>=LEFT:
                dot(frame,x,yy,ink,2)
        if on:
            shine(frame,HEAD,yy,ink,.64+.36*math.exp(-(t-start)/.10))
        if lane==0 and i+2<len(notes) and a>=LEFT:
            mid,last = notes[i+1:i+3]
            if (mid[2]==note+2 and last[2]==note and abs(mid[0]-start-.25*BEAT)<.002
                    and abs(last[0]-start-.5*BEAT)<.002):
                right = score.position(last[0],t)
                if right<RIGHT:
                    apex = round(pitch(mid[2])/16) if score.fixed_scroll else pitch(mid[2])
                    cv2.ellipse(frame,((a+right)//2,max(y+4,apex-3)),
                                ((right-a)//2,3),0,180,360,ink,1,AA)

def echo(frame,score,t,y,h):
    if h<8:
        return
    opacity = ramp(8,24,h)
    ink = mix(GRID,ECHO,opacity)
    heading(frame,y+h//2,'Delay  1/4',ECHO,19,opacity)
    for start,end,n in score.echo.visible(t):
        x0 = score.position(start,t)
        a,b=max(LEFT,x0),min(RIGHT,score.position(end,t)-4)
        if b<=a:
            continue
        yy = y+round(4+(79-n)*(h-8)/12)
        rule(frame,a,yy+1,b,SHADOW,2)
        for x in range(x0,b,10):
            if x>=LEFT:
                rule(frame,x,yy,min(b,x+6),ink,1)
        if x0>=LEFT:
            cv2.circle(frame,(x0,yy),2,ink,1,AA)
        if start<=t<end:
            shine(frame,HEAD,yy,ECHO,.88*opacity)

def bass(frame,score,t,y,h):
    heading(frame,y+h//2,'Bass est.',BLUE,21)
    past, future = (2.56,4.09)
    if score.fixed_scroll:
        past, future = (HEAD-LEFT)/score.speed, (RIGHT-HEAD)/score.speed
    a = max(0,math.ceil((t-past)*50))
    b = min(len(score.music),math.floor((t+future)*50)+1)
    idx = np.flatnonzero(score.bass_on[a:b])+a
    if not len(idx):
        return
    points = np.column_stack((np.rint(HEAD+(idx/50-t)*score.speed),
                             np.rint(y+h-4-score.pitches[idx]*(h-8)))).astype('i')
    groups = np.split(points,np.flatnonzero(np.diff(idx)>1)+1)
    cv2.polylines(frame,groups,False,SHADOW,4,AA)
    cv2.polylines(frame,groups,False,BLUE,2,AA)
    begin,end = score.plucks.searchsorted([a,b])
    for j in score.plucks[begin:end]:
        px,py = score.position(j/50,t),round(y+h-4-score.pitches[j]*(h-8))
        dot(frame,px,py,BLUE,2+int(score.music[j,6]>180))
    j = int(round(t*50))
    if score.bass_on[j]:
        shine(frame,HEAD,round(y+h-4-score.pitches[j]*(h-8)),BLUE,.78)

def percussion(frame,score,t,y,bottom,extra):
    # The two registers share one lane, opening only for audible fills.
    regular = (bottom-y-extra)/3
    mids = [round(y+regular*.5),round(y+regular*1.5),round(bottom-regular*.5)]
    for k,name in enumerate(('Kick','Snare','Hi-hat / Cym.')):
        heading(frame,mids[k],name,DRUMS[k],18)
    middle = round(y+2*regular+extra/2)
    if extra>8:
        heading(frame,middle,'Toms est.',MINT,19,ramp(8,26,extra))
    mids.extend([middle-6,middle+6])
    for start,end,lane,velocity in score.drums.visible(t):
        x = score.position(start,t)
        if not LEFT<=x<=RIGHT or (lane>=3 and extra<18):
            continue
        yy = mids[lane]
        ink = DRUMS[lane]
        r = 2+round(2*velocity)
        if score.fixed_scroll:
            score.drum_marker(frame,x,yy,lane,r,ink)
        elif lane==0:
            cv2.ellipse(frame,(x,yy),(r+1,r),0,0,360,ink,-1,AA)
        elif lane==1:
            diamond=np.array([(x,yy-r),(x+r+1,yy),(x,yy+r),(x-r-1,yy)],'i')
            cv2.fillConvexPoly(frame,diamond,ink,AA)
        elif lane==2:
            cv2.drawMarker(frame,(x,yy),ink,cv2.MARKER_TILTED_CROSS,2*r,1,AA)
        else:
            dot(frame,x,yy,ink,r+1)
            cv2.circle(frame,(x,yy),r+3,ink,1,AA)
        if start<=t<end:
            shine(frame,HEAD,yy,ink,1-(t-start)/(end-start))

def harmony(frame,score,top,t):
    for a,b in HARMONY:
        x0,x1=score.position(a,t),score.position(b,t)
        left,right=max(LEFT,x0),min(RIGHT,x1)
        if right<=left:
            continue
        # Match the C5 line of src/v4.2/adaptive-score.js.
        y=top-133+16+round((85-18*2.52)*99/98)
        rule(frame,left,y,right,SHADOW,5)
        rule(frame,left,y,right,LILAC,2)
        if x0>=LEFT:
            dot(frame,left,y,LILAC)
        if score.fixed_scroll:
            center = (x0+x1)//2
            text(frame,center,y+20,'C5',18,LILAC,opacity=ramp(17,44,min(center-LEFT,RIGHT-center)),center=True)
        elif right-left>55:
            text(frame,(left+right)//2,y+20,'C5',18,LILAC,center=True)
        if a<=t<b:
            shine(frame,HEAD,y,LILAC,1)
        level = ramp(0,100,right-left)
        text(frame,105,top-23,'Harmony est.',19,LILAC,True,level)

def draw(frame,score,i,serif=False,clean_plate=False):
    t = i/FPS
    level = ramp(.03,.74,t)
    if t>=256.12:
        return frame
    if level<=0:
        return frame
    top = int(score.top[i])
    bottom = 968
    # Keep the V4.7 metronome and original spectrum below the staff.
    before = frame[top-10:bottom+10].copy() if t>251.65 or (level<1 and not score.fixed_scroll) else None
    if not clean_plate and 54.7<t<55.77:
        # The source dissolves between two different end-credit positions.
        # Let the lower credit dissolve before the staff rises through it.
        section = frame[458:683]
        fade = ramp(54.7,55.18,t)*(1-ramp(55.45,55.77,t))
        blur = cv2.resize(cv2.resize(section,(65,9),interpolation=cv2.INTER_AREA),(1920,225))
        mask = np.repeat((np.clip(np.arange(225)/88,0,1)*fade).astype('f')[:,None],1920,axis=1)
        cv2.blendLinear(blur,section,mask,1-mask,dst=section)
    if score.fixed_scroll:
        score.surface(frame,i,bottom)
        if level<1:
            before = frame[top-10:bottom+10].copy()
    else:
        glass(frame,top,bottom,t)
    grid(frame,score,top,bottom,t)
    harmony(frame,score,top,t)
    chords(frame,score,t,top,serif)
    y = top+40
    echo_h = round(31*score.echo_open[i])
    tom_h = round(34*score.tom_open[i])
    base = bottom-68-tom_h
    weights = score.activity[:,i]*[1.04,1.17,1.0]
    if weights.sum()<.001:
        weights = np.array([1.,1.,0.])
    # Align the last Third TAB chord with the underlying V4.7 staff. The
    # original camera and its mix envelope can then emerge behind the sustain.
    release = float(score.release[i])
    base -= round(13*release)
    bass_h = 37 + round(5*release)
    available = base-bass_h-echo_h-y
    edges = np.rint(np.r_[0,np.cumsum(weights)]*available/weights.sum()).astype(int)
    if release:
        edges[2] = round(edges[2]*(1-release) + (779-y)*release)
    for k,h in enumerate(np.diff(edges)):
        guitar(frame,score,t,k,y,int(h))
        y += int(h)
        if k==0 and echo_h:
            echo(frame,score,t,y,echo_h)
            y += echo_h
    bass(frame,score,t,y,bass_h)
    percussion(frame,score,t,base,bottom-round(13*release),tom_h)
    if t>251.65:
        # Wipe past the row titles too, before V4.7 folds down to the mix meter.
        roi = frame[top-10:bottom+10]
        edge = score.position(253.32,t)+12+328*(1-release)-415*ramp(255.69,256.12,t)
        reveal = np.clip((np.arange(1920)-edge)/84,0,1)
        alpha = (reveal*ramp(251.65,252.70,t)).astype('f')
        cut = np.broadcast_to(alpha,roi.shape[:2]).copy()
        if score.fixed_scroll and t<254.78:
            # The outgoing master already contains the held Third chord.
            # Wait for its register to settle before revealing those strings.
            row = np.arange(top-10,bottom+10)
            band = np.clip((68-np.abs(row-821))/40,0,1)
            # Cover the old endpoint too: it moves faster on the V4.10 plate.
            end = max(score.position(254.68,t),HEAD+(254.68-t)*SPEED)
            sustain = np.clip((end+96-np.arange(1920))/88,0,1)
            cut *= 1 - np.outer(band,sustain)*(1-ramp(254.57,254.78,t))
        cv2.blendLinear(roi,before,1-cut,cut,dst=roi)
    if level<1:
        roi = frame[top-10:bottom+10]
        cv2.addWeighted(roi,level,before,1-level,0,dst=roi)
    return frame
