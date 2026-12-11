"""Cut list, lens movement and weather for an uninhabited coastal town."""
from bisect import bisect_right
from math import sin, cos, radians

import numpy as np

REVEAL = 101.174
LENGTH = 264.308
PLATES = ("rain", "alley", "bell", "release", "night", "return", "drain", "wires", "plaster", "water", "flag", "wet")
CUES = [
    (0.00,"rain","intro"), (7.35,"drain","detail"), (14.62,"rain","leaf"),
    (21.93,"wires","above"), (28.94,"alley","shade"), (35.95,"lane",0),
    (39.82,"plaster","track"), (43.02,"drain","ring"), (49.87,"alley","eaves"),
    (56.15,"rain","flower"), (61.71,"wires","insulator"), (67.28,"alley","passage"),
    (69.97,"lane",1), (72.79,"wet","firstblue"), (80.55,"rain","recall"),
    (84.61,"wires","far"), (88.27,"alley","shadow"), (93.26,"wet","promise"), (95.99,"alley","run"),
    (99.14,"edge",0), (100.19,"plaster","rush"), (REVEAL,"release","open"),
    (108.88,"flag","two"), (114.86,"bell","glass"), (121.13,"release","air"),
    (126.10,"water","crest"), (131.13,"sea",0), (133.65,"return","water"), (140.64,"bell","wind"),
    (146.80,"return","walk"), (155.14,"plaster","warm"), (160.54,"lane",2), (162.98,"alley","uphill"),
    (169.01,"flag","cloth"), (174.28,"release","high"), (179.47,"water","skate"),
    (185.24,"night","dusk"), (192.27,"lamp",0), (194.5,"night","beacon"), (196.43,"night","lamp"),
    (201.81,"night","lift"), (205.53,"return","flare"), (210.75,"release","horizon"),
    (214.67,"flag","salute"), (217.90,"bell","smile"),
    (222.85,"water","wake"), (230.60,"return","climb"), (238.32,"bell","after"),
    (245.82,"release","out"), (253.35,"flag","stillwind"), (258.25,"release","end"),
]
STARTS = [x[0] for x in CUES]


def ease(a,b,x):
    f=max(0.0,min(1.0,(x-a)/(b-a)))
    return f*f*(3-2*f)


def mix(a,b,k):
    return np.asarray(a)*(1-k)+np.asarray(b)*k


def cue_at(t):
    i=max(0,bisect_right(STARTS,t)-1)
    start,name,variant=CUES[i]
    end=STARTS[i+1] if i+1<len(CUES) else LENGTH
    return name,variant,max(0.,min(1.,(t-start)/(end-start))),start


# x and y in source image coordinates (upper-left origin), sampled width as a fraction.
PLATE_MOVES={
    "intro":((.63,.54,.86),(.69,.55,.80)), "leaf":((.77,.52,.44),(.73,.54,.53)),
    "flower":((.59,.53,.86),(.65,.55,.74)), "recall":((.73,.53,.55),(.69,.51,.62)),
    "shade":((.47,.66,.65),(.47,.59,.75)), "eaves":((.51,.35,.62),(.56,.42,.72)),
    "passage":((.46,.57,.80),(.55,.54,.76)), "shadow":((.38,.55,.65),(.49,.54,.72)),
    "run":((.47,.56,.88),(.54,.53,.77)), "rush":((.43,.54,.79),(.69,.49,.55)),
    "open":((.50,.49,.955),(.51,.505,.985)), "air":((.50,.51,.90),(.48,.50,.93)),
    "glass":((.72,.45,.56),(.67,.48,.64)), "wind":((.66,.51,.66),(.62,.52,.74)),
    "water":((.40,.60,.67),(.45,.57,.76)), "walk":((.49,.52,.92),(.56,.50,.83)),
    "uphill":((.38,.48,.67),(.46,.43,.70)), "high":((.46,.51,.83),(.48,.47,.91)),
    "dusk":((.51,.50,.965),(.54,.49,.915)), "lamp":((.54,.48,.65),(.50,.48,.72)),
    "lift":((.53,.52,.78),(.51,.43,.80)), "flare":((.53,.55,.91),(.55,.50,.84)),
    "horizon":((.52,.54,.82),(.50,.50,.94)), "smile":((.67,.50,.70),(.62,.50,.76)),
    "climb":((.48,.52,.90),(.58,.45,.73)), "after":((.67,.45,.54),(.63,.48,.64)),
    "out":((.60,.59,.75),(.52,.55,.88)), "end":((.51,.50,.97),(.50,.50,.995)),
    "detail":((.54,.52,.90),(.58,.56,.78)), "ring":((.34,.52,.60),(.45,.51,.73)),
    "above":((.46,.56,.88),(.50,.49,.95)), "insulator":((.39,.42,.67),(.45,.39,.73)),
    "far":((.51,.40,.78),(.60,.41,.70)), "track":((.35,.52,.68),(.50,.52,.83)),
    "firstblue":((.43,.61,.66),(.50,.51,.93)), "promise":((.55,.54,.77),(.64,.51,.70)),
    "two":((.54,.51,.86),(.50,.49,.95)), "crest":((.54,.57,.87),(.59,.53,.80)),
    "warm":((.44,.50,.78),(.53,.46,.87)), "cloth":((.61,.39,.64),(.54,.45,.78)),
    "skate":((.41,.61,.69),(.56,.56,.81)), "beacon":((.56,.55,.59),(.56,.52,.63)),
    "salute":((.46,.49,.89),(.53,.44,.83)), "wake":((.54,.58,.83),(.43,.59,.73)),
    "stillwind":((.56,.49,.79),(.51,.49,.94))
}


