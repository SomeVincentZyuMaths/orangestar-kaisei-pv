"""Play the V4.10 mint pitch trace as a glass mallet instrument."""
import argparse
from pathlib import Path

import numpy as np
from scipy import ndimage, signal

from compose import REPLAY
from render import AUDIO_RATE as RATE, check, mux_replay, string_audio
from score import BEAT, FIRST, FPS, FRAMES, Score, tabs

CHIMES = REPLAY.with_name('快晴 V4.10 - Miku 风铃主旋律与三吉他贝斯回听.mp4')
SAMPLES = round(FRAMES * RATE / FPS)

# Hand-marked articulations on the recording's eighth-note grid. Each group is
# four beats. x strikes the mallet, - carries a vowel, . damps the resonator.
# Pitch comes from the film's measured curve, including bends within a tie.
# Beat numbers here count from the pickup, two beats before TAB bar one.
ARTICULATION = {
    160: '...xxxxx xxxxxxxx xxxxxxxx xxxxxxxx',
    176: 'x-.xxxxx xxxxxxxx x.xxxxx- x-xx-xxx',
    192: 'xx.xxxxx xxxxxxxx x.xxxxxx xxxxxxxx',
    208: 'xxxxxxxx xxxxxxxx x-xxx.xx x..x-xxx',
    224: 'xxxxx--- x-----x- x-x-..x- x-x-x-xx',
    240: '-xx-..xx x-xxx-xx -xxx---- .xx-x-xx',
    256: 'xxx---xx x-xxx-xx -xxx---x x-xxxx-x',
    272: 'x-xxx-xx x-xxx-xx x-xx---- --x----x',
    # First chorus. Two different C5 attacks for さ and よ, then the long ら.
    288: 'x-x-x--- --x---x- x-x-x-x- xxx---.x',
    304: 'x-x-x--- --x---x- x-x-x-xx xxxx--.x',
    320: 'x-x-x--- --x---x- --x-x-x- x.xxx-xx',
    336: '-xx-x--x x-x-xxx- x-x-x-xx x-x-x-xx',
    352: '-xx-x-..',
    # Second verse and the syncopated bridge.
    420: '..xxx-x- x-xxx-xx x-xxx-x- xxx-x--.',
    436: 'xxx-xxx- x-xxx.xx x-xxx-x- xxx-x-x-',
    452: 'x-x-xxx- x-xxxxxx x.xxx-xx xxx-xx-x',
    468: 'x-x-xx-x xxx-xx-x x-xx-x-x xxx-xx-x',
    484: 'x-xxxx-x x-xx-xx- xxx-x--- --x-x-x-',
    # Repeated two-semitone waves on long vowels stay under one strike.
    500: 'x-x-x--- ------x- xxx-x-x- xxx--..x',
    516: 'x-x-x--- ------x- xxx-x-xx xxxxx-.x',
    532: 'xxx-x--- --x---x- --x-x-x- x-xxx-.x',
    548: '-xx-x--- x-x--xx- x-x-x--- -.x----x',
    564: 'x-x-x--- ------x- x-x-x-x- xxx---.x',
    580: 'x-x-x--- ------x- xxx-x-xx -xx-x-.x',
    596: 'x-x-x--- --x---x- --x-x-x- x-xxx-xx',
    612: '-xx-x-.x x-x-xxx- x-x-x-xx --xxx-xx',
    628: '-x-x---- -------- ----....',
}

# On these fast scoops, the most frequent pitch is between keys. Aim at
# the brief E-flat, D-flat and G-flat peaks heard in the isolated lead.
PICKUP_KEYS = {189: 63, 477: 73, 480.5: 66, 485: 73, 489: 73}


def strikes():
    cells = ['.'] * round(2 * FRAMES / FPS / BEAT)
    for beat, pattern in ARTICULATION.items():
        for bar, group in enumerate(pattern.split()):
            if len(group) != 8 or set(group) - set('x-.'):
                raise ValueError(f'Bad articulation at beat {beat + 4 * bar}')
            offset = 2 * beat + 8 * bar
            cells[offset:offset + 8] = group
    # A tie can cross a row boundary, including the last held note.
    for i, mark in enumerate(cells):
        if mark != 'x':
            continue
        end = i + 1
        while end < len(cells) and cells[end] == '-':
            end += 1
        yield FIRST + (i / 2 - 2) * BEAT, FIRST + (end / 2 - 2) * BEAT


