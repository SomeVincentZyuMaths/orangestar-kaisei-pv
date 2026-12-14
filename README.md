# 快晴 · Kaisei

[![Three.js](https://img.shields.io/badge/three.js-20242a?logo=threedotjs&logoColor=white)](https://threejs.org)
[![WebGL](https://img.shields.io/badge/WebGL-8e292d?logo=webgl&logoColor=white)](https://www.khronos.org/webgl/)
[![Node.js](https://img.shields.io/badge/Node.js-386842?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Python](https://img.shields.io/badge/Python-356488?logo=python&logoColor=white)](https://www.python.org)
[![OpenCV](https://img.shields.io/badge/OpenCV-4e558f?logo=opencv&logoColor=white)](https://opencv.org)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-326637?logo=ffmpeg&logoColor=white)](https://ffmpeg.org)

**[▶ 在浏览器里播放《快晴》V5](https://somevincentzyumaths.github.io/orangestar-kaisei-pv/)** · [本地启动](#v5-本地启动) · [V4 成片](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.7)

从 **01:40** 的「さよなら」开始看，纸飞机穿过雨幕，谱面下的钟楼和白墙跟着亮起来。浏览器实时绘制 Three.js 场景和四语歌词。右下角可在风铃主旋律、三吉他与贝斯两种合成回听之间切换。想听初音ミク原唱，选「选取本地原曲…」并打开约 4 分 24 秒的同版录音。文件只在浏览器本地读取。

## B站投稿简介

```text
《快晴》 / Orangestar feat. 初音ミク
词曲／P主｜Orangestar（蜜柑星P）
演唱／歌姬｜初音ミク（初音未来）

00:40，跟着金色的主音吉他，听一拍之后的回声。
01:40，初音唱出「さよなら」，纸飞机穿过雨幕，整片天空放晴。

三吉他扒谱｜財前瑞樹《快晴》翻弹 TAB
作者教学 https://www.youtube.com/watch?v=3eiqCmoDve8
谱面 PDF https://drive.google.com/file/d/12rio75uE88VxbuJC1SliFAGWzAsiMWu7/view
蓝色虚线模拟吉他回声，贝斯、和声及鼓点根据录音分析估算。

PV 制作｜GPT-6.2/6.3-Astra in Codex CLI
GitHub 仓库 https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv
原曲、录音、歌词与谱面等版权归各自原作者及权利人所有。
```

<details>
<summary>B站投稿标题候选（展开后可逐条复制）</summary>

```text
把《快晴》的编曲画出来了！Orangestar feat. 初音ミク【GPT-6.2/6.3Astra制作编曲pv】
```

```text
【GPT-6.2/6.3Astra制作编曲pv】快晴 / Orangestar feat. 初音ミク｜三吉他扒谱与全曲编曲可视化
```

```text
当初音ミク唱出「さよなら」，整个世界都放晴了｜快晴【GPT-6.2/6.3Astra制作编曲pv】
```

```text
你真的听清《快晴》里的每一把吉他了吗？【GPT-6.2/6.3Astra制作编曲pv】Orangestar × 初音ミク
```

```text
【GPT-6.2/6.3Astra制作编曲pv】用代码重绘那个永远不会结束的夏天。快晴 / Orangestar feat. 初音ミク
```

</details>

## 观看和回听

### V5 本地启动

在仓库根目录执行以下命令。需要 Node.js、npm、curl、uv 和支持 WebGL 2 的浏览器。构建脚本从 [V5 Release](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v5.0) 获取约 17 MB 的播放数据并校验 SHA-256。第一次访问需要编译场景着色器。

```sh
npm ci --prefix src/v3
node src/v5/build.mjs --public
uv run --no-project python -m http.server 4174 --bind 127.0.0.1 --directory output/V5/V5.0/public
```

打开 [127.0.0.1:4174](http://127.0.0.1:4174/)，点击「播放全曲」。空格播放或暂停，方向键前后跳 5 秒，M 静音，F 全屏。手机横屏能看清更多声部。所有听法都共用初音版的谱面、频谱和节拍器。合成回听里能听到的乐器少于画面标出的声部。

本地已有 `music/快晴 - Orangestar,初音ミク.mp3` 时，下面两行生成默认播放原唱的版本。构建后，重看只需运行第二行。

```sh
node src/v5/build.mjs
uv run --no-project python -m http.server 4174 --bind 127.0.0.1 --directory output/V5/V5.0/local
```

V5 沿用 V4.11 的谱面时间轴。Three.js 把调色后的场景交给柔焦着色器，磨砂范围随声部收放，四周渐隐。独立的 1920 × 1080 画布绘制歌词和谱面，时间每前进一秒，音符向左移动 180 个设计像素。桌面雨巷以 1280 × 720 绘制，反射较多的海港与露台为 1024 × 576。触屏设备分别为 960 × 540 和 768 × 432。播放帧率随设备性能和刷新率变化。[光影合成](src/v5/glass.js) · [滚动谱](src/v5/score.js) · [四语歌词](src/v5/header.js)

<details>
<summary>从本地 V4.11 的分析文件与回听重新生成播放数据</summary>

在 Windows 制作环境中准备 V4.11 两份合成回听 MP4、初音版 MP3、三吉他 PDF、歌词对齐文件、`arrangement.bin`、`performance.bin`、Shippori Mincho 和 Noto Serif SC 字体，以及 FFmpeg。导出器核对三吉他、鼓点、和弦及主唱词组数量，用 FFmpeg 复制两条合成音轨，并附上字体子集许可。可用 `KAISEI_ZH_FONT` 指向 Noto Serif SC 可变字体文件。

```sh
node src/v5/build.mjs --prepare D:/temp/codex/kaisei-v5/media
node src/v5/build.mjs --pack D:/temp/codex/kaisei-v5/media/kaisei-v5-data.json.gz
```

发布时将数据包放入 Release，并同步 [构建脚本](src/v5/build.mjs) 中的版本地址和校验值。[Pages 工作流](.github/workflows/pages.yml) 从干净检出创建公开目录，只打包播放器、场景源码、谱面数据、字体子集和合成回听。

</details>

### V5 磨砂静帧对照

拖动分界线，比较 V4.11 成片与 V5 磨砂方案的四组静帧。在 **01:00** 看窗灯和紫阳花，在 **02:22** 看船身怎样穿过谱面。点击左右两侧的版本名可以看整张。[浏览器版规划](docs/V5%20浏览器版规划.md) · [雨巷静帧](docs/preview/v5/alley-v5.webp)

在仓库根目录运行下面的命令，打开 [本地对照页](http://127.0.0.1:4173/)。也可以直接双击 `docs/preview/v5/index.html`。

```sh
uv run --no-project python -m http.server 4173 --bind 127.0.0.1 --directory docs/preview/v5
```

想单看原曲和 3D 运镜，可以在已有本地素材、歌词对齐、分析文件、字体和 FFmpeg 的环境下运行下面两行。打开终端输出的 `Preview` 地址，点击左上角播放。

```sh
npm ci --prefix src/v3
node src/v3/render.mjs --preview --version 4.2 --fps 60 --size 1280x720 --rain-terrace --coda-world-plate --visual-credit "GPT-6.2/6.3-Astra in Codex CLI"
```

### V4.7 正片

[V4.7 正片与回听](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.7) 收紧了前奏编曲区，放大 0:41 左右主音吉他的击弦与勾弦起伏。尾奏将歌曲署名移到上方，谱面和混音电平随最后的音符与余响退场。[前奏和尾奏核对记录](docs/V4.7%20前奏吉他核对与尾奏.md)

### V4.9 与 V4.10 的编曲读法

**00:40** 先看金色的 Lead，再看下面的蓝色虚线。把主音往后移一拍，约 349 毫秒，就能看到拨弦与回声怎样交错。三把吉他的音符取自財前瑞樹的翻弹 TAB。Voicing 根据 Backing 同时按下的音推断和弦，单音重复与八度齐奏分别标成 pedal 和 oct.。**03:40** 同一句抬高了两个半音，前奏的 D♭sus2 变成 E♭sus2。[谱面与延迟时间](src/v4.9/score.py)

**01:41.74** 薄荷色主唱下出现短暂的粉色 C5。人声分离后，压低主旋律谐波，仍能看到一组接近 C5 的频率。第一段副歌中共有三处这样的候选。**02:24.45** 的过门有十二次起音，后六下的低频重心和声像发生变化，画面用四个青绿圆环和两个蓝色圆环标出。Harmony、Toms 和 Bass 旁的 est. 都表示录音分析估计，分离串音可能影响结果。[绘制代码](src/v4.9/engrave.py)

正片沿用 V4.7 的原曲音轨。V4.10 重做了 **00:46.80–00:56.15** 的雨中露台，前景的吊灯与藤花随相机错开，云下的光映在远处海面。和弦名也改用与声部标题配套的斜体衬线字。[露台建模](src/v4.10/terrace.js) · [光照与海面](src/v4.10/squall.glsl)

**V4.10 的两份回听**都用合成乐器演奏。三吉他与贝斯版包含三把吉他、估计贝斯和模拟的一拍回声。风铃版另外用马林巴式起音和玻璃铃泛音演奏初音的主唱旋律。音高取自画面里的薄荷色曲线，按录音听辨标记起音与延音。听 **01:40** 的「さよなら」，前两字在 C5 上分敲两下，最后的「ら」从 G5 滑向 A♭5。原唱、和声与鼓组可在正片中听到。[风铃合成与起音标记](src/v4.10/vocal_replay.py)

### B站双语字幕

两份 UTF-8 SRT 共用 V4.7 正片的逐句时间码，每份 43 条。每条字幕保留两行，可按需选择一份上传。首句在 00:56.150 进入，「さよなら」在 01:40.190 进入，纯器乐段留白。

- [中文（上）＋英文（下）](subtitles/v4.7/kaisei-v4.7.zh-en.srt)
- [日文（上）＋罗马音（下）](subtitles/v4.7/kaisei-v4.7.ja-romaji.srt)

按下文「重建 V4.6」恢复 `src/build/alignment.json` 后，在项目根目录运行 `node scripts/export_subtitles.mjs` 即可重新生成两份字幕。[导出脚本](scripts/export_subtitles.mjs)

## V4.7 画面细读

### 从雨巷到晴海

左图取开头 00:05.50。窗里的暖光和紫阳花都映在湿石板上。右图取 01:43.50，镜头已经越过坡顶，屋脊下方露出海平线，杏橙色的词从镜头上方飞过。两幅图分别在原场景中架起相机渲染，单独保留了场景里的飞字。

![左侧是路灯和花影落在积水中的雨巷，右侧是放晴后的海港与空中歌词](docs/preview/rain-to-harbour.webp)

#### V2 留下的六张 GPT Image 概念图

早期用 GPT Image 2 画了十二张海边小镇的概念图。上排从贴地的雨巷走到紫阳花旁，最后低头看见积水里的蓝天。下排跟着风铃的红纸条越过街角，直到整片海面展开。[V2 制作记录](src/v2/render.py)

![六张早期美术参考，上排为雨巷、紫阳花和水中倒影，下排为檐下风铃、坡道和晴海](docs/preview/kaisei-concepts.webp)

后来把这些构图搬进了 Three.js。开头的相机贴着石板走，窗光和屋檐的倒影随视角移动。玻璃风铃有自己的悬挂点，到了「さよなら」，近处的屋脊滑出画面，远处的海天线才露出来。上面的概念图用作美术参考，V4 的场景由几何模型和着色器逐帧渲染。[雨巷](src/v3.5/village.js) · [花与风铃](src/v3.5/garden.js) · [海面](src/v3.8/seawater.glsl)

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
<summary>重绘 V4.7 的六张场景与谱面细节图</summary>

在 Windows 下按「重建 V4.6」恢复输入、字体并安装 Three.js，然后在项目根目录执行。脚本读取原始音频、TAB、分析数据和歌词对齐文件。Three.js 重绘场景，其余图直接从谱面事件与采样值生成，运行时无需成片 MP4，可用 `--out` 指定图片输出目录。[渲染脚本](scripts/render_details.py)

```powershell
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B scripts/render_details.py --work-dir D:/temp/codex/kaisei-readme
```

</details>

## 版本与重建

### V4.11

准备好 `output/V4/V4.10` 的正片和两份回听、`midi/快晴.pdf`、歌词对齐及音高分析数据。在项目根目录运行下方命令即可重绘谱面。三个视频共用同一份 1080p60 画面，分别复制对应版本的音轨。

```powershell
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.11/compose.py D:/temp/codex/kaisei-v411
```

看 **01:40** 的「さよなら」时，可以沿薄荷色音高线核对唱词。主唱、三吉他、贝斯、鼓点和和弦名每帧向左移动 3 像素，同屏约 8.74 秒。音符按录音时间穿过判定线。吉他谱在声部展开、收起时以 1/16 像素精度绘制音高。鼓组的圆点、菱形、叉号和圆环都按相同的横纵比例绘制。中段频谱用相邻读数的画面补出两次更新之间的一帧。[谱面合成代码](src/v4.11/compose.py)

### V4.9 和 V4.10

先准备下文的分析数据、`midi/快晴.pdf`、两份 V4.7 成片和原曲。两版以 `output/V4/V4.7` 里的正片作为画面底稿，在原编曲区重建磨砂底纹后按 60 Hz 重画乐器。回听从 V4.7 的纯合成音频加入一次延迟。V4.10 还会调用 Three.js 重绘片头署名、雨中露台和片尾署名所在的镜头。默认使用 NVENC，CPU 编码可在渲染命令后加 `--encoder cpu`。

```powershell
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.9/render.py D:/temp/codex/kaisei-v49
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.9/compare.py
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.10/compose.py D:/temp/codex/kaisei-v410
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf --with scipy python -B src/v4.10/vocal_replay.py D:/temp/codex/kaisei-v410-vocal
```

### V4.7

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

《快晴》词曲为 Orangestar，本片使用初音ミク演唱版本。工程中的 IA 版 MV 用作视觉参考。三吉他扒谱作者为財前瑞樹。V4.10 的 PV 制作署名为 GPT-6.2/6.3-Astra in Codex CLI。原曲、录音、原 MV、美术、歌词、翻译、谱面及字体的版权归各自原作者或权利人所有。工程归档仅用于保存本次制作，素材再次使用或分发须遵循原权利人的授权。

[初音ミク版音源](https://music.163.com/song?id=502455387) · [財前瑞樹三吉他教学](https://www.youtube.com/watch?v=3eiqCmoDve8) · [作者分享的 TAB](https://drive.google.com/file/d/12rio75uE88VxbuJC1SliFAGWzAsiMWu7/view)
