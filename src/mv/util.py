"""通用小工具：缓动、插值、颜色、确定性随机。"""

import math

import skia


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else hi if x > hi else x


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0 if x < edge0 else 1.0
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3 - 2 * t)


def ease_out_cubic(t: float) -> float:
    t = clamp(t)
    return 1 - (1 - t) ** 3


def ease_in_cubic(t: float) -> float:
    t = clamp(t)
    return t**3


def ease_in_out(t: float) -> float:
    t = clamp(t)
    return t * t * (3 - 2 * t)


def ease_out_back(t: float, s: float = 1.70158) -> float:
    t = clamp(t) - 1
    return t * t * ((s + 1) * t + s) + 1


def hex_rgb(value: int) -> tuple[float, float, float]:
    return ((value >> 16) & 255) / 255.0, ((value >> 8) & 255) / 255.0, (value & 255) / 255.0


def mix_rgb(a: tuple[float, float, float], b: tuple[float, float, float], t: float) -> tuple[float, float, float]:
    return (lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))


def rgb_to_color(rgb: tuple[float, float, float], alpha: float = 1.0) -> int:
    r = int(clamp(rgb[0]) * 255 + 0.5)
    g = int(clamp(rgb[1]) * 255 + 0.5)
    b = int(clamp(rgb[2]) * 255 + 0.5)
    a = int(clamp(alpha) * 255 + 0.5)
    return skia.Color(r, g, b, a)


def mix_color(a: int, b: int, t: float, alpha: float = 1.0) -> int:
    return rgb_to_color(mix_rgb(hex_rgb(a), hex_rgb(b), t), alpha)


def hash01(*keys: float) -> float:
    """无状态确定性随机，渲染可以任意跳帧。"""
    h = 0.0
    for i, k in enumerate(keys):
        h += math.sin(k * (12.9898 + i * 7.233) + i * 78.233) * 43758.5453
    return h - math.floor(h)


def catmull(p0: float, p1: float, p2: float, p3: float, t: float) -> float:
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2 * p1)
        + (-p0 + p2) * t
        + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
        + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    )


def sample_curve(keys: list[tuple[float, float]], t: float) -> float:
    """对 (时间, 值) 关键帧做 Catmull-Rom 插值。"""
    if t <= keys[0][0]:
        return keys[0][1]
    if t >= keys[-1][0]:
        return keys[-1][1]
    for i in range(len(keys) - 1):
        t1, v1 = keys[i]
        t2, v2 = keys[i + 1]
        if t1 <= t <= t2:
            v0 = keys[i - 1][1] if i > 0 else v1
            v3 = keys[i + 2][1] if i + 2 < len(keys) else v2
            return catmull(v0, v1, v2, v3, (t - t1) / (t2 - t1))
    return keys[-1][1]
