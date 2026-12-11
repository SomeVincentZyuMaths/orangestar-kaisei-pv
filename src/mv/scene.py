"""场景绘制：天空、太阳、云、海与沙地、小镇、棕榈、拱门、紫阳花、雨、光尘。

世界坐标：X 向右，Y 向上，Z 向前。所有元素都用同一台透视相机投影，
所以推拉摇移会自然产生视差。
"""

import math

import numpy as np
import skia
from scipy.ndimage import gaussian_filter

from .util import clamp, hash01, lerp, rgb_to_color, smoothstep

MARGIN = 90.0
SEA_Z = 700.0
FENCE_Z = 280.0
GATE_Z = 26.0

WALLS = [
    (0.99, 0.98, 0.96),
    (1.00, 0.95, 0.87),
    (0.98, 0.90, 0.89),
    (0.90, 0.95, 0.98),
    (0.98, 0.96, 0.84),
    (0.95, 0.93, 0.97),
]
ROOFS = [
    (0.93, 0.52, 0.30),
    (0.88, 0.41, 0.37),
    (0.32, 0.58, 0.82),
    (0.36, 0.68, 0.66),
    (0.58, 0.54, 0.76),
]
AWNINGS = [(0.92, 0.42, 0.38), (0.30, 0.56, 0.80), (0.96, 0.70, 0.34)]
GLASS = (0.44, 0.70, 0.88)
LAMP = (1.00, 0.86, 0.52)


def _poly(pts: list) -> skia.Path:
    path = skia.Path()
    path.moveTo(pts[0][0], pts[0][1])
    for q in pts[1:]:
        path.lineTo(q[0], q[1])
    path.close()
    return path


def _tone(c: tuple[float, float, float], k: float) -> tuple[float, float, float]:
    """把颜色压暗一点并往冷色偏，用作背光面。"""
    return (c[0] * k, c[1] * k, min(1.0, c[2] * k * 1.06))


def _mix(c: tuple[float, float, float], sky: dict, dark: float) -> tuple[float, float, float]:
    return tuple(lerp(a, b, dark) for a, b in zip(c, sky["mid"]))


def _frond_path(ox: float, oy: float, ang: float, length: float, droop: float, width: float, n: int = 14) -> skia.Path:
    """一片棕榈叶：沿一条下垂的弧线，下缘做成锯齿状的羽片。"""
    ca, sa = math.cos(ang), math.sin(ang)
    p1 = (ox + ca * length * 0.55, oy + sa * length * 0.55 - length * 0.18)
    p2 = (ox + ca * length, oy + sa * length * 0.5 + droop)
    up, lo = [], []
    for i in range(n + 1):
        u = i / n
        a, b, c = (1 - u) ** 2, 2 * u * (1 - u), u * u
        x = a * ox + b * p1[0] + c * p2[0]
        y = a * oy + b * p1[1] + c * p2[1]
        tx = 2 * (1 - u) * (p1[0] - ox) + 2 * u * (p2[0] - p1[0])
        ty = 2 * (1 - u) * (p1[1] - oy) + 2 * u * (p2[1] - p1[1])
        norm = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / norm, tx / norm
        if ny < 0:
            nx, ny = -nx, -ny
        w = width * math.sin(math.pi * u**0.6)
        up.append((x - nx * w * 0.42, y - ny * w * 0.42))
        k = 1.0 if i % 2 == 0 else 0.45
        lo.append((x + nx * w * k, y + ny * w * k))
    path = skia.Path()
    path.moveTo(up[0][0], up[0][1])
    for q in up[1:]:
        path.lineTo(q[0], q[1])
    for q in reversed(lo):
        path.lineTo(q[0], q[1])
    path.close()
    return path


class Camera:
    def __init__(self, state: dict, width: int, height: int):
        self.w, self.h = width, height
        self.x, self.y, self.z = state["x"], state["y"], state["z"]
        self.yaw, self.pitch, self.roll = state["yaw"], state["pitch"], state["roll"]
        self.f = (height / 2) / math.tan(state["fov"] / 2)
        self.cy, self.sy = math.cos(self.yaw), math.sin(self.yaw)
        self.cp, self.sp = math.cos(self.pitch), math.sin(self.pitch)

    def project(self, x: float, y: float, z: float):
        dx, dy, dz = x - self.x, y - self.y, z - self.z
        rx = dx * self.cy - dz * self.sy
        rz = dx * self.sy + dz * self.cy
        ry = dy * self.cp - rz * self.sp
        rz2 = dy * self.sp + rz * self.cp
        if rz2 <= 0.08:
            return None
        s = self.f / rz2
        return self.w / 2 + rx * s, self.h / 2 - ry * s, s

    def project_dir(self, az: float, el: float):
        dx = math.sin(az) * math.cos(el)
        dy = math.sin(el)
        dz = math.cos(az) * math.cos(el)
        rx = dx * self.cy - dz * self.sy
        rz = dx * self.sy + dz * self.cy
        ry = dy * self.cp - rz * self.sp
        rz2 = dy * self.sp + rz * self.cp
        if rz2 <= 0.02:
            return None
        s = self.f / rz2
        return self.w / 2 + rx * s, self.h / 2 - ry * s

    @property
    def horizon_y(self) -> float:
        return self.h / 2 + self.f * math.tan(self.pitch)

    def elevation_at_row(self, y: float) -> float:
        return self.pitch + math.atan((self.h / 2 - y) / self.f)


def sky_color(elev_deg: float, sky: dict) -> tuple[float, float, float]:
    stops = [(-30.0, sky["haze"]), (0.0, sky["haze"]), (5.0, sky["low"]), (20.0, sky["mid"]), (46.0, sky["top"]), (95.0, sky["top"])]
    if elev_deg <= stops[0][0]:
        return stops[0][1]
    for (e0, c0), (e1, c1) in zip(stops, stops[1:]):
        if e0 <= elev_deg <= e1:
            k = (elev_deg - e0) / (e1 - e0)
            return (lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k))
    return stops[-1][1]


