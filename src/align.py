"""逐字时间轴：torchaudio MMS_FA 强制对齐 + 网易云官方歌词。

思路：
1. 对齐器的输入用网易云官方的 romalrc 音节（它和实际唱腔一致，最准）。
2. 自己用 pykakasi 把日文原文切成「发音单元」（一个汉字或一组必须连读的假名），
   每个单元转成自己的罗马音音节序列。
3. 用序列对齐把官方音节和自算音节配对，于是每个单元拿到真实时间；
   单元内的字符再均分该单元的时间。

输出 build/alignment.json:
    [{"t0","t1","ja","zh","romaji","chars":[{"c","t0","t1"}]}, ...]
"""

import json
import re
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
import torchaudio

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
BUILD = HERE / "build"
BUILD.mkdir(exist_ok=True)
AUDIO = ROOT / "music" / "快晴 - Orangestar,初音ミク.mp3"
BASE = "快晴 - Orangestar,初音ミク"

SR = 16000
CHUNK_SECONDS = 22.0
PAD_HEAD = 0.45
PAD_TAIL = 0.30
PUNCT = set("、。！？「」『』…・,.!?'\"()（）-—~ ")

# ---- 假名 -> 赫本式罗马音 ----
BASE_KANA = {
    "あ": "a", "い": "i", "う": "u", "え": "e", "お": "o",
    "か": "ka", "き": "ki", "く": "ku", "け": "ke", "こ": "ko",
    "が": "ga", "ぎ": "gi", "ぐ": "gu", "げ": "ge", "ご": "go",
    "さ": "sa", "し": "shi", "す": "su", "せ": "se", "そ": "so",
    "ざ": "za", "じ": "ji", "ず": "zu", "ぜ": "ze", "ぞ": "zo",
    "た": "ta", "ち": "chi", "つ": "tsu", "て": "te", "と": "to",
    "だ": "da", "ぢ": "ji", "づ": "zu", "で": "de", "ど": "do",
    "な": "na", "に": "ni", "ぬ": "nu", "ね": "ne", "の": "no",
    "は": "ha", "ひ": "hi", "ふ": "fu", "へ": "he", "ほ": "ho",
    "ば": "ba", "び": "bi", "ぶ": "bu", "べ": "be", "ぼ": "bo",
    "ぱ": "pa", "ぴ": "pi", "ぷ": "pu", "ぺ": "pe", "ぽ": "po",
    "ま": "ma", "み": "mi", "む": "mu", "め": "me", "も": "mo",
    "や": "ya", "ゆ": "yu", "よ": "yo",
    "ら": "ra", "り": "ri", "る": "ru", "れ": "re", "ろ": "ro",
    "わ": "wa", "を": "wo", "ん": "n",
    "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o",
}
YOON = {"ゃ": "ya", "ゅ": "yu", "ょ": "yo"}


def kata_to_hira(ch: str) -> str:
    return chr(ord(ch) - 0x60) if "ァ" <= ch <= "ヶ" else ch


def kana_to_romaji(kana: str) -> str:
    out = ""
    i = 0
    while i < len(kana):
        ch = kata_to_hira(kana[i])
        if ch == "っ":
            nxt = kata_to_hira(kana[i + 1]) if i + 1 < len(kana) else ""
            nxt_romaji = BASE_KANA.get(nxt, "")
            if nxt_romaji and nxt_romaji[0] not in "aiueo":
                out += nxt_romaji[0]
            i += 1
            continue
        if ch == "ー":
            if out:
                for v in reversed(out):
                    if v in "aiueo":
                        out += v
                        break
            i += 1
            continue
        if ch in YOON and out:
            stem = out
            if stem.endswith("shi") or stem.endswith("chi"):
                out = stem[:-1] + "h" + YOON[ch]
            elif stem.endswith("ji"):
                out = stem[:-2] + "j" + YOON[ch]
            else:
                out = stem[:-1] + YOON[ch]
            i += 1
            continue
        out += BASE_KANA.get(ch, "")
        i += 1
    return out


def split_syllables(roman: str) -> list[str]:
    out, buf = [], ""
    for ch in roman:
        buf += ch
        if ch in "aeiou" and len(buf) > 1:
            out.append(buf)
            buf = ""
    if buf:
        out.append(buf)
    return out


def is_kana(ch: str) -> bool:
    return bool(re.match(r"[぀-ヿ]", ch))


def is_kanji(ch: str) -> bool:
    return bool(re.match(r"[㐀-鿿]", ch))


def load_audio() -> np.ndarray:
    wav = BUILD / "audio16k.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(AUDIO), "-ac", "1", "-ar", str(SR), str(wav)],
        check=True,
    )
    data, sr = sf.read(str(wav), dtype="float32")
    assert sr == SR
    return data


