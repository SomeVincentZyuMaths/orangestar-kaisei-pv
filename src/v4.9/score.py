"""V4.9 musical additions to the album recording, in seconds from audio zero."""
import bisect
from collections import defaultdict
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'src/v4.4'))
from layout import BEAT, FIRST, ease, layout, presence

FPS = 60
FRAMES = 15859
LEFT, HEAD, RIGHT = 266, 872, 1840
SPEED = (RIGHT - LEFT) / 6.65

# Estimated from separated drums. Low-band waveform and attack correlations
# to the 02:25 fill >= .70 and .30 respectively, followed by a listening pass.
# The two registers describe timbre, not a claim about the number of drums.
HIGH_TOM = (
    45.03, 45.11, 55.84, 77.47, 77.99, 111.65, 111.83, 111.92, 122.64,
    128.57, 128.66, 128.75, 134.33, 134.42, 145.148, 145.263, 145.380,
    145.497, 229.65, 229.82, 230.00, 230.17, 230.35, 230.52,
)
LOW_TOM = (
    39.62, 39.71, 45.20, 45.29, 78.51, 78.69, 89.15, 89.27, 95.26, 95.43,
    112.00, 112.09, 112.27, 123.34, 123.43, 128.92, 129.01, 134.50, 134.59,
    145.613, 145.729, 229.74, 230.44, 230.76, 230.87,
)
# C5 harmonic group detected under sustained Ab5 in the first chorus.
HARMONY = [(101.74, 102.21), (107.32, 107.79), (112.91, 113.38)]
# A one-beat stereo correlation peak is strong in these sections. The
# repeated notes are a visualization of delay, never a fourth TAB part.
DELAY_WINDOWS = [(23.05, 55.91), (101.50, 122.00), (126.30, 145.84), (223.00, 239.00)]

# Exact unique pitch classes in the backing TAB, preserving ambiguous
# dyads, single notes and octave doubles as such.
VOICINGS = {
    (1, 3, 8):'D♭sus2', (0, 3, 8):'A♭', (1, 3, 7, 10):'E♭7',
    (0, 3, 5, 8):'Fm7', (1, 4, 7, 10):'Edim7', (0, 3, 5):'Fm7(no3)',
    (3, 5, 10):'E♭sus2', (2, 5, 10):'B♭', (0, 3, 5, 9):'F7',
    (2, 5, 7, 10):'Gm7', (0, 3, 6, 9):'F♯dim7', (1, 5, 8, 11):'C♯7',
    (1, 6, 11):'Bsus2', (1, 6, 10):'F♯', (1, 3, 6, 10):'D♯m7',
    (3, 10):'E♭5', (3, 8):'A♭5', (1, 8):'D♭5',
}

def voicings(backing):
    groups = defaultdict(list)
    for start, end, pitch in backing:
        groups[start].append((end, pitch))
    changes = []
    for start, group in sorted(groups.items()):
        notes = sorted({p for _, p in group})
        key = tuple(sorted({p % 12 for p in notes}))
        if len(key) == 1:
            title = {1:'C♯', 3:'D♯', 4:'E', 10:'B♭', 11:'B'}[key[0]]
            title += ' oct.' if len(notes) > 1 else ' pedal'
        else:
            title = VOICINGS[key]
        end = max(e for e, _ in group)
        if changes and changes[-1][2] == title and start - changes[-1][1] <= BEAT + .001:
            changes[-1][1] = max(end, changes[-1][1])
        else:
            changes.append([start, end, title])
    return changes

def support(times, ranges):
    # Allow the full look-ahead and history of the scrolling staff.
    return presence(times, ranges, 7.8, 4.11, 2.59)

def tabs(work):
    path = work / 'tab.json'
    subprocess.run([sys.executable, str(ROOT/'src/v4.3/read_tab.py'), str(path)], cwd=ROOT, check=True)
    return json.loads(path.read_text(encoding='utf-8'))

class Sequence:
    def __init__(self, events, speed=SPEED):
        self.events = sorted(events)
        self.times = [event[0] for event in self.events]
        self.duration = max(end - start for start, end, *_ in self.events)
        self.past = max(2.57, (HEAD-LEFT+2)/speed)
        self.future = max(4.11, (RIGHT-HEAD+2)/speed)

    def visible(self, t):
        first = bisect.bisect_left(self.times, t - self.past - self.duration)
        last = bisect.bisect_right(self.times, t + self.future)
        return self.events[first:last]