def _tint_filter(rgb: tuple[float, float, float]) -> skia.ColorFilter:
    return skia.ColorFilters.Matrix([
        rgb[0], 0, 0, 0, 0,
        0, rgb[1], 0, 0, 0,
        0, 0, rgb[2], 0, 0,
        0, 0, 0, 1, 0,
    ])


def _make_cloud(rng: np.random.Generator, w: int = 640, h: int = 320) -> skia.Image:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    field = np.zeros((h, w), np.float32)
    for _ in range(int(rng.integers(18, 28))):
        cx = rng.uniform(0.16, 0.84) * w
        t = rng.uniform(0.0, 1.0)
        cy = (0.80 - 0.46 * t) * h
        r = rng.uniform(0.055, 0.14) * w * (1.0 - 0.35 * t)
        field += np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r)))
    field = gaussian_filter(field, 4)
    body = np.clip((field - 0.42) / 0.30, 0, 1)
    body *= 1.0 - np.clip((yy - 0.80 * h) / (0.10 * h), 0, 1)
    alpha = np.clip(body, 0, 1)
    # 顶部受光更亮，底部带一点青灰
    light = np.clip(1.05 - (yy / h) * 0.20, 0, 1)
    rgba = np.zeros((h, w, 4), np.uint8)
    rgba[..., 0] = 255 * np.clip(light, 0, 1)
    rgba[..., 1] = 255 * np.clip(light + 0.01, 0, 1)
    rgba[..., 2] = 255 * np.clip(light + 0.04, 0, 1)
    rgba[..., 3] = 255 * alpha
    return skia.Image.fromarray(rgba, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType)


