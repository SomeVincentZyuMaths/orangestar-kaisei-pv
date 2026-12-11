# 快晴 · Kaisei

[![Three.js](https://img.shields.io/badge/three.js-20242a?logo=threedotjs&logoColor=white)](https://threejs.org)
[![WebGL](https://img.shields.io/badge/WebGL-8e292d?logo=webgl&logoColor=white)](https://www.khronos.org/webgl/)
[![Node.js](https://img.shields.io/badge/Node.js-386842?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Python](https://img.shields.io/badge/Python-356488?logo=python&logoColor=white)](https://www.python.org)
[![OpenCV](https://img.shields.io/badge/OpenCV-4e558f?logo=opencv&logoColor=white)](https://opencv.org)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-326637?logo=ffmpeg&logoColor=white)](https://ffmpeg.org)

Three.js、WebGL 与 GLSL 绘制海港、纸飞机和飞行字幕；Node.js 按歌曲时间驱动相机与逐帧采集。Python 和 OpenCV 合成谱面与判定线高亮，FFmpeg 编码画面并封装音轨。

## B站投稿简介

```text
原曲《快晴》｜Orangestar feat. 初音ミク
词曲／P主：Orangestar（蜜柑星P）｜演唱／歌姬：初音未来（初音ミク）

从雨巷飞向海边，等一句「さよなら」把天空唱晴。这个无人 PV 用 Three.js 搭景，让纸飞机穿过空中的歌词。中间可以跟唱日文、罗马音、中英译词，下面可以跟着判定线看三把吉他的和弦怎样一起落下。

三吉他 TAB 扒谱：財前瑞樹，谱面取自作者分享的《快晴》PDF。贝斯音高与鼓点为音频分析估计。
扒谱作者的教学：https://www.youtube.com/watch?v=3eiqCmoDve8
谱面出处：https://drive.google.com/file/d/12rio75uE88VxbuJC1SliFAGWzAsiMWu7/view
PV 制作：GPT-6.2-Astra in Codex
项目源码与成片备份：https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv
原曲、录音、歌词与谱面等版权归各自原作者及权利人所有。
```

Orangestar feat. 初音ミク的 Three.js 二次创作 PV。V4.6 以雨巷、海港和纸飞机串起全曲，画面展示四语歌词、三吉他 TAB、估计贝斯音高和检测得到的鼓点。

## 观看和回听

[V4.7 正片与回听](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.7) 收紧了前奏编曲区，放大 0:41 左右主音吉他的击弦与勾弦起伏。尾奏将歌曲署名移到上方，谱面和混音电平随最后的音符与余响退场。[前奏和尾奏核对记录](docs/V4.7%20前奏吉他核对与尾奏.md)

### B站双语字幕

两份 UTF-8 SRT 共用 V4.7 正片的逐句时间码，每份 43 条。每条字幕保留两行，可按需选择一份上传。首句在 00:56.150 进入，「さよなら」在 01:40.190 进入，纯器乐段留白。

- [中文（上）＋英文（下）](subtitles/v4.7/kaisei-v4.7.zh-en.srt)
- [日文（上）＋罗马音（下）](subtitles/v4.7/kaisei-v4.7.ja-romaji.srt)

按下文「重建 V4.6」恢复 `src/build/alignment.json` 后，在项目根目录运行 `node scripts/export_subtitles.mjs` 即可重新生成两份字幕。[导出脚本](scripts/export_subtitles.mjs)

## V4.7 画面细读

### 从雨巷到晴海

左图取开头 00:05.50。窗里的暖光和紫阳花都映在湿石板上。右图取 01:43.50，镜头已经越过坡顶，屋脊下方露出海平线，杏橙色的词从镜头上方飞过。两幅图分别在原场景中架起相机渲染，单独保留了场景里的飞字。

![左侧是路灯和花影落在积水中的雨巷，右侧是放晴后的海港与空中歌词](docs/preview/rain-to-harbour.webp)

### 前奏吉他 · 盯住第二拍

第 29 小节的第二拍，主音吉他在一弦上弹 **11 → 13 → 11**，听起来是 **E♭5 → F5 → E♭5**。第四拍，同样的指法移到二弦，音高变成 B♭4 → C5 → B♭4。上排短线给出音高和时值，下排数字给出弦和品。动图按半速循环，方便看清不到十分之一秒的换音。三把吉他的音符都来自財前瑞樹的翻弹 TAB。[原谱与核对记录](docs/V4.7%20前奏吉他核对与尾奏.md)

![第 29 小节半速循环，判定线依次穿过两组击弦和勾弦，下方同步标出一弦和二弦的品位](docs/preview/lead-bar-29.gif)

### 「さよなら」· 歌词与人声音高

停在 **01:40.95**，初音唱到「な」。上方沿用正片的四语排版，日文和罗马音逐组变色，中文与英文跟随对应词义。下方把这句的前四个音节放到各自的起唱位置，薄荷色曲线是从初音版录音分离人声后估计的基频。曲线的断口表示该处缺少足够可靠的音高读数。

![「な」与对应译词高亮，判定线穿过初音的音高曲线，四个音节和罗马音按起唱时间排列](docs/preview/sayonara-vocal.png)

### 同一刻的吉他、贝斯与鼓

两张图都停在 **03:59.55**，左右边界和判定线对齐。第一张依次是 Lead、Backing、Third。同一行里上下叠在一起的线是同时发声的音，白点标出判定线此刻穿过的音符。

![三把吉他在同一时间轴上的谱面，主音短句、伴奏和弦与第三吉他的高音分行显示](docs/preview/three-guitars.png)

第二张右上角的摆针按正片的 172 BPM 时钟定格。蓝线来自贝斯分轨的单音音高估计。底鼓、军鼓和镲片各占一行，圆点标出从鼓分轨检测到的起音。纵向对照上一张，可以看哪些起音贴着吉他和弦落下。密集镲片和军鼓叠响处可能漏检或误分。[贝斯分析](src/v4/analyze.py) · [人声和鼓点分析](src/v4.1/analyze.py)

![同一时刻的估计贝斯音高，以及底鼓、军鼓、镲片三行起音](docs/preview/bass-and-drums.png)

### 尾奏 · 最后一个和弦还响多久

上图的 160 根柱取自 **04:14.60** 的混音，从左到右为低频到高频，各频带按本曲的能量分布归一化。下图把 **04:12–04:24** 的双声道 RMS 电平画在同一条时间轴上，金线标记上图的取样时刻。三把吉他的谱面依次结束后，还能看见录音里的余响继续衰减。[频谱计算](src/v3.6/spectrum.mjs) · [尾奏电平](src/v4.7/render.py)

![上方是尾奏某一刻的频谱，下方是最后十二秒混音从强到弱的电平](docs/preview/coda-decay.png)

<details>
<summary>重新渲染这六张图</summary>

在 Windows 下按「重建 V4.6」恢复输入、字体并安装 Three.js，然后在项目根目录执行。脚本读取原始音频、TAB、分析数据和歌词对齐文件。Three.js 重绘场景，其余图直接从谱面事件与采样值生成，运行时无需成片 MP4，可用 `--out` 指定图片输出目录。[渲染脚本](scripts/render_details.py)

```powershell
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B scripts/render_details.py --work-dir D:/temp/codex/kaisei-readme
```

</details>

## 版本与重建

重建 V4.7 时，使用下文 V4.6 的素材、字体及分析数据，并将 V4.6.1 正片与回听分别命名为 `快晴 V4.6.1 - 透光宽谱全片.mp4` 和 `快晴 V4.6.1 - 三吉他与贝斯纯合成回听.mp4`，放在 `output/V4/V4.6.1`。在工程根目录执行以下命令。

```powershell
$work = 'D:/temp/codex/kaisei-v47'
node src/v3/render.mjs --version 4.2 --apricot-world-plate --fps 60 --start 0 --end 55.766666667 --work-dir "$work/intro-reels" --out "$work/intro.mp4"
node src/v3/render.mjs --version 4.2 --coda-world-plate --fps 60 --start 236.25 --end 264.308027 --work-dir "$work/reels" --out "$work/world.mp4"
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.7/render.py $work
```

[V4.6.1](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.6.1) 使用杏橙到奶白渐变的飞字。相机、场景、飞字、纸飞机和判定交点均按 60 Hz 采样；固定歌词和部分图层来自 V4.4 的 30 Hz 印刷底稿。V4.6 另有运动补偿转换版，两者使用不同的渲染方式。

[V4.6 Release](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.6) 包含正片、只演奏三把吉他与估计贝斯的回听、三张投稿封面、参考素材和渲染输入备份。三个吉他声部依据財前瑞樹的 TAB，贝斯、鼓和人声曲线为分析结果。

## 重建 V4.6

在工程根目录运行。原渲染环境为 Windows、Chromium、Node.js、uv、FFmpeg 和支持 h264_nvenc 的 NVIDIA GPU。恢复脚本需要 Python 3.11+ 及已登录并能访问本仓库的 GitHub CLI。缓存目录请选在有数 GB 空余空间的磁盘。

```powershell
$work = 'D:/temp/codex/kaisei-release'
python scripts/restore_inputs.py $work
npm ci --prefix src/v3
node src/v3/render.mjs --version 4.2 --red-world-plate --work-dir "$work/reels" --out "$work/world.mp4"
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.5/render.py "$work/world.mp4" $work --v46
uv run --no-project --with pillow python scripts/covers.py
```

`reference-inputs.zip` 含音频、参考 MV、封面、歌词、吉他 PDF 和转换得到的 MIDI。`v46-render-inputs.zip` 含用来重合成的 V4.4 底稿、分析数据及字体。仓库跟踪源码、依赖清单、说明与 README 的细节预览图。网易云音频及歌词获取入口为 `scripts/download_ncm.js`；从工程根执行 `node scripts/download_ncm.js 502455387`。也可通过恢复脚本按归档路径取回视频、歌词与 MIDI。

## 署名及权利

重建 V4.6.1 时，先按上文恢复输入并安装 Three.js，再在项目根目录运行以下两条命令。单个镜头段完成后可以断点续渲；每次更改着色器或场景时使用新的工作目录。

```powershell
uv run --no-project python src/v4.6.1/plate.py "$work/native" src/v3/node_modules/three/build
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.5/render.py "$work/native/world.mp4" "$work/native" --v461
```

《快晴》词曲为 Orangestar，本片使用初音ミク演唱版本。工程中的 IA 版 MV 用作视觉参考。三吉他扒谱作者为財前瑞樹。PV 制作署名为 GPT-6.2-Astra in Codex。原曲、录音、原 MV、美术、歌词、翻译、谱面及字体的版权归各自原作者或权利人所有。工程归档仅用于保存本次制作，素材再次使用或分发须遵循原权利人的授权。

[初音ミク版音源](https://music.163.com/song?id=502455387) · [財前瑞樹三吉他教学](https://www.youtube.com/watch?v=3eiqCmoDve8) · [作者分享的 TAB](https://drive.google.com/file/d/12rio75uE88VxbuJC1SliFAGWzAsiMWu7/view)
