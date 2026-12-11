"""音频分析：节拍、能量曲线，供运镜和光效使用。输出 build/audio.json。"""

import json
import subprocess
from pathlib import Path

import librosa
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "build"
BUILD.mkdir(exist_ok=True)
AUDIO = ROOT / "music" / "快晴 - Orangestar,初音ミク.mp3"


def main() -> None:
    wav = BUILD / "audio22k.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(AUDIO), "-ac", "1", "-ar", "22050", str(wav)],
        check=True,
    )
    y, sr = librosa.load(str(wav), sr=None)

    tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
    onset = librosa.onset.onset_strength(y=y, sr=sr)
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=512)[0]
    rms_t = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=512)

    # 能量归一化并按 0.1s 重采样，方便渲染时查表
    step = 0.1
    grid = np.arange(0, len(y) / sr, step)
    energy = np.interp(grid, rms_t, rms / (rms.max() or 1.0))
    # 高频亮度：鼓点/镲片决定「闪」的强度
    spec = np.abs(librosa.stft(y, n_fft=2048, hop_length=512))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    high = spec[freqs > 4000].mean(axis=0)
    high_t = librosa.frames_to_time(np.arange(len(high)), sr=sr, hop_length=512)
    bright = np.interp(grid, high_t, high / (high.max() or 1.0))

    data = {
        "duration": float(len(y) / sr),
        "tempo": float(np.atleast_1d(tempo)[0]),
        "beats": [round(float(b), 3) for b in beats],
        "energy": [round(float(v), 4) for v in energy],
        "bright": [round(float(v), 4) for v in bright],
        "step": step,
    }
    (BUILD / "audio.json").write_text(json.dumps(data), encoding="utf-8")
    print(f"duration={data['duration']:.2f}s tempo={data['tempo']:.1f} beats={len(beats)}")
    print("first beats:", data["beats"][:8])


if __name__ == "__main__":
    main()
