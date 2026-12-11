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

`reference-inputs.zip` 含音频、参考 MV、封面、歌词、吉他 PDF 和转换得到的 MIDI。`v46-render-inputs.zip` 含用来重合成的 V4.4 底稿、分析数据及字体。仓库只跟踪源码、依赖清单与说明。网易云音频及歌词获取入口为 `scripts/download_ncm.js`；从工程根执行 `node scripts/download_ncm.js 502455387`。也可通过恢复脚本按归档路径取回视频、歌词与 MIDI。

## 署名及权利

重建 V4.6.1 时，先按上文恢复输入并安装 Three.js，再在项目根目录运行以下两条命令。单个镜头段完成后可以断点续渲；每次更改着色器或场景时使用新的工作目录。

```powershell
uv run --no-project python src/v4.6.1/plate.py "$work/native" src/v3/node_modules/three/build
uv run --no-project --with av --with opencv-python-headless --with pillow --with pymupdf python -B src/v4.5/render.py "$work/native/world.mp4" "$work/native" --v461
```

《快晴》词曲为 Orangestar，本片使用初音ミク演唱版本。工程中的 IA 版 MV 用作视觉参考。三吉他扒谱作者为財前瑞樹。PV 制作署名为 GPT-6.2-Astra in Codex。原曲、录音、原 MV、美术、歌词、翻译、谱面及字体的版权归各自原作者或权利人所有。工程归档仅用于保存本次制作，素材再次使用或分发须遵循原权利人的授权。

[初音ミク版音源](https://music.163.com/song?id=502455387) · [財前瑞樹三吉他教学](https://www.youtube.com/watch?v=3eiqCmoDve8) · [作者分享的 TAB](https://drive.google.com/file/d/12rio75uE88VxbuJC1SliFAGWzAsiMWu7/view)
