"""Display-referred grades for clean V5.1 scene captures, in RGB order."""
from dataclasses import dataclass

import cv2
import numpy as np


@dataclass(frozen=True)
class Grade:
    name: str
    description: str
    # Map a neutral ramp into coloured shadows, midtones and light.
    tones: tuple
    chroma: float
    cool_shift: tuple
    warm_shift: tuple
    glow: tuple
    contrast: float
    vignette: float


STOPS = (0, 42, 86, 128, 169, 203, 233, 255)
GRADES = (
    Grade('群青晴空', '深蓝海水 · 明亮白帆',
          ('030b19','17263b','3e5068','6d849e','a4b8c5','cfdae0','f7f1e5','fffdf7'),
          1.17, (-.08,-.078,.158), (.18,.028,-.06), (1.,1.08,1.14), .23, .17),
    Grade('薄荷汽水', '青绿浅滩 · 柔和高光',
          ('0d1c2a','1b3845','4c7178','84a5a5','b9cfc4','dfe9dc','fff8ec','fffefa'),
          .98, (-.08,.115,-.085), (.29,-.03,-.05), (.79,1.29,1.07), .115, .105),
    Grade('琥珀日照', '暖金逆光 · 青灰阴影',
          ('101a24','202d37','4c5355','957c68','d4a881','f6cd9f','ffedce','fffdf6'),
          .97, (-.25,.125,.16), (.25,-.024,-.06), (2.67,1.37,.56), .195, .23),
    Grade('绀青暮色', '蓝紫暗部 · 玫瑰余晖',
          ('090925','17183a','373568','66588d','c084a7','f7ab9e','ffdbb8','fff5e4'),
          .96, (-.09,.006,.284), (.38,-.015,-.09), (2.13,.81,1.53), .147, .20),
)


def smooth(x, lo, hi):
    v = np.clip((x-lo)/(hi-lo),0,1)
    return v*v*(3-2*v)


def tone_map(preset):
    # Shape-preserving cubic segments avoid visible knots on open sky.
    anchors = np.array([list(bytes.fromhex(rgb)) for rgb in preset.tones],dtype='f')/255
    steps = np.diff(np.asarray(STOPS,dtype='f'))[:,None]
    secants = np.diff(anchors,axis=0)/steps
    slopes = np.vstack((secants[0], np.minimum(secants[1:],secants[:-1]), secants[-1]))
    sample = np.linspace(0,255,4096,dtype='f')[:,None]
    i = np.searchsorted(STOPS,sample[:,0],side='right').clip(1,len(STOPS)-1)-1
    t = (sample-np.asarray(STOPS,dtype='f')[i,None])/steps[i]
    return (anchors[i] + (anchors[i+1]-anchors[i])*t*t*(3-2*t)
            + steps[i]*t*(1-t)*(slopes[i]*(1-t)-slopes[i+1]*t))


def glow_mask(y):
    # Accumulate only light above the shoulder, first locally, then through
    # the air. Downsample before convolution to keep the blur in scene units.
    h,w = y.shape
    hot = smooth(y,.68,.975)**2
    small = cv2.resize(hot,(w//6,h//6),interpolation=cv2.INTER_AREA)
    tight = cv2.GaussianBlur(small,(0,0),w/1310)
    wide = cv2.GaussianBlur(small,(0,0),w/246)
    return cv2.resize(.18*tight+.24*wide,(w,h),interpolation=cv2.INTER_CUBIC)


def rolloff(x):
    # Ease saturated channel excursions into the display gamut.
    low,high = .057,.91
    toe = np.minimum(0,x-low)
    shoulder = np.maximum(0,x-high)
    return np.clip(x,low,high) + toe/(1-toe/low) + shoulder/(1+shoulder/(1-high))


def grade(rgb, preset):
    h,w = rgb.shape[:2]
    scene = rgb.astype('f')/255.
    light = cv2.transform(scene,np.array([[.2126,.7152,.0722]],dtype='f'))
    red,green,blue = cv2.split(scene)
    # The sea and sky share hues. Keep painted reds, lanterns and the
    # paper wing independent from the cyan correction.
    cool = np.maximum(0,.65*blue+.35*green-red)
    warm = np.maximum(0,red-.68*green-.32*blue)
    halo = glow_mask(light)
    small = cv2.resize(light,(w//4,h//4),interpolation=cv2.INTER_AREA)
    lowpass = cv2.resize(cv2.GaussianBlur(small,(0,0),w/560),(w,h))
    contrast = np.clip(light-lowpass,-.19,.19)*preset.contrast
    neutral = tone_map(preset)[np.rint(light*4095).astype('i')]
    saturation = preset.chroma*(1-.39*smooth(light,.75,.99))
    warm_light = smooth(warm,.014,.18)*smooth(light,.52,.91)
    x,y = np.ogrid[-1:1:complex(0,h),-1:1:complex(0,w)]
    stop = 1-preset.vignette*(.49*x*x+.51*y*y).astype('f')**1.6
    for channel in range(3):
        tone = neutral[:,:,channel]+contrast
        tone += (scene[:,:,channel]-light)*saturation
        tone += cool*preset.cool_shift[channel] + warm*preset.warm_shift[channel]
        tone += warm_light*(.075,.039,-.015)[channel]
        tone += halo*preset.glow[channel]*(1.-np.clip(tone,0,1))
        scene[:,:,channel] = rolloff(tone*stop)
    return np.rint(scene*255).astype('uint8')
