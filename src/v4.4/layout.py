"""V4.4 score layout, measured from the lyrics/credits header to the bottom edge."""
import numpy as np

FPS = 30
H = 1080
BEAT = 60 / 172
FIRST = .024 + 2 * BEAT

def ease(a,b,t):
    u = np.clip((t-a)/(b-a),0,1)
    return u*u*(3-2*u)

def spans(mask,hz):
    edges=np.diff(np.r_[0,mask.astype(int),0])
    return list(zip(np.flatnonzero(edges==1)/hz,(np.flatnonzero(edges==-1)-1)/hz))

def presence(t, intervals, gap, lead, trail, adaptive=False):
    merged=[]
    for a,b in sorted(intervals):
        if merged and a-merged[-1][1]<gap:
            merged[-1][1]=max(b,merged[-1][1])
        else:merged.append([a,b])
    out=np.zeros_like(t)
    for i,(a,b) in enumerate(merged):
        before=a-(merged[i-1][1] if i else -99)
        after=(merged[i+1][0] if i+1<len(merged) else 999)-b
        left=a-(min(lead,.30*before) if adaptive else lead)
        right=b+(min(trail,.20*after) if adaptive else trail)
        out=np.maximum(out,ease(left-.74,left,t)*(1-ease(right,right+.74,t)))
    return out

def layout(frames,music,perf,lyrics,tab,fps=FPS):
    t=np.arange(frames)/fps
    # Source boundaries in the V4.3 rendered plate, including the V4.2 row collapse.
    intervals=[spans(((perf[:,0]>0)|(perf[:,1]>0))&(perf[:,2]>.32*255),100)
               +[(v['t0'],v['t1']) for v in lyrics]]
    intervals += [spans(music[:,k]>35,50) for k in (1,5)]
    intervals += [spans(perf[:,k]>0,100) for k in (3,4,5)]
    old=[]
    for i,runs in enumerate(intervals):
        p=presence(t,runs,10 if i==0 else 4,6.65*.615+(.62 if i==0 else .08),
                   6.65*.385+(.68 if i==0 else .10),i!=0)
        old.append(p*(1-ease(238.38+.12*i,241.40+.12*i,t)))
    slide=718*ease(238.72,246,t)
    bottom=np.rint(970+slide).astype(int)
    oldinst=np.rint(970+slide-np.dot([48,48,31,31,37],old[1:])).astype(int)
    # Preserve all four printed lyric lines and the metronome at native resolution.
    trim=8+29*ease(54.5,56,t)*(1-ease(235,238,t))
    source=np.rint(970+slide-np.dot([133,48,48,31,31,37],old)-265+trim).astype(int)
    source=np.clip(source,0,H)
    base=np.full(frames,.625)
    def section(start,hold,end,stop,strength):
        return strength*ease(start,hold,t)*(1-ease(end,stop,t))
    base+=section(12,21,46,54,.027)
    base+=section(51,57,94,100,.095)
    base+=section(68,72,83,88,.022)
    base+=section(102,109,130,135,.060)
    base+=section(144,151,188,196,.087)
    base+=section(198,203,220,226,.072)
    # Leave room for the original first chorus reveal, lighthouse and paper-plane ending.
    base-=section(95.5,99.4,103.3,108,.062)
    base-=section(223,226.5,234,238,.036)
    join=ease(233.5,238.4,t)
    def boundary(bias):
        desired=H*(1-np.clip(base+bias,0,.8))
        y=(1-join)*np.minimum(desired,source)+join*source
        return np.rint(np.where(t>=246,H,y)).astype(int)
    lo,hi=-.18,.18
    for _ in range(38):
        mid=(lo+hi)/2
        if np.mean(1-boundary(mid)/H)<.618:lo=mid
        else:hi=mid
    top=boundary((lo+hi)/2)
    weights=[]
    for track in tab:
        runs=[(FIRST+b*BEAT,FIRST+(b+d)*BEAT) for b,d,_,_ in track]
        weights.append(presence(t,runs,7.5,6.65*.615+.6,6.65*.385+.5))
    vocaltop=np.rint(970+slide-np.dot([133,48,48,31,31,37],old)).astype(int)
    return t,top,source,vocaltop,oldinst,bottom,np.array(weights)