def plate_move(variant,u):
    start,end=PLATE_MOVES[variant]
    k=u*u if variant=="rush" else .58*u+.42*ease(0,1,u)
    cx,cy,scale=mix(start,end,k)
    if variant=="open":
        kick=1.-ease(0,.094,u)
        cx-=.040*kick
        scale-=.073*kick
    # Cropping guard allows for the sub-pixel depth and ripple displacement in the shader.
    cx=np.clip(cx,scale*.5+.001,1-scale*.5-.001)
    cy=np.clip(cy,scale*.5+.001,1-scale*.5-.001)
    return (cx,cy,scale)


def weather(t):
    rain=(1-.74*ease(36,76,t))*(1-ease(88,100.9,t))
    if t<REVEAL:
        day=.065+.22*ease(34,78,t)
    else:
        day=1.0-.80*ease(177,191,t)+.80*ease(202.6,205.54,t)
    night=ease(181,192,t)*(1-ease(202.6,205.54,t))
    warm=.14*ease(118,143,t)+.38*ease(217,260,t)
    return day,rain,night,warm


def unit(v):
    v=np.array(v,dtype='f4')
    return v/np.linalg.norm(v)


def camera(name,variant,u,t):
    v=variant if isinstance(variant,int) else 0
    flow=.64*u+.36*ease(0,1,u)
    if name=="lane":
        z=[-89,-40,-66][v]+flow*[13.,16.,11.][v]
        x=[.35,-1.10,.80][v]+.32*sin(flow*3.14)
        g=2.55-.022*z
        pos=(x,g+[1.23,.75,1.55][v],z)
        look=(x+[.86,-.16,1.06][v],g+[2.05,1.50,2.3][v],z+8.2)
        lens=[57,62,50][v];roll=[-2,1,-3][v]+1.2*sin(u*3)
    elif name=="edge":
        z=-9.3+u*3.82;g=2.55-.022*z
        pos=(-2.53+u*.55,g+1.27,z);look=(-2.08+.33*u,g+1.89,-3.96)
        lens=37+u*4;roll=-3.2+u*3.1
    elif name=="lamp":
        pos=(8.6+.6*u,4.85,30.5+u*1.8);look=(18.55,5.69,46.)
        lens=34;roll=0
    elif name=="sea":
        pos=(-7.+1.9*u,1.12+.1*u,16.+7.*u)
        look=(9.+2.*u,2.36,51.)
        lens=56;roll=-1.6+2.4*u
    else:
        raise ValueError(f"Unknown camera rig {name!r}")
    orientation=unit(np.asarray(look)-pos)
    # World +Z is seaward. Screen-right is +X while looking down the street.
    right=unit(np.cross([0.,1.,0.],orientation));up=unit(np.cross(orientation,right))
    a=radians(roll)
    return np.array(pos,dtype='f4'),orientation,right*cos(a)+up*sin(a),up*cos(a)-right*sin(a),lens
