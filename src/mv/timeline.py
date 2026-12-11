"""时间轴：天空配色、相机运镜、氛围强度。全部是时间的纯函数，可任意跳帧。"""

import json
import math
from pathlib import Path

from .util import clamp, ease_in_out, hex_rgb, lerp, mix_rgb, sample_curve, smoothstep

HERE = Path(__file__).resolve().parent.parent
BUILD = HERE / "build"

# 参考原版 PV 的取色：azure 顶 → 亮青中段 → 近白地平线，深蓝暗角
SKY_KEYS = [
    # t,     top,       mid,       low,       haze,      sun,       sunAmt, stars, rain, warm
    (0.0, 0x6B8B9C, 0x90A8B3, 0xB6C7CD, 0xD3DCDF, 0xFFFFFF, 0.12, 0.00, 1.00, 0.00),
    (40.0, 0x5C92AC, 0x84BBC8, 0xB3DAE0, 0xD7EBED, 0xFFFFFF, 0.32, 0.00, 0.70, 0.00),
    (56.0, 0x48A5C3, 0x70CEDF, 0xA7E7ED, 0xD3F1F3, 0xFFFBE8, 0.50, 0.00, 0.32, 0.00),
    (76.0, 0x34AFDB, 0x59D7ED, 0x99EDF7, 0xCEF4F9, 0xFFF8E0, 0.72, 0.00, 0.04, 0.00),
    (100.0, 0x2AAFE6, 0x49DBF5, 0x8AEDF9, 0xC3F3FA, 0xFFFFFF, 1.00, 0.00, 0.00, 0.00),
    (121.0, 0x2FB6E8, 0x52DCF4, 0x93EFFA, 0xD6F4FB, 0xFFF6DC, 0.90, 0.00, 0.00, 0.15),
    (146.0, 0x34B9E6, 0x5FDCF2, 0xA3EEF8, 0xE2F6FB, 0xFFF2CC, 0.85, 0.00, 0.00, 0.25),
    (174.0, 0x28A7E5, 0x42D8F7, 0x7FEDF9, 0xD0F1FA, 0xFFFFFF, 1.10, 0.00, 0.00, 0.10),
    (185.0, 0x2A9FD8, 0x4FC4EA, 0x86DFF5, 0xCDEEF8, 0xFFFFFF, 0.90, 0.30, 0.00, 0.00),
    (192.0, 0x173A6B, 0x2A5F96, 0x5B8FB8, 0xE9B9A0, 0xFFE2C0, 0.35, 1.00, 0.00, 0.40),
    (204.0, 0x1A4278, 0x2F6AA0, 0x6A9CC0, 0xEDC0A6, 0xFFE2C0, 0.40, 0.90, 0.00, 0.40),
    (205.6, 0x28A7E5, 0x42D8F7, 0x7FEDF9, 0xC3F3FA, 0xFFFFFF, 1.45, 0.00, 0.00, 0.00),
    (223.0, 0x2FB0E2, 0x55D6EF, 0x9CECF6, 0xE6F6FA, 0xFFF4D4, 1.00, 0.00, 0.00, 0.30),
    (250.0, 0x36B4DE, 0x6AD8EA, 0xB0EEF2, 0xF4F8F6, 0xFFECCC, 0.80, 0.00, 0.00, 0.50),
    (264.3, 0x5CC4E0, 0x9AE2EA, 0xD8F4F2, 0xFFFFFF, 0xFFFFFF, 0.90, 0.00, 0.00, 0.60),
]