def parse_lrc(path: Path) -> list[tuple[float, str]]:
    rows = []
    for raw in path.read_text(encoding="utf-8").split("\n"):
        line = raw.strip()
        if not line or line.startswith("{"):
            continue
        m = re.match(r"^\[(\d+):(\d+(?:\.\d+)?)\](.*)$", line)
        if not m:
            continue
        rows.append((int(m.group(1)) * 60 + float(m.group(2)), m.group(3).strip()))
    return rows


def char_kana(text: str, kks) -> list[tuple[str, str]]:
    """每个字符（含空格标点）对应的假名读音。"""
    out: list[tuple[str, str]] = []
    try:
        items = kks.convert(text)
    except Exception:
        items = []
    if not items:
        return [(c, kata_to_hira(c) if is_kana(c) else "") for c in text]
    for item in items:
        orig, hira = item["orig"], item["hira"]
        body = [c for c in orig if not c.isspace()]
        if not body:
            out.extend((c, "") for c in orig)
            continue
        base, extra = divmod(len(hira), len(body))
        pos = 0
        for idx, ch in enumerate(orig):
            if ch.isspace() or ch in PUNCT:
                out.append((ch, ""))
                continue
            take = base + (1 if idx < extra else 0)
            out.append((ch, hira[pos : pos + take]))
            pos += take
    return out


def build_units(text: str, kks) -> list[dict]:
    """把一行切成发音单元，每个单元给出字符列表与罗马音。"""
    pairs = char_kana(text, kks)
    units: list[dict] = []
    i = 0
    while i < len(pairs):
        ch, kana = pairs[i]
        if ch.isspace() or ch in PUNCT:
            units.append({"chars": [ch], "roman": ""})
            i += 1
            continue
        if ch.isascii():
            j = i
            word = ""
            while j < len(pairs) and pairs[j][0].isascii() and not pairs[j][0].isspace() and pairs[j][0] not in PUNCT:
                word += pairs[j][0]
                j += 1
            units.append({"chars": list(word), "roman": re.sub(r"[^a-z]", "", word.lower())})
            i = j
            continue
        chars, kana_buf = [ch], kana
        i += 1
        while i < len(pairs):
            nxt, nkana = pairs[i]
            if nxt in "ゃゅょぁぃぅぇぉー" and not nxt.isspace():
                chars.append(nxt)
                kana_buf += nkana
                i += 1
            elif nxt == "っ":
                chars.append(nxt)
                kana_buf += nkana
                i += 1
                if i < len(pairs) and is_kana(pairs[i][0]):
                    chars.append(pairs[i][0])
                    kana_buf += pairs[i][1]
                    i += 1
                break
            else:
                break
        units.append({"chars": chars, "roman": kana_to_romaji(kana_buf)})
    return units


def align_sequences(a: list[str], b: list[str]):
    """Needleman-Wunsch，返回 [(i, j)] 配对。"""
    n, m = len(a), len(b)
    match, mismatch, gap = 2, -1, -1
    dp = np.zeros((n + 1, m + 1), dtype=np.int32)
    dp[:, 0] = np.arange(n + 1) * gap
    dp[0, :] = np.arange(m + 1) * gap
    for i in range(1, n + 1):
        ai = a[i - 1]
        for j in range(1, m + 1):
            s = match if ai == b[j - 1] else mismatch
            dp[i, j] = max(dp[i - 1, j - 1] + s, dp[i - 1, j] + gap, dp[i, j - 1] + gap)
    pairs, i, j = [], n, m
    while i > 0 and j > 0:
        s = match if a[i - 1] == b[j - 1] else mismatch
        if dp[i, j] == dp[i - 1, j - 1] + s:
            if s == match:
                pairs.append((i - 1, j - 1))
            i -= 1
            j -= 1
        elif dp[i, j] == dp[i - 1, j] + gap:
            i -= 1
        else:
            j -= 1
    return pairs[::-1]