def contour(pitch, start, end):
    # Exclude consonants, unreliable endpoints and short octave errors.
    edge = min(6, round((end - start) * 13))
    frames = np.arange(round(start * 100) + edge, round(end * 100) - edge)
    values = pitch[frames]
    good = values > 0
    if good.any():
        good &= abs(values - np.median(values[good])) < 3.5
    if good.sum() < 3:
        raise ValueError(f'No stable pitch for the attack at {start:.3f}s')
    points = np.interp(frames, frames[good], values[good])
    smooth = ndimage.gaussian_filter1d(points, 2.8)
    # Settle fast notes on a key without averaging two distinct notes
    # into a sustained out-of-key semitone during a slide.
    if end - start < .22:
        key = np.bincount(np.rint(points).astype(int)).argmax()
        beat = 2 + round(2 * (start - FIRST) / BEAT) / 2
        midi = np.full_like(smooth, PICKUP_KEYS.get(beat, key))
    else:
        midi = smooth - .11 * np.sin(2 * np.pi * smooth)
    return frames / 100 - start, midi


def chime(times, midi, duration):
    t = np.arange(round((duration + .64) * RATE)) / RATE
    pitch = np.interp(t, times, midi)
    phase = np.cumsum((2 * np.pi * 440 / RATE) * np.exp2((pitch - 69) / 12))
    high = np.clip((np.median(midi) - 58) / 22, 0, 1)
    attack = 1 - np.exp(-t / .0038)
    damping = min(.085, .036 + .072 * duration)
    release = np.exp(-np.maximum(t - duration + .019, 0) / damping)
    body = np.sin(phase) * (.45 * np.exp(-t / .105) + .56 * np.exp(-t / 3.9))
    bloom = 1 + .22 * (1 - np.exp(-t / .38))
    # Closely spaced modes leave a shimmer on held notes. The inharmonic
    # higher modes fade faster, like the initial stroke of a wood mallet.
    ring = .37 * np.sin(2.002 * phase) * np.exp(-t / 1.9)
    ring += .13 * np.sin(1.997 * phase) * np.exp(-t / .51)
    ring += .21 * np.sin(2.754 * phase) * np.exp(-t / .19)
    ring += .30 * np.sin(4.012 * phase) * np.exp(-t / .32)
    ring += .19 * np.sin(5.43 * phase) * np.exp(-t / .096)
    ring += .21 * np.sin(9.1 * phase) * np.exp(-t / .027)
    return (body + (1.20 - .42 * high) * ring) * attack * bloom * release


def melody(pitch):
    voice = np.zeros(SAMPLES, dtype='f')
    for start, end in strikes():
        times, midi = contour(pitch, start, end)
        wave = chime(times, midi, end - start)
        index = round(start * RATE)
        weight = 1 + .06 * np.cos(2 * np.pi * (start - FIRST) / BEAT)
        # Pull the mallet back for the two quieter verses.
        weight *= np.interp(start, [56, 73, 79, 123, 146, 168, 180, 190],
                                  [.77, .84, 1, 1, .83, .82, .92, 1])
        voice[index:index + len(wave)] += wave * weight

    # Keep the direct sound centred for phones, with a short diffuse stereo tail.
    rng = np.random.default_rng(410)
    t = np.arange(RATE) / RATE
    stereo = np.repeat(voice[:, None], 2, axis=1)
    room = signal.butter(2, [400, 6300], 'bandpass', fs=RATE, output='sos')
    for channel in range(2):
        ir = rng.standard_normal(RATE) * np.exp(-t * 7) * (t > .024)
        ir = signal.sosfilt(room, ir)
        ir *= .105 / np.linalg.norm(ir)
        stereo[:, channel] += signal.oaconvolve(voice, ir.astype('f'))[:SAMPLES]
    return stereo


def mix(score):
    # Start from the same floating point mix as the string-only replay,
    # before its AAC encoder. Only the pitch measurements drive the mallets.
    pitch = score.perf[:, 1] + score.perf[:, 0] / 256
    samples = string_audio(score)
    samples += .222 * melody(pitch)
    # Link both channels around rare simultaneous mallet and guitar peaks.
    # Smooth inside the peak window to avoid shifting the beat or stereo image.
    peak = ndimage.maximum_filter1d(np.max(np.abs(samples), axis=1), size=1323)
    gain = .84 / np.maximum(1.05, peak)
    samples *= ndimage.uniform_filter1d(gain, size=881)[:, None]
    return samples


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    work = parser.parse_args().work.resolve()
    work.mkdir(parents=True, exist_ok=True)
    check(REPLAY)
    score = Score(tabs(work))
    mux_replay(mix(score), work, REPLAY, CHIMES)


if __name__ == '__main__':
    main()