class Scene:
    def __init__(self, width: int, height: int):
        self.w, self.h = width, height
        self.unit = height / 1080
        self._tint_cache: dict = {}
        rng = np.random.default_rng(20261209)
        self.clouds = [_make_cloud(rng) for _ in range(7)]
        self.sun = self._make_sun(rng)
        self.cloud_field = []
        for _ in range(12):
            self.cloud_field.append(
                {
                    "x": rng.uniform(-2200, 2200),
                    "y": rng.uniform(260, 1500),
                    "z": rng.uniform(1200, 3400),
                    "sprite": int(rng.integers(0, 7)),
                    "scale": rng.uniform(0.9, 1.9),
                    "drift": rng.uniform(4.0, 12.0),
                    "alpha": rng.uniform(0.78, 1.0),
                }
            )
        for _ in range(12):
            self.cloud_field.append(
                {
                    "x": rng.uniform(-3600, 3600),
                    "y": rng.uniform(140, 420),
                    "z": rng.uniform(3400, 5200),
                    "sprite": int(rng.integers(0, 7)),
                    "scale": rng.uniform(0.9, 1.6),
                    "drift": rng.uniform(2.0, 6.0),
                    "alpha": rng.uniform(0.70, 0.95),
                }
            )
        self.stars = [
            (rng.uniform(-1.25, 1.25), rng.uniform(-0.12, 1.35), rng.uniform(0.6, 1.9), rng.uniform(0, 6.28))
            for _ in range(320)
        ]
        self.decals = [
            (rng.uniform(-420, 420), rng.uniform(6, 690), rng.uniform(0.25, 0.9), int(rng.integers(0, 3)))
            for _ in range(900)
        ]
        self.props = []
        for z in (330.0, 400.0, 480.0, 552.0):
            x = -320.0 + rng.uniform(0.0, 24.0)
            while x < 320.0:
                kind = ("house", "house", "house", "shop", "tower")[int(rng.integers(0, 5))]
                if kind == "tower":
                    w, h, d, roof = rng.uniform(15, 22), rng.uniform(34, 58), rng.uniform(14, 20), 0.0
                elif kind == "shop":
                    w, h, d, roof = rng.uniform(26, 40), rng.uniform(13, 19), rng.uniform(16, 24), 0.0
                else:
                    w, h, d, roof = rng.uniform(18, 32), rng.uniform(13, 22), rng.uniform(14, 22), rng.uniform(6, 11)
                self.props.append(
                    {
                        "kind": kind,
                        "x": x + w / 2,
                        "z": z + rng.uniform(-14, 14),
                        "w": w,
                        "h": h,
                        "d": d,
                        "roof": roof,
                        "gable": bool(rng.integers(0, 2)),
                        "wall": WALLS[int(rng.integers(0, len(WALLS)))],
                        "roofc": ROOFS[int(rng.integers(0, len(ROOFS)))],
                        "awn": AWNINGS[int(rng.integers(0, len(AWNINGS)))],
                        "cols": max(2, int(w / 8)),
                        "rows": max(1, int(h / 11)),
                        "seed": rng.uniform(0, 100),
                    }
                )
                x += w + rng.uniform(8, 34)
        self.props = [p for p in self.props if not (p["z"] > 500 and abs(p["x"] + 262) < 46)]
        self.props.append({"kind": "lighthouse", "x": -262.0, "z": 640.0, "w": 15.0, "h": 60.0})
        for _ in range(22):
            self.props.append(
                {
                    "kind": "tree",
                    "x": rng.uniform(-315, 315),
                    "z": rng.uniform(292, 520),
                    "h": rng.uniform(9, 17),
                    "seed": rng.uniform(0, 6.28),
                }
            )
        for _ in range(16):
            self.props.append(
                {
                    "kind": "palm",
                    "x": rng.uniform(-240, 240),
                    "z": rng.uniform(130, 340),
                    "h": rng.uniform(26, 52),
                    "lean": rng.uniform(-0.22, 0.22),
                    "phase": rng.uniform(0, 6.28),
                }
            )
        self.props.append({"kind": "fence", "z": FENCE_Z})
        self.props.sort(key=lambda p: -p["z"])
        self.motes = [
            (rng.uniform(-30, 30), rng.uniform(0.5, 22), rng.uniform(4, 70), rng.uniform(0, 6.28), rng.uniform(0.5, 1.6))
            for _ in range(150)
        ]
        self.hydrangea = []
        for side in (-1, 1):
            for _ in range(9):
                self.hydrangea.append(
                    {
                        "x": side * rng.uniform(4.0, 12.0),
                        "y": rng.uniform(0.1, 2.6),
                        "z": rng.uniform(7.0, 15.0),
                        "r": rng.uniform(0.30, 0.72),
                        "hue": int(rng.integers(0, 3)),
                    }
                )
        self.rain = [(rng.uniform(0, 1), rng.uniform(0, 1), rng.uniform(0.7, 1.4), rng.uniform(0.55, 1.0)) for _ in range(520)]

    # ---------------------------------------------------------------- 缓存
    def _tinted(self, key: str, src: skia.Image, tint: tuple[float, float, float]) -> skia.Image:
        q = tuple(int(round(clamp(c) * 12)) for c in tint)
        cache_key = (key, q)
        hit = self._tint_cache.get(cache_key)
        if hit is None:
            surf = skia.Surface.MakeRaster(
                skia.ImageInfo.Make(src.width(), src.height(), skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)
            )
            c = surf.getCanvas()
            c.clear(skia.ColorTRANSPARENT)
            paint = skia.Paint()
            paint.setColorFilter(_tint_filter(tuple(v / 12 for v in q)))
            c.drawImage(src, 0, 0, skia.SamplingOptions(), paint)
            hit = surf.makeImageSnapshot()
            self._tint_cache[cache_key] = hit
        return hit

    def _make_sun(self, rng: np.random.Generator) -> skia.Image:
        """太阳光晕 + 放射光芒 + 亮核，烘成一张白色精灵图，之后按颜色着色并旋转。"""
        radius = int(700 * self.unit)
        surf = skia.Surface.MakeRaster(
            skia.ImageInfo.Make(radius * 2, radius * 2, skia.kRGBA_8888_ColorType, skia.kPremul_AlphaType)
        )
        c = surf.getCanvas()
        c.clear(skia.ColorTRANSPARENT)
        centre = skia.Point(radius, radius)
        glow = skia.Paint(AntiAlias=True)
        glow.setBlendMode(skia.BlendMode.kPlus)
        glow.setShader(
            skia.GradientShader.MakeRadial(
                centre,
                600 * self.unit,
                [skia.Color(255, 255, 255, 235), skia.Color(255, 255, 255, 100), skia.Color(255, 255, 255, 0)],
                [0.0, 0.35, 1.0],
            )
        )
        c.drawCircle(radius, radius, 600 * self.unit, glow)

        rays = skia.Paint(AntiAlias=True)
        rays.setBlendMode(skia.BlendMode.kPlus)
        rays.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14 * self.unit))
        rays.setShader(
            skia.GradientShader.MakeRadial(
                centre,
                radius,
                [skia.Color(255, 255, 255, 76), skia.Color(255, 255, 255, 26), skia.Color(255, 255, 255, 0)],
                [0.0, 0.45, 1.0],
            )
        )
        for i in range(18):
            ang = i * math.pi / 9
            reach = radius * (0.72 + 0.28 * math.sin(i * 1.9))
            width = 0.030 + 0.016 * math.sin(i * 2.3)
            path = skia.Path()
            path.moveTo(radius, radius)
            path.lineTo(radius + math.cos(ang - width) * reach, radius + math.sin(ang - width) * reach)
            path.lineTo(radius + math.cos(ang + width) * reach, radius + math.sin(ang + width) * reach)
            path.close()
            c.drawPath(path, rays)

        core = skia.Paint(AntiAlias=True)
        core.setBlendMode(skia.BlendMode.kPlus)
        core.setColor(skia.Color(255, 255, 255, 255))
        core.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 26 * self.unit))
        c.drawCircle(radius, radius, 70 * self.unit, core)
        return surf.makeImageSnapshot()

    # ---------------------------------------------------------------- 天空
    def draw_sky(self, canvas: skia.Canvas, cam: Camera, sky: dict) -> None:
        """天空是只随行变化的竖直渐变，用 numpy 逐行算好再整幅贴上去。"""
        rows = np.arange(self.h, dtype=np.float32)
        elev = np.degrees(cam.pitch + np.arctan((self.h / 2 - rows) / cam.f))
        ramp = np.empty((self.h, 4), np.uint8)
        ramp[:, 3] = 255
        for i in range(self.h):
            r, g, b = sky_color(float(elev[i]), sky)
            ramp[i, 0] = int(r * 255)
            ramp[i, 1] = int(g * 255)
            ramp[i, 2] = int(b * 255)
        buf = np.broadcast_to(ramp[:, None, :], (self.h, self.w, 4))
        canvas.drawImage(
            skia.Image.fromarray(np.ascontiguousarray(buf), colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kOpaque_AlphaType),
            0,
            0,
        )

    def draw_stars(self, canvas: skia.Canvas, cam: Camera, sky: dict, t: float) -> None:
        amount = sky["stars"]
        if amount <= 0.01:
            return
        paint = skia.Paint(AntiAlias=True)
        for az, el, size, phase in self.stars:
            pos = cam.project_dir(az, el)
            if pos is None:
                continue
            twinkle = 0.55 + 0.45 * math.sin(t * 2.3 + phase)
            paint.setColor(skia.Color(255, 252, 240, int(255 * amount * twinkle * 0.95)))
            canvas.drawCircle(pos[0], pos[1], size * (self.h / 1080), paint)

    def draw_sun(self, canvas: skia.Canvas, cam: Camera, sky: dict, t: float, az: float, el: float) -> None:
        pos = cam.project_dir(az, el)
        if pos is None:
            return
        sx, sy = pos
        sprite = self._tinted("sun", self.sun, sky["sun"])
        paint = skia.Paint(AntiAlias=True)
        paint.setBlendMode(skia.BlendMode.kPlus)
        paint.setAlphaf(clamp(sky["sun_amt"], 0.0, 1.0))
        canvas.save()
        canvas.translate(sx, sy)
        canvas.rotate(math.degrees(t * 0.045))
        scale = 1.0 + 0.05 * math.sin(t * 0.7)
        canvas.scale(scale, scale)
        canvas.drawImage(sprite, -sprite.width() / 2, -sprite.height() / 2, skia.SamplingOptions(skia.FilterMode.kLinear), paint)
        canvas.restore()

    def draw_clouds(self, canvas: skia.Canvas, cam: Camera, sky: dict, t: float) -> None:
        unit = self.h / 1080
        overcast = clamp(sky["rain"] * 1.2)
        dark = clamp(sky["stars"])
        base = (lerp(1.0, 0.84, overcast), lerp(1.0, 0.89, overcast), lerp(1.0, 0.92, overcast))
        tint = tuple(lerp(base[i], min(1.0, sky["mid"][i] * 1.3 + 0.10), dark) for i in range(3))
        sprites = [self._tinted(f"cloud{i}", img, tint) for i, img in enumerate(self.clouds)]
        for c in self.cloud_field:
            pos = cam.project(c["x"] + c["drift"] * t, c["y"], c["z"])
            if pos is None:
                continue
            sx, sy, s = pos
            w = 640 * c["scale"] * s
            h = 320 * c["scale"] * s
            if sx + w < -200 or sx - w > self.w + 200 or sy + h < -200 or sy - h > self.h + 200:
                continue
            paint = skia.Paint(AntiAlias=True)
            paint.setAlphaf(c["alpha"] * (0.85 + 0.15 * overcast))
            canvas.drawImageRect(
                sprites[c["sprite"]],
                skia.Rect.MakeXYWH(sx - w / 2, sy - h / 2, w, h),
                skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kNone),
                paint,
            )
        # 地平线附近的白色雾带，让天空和海面柔和地接上
        hy = cam.horizon_y
        haze = skia.Paint()
        haze.setShader(
            skia.GradientShader.MakeLinear(
                [skia.Point(0, hy - 300 * unit), skia.Point(0, hy + 20 * unit)],
                [rgb_to_color(sky["haze"], 0.0), rgb_to_color(sky["haze"], 0.62)],
            )
        )
        canvas.drawRect(skia.Rect.MakeLTRB(-MARGIN, hy - 300 * unit, self.w + MARGIN, hy + 20 * unit), haze)

    def draw_rainbow(self, canvas: skia.Canvas, cam: Camera, amount: float) -> None:
        if amount <= 0.01:
            return
        unit = self.h / 1080
        cx = self.w / 2 - cam.f * math.tan(cam.yaw + 0.30)
        cy = cam.horizon_y + 0.16 * self.h
        base = 0.62 * self.w
        bands = [(0xFF5A5A, 0.00), (0xFF9A4A, 0.02), (0xFFD24A, 0.04), (0x66D96A, 0.06), (0x4AA8F0, 0.08), (0x8A6AE8, 0.10)]
        for color, off in bands:
            paint = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=base * 0.022)
            paint.setColor(skia.Color((color >> 16) & 255, (color >> 8) & 255, color & 255, int(120 * amount)))
            paint.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 10 * unit))
            canvas.drawCircle(cx, cy, base * (1.0 - off), paint)

    # ---------------------------------------------------------------- 地面
    def draw_sea_and_ground(self, canvas: skia.Canvas, cam: Camera, sky: dict) -> None:
        unit = self.h / 1080
        hy = cam.horizon_y
        far = cam.project(cam.x, 0.0, SEA_Z)
        far_y = far[1] if far else hy + 4 * unit
        if far_y < hy:
            far_y = hy

        dark = clamp(sky["stars"]) * 0.78
        sea_top = tuple(lerp(a, b, dark) for a, b in zip((0.10, 0.42, 0.70), sky["mid"]))
        sea_bottom = tuple(lerp(a, b, dark) for a, b in zip((0.24, 0.66, 0.86), sky["low"]))
        sea = skia.Paint()
        sea.setShader(skia.GradientShader.MakeLinear([skia.Point(0, hy), skia.Point(0, far_y)], [rgb_to_color(sea_top), rgb_to_color(sea_bottom)]))
        canvas.drawRect(skia.Rect.MakeLTRB(-MARGIN, hy, self.w + MARGIN, far_y + 1), sea)

        ground_far = tuple(lerp(a, b, dark) for a, b in zip((0.86, 0.93, 0.96), sky["low"]))
        ground_near = tuple(lerp(a, b, dark) for a, b in zip((0.97, 0.96, 0.93), sky["low"]))
        ground = skia.Paint()
        ground.setShader(
            skia.GradientShader.MakeLinear(
                [skia.Point(0, far_y), skia.Point(0, far_y + 520 * unit)],
                [rgb_to_color(ground_far), rgb_to_color(ground_near)],
            )
        )
        canvas.drawRect(skia.Rect.MakeLTRB(-MARGIN, far_y, self.w + MARGIN, self.h + MARGIN), ground)

        # 中央小路
        near_l = cam.project(cam.x - 4.5, 0.0, cam.z + 1.5)
        near_r = cam.project(cam.x + 4.5, 0.0, cam.z + 1.5)
        far_l = cam.project(cam.x - 4.5, 0.0, FENCE_Z)
        far_r = cam.project(cam.x + 4.5, 0.0, FENCE_Z)
        if near_l and near_r and far_l and far_r:
            road = skia.Path()
            road.moveTo(near_l[0], near_l[1])
            road.lineTo(near_r[0], near_r[1])
            road.lineTo(far_r[0], far_r[1])
            road.lineTo(far_l[0], far_l[1])
            road.close()
            canvas.drawPath(road, skia.Paint(AntiAlias=True, Color=skia.Color(255, 255, 255, 150)))

        decal_colors = [(0.72, 0.80, 0.92), (0.93, 0.74, 0.78), (0.98, 0.90, 0.70)]
        paint = skia.Paint(AntiAlias=True)
        for x, z, size, kind in self.decals:
            pos = cam.project(x, 0.0, z)
            if pos is None:
                continue
            sx, sy, s = pos
            if sx < -80 or sx > self.w + 80 or sy < far_y or sy > self.h + 40:
                continue
            r = size * s * 1.6
            if r < 0.4:
                continue
            c = decal_colors[kind]
            paint.setColor(rgb_to_color(tuple(lerp(a, b, dark) for a, b in zip(c, sky["low"])), 0.55))
            canvas.drawOval(skia.Rect.MakeXYWH(sx - r, sy - r * 0.45, r * 2, r * 0.9), paint)

    # ---------------------------------------------------------------- 小镇与树
    def draw_props(self, canvas: skia.Canvas, cam: Camera, sky: dict, t: float) -> None:
        dark = clamp(sky["stars"]) * 0.72
        night = clamp(sky["stars"])
        for p in self.props:
            kind = p["kind"]
            if kind == "fence":
                self._draw_fence(canvas, cam)
            elif kind == "palm":
                self._draw_palm(canvas, cam, p, sky, dark, t)
            elif kind == "tree":
                self._draw_tree(canvas, cam, p, sky, dark)
            elif kind == "lighthouse":
                self._draw_lighthouse(canvas, cam, p, sky, dark, night)
            else:
                self._draw_building(canvas, cam, p, sky, dark, night)

    def _draw_fence(self, canvas: skia.Canvas, cam: Camera) -> None:
        unit = self.h / 1080
        fence = skia.Paint(AntiAlias=True, Color=skia.Color(96, 98, 168, 235))
        rail = skia.Paint(AntiAlias=True, Color=skia.Color(96, 98, 168, 235), Style=skia.Paint.kStroke_Style, StrokeWidth=max(1.0, 2.2 * unit))
        x = -300.0
        while x <= 300.0:
            pos = cam.project(x, 0.0, FENCE_Z)
            if pos:
                sx, sy, s = pos
                pw = 1.6 * s
                ph = 5.0 * s
                canvas.drawRect(skia.Rect.MakeLTRB(sx - pw / 2, sy - ph, sx + pw / 2, sy), fence)
            x += 10.0
        for y in (1.6, 3.8):
            a = cam.project(-300.0, y, FENCE_Z)
            b = cam.project(300.0, y, FENCE_Z)
            if a and b:
                rail.setStrokeWidth(max(1.0, 0.5 * a[2]))
                canvas.drawLine(a[0], a[1], b[0], b[1], rail)

    def _draw_building(self, canvas: skia.Canvas, cam: Camera, b: dict, sky: dict, dark: float, night: float) -> None:
        P = cam.project
        xl, xr = b["x"] - b["w"] / 2, b["x"] + b["w"] / 2
        z0, z1 = b["z"], b["z"] + b["d"]
        h, r = b["h"], b["roof"]
        f0, f1 = P(xl, 0.0, z0), P(xr, 0.0, z0)
        f3, f2 = P(xl, h, z0), P(xr, h, z0)
        if not (f0 and f1 and f2 and f3):
            return
        if f1[0] < -140 or f0[0] > self.w + 140:
            return
        s = f0[2]
        wall_c = _mix(b["wall"], sky, dark)
        side_c = _mix(_tone(b["wall"], 0.80), sky, dark)
        roof_c = _mix(b["roofc"], sky, dark)
        roof_s = _mix(_tone(b["roofc"], 0.80), sky, dark)
        wall = skia.Paint(AntiAlias=True, Color=rgb_to_color(wall_c))
        side = skia.Paint(AntiAlias=True, Color=rgb_to_color(side_c))
        roof = skia.Paint(AntiAlias=True, Color=rgb_to_color(roof_c))
        roof_side = skia.Paint(AntiAlias=True, Color=rgb_to_color(roof_s))

        # 落地处的一圈柔和阴影
        shadow = skia.Paint(AntiAlias=True, Color=rgb_to_color((0.16, 0.26, 0.46), 0.20))
        shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, clamp(0.05 * b["w"] * s, 1.0, 16.0)))
        sw = b["w"] * s
        canvas.drawOval(skia.Rect.MakeXYWH((f0[0] + f1[0]) / 2 - sw * 0.66, f0[1] - sw * 0.05, sw * 1.32, sw * 0.16), shadow)

        side_dir = -1 if cam.x < xl else (1 if cam.x > xr else 0)
        xs = xl if side_dir < 0 else xr
        s0, s1 = P(xs, 0.0, z0), P(xs, 0.0, z1)
        s3, s2 = P(xs, h, z0), P(xs, h, z1)
        has_side = bool(side_dir and s0 and s1 and s2 and s3)
        if has_side:
            canvas.drawPath(_poly([s0, s1, s2, s3]), side)

        def pt(u: float, v: float) -> tuple[float, float]:
            bx, by = lerp(f0[0], f1[0], u), lerp(f0[1], f1[1], u)
            tx, ty = lerp(f3[0], f2[0], u), lerp(f3[1], f2[1], u)
            return lerp(bx, tx, v), lerp(by, ty, v)

        t_roof = max(1.6, 0.16 * r * s) if r else 0.0
        if b["kind"] == "house" and b["gable"]:
            ap, apb = P(b["x"], h + r, z0), P(b["x"], h + r, z1)
            if ap:
                canvas.drawPath(_poly([f0, f1, f2, ap, f3]), wall)
                if has_side and apb:
                    canvas.drawPath(_poly([s3, ap, apb, s2]), roof_side)
                ov = 0.10 * b["w"]
                o0, o1 = P(xl - ov, h, z0), P(xr + ov, h, z0)
                if o0 and o1:
                    edge = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=t_roof, Color=rgb_to_color(roof_c))
                    edge.setStrokeJoin(skia.Paint.kMiter_Join)
                    edge.setStrokeCap(skia.Paint.kRound_Cap)
                    path = skia.Path()
                    path.moveTo(o0[0], o0[1])
                    path.lineTo(ap[0], ap[1])
                    path.lineTo(o1[0], o1[1])
                    canvas.drawPath(path, edge)
        elif b["kind"] == "house":
            canvas.drawPath(_poly([f0, f1, f2, f3]), wall)
            if has_side:
                g = P(xs, h + r, (z0 + z1) / 2)
                if g:
                    canvas.drawPath(_poly([s3, g, s2]), side)
                    edge = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=t_roof * 0.8, Color=rgb_to_color(roof_s))
                    edge.setStrokeJoin(skia.Paint.kMiter_Join)
                    path = skia.Path()
                    path.moveTo(s3[0], s3[1])
                    path.lineTo(g[0], g[1])
                    path.lineTo(s2[0], s2[1])
                    canvas.drawPath(path, edge)
            ov = 0.08 * b["w"]
            zm = (z0 + z1) / 2
            e0, e1 = P(xl - ov, h, z0), P(xr + ov, h, z0)
            r0, r1 = P(xl - ov, h + r, zm), P(xr + ov, h + r, zm)
            if e0 and e1 and r0 and r1:
                canvas.drawPath(_poly([e0, e1, r1, r0]), roof)
        else:
            canvas.drawPath(_poly([f0, f1, f2, f3]), wall)
            # 女儿墙
            canvas.drawPath(_poly([pt(-0.04, 0.90), pt(1.04, 0.90), pt(1.04, 1.0), pt(-0.04, 1.0)]), roof)
            if has_side:
                a = (lerp(s0[0], s3[0], 0.90), lerp(s0[1], s3[1], 0.90))
                c = (lerp(s1[0], s2[0], 0.90), lerp(s1[1], s2[1], 0.90))
                canvas.drawPath(_poly([a, c, s2, s3]), roof_side)
            if b["kind"] == "tower":
                b0, b1 = P(b["x"] - b["w"] * 0.18, h, z0), P(b["x"] + b["w"] * 0.14, h, z0)
                t0, t1 = P(b["x"] - b["w"] * 0.18, h + 4.5, z0), P(b["x"] + b["w"] * 0.14, h + 4.5, z0)
                if b0 and b1 and t0 and t1:
                    canvas.drawPath(_poly([b0, b1, t1, t0]), side)
            else:
                # 店铺的条纹雨棚
                awn = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix(b["awn"], sky, dark)))
                canvas.drawPath(_poly([pt(-0.05, 0.28), pt(1.05, 0.28), pt(1.05, 0.44), pt(-0.05, 0.44)]), awn)
                stripe = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((1.0, 0.99, 0.97), sky, dark)))
                for k in range(0, 8, 2):
                    u0, u1 = -0.05 + 1.10 * k / 8, -0.05 + 1.10 * (k + 1) / 8
                    canvas.drawPath(_poly([pt(u0, 0.28), pt(u1, 0.28), pt(u1, 0.44), pt(u0, 0.44)]), stripe)

        # 门窗
        cols, rows = b["cols"], b["rows"]
        cell_w, cell_h = b["w"] / cols, h / rows
        ww = min(cell_w * 0.52, cell_h * 0.44)
        wh = min(cell_h * 0.52, ww * 1.5)
        du, dv = (ww / 2) / b["w"], (wh / 2) / h
        frame = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((1.0, 1.0, 1.0), sky, dark)))
        pane = skia.Paint(AntiAlias=True)
        door_col = cols // 2
        for ri in range(rows):
            for ci in range(cols):
                if b["kind"] == "house" and ri == 0 and ci == door_col:
                    continue
                u, v = (ci + 0.5) / cols, (ri + 0.5) / rows
                canvas.drawPath(_poly([pt(u - du, v - dv), pt(u + du, v - dv), pt(u + du, v + dv), pt(u - du, v + dv)]), frame)
                iu, iv = du * 0.74, dv * 0.76
                if night > 0.05 and hash01(b["seed"], ri * 7.1 + ci * 3.3) < 0.62:
                    pane.setColor(rgb_to_color(_mix(LAMP, sky, dark * 0.25)))
                else:
                    pane.setColor(rgb_to_color(_mix(GLASS, sky, dark)))
                canvas.drawPath(_poly([pt(u - iu, v - iv), pt(u + iu, v - iv), pt(u + iu, v + iv), pt(u - iu, v + iv)]), pane)
        if b["kind"] == "house":
            u = (door_col + 0.5) / cols
            door = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix(_tone(b["roofc"], 0.72), sky, dark)))
            canvas.drawPath(_poly([pt(u - du * 1.1, 0.0), pt(u + du * 1.1, 0.0), pt(u + du * 1.1, dv * 2.6), pt(u - du * 1.1, dv * 2.6)]), door)

    def _draw_lighthouse(self, canvas: skia.Canvas, cam: Camera, p: dict, sky: dict, dark: float, night: float) -> None:
        P = cam.project
        x, z, w, H = p["x"], p["z"], p["w"], p["h"]
        a0, a1 = P(x - w / 2, 0.0, z), P(x + w / 2, 0.0, z)
        b0, b1 = P(x - w * 0.30, H, z), P(x + w * 0.30, H, z)
        if not (a0 and a1 and b0 and b1) or a1[0] < -80 or a0[0] > self.w + 80:
            return
        white = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.99, 0.99, 0.98), sky, dark)))
        red = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.90, 0.36, 0.32), sky, dark)))
        canvas.drawPath(_poly([a0, a1, b1, b0]), white)
        for v0, v1 in ((0.26, 0.40), (0.62, 0.76)):
            canvas.drawPath(
                _poly(
                    [
                        (lerp(a0[0], b0[0], v0), lerp(a0[1], b0[1], v0)),
                        (lerp(a1[0], b1[0], v0), lerp(a1[1], b1[1], v0)),
                        (lerp(a1[0], b1[0], v1), lerp(a1[1], b1[1], v1)),
                        (lerp(a0[0], b0[0], v1), lerp(a0[1], b0[1], v1)),
                    ]
                ),
                red,
            )
        g = [P(x - w * 0.42, H, z), P(x + w * 0.42, H, z), P(x + w * 0.42, H + 1.8, z), P(x - w * 0.42, H + 1.8, z)]
        if all(g):
            canvas.drawPath(_poly(g), skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.22, 0.32, 0.48), sky, dark))))
        lamp = [P(x - w * 0.20, H + 1.8, z), P(x + w * 0.20, H + 1.8, z), P(x + w * 0.20, H + 6.5, z), P(x - w * 0.20, H + 6.5, z)]
        if all(lamp):
            lit = night > 0.08
            glass = _mix(LAMP if lit else (0.62, 0.82, 0.92), sky, dark * (0.25 if lit else 1.0))
            canvas.drawPath(_poly(lamp), skia.Paint(AntiAlias=True, Color=rgb_to_color(glass)))
        cap = [P(x - w * 0.30, H + 6.5, z), P(x + w * 0.30, H + 6.5, z), P(x, H + 10.5, z)]
        if all(cap):
            canvas.drawPath(_poly(cap), red)

    def _draw_tree(self, canvas: skia.Canvas, cam: Camera, p: dict, sky: dict, dark: float) -> None:
        base = cam.project(p["x"], 0.0, p["z"])
        if base is None:
            return
        bx, by, s = base
        h = p["h"] * s
        if h < 4 or bx < -140 or bx > self.w + 140:
            return
        trunk = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.42, 0.33, 0.32), sky, dark)))
        tw = max(1.2, h * 0.09)
        canvas.drawRect(skia.Rect.MakeLTRB(bx - tw / 2, by - h * 0.50, bx + tw / 2, by), trunk)
        deep = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.15, 0.42, 0.36), sky, dark)))
        mid = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.27, 0.58, 0.43), sky, dark)))
        hi = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.55, 0.78, 0.50), sky, dark)))
        cy = by - h * 0.66
        r = h * 0.32
        canvas.drawCircle(bx, cy, r, deep)
        for k in range(5):
            ang = p["seed"] + k * 1.257
            canvas.drawCircle(bx + math.cos(ang) * r * 0.72, cy + math.sin(ang) * r * 0.50, r * 0.66, mid if k % 2 else deep)
        canvas.drawCircle(bx - r * 0.28, cy - r * 0.30, r * 0.34, hi)

    def _draw_palm(self, canvas: skia.Canvas, cam: Camera, p: dict, sky: dict, dark: float, t: float) -> None:
        base = cam.project(p["x"], 0.0, p["z"])
        if base is None:
            return
        bx, by, s = base
        if bx < -520 or bx > self.w + 520:
            return
        h = p["h"] * s
        if h < 8:
            return
        sway = math.sin(t * 0.6 + p["phase"]) * 0.035
        lean = p["lean"] + sway * 0.5
        tx, ty = bx + lean * h, by - h
        wb, wt = max(2.2, 0.058 * h), max(1.5, 0.026 * h)
        cx, cy = bx + lean * h * 0.18, by - h * 0.55
        trunk = skia.Path()
        trunk.moveTo(bx - wb / 2, by)
        trunk.quadTo(cx - wb * 0.42, cy, tx - wt / 2, ty)
        trunk.lineTo(tx + wt / 2, ty)
        trunk.quadTo(cx + wb * 0.42, cy, bx + wb / 2, by)
        trunk.close()
        canvas.drawPath(trunk, skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.40, 0.32, 0.31), sky, dark))))

        deep = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.12, 0.38, 0.33), sky, dark)))
        lit = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.26, 0.58, 0.42), sky, dark)))
        n = 11
        fronds = []
        for i in range(n):
            ang = math.radians(-205.0 + 230.0 * (i + 0.5) / n) + sway * (0.6 + 0.08 * i)
            length = h * (0.30 + 0.07 * math.sin(i * 2.1 + p["phase"]))
            droop = length * (0.28 + 0.34 * abs(math.cos(ang)))
            fronds.append((ang, length, droop))
        for ang, length, droop in fronds:
            canvas.drawPath(_frond_path(tx, ty, ang, length, droop, 0.17 * length), deep)
        for i, (ang, length, droop) in enumerate(fronds):
            if i % 2 == 0:
                canvas.drawPath(_frond_path(tx, ty + 0.02 * h, ang * 0.96, length * 0.92, droop, 0.13 * length), lit)
        coco = skia.Paint(AntiAlias=True, Color=rgb_to_color(_mix((0.34, 0.26, 0.24), sky, dark)))
        cr = max(1.5, 0.022 * h)
        for k in (-1, 0, 1):
            canvas.drawCircle(tx + k * cr * 1.5, ty + cr * 1.2, cr, coco)

    # ---------------------------------------------------------------- 前景
    def draw_gate(self, canvas: skia.Canvas, cam: Camera, sky: dict) -> None:
        if cam.z > GATE_Z - 1.5:
            return
        unit = self.h / 1080
        paint = skia.Paint(AntiAlias=True)
        blur = clamp(9.0 * unit * (1.0 + 3.0 * smoothstep(4.0, GATE_Z - 1.5, GATE_Z - cam.z)), 1.0, 26.0)
        paint.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        navy = (0.12, 0.22, 0.40)
        edge = (0.26, 0.42, 0.66)
        for side in (-1, 1):
            x0 = side * 11.6
            x1 = side * 9.0
            a = cam.project(min(x0, x1), 0.0, GATE_Z)
            b = cam.project(max(x0, x1), 24.0, GATE_Z)
            if not a or not b:
                continue
            paint.setColor(rgb_to_color(navy, 0.82))
            canvas.drawRect(skia.Rect.MakeLTRB(a[0], b[1], b[0], a[1]), paint)
            inner = cam.project(side * 9.0, 0.0, GATE_Z)
            inner_top = cam.project(side * 9.0, 24.0, GATE_Z)
            if inner and inner_top:
                paint.setColor(rgb_to_color(edge, 0.70))
                canvas.drawRect(skia.Rect.MakeLTRB(inner[0] - 0.5 * unit, inner_top[1], inner[0] + 0.5 * unit, inner[1]), paint)
        # 顶部横梁
        a = cam.project(-13.5, 21.0, GATE_Z)
        b = cam.project(13.5, 25.0, GATE_Z)
        if a and b:
            paint.setColor(rgb_to_color(navy, 0.82))
            canvas.drawRect(skia.Rect.MakeLTRB(a[0], b[1], b[0], a[1]), paint)

    def draw_hydrangea(self, canvas: skia.Canvas, cam: Camera, amount: float, t: float) -> None:
        if amount <= 0.01:
            return
        palette = [(0.30, 0.46, 0.92), (0.52, 0.38, 0.88), (0.78, 0.46, 0.84)]
        for h in self.hydrangea:
            pos = cam.project(h["x"], h["y"] + 0.05 * math.sin(t * 0.8 + h["x"]), h["z"])
            if pos is None:
                continue
            sx, sy, s = pos
            if sx < -300 or sx > self.w + 300:
                continue
            r = h["r"] * s
            paint = skia.Paint(AntiAlias=True)
            paint.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, clamp(0.20 * r, 1.5, 22.0)))
            paint.setColor(rgb_to_color((0.14, 0.32, 0.28), 0.70 * amount))
            canvas.drawOval(skia.Rect.MakeXYWH(sx - r * 0.2, sy + r * 0.3, r * 2.2, r * 1.2), paint)
            paint.setColor(rgb_to_color(palette[h["hue"]], 0.95 * amount))
            for k in range(7):
                ang = k * 0.897 + h["x"]
                rr = r * (0.0 if k == 0 else 0.62)
                canvas.drawCircle(sx + math.cos(ang) * rr, sy + math.sin(ang) * rr * 0.8, r * 0.52, paint)
            paint.setColor(rgb_to_color((0.94, 0.96, 1.0), 0.40 * amount))
            for k in range(1, 7, 2):
                ang = k * 0.897 + h["x"]
                canvas.drawCircle(sx + math.cos(ang) * r * 0.62, sy + math.sin(ang) * r * 0.5, r * 0.20, paint)

    def draw_motes(self, canvas: skia.Canvas, cam: Camera, amount: float, t: float, warm: float) -> None:
        if amount <= 0.01:
            return
        unit = self.h / 1080
        paint = skia.Paint(AntiAlias=True)
        paint.setBlendMode(skia.BlendMode.kPlus)
        for x, y, z, phase, size in self.motes:
            px = x + math.sin(t * 0.4 + phase) * 1.2
            py = y + (t * 0.35 + phase * 3.0) % 22.0
            pos = cam.project(px, py, z)
            if pos is None:
                continue
            sx, sy, s = pos
            if sx < -40 or sx > self.w + 40 or sy < -40 or sy > self.h + 40:
                continue
            r = clamp(size * s * 0.10, 1.0, 22.0)
            flick = 0.55 + 0.45 * math.sin(t * 1.7 + phase * 5)
            color = (1.0, lerp(0.98, 0.90, warm), lerp(0.90, 0.72, warm))
            paint.setShader(
                skia.GradientShader.MakeRadial(
                    skia.Point(sx, sy),
                    r * 2.4,
                    [rgb_to_color(color, 0.75 * amount * flick), rgb_to_color(color, 0.0)],
                )
            )
            canvas.drawCircle(sx, sy, r * 2.4, paint)

    def draw_rain(self, canvas: skia.Canvas, amount: float, t: float) -> None:
        if amount <= 0.01:
            return
        unit = self.h / 1080
        paint = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap)
        span = self.h + 400 * unit
        for x0, y0, speed, length in self.rain:
            y = (y0 * span + t * speed * 1500 * unit) % span - 200 * unit
            x = x0 * (self.w + 300 * unit) - 150 * unit - (y * 0.10)
            paint.setStrokeWidth(1.6 * unit)
            paint.setColor(skia.Color(235, 245, 255, int(120 * amount * (0.5 + 0.5 * length))))
            canvas.drawLine(x, y, x - 9 * unit * length, y + 58 * unit * length, paint)

    def draw_streaks(self, canvas: skia.Canvas, amount: float, t: float, mode: str) -> None:
        """高空航迹云 / 流星。"""
        if amount <= 0.01:
            return
        unit = self.h / 1080
        paint = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap)
        if mode == "contrail":
            for i in range(3):
                x0 = self.w * (0.10 + 0.16 * i) + math.sin(t * 0.05 + i) * 40 * unit
                y0 = self.h * (0.10 + 0.07 * i)
                length = self.w * (0.62 - 0.08 * i)
                paint.setStrokeWidth((5.0 - i) * unit)
                paint.setShader(
                    skia.GradientShader.MakeLinear(
                        [skia.Point(x0, y0), skia.Point(x0 + length, y0 + length * 0.16)],
                        [skia.Color(255, 255, 255, 0), skia.Color(255, 255, 255, int(190 * amount))],
                    )
                )
                paint.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 5 * unit))
                canvas.drawLine(x0, y0, x0 + length, y0 + length * 0.16, paint)
        else:
            paint.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 2.2 * unit))
            for i in range(34):
                seed = i * 3.17
                period = 1.6 + 1.2 * hash01(seed, 1.0)
                phase = (t / period + hash01(seed, 2.0)) % 1.0
                x = self.w * (0.05 + 0.95 * hash01(seed, 3.0)) - phase * self.w * 0.34
                y = self.h * (0.02 + 0.55 * hash01(seed, 4.0)) + phase * self.h * 0.34
                tail = (140 + 180 * hash01(seed, 5.0)) * unit
                paint.setStrokeWidth((2.4 + 2.0 * hash01(seed, 6.0)) * unit)
                paint.setShader(
                    skia.GradientShader.MakeLinear(
                        [skia.Point(x, y), skia.Point(x + tail, y - tail * 0.62)],
                        [skia.Color(255, 255, 255, int(240 * amount * (1 - phase))), skia.Color(255, 255, 255, 0)],
                    )
                )
                canvas.drawLine(x, y, x + tail, y - tail * 0.62, paint)
