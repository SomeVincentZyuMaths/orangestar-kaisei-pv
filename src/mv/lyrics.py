"""逐字歌词：日文原文按字扫色 + 罗马音 + 中文译文。"""

import math
from pathlib import Path

import skia

from .util import clamp, ease_out_cubic, rgb_to_color, smoothstep

HERE = Path(__file__).resolve().parent.parent
FONT_DIR = HERE / "assets" / "fonts"

NAVY = (0.06, 0.11, 0.22)
ACCENT = (1.00, 0.72, 0.42)
SUNG = (1.00, 0.86, 0.56)


def _load_typeface(path: Path, index: int = 0) -> skia.Typeface:
    face = skia.Typeface.MakeFromFile(str(path), index)
    if face is None:
        raise RuntimeError(f"font not found: {path}")
    return face


class Lyrics:
    def __init__(self, lines: list[dict], width: int, height: int):
        self.lines = lines
        self.w, self.h = width, height
        self.unit = height / 1080
        mincho = _load_typeface(FONT_DIR / "ShipporiMincho-Bold.ttf")
        mincho_r = _load_typeface(FONT_DIR / "ShipporiMincho-Regular.ttf")
        zh_face = _load_typeface(Path("C:/Windows/Fonts/LXGWWenKaiMono-Medium.ttf"))
        self.title_face = mincho
        self.sub_face = mincho_r

        self.ja_font = skia.Font(mincho, 66 * self.unit)
        self.ja_font.setSubpixel(True)
        self.ja_font.setEdging(skia.Font.Edging.kAntiAlias)
        self.ro_font = skia.Font(mincho_r, 29 * self.unit)
        self.ro_font.setSubpixel(True)
        self.ro_font.setEdging(skia.Font.Edging.kAntiAlias)
        self.zh_font = skia.Font(zh_face, 37 * self.unit)
        self.zh_font.setSubpixel(True)
        self.zh_font.setEdging(skia.Font.Edging.kAntiAlias)

        self.ja_track = 4.0 * self.unit
        self.ro_track = 3.2 * self.unit
        self.pad = 40 * self.unit
        self.base_top = 96 * self.unit
        self.base_bottom = 44 * self.unit
        self._layout = [self._layout_line(line) for line in lines]
        self._windows = self._line_windows()

    def _line_windows(self) -> list[tuple[float, float]]:
        """每行只在自己那段出现，前后两行不会同时叠在画面上。"""
        windows = []
        free = -99.0
        for i, line in enumerate(self.lines):
            t_in = max(line["t0"] - 0.60, free)
            nxt = self.lines[i + 1]["t0"] if i + 1 < len(self.lines) else line["t1"] + 3.0
            t_out = max(line["t1"], min(line["t1"] + 0.55, nxt - 0.30))
            windows.append((t_in, t_out))
            free = t_out + 0.16
        return windows

    # ------------------------------------------------------------ 排版
    def _layout_line(self, line: dict) -> dict:
        chars = line["chars"]
        xs, x = [], 0.0
        for c in chars:
            w = self.ja_font.measureText(c["c"])
            xs.append((x, w))
            x += w + self.ja_track
        ja_width = x - self.ja_track if chars else 0.0

        tokens = [tok for tok in line["romaji"].split() if tok]
        n = len(chars)
        tok_spans = []
        if tokens and n:
            for i, tok in enumerate(tokens):
                a = min(n - 1, (i * n) // len(tokens))
                b = min(n - 1, ((i + 1) * n) // len(tokens))
                t0 = chars[a]["t0"]
                t1 = chars[b]["t1"]
                if t1 <= t0:
                    t1 = t0 + 0.05
                tok_spans.append({"tok": tok, "t0": t0, "t1": t1})
        tok_x, x = [], 0.0
        for span in tok_spans:
            w = self.ro_font.measureText(span["tok"])
            tok_x.append((x, w))
            x += w + self.ro_track * 2.2
        ro_width = x - self.ro_track * 2.2 if tok_spans else 0.0

        zh = line["zh"].strip()
        zh_width = self.zh_font.measureText(zh) if zh else 0.0
        return {
            "chars": chars,
            "xs": xs,
            "ja_width": ja_width,
            "tokens": tok_spans,
            "tok_x": tok_x,
            "ro_width": ro_width,
            "zh": zh,
            "zh_width": zh_width,
        }

    # ------------------------------------------------------------ 绘制
    def draw(self, canvas: skia.Canvas, t: float) -> None:
        for i, (t_in, t_out) in enumerate(self._windows):
            if t < t_in or t > t_out + 0.16:
                continue
            a_in = ease_out_cubic(smoothstep(t_in, t_in + 0.32, t))
            a_out = 1.0 - smoothstep(t_out, t_out + 0.16, t)
            alpha = a_in * a_out
            if alpha <= 0.004:
                continue
            rise = (1.0 - a_in) * 26 * self.unit - (1.0 - a_out) * 14 * self.unit
            self._draw_line(canvas, self._layout[i], t, alpha, rise)

    def _draw_line(self, canvas: skia.Canvas, lay: dict, t: float, alpha: float, rise: float) -> None:
        cx = self.w / 2
        base_y = self.h * 0.790 + rise
        ja_x0 = cx - lay["ja_width"] / 2

        chars, xs = lay["chars"], lay["xs"]
        if not chars:
            return

        # 歌词背后的柔和暗底，保证在白色沙地上也能读清
        plate_w = max(lay["ja_width"], lay["ro_width"], lay["zh_width"]) + 220 * self.unit
        plate = skia.Paint(AntiAlias=True)
        plate.setColor(rgb_to_color(NAVY, 0.28 * alpha))
        plate.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 40 * self.unit))
        canvas.drawRoundRect(
            skia.Rect.MakeXYWH(cx - plate_w / 2, base_y - 128 * self.unit, plate_w, 232 * self.unit),
            60 * self.unit,
            60 * self.unit,
            plate,
        )

        self._draw_romaji(canvas, lay, t, alpha, cx, self.h * 0.722 + rise * 0.8)
        self._draw_chinese(canvas, lay, alpha, cx, self.h * 0.866 + rise * 1.1)

        # 当前扫到的位置
        sweep = 0.0
        active = -1
        for idx, (c, (x, w)) in enumerate(zip(chars, xs)):
            if t >= c["t1"]:
                sweep = x + w
            elif t >= c["t0"]:
                k = (t - c["t0"]) / max(1e-3, c["t1"] - c["t0"])
                sweep = x + w * ease_out_cubic(clamp(k))
                active = idx
                break
            else:
                break

        base_img, lit_img = self._line_images(lay)
        paint = skia.Paint()
        paint.setAlphaf(alpha)
        canvas.drawImage(base_img, ja_x0 - self.pad, base_y - self.base_top, skia.SamplingOptions(), paint)

        canvas.save()
        canvas.clipRect(skia.Rect.MakeLTRB(ja_x0 - 4, base_y - 90 * self.unit, ja_x0 + sweep, base_y + 34 * self.unit))
        canvas.drawImage(lit_img, ja_x0 - self.pad, base_y - self.base_top, skia.SamplingOptions(), paint)
        canvas.restore()

        # 正在唱的那个字：轻微上浮 + 暖色辉光
        if active >= 0:
            c = chars[active]
            x, w = xs[active]
            k = clamp((t - c["t0"]) / max(1e-3, c["t1"] - c["t0"]))
            pulse = math.sin(math.pi * min(1.0, k * 1.15))
            hop = pulse * 7 * self.unit
            hot = skia.Paint(AntiAlias=True)
            hot.setBlendMode(skia.BlendMode.kPlus)
            hot.setColor(rgb_to_color(ACCENT, 0.85 * alpha * pulse))
            hot.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 14 * self.unit))
            canvas.drawString(c["c"], ja_x0 + x, base_y - hop, self.ja_font, hot)
            top = skia.Paint(AntiAlias=True)
            top.setColor(skia.Color(255, 250, 232, int(255 * alpha)))
            canvas.drawString(c["c"], ja_x0 + x, base_y - hop, self.ja_font, top)

    def _line_images(self, lay: dict) -> tuple[skia.Image, skia.Image]:
        """每行的「未唱」与「已唱」两层只画一次，之后按扫色位置裁剪贴图。"""
        cached = lay.get("images")
        if cached is not None:
            return cached
        w = int(lay["ja_width"] + self.pad * 2) + 2
        h = int(self.base_top + self.base_bottom) + 2
        origin_x = self.pad
        origin_y = self.base_top

        def render(lit: bool) -> skia.Image:
            surf = skia.Surface(w, h)
            c = surf.getCanvas()
            c.clear(skia.ColorTRANSPARENT)

            def draw_text(paint: skia.Paint, dy: float = 0.0) -> None:
                for ch, (x, _) in zip(lay["chars"], lay["xs"]):
                    c.drawString(ch["c"], origin_x + x, origin_y + dy, self.ja_font, paint)

            if not lit:
                shadow = skia.Paint(AntiAlias=True)
                shadow.setColor(rgb_to_color(NAVY, 0.85))
                shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 7 * self.unit))
                draw_text(shadow, 3 * self.unit)
                outline = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=7.5 * self.unit)
                outline.setStrokeJoin(skia.Paint.kRound_Join)
                outline.setColor(rgb_to_color(NAVY, 0.72))
                draw_text(outline)
                base = skia.Paint(AntiAlias=True)
                base.setColor(skia.Color(255, 255, 255, 150))
                draw_text(base)
            else:
                glow = skia.Paint(AntiAlias=True)
                glow.setBlendMode(skia.BlendMode.kPlus)
                glow.setColor(rgb_to_color(ACCENT, 0.55))
                glow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 11 * self.unit))
                draw_text(glow)
                fill = skia.Paint(AntiAlias=True)
                fill.setColor(rgb_to_color(SUNG))
                draw_text(fill)
            return surf.makeImageSnapshot()

        cached = (render(False), render(True))
        lay["images"] = cached
        return cached

    def _draw_romaji(self, canvas: skia.Canvas, lay: dict, t: float, alpha: float, cx: float, y: float) -> None:
        tokens, tok_x = lay["tokens"], lay["tok_x"]
        if not tokens:
            return
        x0 = cx - lay["ro_width"] / 2
        shadow = skia.Paint(AntiAlias=True)
        shadow.setColor(rgb_to_color(NAVY, 0.75 * alpha))
        shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 5 * self.unit))
        outline = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=4.5 * self.unit)
        outline.setStrokeJoin(skia.Paint.kRound_Join)
        outline.setColor(rgb_to_color(NAVY, 0.70 * alpha))
        dim = skia.Paint(AntiAlias=True)
        dim.setColor(skia.Color(255, 255, 255, int(160 * alpha)))
        lit = skia.Paint(AntiAlias=True)
        lit.setColor(rgb_to_color(SUNG, alpha))
        for span, (x, w) in zip(tokens, tok_x):
            canvas.drawString(span["tok"], x0 + x, y + 2 * self.unit, self.ro_font, shadow)
            canvas.drawString(span["tok"], x0 + x, y, self.ro_font, outline)
            canvas.drawString(span["tok"], x0 + x, y, self.ro_font, dim)
            k = clamp((t - span["t0"]) / max(1e-3, span["t1"] - span["t0"]))
            if k > 0:
                canvas.save()
                canvas.clipRect(skia.Rect.MakeLTRB(x0 + x - 2, y - 34 * self.unit, x0 + x + w * k, y + 12 * self.unit))
                canvas.drawString(span["tok"], x0 + x, y, self.ro_font, lit)
                canvas.restore()

    def _draw_chinese(self, canvas: skia.Canvas, lay: dict, alpha: float, cx: float, y: float) -> None:
        zh = lay["zh"]
        if not zh:
            return
        x0 = cx - lay["zh_width"] / 2
        shadow = skia.Paint(AntiAlias=True)
        shadow.setColor(rgb_to_color(NAVY, 0.80 * alpha))
        shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 5 * self.unit))
        outline = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=5.5 * self.unit)
        outline.setStrokeJoin(skia.Paint.kRound_Join)
        outline.setColor(rgb_to_color(NAVY, 0.70 * alpha))
        canvas.drawString(zh, x0, y + 2 * self.unit, self.zh_font, shadow)
        canvas.drawString(zh, x0, y, self.zh_font, outline)
        paint = skia.Paint(AntiAlias=True)
        paint.setColor(skia.Color(255, 255, 255, int(228 * alpha)))
        canvas.drawString(zh, x0, y, self.zh_font, paint)

    # ------------------------------------------------------------ 标题卡
    def draw_title(self, canvas: skia.Canvas, t: float, duration: float) -> None:
        self._card(
            canvas,
            t,
            1.2,
            8.6,
            "快晴",
            "Orangestar feat. 初音ミク",
            self.h * 0.36,
        )
        self._card(
            canvas,
            t,
            duration - 6.2,
            duration - 0.4,
            "快晴",
            "Orangestar feat. 初音ミク",
            self.h * 0.38,
        )

    def _card(self, canvas: skia.Canvas, t: float, t_in: float, t_out: float, title: str, sub: str, y: float) -> None:
        if t < t_in or t > t_out + 0.6:
            return
        a = ease_out_cubic(smoothstep(t_in, t_in + 1.4, t)) * (1.0 - smoothstep(t_out, t_out + 0.6, t))
        if a <= 0.004:
            return
        big = skia.Font(self.title_face, 132 * self.unit)
        big.setSubpixel(True)
        small = skia.Font(self.sub_face, 34 * self.unit)
        small.setSubpixel(True)

        tw = big.measureText(title)
        track = 24 * self.unit
        total = tw + track
        shadow = skia.Paint(AntiAlias=True)
        shadow.setColor(rgb_to_color(NAVY, 0.55 * a))
        shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 16 * self.unit))
        x = self.w / 2 - total / 2
        for ch in title:
            cw = big.measureText(ch)
            canvas.drawString(ch, x, y + 4 * self.unit, big, shadow)
            x += cw + track

        glow = skia.Paint(AntiAlias=True)
        glow.setBlendMode(skia.BlendMode.kPlus)
        glow.setColor(rgb_to_color(ACCENT, 0.45 * a))
        glow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 20 * self.unit))
        x = self.w / 2 - total / 2
        for ch in title:
            cw = big.measureText(ch)
            canvas.drawString(ch, x, y, big, glow)
            x += cw + track

        paint = skia.Paint(AntiAlias=True)
        paint.setColor(skia.Color(255, 255, 255, int(250 * a)))
        outline = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=9 * self.unit)
        outline.setStrokeJoin(skia.Paint.kRound_Join)
        outline.setColor(rgb_to_color(NAVY, 0.42 * a))
        x = self.w / 2 - total / 2
        for ch in title:
            cw = big.measureText(ch)
            canvas.drawString(ch, x, y, big, outline)
            x += cw + track
        x = self.w / 2 - total / 2
        for ch in title:
            cw = big.measureText(ch)
            canvas.drawString(ch, x, y, big, paint)
            x += cw + track

        line_w = 300 * self.unit * a
        line = skia.Paint(AntiAlias=True, Color=skia.Color(255, 255, 255, int(210 * a)), StrokeWidth=2 * self.unit)
        canvas.drawLine(self.w / 2 - line_w / 2, y + 44 * self.unit, self.w / 2 + line_w / 2, y + 44 * self.unit, line)

        sw = small.measureText(sub)
        sub_paint = skia.Paint(AntiAlias=True)
        sub_paint.setColor(skia.Color(255, 255, 255, int(225 * a)))
        sub_shadow = skia.Paint(AntiAlias=True)
        sub_shadow.setColor(rgb_to_color(NAVY, 0.65 * a))
        sub_shadow.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 6 * self.unit))
        sx = self.w / 2 - sw / 2
        canvas.drawString(sub, sx, y + 96 * self.unit + 2 * self.unit, small, sub_shadow)
        canvas.drawString(sub, sx, y + 96 * self.unit, small, sub_paint)