# t, x, y, z, yaw°, pitch°, roll°, fov°
CAM_KEYS = [
    (0.0, 0.0, 1.7, 0.0, 0.0, 4.0, -2.0, 58.0),
    (18.0, 0.6, 1.8, 6.0, 4.0, 6.0, -1.0, 56.0),
    (40.0, 0.0, 2.0, 14.0, 0.0, 8.0, 1.0, 54.0),
    (56.0, -0.5, 2.4, 24.0, -4.0, 10.0, 0.0, 52.0),
    (70.0, -2.0, 3.0, 32.0, -10.0, 12.0, -2.0, 50.0),
    (76.0, -1.0, 4.0, 36.0, -6.0, 13.0, -1.0, 48.0),
    (88.0, 1.0, 6.0, 42.0, 4.0, 14.0, 1.5, 46.0),
    (100.0, 0.0, 8.0, 48.0, 0.0, 15.0, -2.5, 44.0),
    (112.0, -2.0, 10.0, 52.0, -6.0, 14.0, 2.0, 44.0),
    (121.0, -1.0, 11.0, 54.0, -3.0, 13.0, 1.0, 45.0),
    (134.0, 2.0, 10.0, 56.0, 6.0, 10.0, -1.5, 48.0),
    (146.0, 3.0, 9.0, 58.0, 8.0, 8.0, -2.0, 50.0),
    (160.0, -2.0, 8.0, 60.0, -6.0, 9.0, 1.5, 50.0),
    (174.0, 0.0, 8.0, 62.0, 0.0, 13.0, 0.0, 46.0),
    (185.0, 1.0, 9.0, 64.0, 4.0, 20.0, 2.0, 44.0),
    (192.0, 0.0, 10.0, 66.0, 0.0, 25.0, 3.0, 44.0),
    (200.0, -1.0, 10.0, 67.0, -4.0, 24.0, 1.0, 45.0),
    (205.5, 0.0, 9.0, 68.0, 0.0, 7.0, 0.0, 52.0),
    (215.0, 0.0, 8.0, 69.0, 0.0, 6.0, -2.0, 54.0),
    (223.0, 1.0, 7.0, 70.0, 3.0, 9.0, -1.0, 52.0),
    (240.0, 0.0, 6.0, 71.0, 0.0, 13.0, 0.0, 48.0),
    (264.3, 0.0, 9.0, 72.0, 0.0, 22.0, 0.0, 44.0),
]

# t, 方位角°, 仰角°
SUN_KEYS = [
    (0.0, 20.0, 12.0),
    (56.0, 16.0, 16.0),
    (100.0, 12.0, 24.0),
    (174.0, 4.0, 22.0),
    (190.0, 0.0, 9.0),
    (204.0, -4.0, 6.0),
    (205.6, -6.0, 26.0),
    (240.0, -12.0, 24.0),
    (264.3, -16.0, 20.0),
]

RAINBOW = [(66.0, 0.0), (70.0, 1.0), (76.0, 0.9), (82.0, 0.0)]
CONTRAIL = [(176.0, 0.0), (180.0, 1.0), (190.0, 1.0), (196.0, 0.0), (236.0, 0.0), (242.0, 0.9), (254.0, 0.9), (260.0, 0.0)]
SHOOTING = [(183.0, 0.0), (186.0, 1.0), (198.0, 1.0), (204.0, 0.0)]
FLASH = [(100.0, 0.6), (174.0, 0.7), (205.5, 1.0)]


def load_alignment() -> list[dict]:
    return json.loads((BUILD / "alignment.json").read_text(encoding="utf-8"))


def load_audio() -> dict:
    return json.loads((BUILD / "audio.json").read_text(encoding="utf-8"))


def _key_interp(keys, t, idx):
    if t <= keys[0][0]:
        return keys[0][idx]
    if t >= keys[-1][0]:
        return keys[-1][idx]
    for i in range(len(keys) - 1):
        if keys[i][0] <= t <= keys[i + 1][0]:
            k = ease_in_out((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))
            return lerp(keys[i][idx], keys[i + 1][idx], k)
    return keys[-1][idx]


