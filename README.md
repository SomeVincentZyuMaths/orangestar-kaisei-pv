# 快晴 · Kaisei

[![Three.js](https://img.shields.io/badge/three.js-20242a?logo=threedotjs&logoColor=white)](https://threejs.org)
[![WebGL](https://img.shields.io/badge/WebGL-8e292d?logo=webgl&logoColor=white)](https://www.khronos.org/webgl/)
[![Node.js](https://img.shields.io/badge/Node.js-386842?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Python](https://img.shields.io/badge/Python-356488?logo=python&logoColor=white)](https://www.python.org)
[![OpenCV](https://img.shields.io/badge/OpenCV-4e558f?logo=opencv&logoColor=white)](https://opencv.org)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-326637?logo=ffmpeg&logoColor=white)](https://ffmpeg.org)

**[▶ 播放 MV](https://somevincentzyumaths.github.io/orangestar-kaisei-pv/#mv)　·　[自由探索海边小镇](https://somevincentzyumaths.github.io/orangestar-kaisei-pv/#explore)**　·　[本地启动](#v6-本地启动) · [场景设计与运镜](#场景设计与运镜) · [无字剧照](#无字剧照) · [历代封面](#历代封面) · [B站投稿简介](#b站投稿简介)

**Orangestar feat. 初音ミク · V6.0 编曲可视化 PV 与可漫游小镇 · 离线成片 1080p / 60 fps**

[![快晴 V6.0 双入口，黄昏的红带灯塔与橙帆](docs/preview/v6/home.webp)](https://somevincentzyumaths.github.io/orangestar-kaisei-pv/)

试着在 **02:29** 按下「走进这里」。歌词和谱面退去，风铃接过初音的旋律。抬头能看见吊灯后面的铁架和陶盆。穿过拱洞，沿蓝顶长阶一直下到海边。想听刚才那句，按右上角「回到 MV」，歌曲就从离开的那一秒接着唱。

公开页默认播放合成回听。点「选取本地原曲」，选择约 4 分 24 秒的《快晴》初音ミク版，文件由浏览器在本机读取。已有原曲时，**MV 用原唱，散步用风铃、三把吉他与贝斯**。从片尾点「留在小镇」，会站在夕照的长椅旁，回听从头循环。

## V6 小镇漫游

| 从雨巷认路 | 坐渡船靠岸 |
| --- | --- |
| ![雨巷内打开地图，海边主路和山道环线通向同一座木栈桥](docs/preview/v6/plan.webp) | ![从小渡船越过水面，左边是双帆，前面是红带灯塔与守塔屋](docs/preview/v6/crossing.webp) |

- **沿街去海边**　从雨巷走过风铃店、穿街拱廊、长椅和放晴广场，沿石阶往下，在靠右的木栈桥尽头乘船。单程约 16 秒，途中可以回望钟楼，也可以点「直接靠岸」。
- **走上山再回来**　从风铃店和拱廊之间拐上山道，经花架露台下蓝顶长阶，绕回钟楼和码头。地图上的点和下方 12 个地标都能直接前往。
- **随时回看**　点「回看此镜头」看一小段原运镜，风铃回听继续播放。回到 MV 时恢复原来的进度与播放或暂停状态。音量和静音设置在两种模式间共用。

| 设备 | 行走与环视 | 其他操作 |
| --- | --- | --- |
| 键盘和鼠标 | WASD 移动，拖动环视，滚轮调整视角，Shift 快走 | 方向键前进、后退和转向，E 乘船或靠岸，Esc 关闭地图或停止回看 |
| 触屏 | 左手摇杆行走，右手滑动环视 | 点左上角选地点或天气，横屏看全幅 |
| MV | 空格播放或暂停，方向键前后跳 5 秒 | M 静音，F 全屏，右下角切换听法 |

[小镇设计图和场景尺寸](<docs/V6 海边小镇与双模式规划.md>) · [地图与路线](src/v6/paths.js) · [步行与渡船](src/v6/walk.js) · [音频切换](src/v5/player.js)

### 从同一个镜头走到背面

| 00:32 · 金鱼风铃 | 01:02 · 雨巷 |
| --- | --- |
| ![玻璃罩前的内绘金鱼、铜结、振管与短册](docs/preview/v6/chime.webp) | ![沿街窗格、瓦檐、花盆和电线倒映在铺石上](docs/preview/v6/lane.webp) |

玻璃罩直径缩到 16 厘米，同时把镜头推近，保持原来的画面占比。挂绳带动玻璃，振管与短册稍晚回摆。听到 00:32.60 的第三次重音，口沿的水珠落下。沿街的 16 栋店屋用了四种门面，瓦口下能看见檐槽和支架，窗后还有一排器皿。[玻璃与金鱼](src/v6/chime.js) · [街屋、树枝与电杆](src/v6/street.js)

![01:41 放晴，纸飞机越过旗绳，四语歌词、初音音高线与器乐声部同步](docs/preview/v6/chorus.webp)

**01:40 的「さよなら」**。光先滑过地面的罗盘，唱到「ら」时，天空从暖灰转成蓝色。旗绳下移后，白纸的折线留在天光里。片尾纸飞机从海上飞回来，会在同一根绳子前微微抬头，越过去再落回长椅。[飞行修正](src/v6/town.js) · [临海建筑与码头](src/v6/quay.js)

| 02:29 · MV 里的花架 | 站在拱廊下抬头 |
| --- | --- |
| ![两盆一槽的藤花与灯具，海天线在中间](docs/preview/v6/loggia.webp) | ![从散步视角看花盆底部的木托板、铁斜撑与挂灯](docs/preview/v6/porch.webp) |
| **山道上的小院** | **04:21 · 长椅** |
| ![沿山道上行，百叶窗下是砖砌花池和花枝](docs/preview/v6/stairs.webp) | ![夕照打亮纸飞机折痕，纸翼重新停在长椅上](docs/preview/v6/plane.webp) |

露台左边两只陶盆、右边一只长槽。藤从土里长出来，沿盆边翻下去，低灯挂在花架底下。回过头能看到柱廊和山道另一侧的屋顶。天气菜单提供檐雨、放晴、薄荷海、暮色、夕照五种光线。[花架剖面与藤蔓](src/v6/loggia.js) · [沿岸街景与山脊](src/v6/ward.js)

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

## V5.1 成片截帧

![快晴 V5.1 正片 01:50，纸飞机掠过双帆与灯塔，下方是四语歌词、人声音高、三把吉他、贝斯、鼓和频谱](docs/preview/v5.1/film-flight.webp)

**01:50**，初音唱到「じゃない」。顺着中间的判定线往下看，薄荷色人声和金色主音吉他同时亮起。金线下方的蓝色虚线是晚一拍的回声。

### 唱完四个音，天就晴了

**01:40.190**，初音唱出「さ」。纸飞机已经离开长椅，地面还映着阴天。唱到「な」，广场上的罗盘先亮起来。到 **01:41.174** 的「ら」，阳光越过屋脊，白墙和海面一起转蓝。四个假名从不同距离飞过相机，留在画面中间的四语歌词则让眼睛有个落点。

| 「さ」 01:40.20 | 「よ」 01:40.55 |
| :--- | :--- |
| ![雨后广场左边浮起第一个假名，纸飞机飞向彩旗](docs/preview/v5.1/film-sa.webp) | ![第二个假名升到棕榈树旁，前一个字开始掠过镜头](docs/preview/v5.1/film-yo.webp) |
| **「な」 01:40.95** | **「ら」 01:41.50** |
| ![唱到な时，湿石板和罗盘已经有了暖色反光](docs/preview/v5.1/film-na.webp) | ![唱到ら时，蓝天刚从彩旗后面露出来，纸飞机升过屋顶](docs/preview/v5.1/film-ra.webp) |

<details>
<summary>再看八帧正片 · 从前奏的吉他回声，到最后一点混音余响</summary>

| 00:03 · 窗灯和曲名 | 00:40 · 玻璃风铃与主音吉他 |
| :--- | :--- |
| ![雨巷片头的快晴与 Orangestar 署名](docs/preview/v5.1/film-rain.webp) | ![风铃下的主音吉他和晚一拍的蓝色虚线](docs/preview/v5.1/film-lead.webp) |
| **02:22 · 吉他间奏，主唱行收起** | **03:16.50 · 从另一侧看见灯塔** |
| ![间奏时主唱行收起，空出的地方露出薄荷绿海面](docs/preview/v5.1/film-solo.webp) | ![暮色里灯塔挪到画面左边，英语歌词飞过海湾](docs/preview/v5.1/film-rose.webp) |
| **03:40 · 君は笑っていて** | **03:57.50 · 尾奏的三把吉他** |
| ![薄荷色人声音高线和云下的纸飞机](docs/preview/v5.1/film-smile.webp) | ![守塔屋与灯塔下方仍能读到三把吉他的长音](docs/preview/v5.1/film-beacon.webp) |
| **04:20 · 署名飞过广场** | **04:22 · 纸翼落在石凳上** |
| ![片尾署名掠过镜头，地面的罗盘再次出现](docs/preview/v5.1/film-return.webp) | ![纸飞机停回石凳，频谱只剩少量起伏](docs/preview/v5.1/film-rest.webp) |

</details>

## 场景设计与运镜

### 纸飞机和摄影机走了两条路

图里橙线是纸飞机，青线是摄影机。两条线上的空心点按同一组时刻取样。看最左边，纸飞机刚往前滑时，相机先退了一小段，给长椅留在画面里的时间。等到纸翼越过彩旗，镜头才追上去。

![纸飞机与摄影机的俯视航线和高度曲线，标出长椅、钟楼、双帆与灯塔，右侧是三个对应镜头](docs/preview/v5.1/flight-path.webp)

**01:44.64**，纸飞机离海面约 12.77 米。不到六秒，纸翼降到 4.36 米，镜头还在 5.73 米处，刚好能从上面看见折痕和海上的一条亮光。转弯时机翼先倾斜，镜头沿着更外侧的弧线跟过去。图上的位置按正片每秒 60 帧采样，船只定格在 01:50。[飞行曲线](src/v3.3/direction.js) · [海上跟拍](src/v5.1/channel.js)

### 为什么露台上挂了两盏灯

**00:50** 的镜头只拍到下面那盏黄铜灯。前奏里有九秒多，机位向右挪了 56 厘米，向前挪了 48 厘米。跟着灯框看，能发现它和远处的屋檐慢慢错开。到 **02:31**，画面上缘才露出更高的檐灯。两盏灯在平面上只错开约 25 厘米，到了侧立面，高低差就很显眼了。[露台结构](src/v3.7/overlook.js) · [灯和垂藤](src/v4.10/terrace.js) · [前奏机位](src/v4.10/direction.js)

| 02:31 · 透过拱墙看海 | 04:08 · 尾奏回到廊下 |
| :--- | :--- |
| ![画面左上露出高处的檐灯，垂藤下方还有一盏黄铜灯](docs/preview/v5.1/scene-threshold.webp) | ![廊下两盏灯隔着一层藤花，夕光铺在贝纹地坪上](docs/preview/v5.1/scene-afterglow.webp) |

![拱廊露台的切面平面图、正立面和左侧立面。橙色扇形标出 00:50 的相机视野，地面有贝纹拼花](docs/preview/v5.1/plan-terrace.webp)

### 从一条红带认出同一座灯塔

第一次出海时，灯塔在画面右边，隔着白帆也能看见塔身的红带。第二次飞回来，它到了左边。等尾奏靠近堤头，才看得清爬梯、圆窗、救生圈和守塔屋檐下的条纹雨篷。塔顶的红旗和屋前的小彩旗，接着广场上那串旗子的颜色。

<details>
<summary>打开灯塔三视图与 V5.0 / V5.1 同机位对照</summary>

![防波堤前段的屋顶平面、正立面和端立面，标出 12.89 米高的旗杆顶和守塔屋位置](docs/preview/v5.1/plan-jetty.webp)

两张三视图都由 Three.js 场景网格正投影生成。尺寸按模型中的米制坐标标注，露台以平台面为零，灯塔以海平面为零。剖面填充、拼花轮廓和引线在投影后绘制。

![三个时刻的海上建模对照，左侧为 V5.0，右侧为 V5.1，可比较岩岸、双帆船和守塔屋](docs/preview/v5.1/harbour-study.webp)

海水靠岸时逐渐透出青绿色，浪花沿着岬角的轮廓断开。纸飞机下面的亮光由许多短的反射拼成，远处的亮点会铺得宽一点，镜头一动就不容易闪烁。[堤岸与灯室](src/v3.8/coast.js) · [波光和回浪](src/v5.1/channel.glsl)

</details>

## 无字剧照

关掉空中飞字、歌词和编曲层，用 Three.js 在 3840 × 2160 重新拍摄，再按各自时刻调色。这里让纸飞机回到取景框中部，能看到正片给谱面让出的那部分景色。点击图片可看 1920 × 1080 的剧照。

| 00:03 · 雨落石板 | 00:20 · 窗前的紫阳花 |
| :--- | :--- |
| ![雨点在石板积水中打出圆环，木格窗和自行车倒映在水里](docs/preview/v5.1/scene-puddles.webp) | ![窗里透出的橙色暖光照在蓝紫色绣球花上](docs/preview/v5.1/scene-flowers.webp) |
| **00:32 · 金鱼风铃** | **00:50 · 廊下望海** |
| ![玻璃风铃里的金鱼花纹与垂下的纸签](docs/preview/v5.1/scene-chime.webp) | ![左上方垂下的黄铜灯和藤花，远处是云下的一线海光](docs/preview/v5.1/scene-porch.webp) |

**风先吹过纸签，后来才托起纸飞机。** 玻璃罩和纸签各有一个转轴。玻璃轻轻晃动，纸签摆得更远，两者换方向的时刻也稍微错开。窗下最近的那盆紫阳花有 12 团花球，每团由 38 朵小花围成，镜头靠近时能看见花瓣边缘接住窗光。[花和风铃](src/v3.5/garden.js) · [雨巷门面与自行车](src/v3.5/village.js)

<details>
<summary>广场到海湾 · 看彩旗、罗盘和纸翼如何引导视线（8 张）</summary>

| 01:29 · 拱门外的广场 | 01:31.50 · 长椅上的纸飞机 |
| :--- | :--- |
| ![从三道拱门下望向小镇和海面](docs/preview/v5.1/scene-arcade.webp) | ![长椅上的纸飞机朝向广场](docs/preview/v5.1/scene-bench.webp) |
| **01:40.95 · 石板先亮** | **01:41.60 · 蓝天越过屋脊** |
| ![广场地面的罗盘与第一束反光](docs/preview/v5.1/scene-before.webp) | ![积雨云散去，纸飞机飞过旗绳](docs/preview/v5.1/scene-after.webp) |
| **01:43.26 · 白墙与钟楼** | **01:50 · 两色三角帆** |
| ![冲出广场后从钟楼旁看向大海](docs/preview/v5.1/scene-roofs.webp) | ![橙帆与蓝帆之间，纸飞机的折痕迎着海面碎光](docs/preview/v5.1/scene-sails.webp) |
| **01:57.50 · 绕过灯塔前的帆船** | **02:11.60 · 翼尖贴近镜头** |
| ![镜头随纸翼倾斜，帆船和灯塔在左边短暂重叠](docs/preview/v5.1/scene-turn.webp) | ![纸飞机绕回岬角，折起的纸翼掠过薄荷绿海面](docs/preview/v5.1/scene-wing.webp) |

</details>

<details>
<summary>暮色与归航 · 同一张长椅上的两种光（6 张）</summary>

| 02:57 · 蓝顶下的长阶 | 03:08 · 云底的粉光 |
| :--- | :--- |
| ![露台下的台阶从两座蓝色穹顶之间通向大海](docs/preview/v5.1/scene-stairs.webp) | ![深蓝色云层下沿露出粉色夕光](docs/preview/v5.1/scene-blue-hour.webp) |
| **03:27 · 第二次出海** | **03:40 · 纸飞机迎着云隙** |
| ![夕光落到堤岸和塔顶，远处一只纸飞机划过](docs/preview/v5.1/scene-dusk.webp) | ![远处纸翼背光，天空映出玫瑰色](docs/preview/v5.1/scene-clouds.webp) |
| **03:57.50 · 堤头的灯塔** | **04:21.70 · 回到长椅** |
| ![暖色照在灯室、栏杆与堤岸外侧的岩块上](docs/preview/v5.1/scene-lighthouse.webp) | ![斜阳照亮落回原处的纸翼和长椅边缘](docs/preview/v5.1/scene-landing.webp) |

起飞和落地共用同一张长椅。开头，纸翼背后的石板上有积水。回来的时候，广场亮了起来，纸翼的折痕也被斜阳照亮。长椅边沿做了几层很窄的倒角，让镜头压低时还能看见一线亮边。[长椅](src/v4.2/bench.js) · [降落轨迹](src/v3.6/direction.js)

</details>

<details>
<summary>调色手稿 · 五个场景、四套色调和全曲分镜</summary>

从雨巷的琥珀窗光出发，唱到「ら」切进群青晴空。第一段人声收尾后，用 6.25 秒把海水推向薄荷绿。第二次出海前，云底逐渐转紫。最后从灯塔开始，让开头的暖光沿着海面回到长椅。下图的波形来自初音版录音，颜色沿着时间轴变化。[分镜与曲线](src/v5.1/storyboard.py) · [调色着色器](src/v5.1/grade.glsl)

![全曲色彩分镜和响度波形，依次为琥珀日照、群青晴空、薄荷汽水、绀青暮色和琥珀日照](docs/preview/v5.1/colour-script.webp)

![五行分别是雨巷、放晴、掠海、灯塔、尾奏，横向比较四套调色](docs/preview/v5.1/palettes.webp)

</details>

## 历代封面

### V5.1 投稿候选

| 01 · 群青掠海 | 02 · 暮色航迹 |
| :--- | :--- |
| ![群青海面上的白色快晴字样与纸飞机](docs/preview/v5.1/cover-01.webp) | ![紫色标题与晚霞里的纸飞机](docs/preview/v5.1/cover-02.webp) |
| **03 · 金鱼风铃** | **04 · 三把吉他** |
| ![竖排标题与金鱼玻璃风铃](docs/preview/v5.1/cover-03.webp) | ![编曲可视化封面，灯塔下是 01:50 的主唱、和弦与三把吉他](docs/preview/v5.1/cover-04.webp) |
| **05 · 夏日三景** | **06 · 灯塔来信** |
| ![雨巷、晴空和暮色的三联画](docs/preview/v5.1/cover-05.webp) | ![明信片式灯塔特写与日轮](docs/preview/v5.1/cover-06.webp) |
| **07 · 晴空钟楼** | **08 · 薄荷汽水** |
| ![白墙钟楼旁升起的纸飞机，左上方是深蓝色标题](docs/preview/v5.1/cover-07.webp) | ![薄荷绿海湾上的纸飞机近景](docs/preview/v5.1/cover-08.webp) |

<details>
<summary>V4.6 五张投稿封面与 V5.0 网页起始画面</summary>

| V4.6 · 纸飞机 | V4.6 · 从雨巷到晴天 |
| :--- | :--- |
| ![旧版纸飞机与石阶](docs/preview/v5.1/v46-cover-01.webp) | ![雨巷和长椅的上下分屏](docs/preview/v5.1/v46-cover-02.webp) |
| **V4.6 · 三把吉他** | **V4.6 · 雨后拱廊** |
| ![旧版吉他声部的谱面特写](docs/preview/v5.1/v46-cover-03.webp) | ![拱廊阴影下的青色广场](docs/preview/v5.1/v46-cover-04.webp) |
| **V4.6 · 青空灯塔** | **V5.0 · 浏览器播放器** |
| ![浅蓝天空、海面和远处的灯塔](docs/preview/v5.1/v46-cover-05.webp) | ![网页播放前的纸飞机迎着太阳和航迹云](docs/preview/v5/paper-flight.webp) |

[V4.6 封面原图](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.6) · [前三张的排版脚本](scripts/covers.py) · [追加的两张封面](scripts/extra_covers.py)

</details>

<details>
<summary>复现 V5.1 截帧、无字剧照、封面和设计图</summary>

[截帧和无字渲染](scripts/gallery_v51.py) · [封面排版](scripts/covers_v51.py) · [模型投影和相机采样](scripts/scene_views.mjs) · [三视图标注与航线](scripts/plans_v51.py)

在项目根目录运行。用 Windows、Node.js 24、uv 和 Chromium，先执行[本地启动](#v5-本地启动)里的前两条命令。无字剧照可以直接复用公开播放器的 Three.js、时间轴和频谱。只想拍这 20 张图，给下面第一条 Python 命令加上 `--only scenes` 即可。

完整流程还需 FFmpeg、GitHub CLI、`src/assets/fonts/ShipporiMincho-Bold.ttf` 和 Windows 字体 Noto Sans SC、Noto Serif SC、Georgia、Consolas。把 `快晴 V5.1 - 全片.mp4` 及三张调色与建模对照 JPG 放在 `output/V5/V5.1/`。

```powershell
$work = 'D:/temp/codex/kaisei-gallery'
uv run --no-project --with pillow --with opencv-python-headless python -B scripts/gallery_v51.py $work
uv run --no-project --with pillow --with opencv-python-headless python -B scripts/covers_v51.py $work
uv run --no-project --with pillow --with opencv-python-headless python -B scripts/plans_v51.py $work
```

第一行 Python 命令可加 `--only film` 只截正片，或加 `--only scenes` 只拍无字剧照。`--only archives` 从 V4.6 Release 取回旧封面。`--only studies` 将现有的三张对照图缩成网页预览，原图由[建模和调色对照脚本](src/v5.1/proofs.py)与[全曲分镜脚本](src/v5.1/storyboard.py)生成。

预览图写入 `docs/preview/v5.1/`。投稿用的 1920 × 1080 JPG 和 3200 × 2220 PNG 设计图分别输出到 `output/V5/V5.1/封面/` 和 `output/V5/V5.1/场景设计/`。重拍前换一个空的工作目录，以免复用上次的场景底图。

</details>

## 观看和回听

浏览器实时绘制 Three.js 场景和四语歌词。右下角可在风铃主旋律、三吉他与贝斯两种合成回听之间切换。想听初音ミク原唱，选「选取本地原曲…」并打开约 4 分 24 秒的同版录音。文件只在浏览器本地读取。[在线播放 V6.0](https://somevincentzyumaths.github.io/orangestar-kaisei-pv/) · [V4.7 成片](https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv/releases/tag/v4.7)

### V6 本地启动

准备 Node.js 24、npm、curl、uv 和支持 WebGL 2 的浏览器。在仓库根目录构建与 GitHub Pages 相同的公开目录。首次构建需要下载 Three.js、Python 依赖和约 17 MB 的 V5 播放数据包，构建脚本会核对数据包的 SHA-256。V6 复用这套四语时间轴、谱面和两条合成回听，现场生成海湾、街区和全曲调色数据。

```sh
git clone https://github.com/SomeVincentZyuMaths/orangestar-kaisei-pv.git
cd orangestar-kaisei-pv
npm ci --prefix src/v3 --ignore-scripts --no-audit --no-fund
node src/v5/build.mjs --town --public
uv run --no-project python -B -m http.server 4186 --bind 127.0.0.1 --directory output/V6/V6.0/public
```

打开 [本地播放器](http://127.0.0.1:4186/) 或 [自由探索入口](http://127.0.0.1:4186/#explore)。两个地址会把对应的按钮放在前面，点击按钮开始。首次载入需要编译场景着色器。

把同版录音放在 `music/快晴 - Orangestar,初音ミク.mp3`，即可直接生成原唱版。切换版本时先停止上面的服务。重看时只需最后一行。

```sh
node src/v5/build.mjs --town
uv run --no-project python -B -m http.server 4186 --bind 127.0.0.1 --directory output/V6/V6.0/local
```

<details>
<summary>导出 V6.0 成片与无字剧照</summary>

在 Windows 上准备上述原唱版目录，以及 Chrome 或 Edge、硬件 AVC 编码器、FFmpeg 和 ffprobe。从仓库根目录运行，工作目录与输出目录放在同一个盘。

```sh
uv run --no-project --with pillow --with opencv-python-headless python -B src/v5.1/export.py D:/temp/codex/kaisei-print --town
uv run --no-project --with pillow --with opencv-python-headless python -B src/v5.1/export.py D:/temp/codex/kaisei-stills --town --clean --stills 32,62,101.38,149,227.3,261.8
```

三份 MP4 共用同一条 15,859 帧的画面，分别配原唱、风铃主旋律与三吉他贝斯、三吉他与贝斯，写入 `output/V6/V6.0/`。静帧位于第二条命令工作目录下的 `stills/`，去掉 `--clean` 可保留歌词和谱面。[构建脚本](src/v5/build.mjs) · [导出脚本](src/v5.1/export.py) · [Pages 工作流](.github/workflows/pages.yml)

</details>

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
