"""Analyse the album recording for the V4.1 score.

Pass the htdemucs_6s stem directory and 快晴main.ust from いろあい's public
BowlRoll file 147228. The reference selects the lead in octave doubles and
harmony. Only audio measurements and percussion impulses are exported.
Dependencies: numpy, scipy, soundfile and praat-parselmouth.
"""
import argparse
import re
import struct
from pathlib import Path

import numpy as np
import parselmouth
import soundfile as sf
from scipy import fft, ndimage, signal

HZ = 100
MIDI = np.arange(49, 94.001, .125)


def mono(path, rate):
    x, sr = sf.read(path, dtype='float32', always_2d=True)
    if sr != rate:
        common = np.gcd(sr, rate)
        x = signal.resample_poly(x, rate // common, sr // common, axis=0)
    return x


def windows(audio, rate, size, nfft):
    count = int(np.ceil(len(audio) / rate * HZ))
    window = signal.windows.hann(size, sym=False).astype('f')
    padded = np.pad(audio, ((size//2, size//2), (0, 0)))
    for first in range(0, count, 160):
        indices = np.rint(np.arange(first, min(first+160, count))*rate/HZ).astype(int)
        chunk = padded[indices[:, None]+np.arange(size)]
        yield np.abs(fft.rfft(chunk*window[None, :, None], n=nfft, axis=1)).mean(axis=2)


def ust_notes(path):
    sections = re.split(r'^\[#\d+\]\s*\n', path.read_text(encoding='cp932'), flags=re.M)
    tempo = float(re.search(r'^Tempo=(.+)', sections[0], re.M)[1])
    boundaries, notes = [0.], []
    for block in sections[1:]:
        fields = dict(re.findall(r'^(Tempo|Length|NoteNum|Lyric)=(.+)$', block, re.M))
        tempo = float(fields.get('Tempo', tempo))
        boundaries.append(boundaries[-1]+int(fields['Length'])*60/(480*tempo))
        notes.append(0 if fields['Lyric'].strip()=='R' else int(fields['NoteNum']))
    return np.array(boundaries), np.array(notes)


def voice_spectrum(audio, rate):
    nfft = 8192
    frequencies = 440*2**((MIDI-69)/12)
    bins = frequencies[:, None]*np.arange(1, 6)*nfft/rate
    def gather(mag, pos):
        k = pos.astype(int)
        return mag[:, k]+(pos-k)*(mag[:, k+1]-mag[:, k])
    curves = []
    for mag in windows(audio, rate, 1240, nfft):
        centre = gather(mag, bins)
        sides = .5*(gather(mag, bins*2**(-1.35/12))+gather(mag, bins*2**(1.35/12)))
        crest = np.maximum(centre-.78*sides, 0)
        salience = (crest**.72) @ [.98, .89, .61, .41, .28]
        salience /= np.maximum(salience.max(axis=1, keepdims=True), 1e-6)
        curves.append(salience.astype('f'))
    return np.concatenate(curves)


def align(boundaries, notes, curves, time):
    start = 56.15 - boundaries[np.flatnonzero(notes)[0]]
    smoothed = ndimage.maximum_filter1d(curves, 9, axis=1)
    # Weight pitch changes more than long, steady notes when aligning the UST.
    changing = (notes != np.r_[0, notes[:-1]]) & (notes > 0)
    ids = np.flatnonzero(changing & (np.diff(boundaries) > .095))
    slots = np.rint((notes[ids]-MIDI[0])*8).astype(int)
    def strength(shift):
        offsets = [.04, .085, .13]
        return np.mean([smoothed[np.rint((boundaries[ids]+shift+dt)*HZ).astype(int), slots]
                        for dt in offsets])
    shifts = np.arange(start-.4, start+.41, .01)
    shift = shifts[np.argmax([strength(s) for s in shifts])]
    indices = np.searchsorted(boundaries+shift, time, side='right')-1
    guide = np.zeros(len(time))
    valid = (indices >= 0) & (indices < len(notes))
    guide[valid] = notes[indices[valid]]
    print(f'UST time zero in album mix: {shift:.3f} s. Pitch reference range {notes[notes>0].min()}..{notes.max()} MIDI.')
    return guide


def vocal_pitch(path, ust):
    rate = 22050
    stereo = mono(path, rate)
    x = stereo.mean(axis=1)
    curves = voice_spectrum(x[:, None], rate)
    time = np.arange(len(curves))/HZ
    guide = align(*ust_notes(ust), curves, time)
    rms = np.sqrt(np.maximum(ndimage.uniform_filter1d(x*x, int(.03*rate)), 0))
    db = 20*np.log10(np.maximum(1e-7, rms[np.minimum(np.rint(time*rate).astype(int), len(x)-1)]))
    pitch = parselmouth.Sound(x, rate).to_pitch_ac(time_step=.01, pitch_floor=140, pitch_ceiling=1450,
                                                   voicing_threshold=.49)
    frame = np.clip(np.rint((time-pitch.x1)/pitch.dx).astype(int), 0, pitch.nx-1)
    praat_f = pitch.selected_array['frequency'][frame]
    periodic = pitch.selected_array['strength'][frame]
    praat_m = 69+12*np.log2(np.maximum(1, praat_f)/440)
    # Give portamenti near a boundary access to both the departing and arriving note.
    refs = np.stack([guide, np.r_[guide[7:], np.zeros(7)], np.r_[np.zeros(7), guide[:-7]]])
    def hint(ref):
        return np.where(ref[:,None]>0, np.minimum(np.abs(MIDI-ref[:,None]), 16), 16)
    distance = np.minimum(hint(refs[0]), np.minimum(hint(refs[1])+1.3, hint(refs[2])+1.3))
    informed = refs.max(axis=0)>0
    from_praat = np.exp(-.5*((MIDI-praat_m[:, None])/.34)**2)*(periodic*(praat_f>0))[:, None]
    # Every path candidate must have local acoustic support. The score only
    # resolves ambiguity between actual harmonics, including across a note change.
    merit = 1.52*curves + .19*from_praat - .125*distance*informed[:, None]
    # A short dynamic-programming path suppresses single-frame harmonic switches.
    # A second transition can jump directly to any pitch on a new note.
    radius = 6
    offsets = np.arange(-radius, radius+1)
    trace = np.empty(merit.shape, np.int16)
    best = np.zeros(len(MIDI))
    grid = np.arange(len(MIDI))
    near = np.clip(grid[None,:]+offsets[:,None], 0, len(MIDI)-1)
    for i, row in enumerate(merit):
        choices = best[near]-.032*np.abs(offsets[:,None])
        chosen = near[choices.argmax(axis=0), grid]
        highest = best.argmax()
        jump = best[highest]-.89 > choices.max(axis=0)
        trace[i] = np.where(jump, highest, chosen)
        best = row + np.maximum(best[highest]-.89, choices.max(axis=0))
        best -= best.max()
    path = np.empty(len(time), int)
    path[-1] = best.argmax()
    for i in range(len(time)-1, 0, -1):
        path[i-1] = trace[i, path[i]]
    row = np.arange(len(path))
    left, centre, right = [curves[row, np.clip(path+d, 0, len(MIDI)-1)] for d in (-1,0,1)]
    concave = 2*centre-left-right
    fine = np.clip(np.divide(.5*(right-left), np.maximum(.0001, concave)), -.5, .5)
    midi = MIDI[path]+fine*.125
    # Prefer Praat's precise waveform period when it follows the same partial.
    agree = (np.abs(praat_m-midi)<.53) & (periodic>.73)
    midi[agree] = .22*midi[agree]+.78*praat_m[agree]
    confidence = np.clip((db+47)/17,0,1)*np.clip((centre-.13)/.55,0,1)
    # The reference defines the lead region. Release tails can extend beyond notes;
    # no lead line is painted on isolated accompaniment leakage or the B-side echo.
    neighbourhood = ndimage.maximum_filter1d((guide>0).astype(int), 41)>0
    valid = neighbourhood & (confidence>.32) & ((periodic>.63) | (centre>.84))
    runs, _ = ndimage.label(valid)
    valid &= np.bincount(runs)[runs]>=3
    midi[~valid] = 0
    confidence[~valid] = 0
    print('Lead range / sung coverage:', np.round(np.percentile(midi[valid],[1,50,99]),2), valid.sum()/HZ)
    return midi, confidence


def drum_hits(path):
    rate, size, nfft = 44100, 1324, 2048
    freq = fft.rfftfreq(nfft, 1/rate)
    bands = [(37,88),(88,145),(160,270),(280,650),(750,2100),(2100,4200),(5600,9000),(9500,18000)]
    flux_rows, power_rows, previous = [], [], None
    for mag in windows(mono(path, rate), rate, size, nfft):
        compressed = np.log1p(mag*3)
        delta = np.maximum(0,np.diff(compressed,axis=0,prepend=compressed[:1] if previous is None else previous))
        previous = compressed[-1:]
        masks = [(freq>=lo)&(freq<hi) for lo,hi in bands]
        flux_rows.append(np.stack([delta[:,m].mean(axis=1) for m in masks],axis=1))
        power_rows.append(np.stack([np.mean(mag[:,m]**2,axis=1)**.5 for m in masks],axis=1))
    f = np.concatenate(flux_rows)
    f /= np.maximum(1e-6,np.percentile(f,98.8,axis=0))
    p = np.concatenate(power_rows)
    p /= np.maximum(1e-6,np.percentile(p,96,axis=0))
    # A snare has both a drumhead and a wire transient. Cymbal energy
    # persisting after a broadband snare attack helps retain simultaneous hats.
    kick = .73*f[:,0]+.27*f[:,1]
    skin = .60*f[:,2]+.40*f[:,3]
    wires = .50*f[:,4]+.50*f[:,5]
    snare = np.maximum(0,.72*np.sqrt(skin*wires)+.28*wires-.14*kick)
    air = .35*f[:,6]+.65*f[:,7]
    cym = np.maximum(0,air-.17*wires)
    power = [(.72*p[:,0]+.28*p[:,1]), np.sqrt((p[:,2]+p[:,3])*(p[:,4]+p[:,5]))*.5,
             .4*p[:,6]+.6*p[:,7]]
    tracks = []
    for envelope, level, gap, threshold in zip([kick,snare,cym],power,[6,7,4],[.16,.19,.13]):
        blur = ndimage.gaussian_filter1d(envelope,.54)
        baseline = ndimage.median_filter(blur,29)
        hits = signal.find_peaks(blur, height=baseline*1.2+threshold, prominence=threshold*.7,distance=gap)[0]
        hits = hits[ndimage.maximum_filter1d(level,5)[hits]>.065]
        impulses = np.zeros(len(f))
        impulses[hits] = np.clip((blur[hits]/np.percentile(blur[hits],92))**.68, .12,1)
        tracks.append(impulses)
    print('Drum attacks:', [np.count_nonzero(a) for a in tracks])
    return tracks


def main():
    p = argparse.ArgumentParser()
    p.add_argument('stems', type=Path)
    p.add_argument('ust', type=Path)
    p.add_argument('--out',type=Path,default=Path(__file__).with_name('performance.bin'))
    args = p.parse_args()
    pitch, confidence = vocal_pitch(args.stems/'vocals.wav', args.ust)
    drums = drum_hits(args.stems/'drums.wav')
    if max(abs(len(x)-len(pitch)) for x in drums)>1:
        raise ValueError('Vocal and percussion stem clocks disagree')
    frames = min(len(pitch), *(len(x) for x in drums))
    data = np.zeros(frames, dtype=[('pitch','<u2'),('confidence','u1'),('hit','u1',(3,))])
    data['pitch'] = np.rint(pitch[:frames]*256)
    data['confidence'] = np.rint(confidence[:frames]*255)
    data['hit'] = np.rint(255*np.stack([x[:frames] for x in drums],axis=1))
    args.out.write_bytes(struct.pack('<4sHHI',b'KPF1',HZ,data.itemsize,frames)+data.tobytes())


if __name__=='__main__':
    main()