class Score:
    speed = SPEED
    fixed_scroll = False

    def position(self, seconds, t):
        return round(HEAD + (seconds - t) * self.speed)

    def __init__(self, tab):
        self.music = np.fromfile(ROOT/'src/v4/arrangement.bin', 'u1', offset=12).reshape(-1, 12)
        self.perf = np.fromfile(ROOT/'src/v4.1/performance.bin', 'u1', offset=12).reshape(-1, 6)
        lyrics = json.loads((ROOT/'src/build/alignment.json').read_text(encoding='utf-8'))
        # V4.7's middle uses the 30 Hz printed lyric layout. Recover its actual
        # bounds, but use 60 Hz for all musical positions and animations.
        t, top, source, vocal, inst, _, active = layout(
            (FRAMES+1)//2, self.music, self.perf, lyrics, tab)
        join = ease(233.5, 238.4, t)
        start = top + np.rint(156*(1-join) + (vocal-source)*join) + inst - vocal
        self.times = np.arange(FRAMES) / FPS
        self.vocal_height = np.repeat(inst - vocal, 2)[:FRAMES]
        self.top = np.repeat(start, 2)[:FRAMES].astype(int)
        self.activity = np.repeat(active, 2, axis=1)[:, :FRAMES]
        self.top = np.rint(682 + (self.top-682)*ease(55.18, 55.76, self.times)).astype(int)
        self.top = np.rint(self.top + (620-self.top)*ease(235.36, 236.32, self.times)).astype(int)
        self.activity[:, :3301] = np.array([[1.], [1.], [0.]])
        self.activity[:, 14175:] = 1
        tracks = [[(FIRST+b*BEAT, FIRST+(b+d)*BEAT, p) for b,d,p,_ in lane] for lane in tab]
        self.guitars = [Sequence(notes,self.speed) for notes in tracks]
        self.chords = Sequence(voicings(tracks[1]),self.speed)
        # Keep only the upper, monophonic phrases of the Lead part.
        self.delayed = [(a+BEAT, b+BEAT, p) for a,b,p in tracks[0]
                        if p >= 67 and any(s <= a < e for s,e in DELAY_WINDOWS)]
        self.echo = Sequence(self.delayed,self.speed)
        self.echo_open = support(self.times, [(a, b) for a,b,_ in self.delayed])
        self.tom_open = support(self.times, [(x,x+.05) for x in HIGH_TOM+LOW_TOM])
        self.drums = self.drum_events()
        self.pitches = self.music[:,4].astype('f')/255
        self.bass_on = (self.music[:,5] >= 39)
        self.plucks = np.flatnonzero((self.music[:,6] > 55) &
            (np.diff(self.music[:,6].astype(int), prepend=0) > 20) & self.bass_on)
        self.pitch_limits = []
        look_back = max(5, (HEAD-LEFT)/self.speed+2.4)
        look_ahead = max(6.5, (RIGHT-HEAD)/self.speed+2.4)
        for lane in tracks:
            # Plan the register ahead of the scrolling edges. At either end
            # of an interpolation both windows include every visible note.
            times = np.arange(0, 270, 2)
            ranges = []
            for center in times:
                pitches = [p for a, b, p in lane if b>=center-look_back and a<=center+look_ahead]
                lo, hi = (min(pitches), max(pitches)) if pitches else (48,72)
                padding = max(0, (10-hi+lo)*.5)
                ranges.append((lo-padding, hi+padding))
            limits = np.array(ranges)
            self.pitch_limits.append(np.column_stack(
                [np.interp(self.times,times,column) for column in limits.T]))
        # Match V4.7's final sustained chord before returning to its folding rows.
        last_register = [n for a, b, n in tracks[2] if b >= 231 and a <= 265]
        tail_limits = np.array([min(last_register)-1, max(last_register)+1])
        self.release = ease(250.8, 253.1, self.times)
        self.pitch_limits[2] += self.release[:,None] * (tail_limits - self.pitch_limits[2])

    def drum_events(self):
        results = []
        toms = HIGH_TOM + LOW_TOM
        for lane in range(3):
            for i in np.flatnonzero(self.perf[:,lane+3]):
                t = i/100
                # The same transient was detected on several old rows. Keep
                # the kick, and move the ambiguous bright attack to the tom.
                if lane and any(abs(t-x) <= .023 for x in toms):
                    continue
                if lane == 2 and 144.41 <= t <= 145.76:
                    continue
                results.append((t,t+.09,lane,self.perf[i,lane+3]/255))
        for lane,times in [(3,HIGH_TOM), (4,LOW_TOM)]:
            for t in times:
                i = round(t*100)
                strength = self.perf[i-2:i+3,3:].max()/255
                results.append((t,t+.12,lane,float(strength)))
        return Sequence(results,self.speed)
