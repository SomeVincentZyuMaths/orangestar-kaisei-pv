"""后期：暗角（skia 缓存图）+ 柔光 / 闪白 / 淡入淡出（numpy）。

skia 的渐变与放大绘制在 CPU 上很慢（~50ns/像素），所以只有暗角用一张
预渲染好的图直接贴，其余都在 numpy 里对整帧数组做加法。
"""

import numpy as np
import skia
from scipy.ndimage import gaussian_filter

from .util import rgb_to_color, smoothstep


class Post:
    def __init__(self, width: int, height: int):
        self.w, self.h = width, height
        self.unit = height / 1080
        self.vignette_img = self._build_vignette()

    def _build_vignette(self) -> skia.Image:
        surf = skia.Surface(self.w, self.h)
        c = surf.getCanvas()
        c.clear(skia.ColorTRANSPARENT)
        radius = 0.80 * max(self.w, self.h)
        paint = skia.Paint()
        paint.setShader(
            skia.GradientShader.MakeRadial(
                skia.Point(self.w / 2, self.h * 0.46),
                radius,
                [rgb_to_color((0.05, 0.10, 0.20), 0.0), rgb_to_color((0.05, 0.10, 0.20), 0.0), rgb_to_color((0.05, 0.10, 0.20), 0.60)],
                [0.0, 0.56, 1.0],
            )
        )
        c.drawRect(skia.Rect.MakeWH(self.w, self.h), paint)
        band = skia.Paint()
        band.setShader(
            skia.GradientShader.MakeLinear(
                [skia.Point(0, self.h * 0.62), skia.Point(0, self.h)],
                [rgb_to_color((0.04, 0.09, 0.18), 0.0), rgb_to_color((0.04, 0.09, 0.18), 0.38)],
            )
        )
        c.drawRect(skia.Rect.MakeLTRB(0, self.h * 0.62, self.w, self.h), band)
        return surf.makeImageSnapshot()

    def draw_vignette(self, canvas: skia.Canvas) -> None:
        canvas.drawImage(self.vignette_img, 0, 0)

    def bloom(self, arr: np.ndarray, amount: float) -> np.ndarray:
        """柔光：把画面缩小模糊后按 screen 方式叠回去（等价于 skia 的 kScreen）。"""
        if amount <= 0.01:
            return arr
        small = arr[::4, ::4, :3].astype(np.float32)
        sigma = 5.0 * self.unit + 2.0
        small = gaussian_filter(small, sigma=(sigma, sigma, 0))
        small = np.clip(small * amount, 0, 255).astype(np.uint16)
        up = np.repeat(np.repeat(small, 4, axis=0), 4, axis=1)[: self.h, : self.w]
        out = arr.astype(np.uint16)
        rgb = out[..., :3]
        base = rgb.copy()
        rgb += up
        rgb -= (base * up) // 255
        np.minimum(rgb, 255, out=rgb)
        return out.astype(np.uint8)

    def flash(self, arr: np.ndarray, amount: float) -> np.ndarray:
        if amount <= 0.01:
            return arr
        out = arr.astype(np.float32)
        out[..., :3] += (255.0 - out[..., :3]) * min(1.0, amount)
        return out.astype(np.uint8)

    def fade(self, arr: np.ndarray, t: float, duration: float) -> np.ndarray:
        if t < 2.2:
            k = 1.0 - smoothstep(0.0, 2.2, t)
            out = arr.astype(np.float32)
            out[..., :3] *= 1.0 - k
            out[..., :3] += np.array([8.0, 12.0, 22.0], np.float32) * k
            return out.astype(np.uint8)
        if t > duration - 4.5:
            k = smoothstep(duration - 4.5, duration - 0.2, t)
            out = arr.astype(np.float32)
            out[..., :3] += (255.0 - out[..., :3]) * k
            return out.astype(np.uint8)
        return arr