def sky_state(t: float) -> dict:
    if t <= SKY_KEYS[0][0]:
        row = SKY_KEYS[0]
        return {
            "top": hex_rgb(row[1]), "mid": hex_rgb(row[2]), "low": hex_rgb(row[3]), "haze": hex_rgb(row[4]),
            "sun": hex_rgb(row[5]), "sun_amt": row[6], "stars": row[7], "rain": row[8], "warm": row[9],
        }
    if t >= SKY_KEYS[-1][0]:
        row = SKY_KEYS[-1]
        return {
            "top": hex_rgb(row[1]), "mid": hex_rgb(row[2]), "low": hex_rgb(row[3]), "haze": hex_rgb(row[4]),
            "sun": hex_rgb(row[5]), "sun_amt": row[6], "stars": row[7], "rain": row[8], "warm": row[9],
        }
    for i in range(len(SKY_KEYS) - 1):
        a, b = SKY_KEYS[i], SKY_KEYS[i + 1]
        if a[0] <= t <= b[0]:
            k = ease_in_out((t - a[0]) / (b[0] - a[0]))
            return {
                "top": mix_rgb(hex_rgb(a[1]), hex_rgb(b[1]), k),
                "mid": mix_rgb(hex_rgb(a[2]), hex_rgb(b[2]), k),
                "low": mix_rgb(hex_rgb(a[3]), hex_rgb(b[3]), k),
                "haze": mix_rgb(hex_rgb(a[4]), hex_rgb(b[4]), k),
                "sun": mix_rgb(hex_rgb(a[5]), hex_rgb(b[5]), k),
                "sun_amt": lerp(a[6], b[6], k),
                "stars": lerp(a[7], b[7], k),
                "rain": lerp(a[8], b[8], k),
                "warm": lerp(a[9], b[9], k),
            }
    raise AssertionError("unreachable")


def camera_state(t: float, beat_pulse: float = 0.0) -> dict:
    x = sample_curve([(k[0], k[1]) for k in CAM_KEYS], t)
    y = sample_curve([(k[0], k[2]) for k in CAM_KEYS], t)
    z = sample_curve([(k[0], k[3]) for k in CAM_KEYS], t)
    yaw = sample_curve([(k[0], k[4]) for k in CAM_KEYS], t)
    pitch = sample_curve([(k[0], k[5]) for k in CAM_KEYS], t)
    roll = sample_curve([(k[0], k[6]) for k in CAM_KEYS], t)
    fov = sample_curve([(k[0], k[7]) for k in CAM_KEYS], t)

    # 手持感：低频漂移
    yaw += 0.55 * math.sin(t * 0.31) + 0.30 * math.sin(t * 0.73 + 1.3)
    pitch += 0.45 * math.sin(t * 0.27 + 0.6) + 0.25 * math.sin(t * 0.61 + 2.1)
    roll += 0.55 * math.sin(t * 0.23 + 0.4)
    y += 0.06 * math.sin(t * 0.9)

    # 鼓点推镜
    fov *= 1.0 - 0.012 * beat_pulse
    return {
        "x": x, "y": y, "z": z,
        "yaw": math.radians(yaw), "pitch": math.radians(pitch), "roll": math.radians(roll),
        "fov": math.radians(fov),
    }


def curve_value(keys, t: float) -> float:
    return _key_interp(keys, t, 1)


def sun_direction(t: float) -> tuple[float, float]:
    """太阳方位角/仰角（弧度），随时间缓慢移动。"""
    az = _key_interp(SUN_KEYS, t, 1)
    el = _key_interp(SUN_KEYS, t, 2)
    return math.radians(az), math.radians(el)


def beat_pulse(t: float, beats: list[float], window: float = 0.22) -> float:
    """当前时刻距离最近一个鼓点的衰减脉冲。"""
    lo, hi = 0, len(beats) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if beats[mid] < t:
            lo = mid + 1
        else:
            hi = mid
    best = 0.0
    for idx in (lo - 1, lo):
        if 0 <= idx < len(beats):
            d = t - beats[idx]
            if 0 <= d < window:
                best = max(best, 1.0 - d / window)
    return best * best


def energy_at(t: float, audio: dict) -> float:
    step = audio["step"]
    arr = audio["energy"]
    i = t / step
    if i >= len(arr) - 1:
        return arr[-1] if arr else 0.0
    i0 = int(i)
    return lerp(arr[i0], arr[i0 + 1], i - i0)


def fade(t: float, duration: float) -> float:
    """片头从黑起、片尾渐白。"""
    if t < 2.2:
        return smoothstep(0.0, 2.2, t)
    if t > duration - 5.5:
        return smoothstep(duration - 5.5, duration - 0.3, t)
    return 1.0