def main() -> None:
    import pykakasi

    kks = pykakasi.kakasi()
    audio = load_audio()

    lrc = parse_lrc(ROOT / "lyric" / f"{BASE}.lrc")
    zh = {round(t, 2): s for t, s in parse_lrc(ROOT / "lyric" / f"{BASE}.zh.lrc")}
    romaji = {round(t, 2): s for t, s in parse_lrc(ROOT / "lyric" / f"{BASE}.romaji.lrc")}

    lines = []
    for t, text in lrc:
        if not text:
            continue
        key = round(t, 2)
        units = build_units(text, kks)
        official = re.findall(r"[a-z]+", romaji.get(key, "").lower())
        mine: list[tuple[int, str]] = []
        for ui, unit in enumerate(units):
            for syl in split_syllables(unit["roman"]):
                mine.append((ui, syl))
        lines.append(
            {
                "t0": t,
                "ja": text,
                "zh": zh.get(key, ""),
                "romaji": romaji.get(key, ""),
                "units": units,
                "official": official,
                "mine": mine,
            }
        )
    for i, line in enumerate(lines):
        nxt = lines[i + 1]["t0"] if i + 1 < len(lines) else line["t0"] + 7.0
        line["t1"] = min(nxt, line["t0"] + 8.0)

    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False)
    tokenizer = bundle.get_tokenizer()
    aligner = bundle.get_aligner()
    model.eval()

    # 逐行对齐：官方 LRC 已经给出每行起点，限定在一行内做强制对齐可以避免
    # 相邻行的唱词互相抢占时间（合唱段落尤其容易串）。
    syl_time: dict[tuple[int, int], tuple[float, float]] = {}
    for gi, line in enumerate(lines):
        words = line["official"]
        if not words:
            continue
        seg_start = max(0.0, line["t0"] - 0.40)
        seg_end = min(line["t0"] + 6.0, line["t1"] + 0.25)
        s0, s1 = int(seg_start * SR), int(seg_end * SR)
        wav = torch.from_numpy(audio[s0:s1]).unsqueeze(0)
        with torch.inference_mode():
            emission, _ = model(wav)
        spans = aligner(emission[0], tokenizer(words))
        ratio = wav.shape[1] / SR / emission.shape[1]
        for si, span in enumerate(spans):
            if span:
                syl_time[(gi, si)] = (seg_start + span[0].start * ratio, seg_start + span[-1].end * ratio)
        if (gi + 1) % 10 == 0:
            print(f"line {gi + 1}/{len(lines)}", flush=True)

    out = []
    for gi, line in enumerate(lines):
        units = line["units"]
        unit_time: list[tuple[float, float] | None] = [None] * len(units)
        pairs = align_sequences(line["official"], [s for _, s in line["mine"]])
        for oi, mi in pairs:
            t = syl_time.get((gi, oi))
            if t is None:
                continue
            ui = line["mine"][mi][0]
            if unit_time[ui] is None:
                unit_time[ui] = [t[0], t[1]]
            else:
                unit_time[ui][0] = min(unit_time[ui][0], t[0])
                unit_time[ui][1] = max(unit_time[ui][1], t[1])

        # 句尾单元的对齐结果常常拖到片段末尾，压缩到合理长度
        last = max((i for i, v in enumerate(unit_time) if v is not None), default=None)
        if last is not None and unit_time[last][1] - unit_time[last][0] > 1.4:
            unit_time[last][1] = unit_time[last][0] + 1.0

        known = [i for i, v in enumerate(unit_time) if v is not None]
        if not known:
            span = (line["t1"] - line["t0"]) / max(len(units), 1)
            unit_time = [[line["t0"] + i * span, line["t0"] + (i + 1) * span] for i in range(len(units))]
        else:
            if 0 not in known:
                unit_time[0] = [line["t0"], unit_time[known[0]][0]]
                known = [0] + known
            if len(units) - 1 not in known:
                unit_time[-1] = [unit_time[known[-1]][1], unit_time[known[-1]][1] + 0.3]
                known = known + [len(units) - 1]
            for a, b in zip(known, known[1:]):
                if b - a <= 1:
                    continue
                t_start, t_end = unit_time[a][1], unit_time[b][0]
                if t_end <= t_start:
                    t_end = t_start + 0.04 * (b - a)
                step = (t_end - t_start) / (b - a - 1)
                for k in range(1, b - a):
                    unit_time[a + k] = [t_start + (k - 1) * step, t_start + k * step]

        chars, times = [], []
        for unit, ut in zip(units, unit_time):
            body = [c for c in unit["chars"] if not c.isspace()]
            if not body:
                for c in unit["chars"]:
                    if not c.isspace():
                        chars.append(c)
                        times.append([ut[0], ut[0]])
                continue
            step = (ut[1] - ut[0]) / len(body)
            for k, c in enumerate(body):
                chars.append(c)
                times.append([ut[0] + k * step, ut[0] + (k + 1) * step])

        times[0][0] = line["t0"]
        for i in range(1, len(times)):
            if times[i][0] < times[i - 1][0]:
                times[i][0] = times[i - 1][0]
            if times[i][1] < times[i][0] + 0.01:
                times[i][1] = times[i][0] + 0.01
        end = min(times[-1][1], line["t1"])
        times[-1][1] = max(end, times[-1][0] + 0.05)

        out.append(
            {
                "t0": round(line["t0"], 3),
                "t1": round(times[-1][1], 3),
                "ja": line["ja"],
                "zh": line["zh"],
                "romaji": line["romaji"],
                "chars": [{"c": c, "t0": round(t[0], 3), "t1": round(t[1], 3)} for c, t in zip(chars, times)],
            }
        )

    (BUILD / "alignment.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"lines: {len(out)}")
    for line in out:
        preview = " ".join(f"{c['c']}{c['t0']:.2f}" for c in line["chars"][:12])
        print(f'  [{line["t0"]:7.2f}-{line["t1"]:7.2f}] {line["ja"]}\n      {preview}')


if __name__ == "__main__":
    main()
