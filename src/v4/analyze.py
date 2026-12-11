"""Make the visual score from guitar.wav, bass.wav and drums.wav in a Demucs stem folder.

Separate the project MP3 decoded to stereo PCM with htdemucs_6s, zero shifts.
Run this script with the stem directory. Only the compact score ships with the film.
"""
import argparse
import struct
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import fft, ndimage, signal


RATE = 22050
FPS = 50
HOP = RATE // FPS


def samples(path):
    x, rate = sf.read(path, dtype="float32", always_2d=True)
    if rate != RATE:
        common = np.gcd(rate, RATE)
        x = signal.resample_poly(x, RATE // common, rate // common, axis=0)
    return x


def spectra(x, size, nfft):
    count = int(np.ceil(len(x) / HOP))
    padded = np.pad(x, ((size // 2, size // 2), (0, 0)))
    win = signal.windows.hann(size, sym=False).astype("f") / (size / 2)
    for begin in range(0, count, 256):
        stop = min(begin + 256, count)
        region = padded[begin * HOP:(stop - 1) * HOP + size]
        frames = np.lib.stride_tricks.sliding_window_view(region, size, axis=0)[::HOP]
        # Average magnitudes after transforming each ear so a wide guitar is preserved.
        mag = np.abs(fft.rfft(frames * win, n=nfft, axis=-1)).mean(axis=1)
        yield mag


def level(values, span):
    top = max(np.percentile(values, 98), 1e-7)
    return np.clip(1 + 20 / span * np.log10(np.maximum(values, 1e-9) / top), 0, 1)


def attacks(flux, energy, gap, decay):
    peak = max(np.percentile(flux, 98.4), 1e-7)
    flux = ndimage.gaussian_filter1d(flux / peak, .56)
    local = ndimage.median_filter(flux, 19)
    loc, _ = signal.find_peaks(flux, height=np.maximum(.088, 1.18 * local + .04),
                               prominence=.067, distance=gap)
    envelope = np.zeros_like(flux)
    for i in loc:
        if energy[i] < .11:
            continue
        strength = np.clip(.90 * flux[i], 0, 1) ** .65 * min(1, 2.5 * energy[i])
        # A centred analysis window responds just before its peak. The adjacent
        # rising frame gives the acoustic attack to within one 20 ms score tick.
        t = max(0, i - 1)
        end = min(len(flux), t + 20)
        envelope[t:end] = np.maximum(envelope[t:end], strength * np.exp(-np.arange(end - t) / decay))
    return envelope


def melodic_track(x, low, high, bass):
    size = 4096 if bass else 3072
    nfft = 8192
    midi = np.arange(low, high + 1)
    harmonics = np.arange(1, 7)
    freqs = 440 * 2 ** ((midi - 69) / 12)
    bins = freqs[:, None] * harmonics * (nfft / RATE)
    def partials(mag, positions):
        k = positions.astype(int)
        f = positions - k
        return mag[:, k] * (1-f) + mag[:, k+1] * f
    salience, energies, bright, flux_rows = [], [], [], []
    previous = None
    for mag in spectra(x, size, nfft):
        peaks = partials(mag, bins)
        sides = .5 * (partials(mag, bins * 2**(-.8/12)) + partials(mag, bins * 2**(.8/12)))
        harmonic = np.maximum(0, peaks - .71 * sides)
        weights = np.array([1.25, .85, .61, .36, .23, .15]) if bass else np.array([.85, 1, .74, .43, .29, .23])
        score = (harmonic ** .72) @ weights
        salience.append(score)
        energies.append(np.sqrt(np.sum(mag ** 2, axis=1)))
        bright.append(np.sum(mag[:, 700:2400] ** 2, axis=1))
        logmag = np.log1p(mag[:, 12:2100:3] * 1600)
        delta = np.diff(logmag, axis=0, prepend=logmag[:1] if previous is None else previous)
        flux_rows.append(np.maximum(delta, 0).mean(axis=1))
        previous = logmag[-1:]
    s = np.concatenate(salience); s /= np.maximum(s.max(axis=1, keepdims=True), 1e-8)
    distance = np.abs(midi[:, None] - midi)
    cost = np.minimum(distance * .10, .80) + .21 * (distance > 0)
    trace = np.zeros(s.shape, np.uint8)
    best = s[0]
    for i in range(1, len(s)):
        step = best[:, None] - cost
        trace[i] = step.argmax(axis=0)
        best = s[i] + step.max(axis=0)
        best -= best.max()
    path = np.empty(len(s), np.int16); path[-1] = best.argmax()
    for i in range(len(s)-1, 0, -1):
        path[i-1] = trace[i, path[i]]
    pitch = ndimage.gaussian_filter1d(ndimage.median_filter(path.astype(float), 3), .72) / (high-low)
    energy = level(np.concatenate(energies), 36 if bass else 42)
    onset = attacks(np.concatenate(flux_rows), energy, 5 if bass else 4, 2.8 if bass else 2.1)
    colour = level(np.sqrt(np.concatenate(bright)), 42)
    return pitch, energy, onset, colour


def percussion(x):
    freq = fft.rfftfreq(2048, 1 / RATE)
    ranges = [(34, 125), (170, 2200), (6200, 10600)]
    power, flux = [[] for _ in ranges], [[] for _ in ranges]
    previous = None
    for mag in spectra(x, 1024, 2048):
        m = np.log1p(mag * 1500)
        delta = np.maximum(0, np.diff(m, axis=0, prepend=m[:1] if previous is None else previous))
        previous = m[-1:]
        for k, (lo, hi) in enumerate(ranges):
            band = (freq >= lo) & (freq <= hi)
            power[k].append(np.sqrt(np.sum(mag[:, band]**2, axis=1)))
            flux[k].append(delta[:, band].mean(axis=1))
    result = []
    for k in range(3):
        result.append(attacks(np.concatenate(flux[k]), level(np.concatenate(power[k]), 31), [5,5,3][k], [2.8,2.3,1.7][k]))
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("stems", type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).with_name("arrangement.bin"))
    args = parser.parse_args()
    guitar = melodic_track(samples(args.stems / "guitar.wav"), 43, 89, False)
    bass = melodic_track(samples(args.stems / "bass.wav"), 26, 65, True)
    drum = percussion(samples(args.stems / "drums.wav"))
    swell = ndimage.gaussian_filter1d(bass[1], 7)
    channels = [*guitar, *bass[:3], swell, *drum, np.maximum.reduce(drum)]
    packed = np.rint(np.clip(np.stack(channels, axis=1), 0, 1) * 255).astype("u1")
    args.out.write_bytes(struct.pack("<4sHHI", b"KSA4", FPS, packed.shape[1], len(packed)) + packed.tobytes())
    print(f"{len(packed)} samples at {FPS} Hz, {packed.shape[1]} channels")


if __name__ == "__main__":
    main()
