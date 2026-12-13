"""Build an offline, frame-matched V4.7 / V4.9 listening guide from both masters."""
from base64 import b64encode
import json

import cv2

from render import FILM, TARGET, REPLAY, OUTPUT, still, check
from score import ROOT

SCENES = [
    (40.4, 645, '一拍之后', '主音弹完，回声从哪里接上？',
     '金色 Lead 在 00:40.14 弹出 E♭5、F5、E♭5。再往下看，蓝色虚线按同样的起伏晚一拍经过判定线。172 BPM 下相差约 349 毫秒。Voicing 则把同时响起的伴奏吉他音写成和弦。',
     '三把吉他的音符来自財前瑞樹的翻弹 TAB。Delay 1/4 用主音模拟一次回声，依据是谱作者说明和录音中相隔一拍的相关峰。回声仍属于主音吉他。',
     [(67,680,1707,42),(66,757,1296,34)],'synth-riff',
     '三遍纯合成短句依次为干声、加入一拍回声、升两个半音后加回声。'),
    (101.9, 553, '长音下方', '在「さよなら」的长音下面听 C5',
     '薄荷线是初音的主旋律。留意下方约 0.47 秒的粉色短线。第一段副歌里，01:41.74、01:47.32 和 01:52.91 三处都出现了相似的低声部线索。',
     '压低主唱的谐波后，人声分轨里还留有接近 523、1046 和 1570 Hz 的频率。它们可能来自和声，也可能混入伴奏。Harmony est. 只标出候选位置。',
     [(70,660,174,36),(810,613,157,53)],'synth-voice',
     '纯合成示意，第一遍只演奏主唱音高，第二遍在长音下加入假设的 C5。'),
    (145.28, 649, '十二下过门', '同一串起音，从军鼓落到通鼓',
     '从 02:24.45 开始数十二下，间隔约 116 毫秒。前六下是金色菱形，接下来四下偏左、最后两下偏右，分别画成青绿色和蓝色圆环。切到 V4.7 可以看到原先的军鼓与镲片重叠。',
     '鼓分轨中三组响声的低频峰约为 202、150、90 Hz。结合起音和声像，全曲标出 49 个通鼓候选。圆环分两档音色，鼓的实际数量仍未知。',
     [(66,912,187,32),(652,886,346,59)],'synth-fill',
     '纯合成示意，第一遍用固定鼓声，第二遍按十二下各自的频峰改变鼓声。'),
    (164.5, 575, '八度齐奏', '两个声部一起走，为什么只写一个音名？',
     '看粉橙色 Backing 的两条线。它们同时换音，彼此相隔一个八度。判定线上写着 C♯ oct.，左右能看到 B、D♯ 和 E 的同类奏法。',
     'Voicing 只解释此刻伴奏吉他实际弹出的音。对于八度叠奏，单凭这一把吉他无法判断完整和弦的大小调性质。',
     [(738,590,182,47),(742,748,177,110)],None,None),
    (220.4, 574, '短句再现', '同一句吉他，三分钟后高了一个全音',
     '回到 00:40 的第一组看一眼，再切回来。前奏 E♭5、F5、E♭5、B♭4、C5、B♭4 变成 F5、G5、F5、C5、D5、C5。伴奏也从 D♭sus2、A♭、E♭7、Fm7 移到 E♭sus2、B♭、F7、Gm7。',
     '按 TAB 中连续六个音的音高与节奏比对，原音型 36 次，升高两个半音的音型 18 次。每行的纵向范围随乐句调整，比较音高时可对照和弦名。',
     [(808,607,348,110)],None,None)
]


def media_url(content,mime):
    return 'data:'+mime+';base64,'+b64encode(content).decode('ascii')


def picture(frame):
    ok,data = cv2.imencode('.webp',frame,[cv2.IMWRITE_WEBP_QUALITY,94])
    if not ok:
        raise RuntimeError('Could not encode a frame')
    return media_url(data,'image/webp')


def scenes():
    for seconds,y,short,title,body,source,boxes,audio,note in SCENES:
        before = still(FILM,seconds)
        after = still(TARGET,seconds)
        tag = f'{int(seconds//60):02}:{seconds%60:05.2f}'
        preview = cv2.resize(after[0:454,348:1572],(400,148),interpolation=cv2.INTER_AREA)
        item = dict(time=seconds,tag=tag,short=short,title=title,body=body,source=source,
                    thumb=picture(preview),old=picture(before[y:y+336]),new=picture(after[y:y+336]),
                    boxes=[(x,top-y,w,h) for x,top,w,h in boxes])
        if audio:
            demo = ROOT/'temp/kaisei-score-study/review'/(audio+'.wav')
            if demo.is_file():
                item.update(demo=media_url(demo.read_bytes(),'audio/wav'),note=note)
        yield item


PAGE = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>快晴 · V4.7 与 V4.9 编曲变化对照</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#10232d;color:#f8f2e6;font:16px/1.65 "Microsoft YaHei",sans-serif}
main{width:min(1340px,94vw);margin:26px auto 48px}
h1,h2{font-family:Georgia,"Noto Serif SC",serif;line-height:1.32;margin:0}
h1{font-size:clamp(23px,3vw,36px)} h2{font-size:clamp(20px,2.1vw,29px)}
small,.muted{color:#a8c4ca;font-size:14px}small{font-family:Georgia,serif;letter-spacing:.05em}
button{cursor:pointer;color:inherit;background:#213c49;border:1px solid #476470;padding:8px 16px;font:inherit;border-radius:6px}
button[aria-pressed=true],button.primary{background:#ffcb8f;border-color:#ffcb8f;color:#1d3037}
button:hover,button:focus-visible{outline:2px solid #9fe0d2;outline-offset:2px}
nav{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin:20px 0}
nav button{padding:0;overflow:hidden;text-align:left;line-height:1.35}
nav img{width:100%;height:clamp(56px,7vw,102px);object-fit:cover;display:block}
nav span{display:block;padding:9px;font-size:15px}
b{font-family:Georgia,serif;font-variant-numeric:tabular-nums}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.row h2{flex:1 1 440px}
label{font-size:14px}input{accent-color:#ff8378}
figure{margin:14px 0;position:relative}
#frame{width:100%;display:block}
.mark{position:absolute;box-shadow:0 0 0 2px #ff6c61,0 0 0 3px #1a2227a8;border-radius:5px;pointer-events:none}
article{display:grid;grid-template-columns:1.15fr 1fr;gap:30px;padding-top:8px}
p{margin:0 0 13px}audio{width:100%;height:36px}
footer{margin-top:22px;padding-top:12px;border-top:1px solid #37515b}
dialog{width:min(1120px,96vw);padding:12px;color:inherit;background:#112936;border:1px solid #527280;border-radius:10px}
dialog::backdrop{background:#020c12db}video{width:100%;display:block;max-height:72vh;background:black;margin-top:8px}
#dismiss{margin-left:auto} [hidden]{display:none!important}
@media(max-width:760px){article{display:block}nav{display:flex;overflow:auto;padding:5px}nav button{min-width:140px}
section{overflow:auto}figure{min-width:980px}.row button{padding:6px 10px}aside{margin-top:15px}}
</style></head>
<body><main>
<small>Orangestar feat. 初音ミク &nbsp; / &nbsp; 172 BPM</small>
<h1>快晴 · V4.7 与 V4.9 编曲对照</h1>
<nav aria-label="选择片段"></nav>
<div class="row"><h2 id="title"></h2>
<button id="old">V4.7</button><button id="new">V4.9</button>
<label><input type="checkbox" id="marks" checked>标出变化</label></div>
<section><figure><img id="frame" alt=""><div id="markers"></div></figure></section>
<article><div><p id="body"></p>
<div class="row"><button class="primary" id="film">播放正片片段</button><button id="replay">听三吉他与贝斯</button></div>
</div><aside><p class="muted" id="source"></p><div id="synth">
<audio id="audio" controls preload="none"></audio><div class="muted" id="note"></div></div></aside></article>
<footer class="muted">对照图来自两版成片的同一帧。正片使用原曲，回听只有三吉他、估计贝斯及模拟回声。两份 V4.9 视频请与此页放在同一文件夹。</footer>
</main>
<dialog><div class="row"><b id="now"></b><button id="again">重播片段</button><button id="dismiss">关闭</button></div>
<video controls playsinline></video><p id="error" role="alert"></p></dialog>
<script>
const scenes=__DATA__;
const byId=id=>document.getElementById(id);
const player=document.querySelector('video'),modal=document.querySelector('dialog');
const nav=document.querySelector('nav'),audio=byId('audio');
let index=0,version='new';
function display(which){
  version=which;
  const scene=scenes[index];
  byId('frame').src=scene[which];
  byId('frame').alt=scene.tag+' '+byId(which).textContent+' '+scene.short;
  for(const key of ['old','new'])byId(key).setAttribute('aria-pressed',key===version);
  byId('markers').hidden=which==='old'||!byId('marks').checked;
}
function select(i){
  index=i;
  const scene=scenes[i];
  [...nav.children].forEach((button,j)=>button.setAttribute('aria-pressed',i===j));
  for(const key of ['title','body','source'])byId(key).textContent=scene[key];
  byId('markers').replaceChildren(...scene.boxes.map(([x,y,w,h])=>{
    const mark=document.createElement('div');
    mark.className='mark';
    Object.assign(mark.style,{left:x/19.2+'%',top:y/3.36+'%',width:w/19.2+'%',height:h/3.36+'%'});
    return mark;
  }));
  audio.pause();
  byId('synth').hidden=!scene.demo;
  if(scene.demo){audio.src=scene.demo;byId('note').textContent=scene.note;}
  display(version);
}
scenes.forEach((scene,i)=>{
  const button=document.createElement('button');
  const img=new Image();img.src=scene.thumb;img.alt='';
  const caption=document.createElement('span');
  caption.textContent=scene.tag+'  '+scene.short;
  button.append(img,caption);button.onclick=()=>select(i);nav.append(button);
});
for(const key of ['old','new'])byId(key).onclick=()=>display(key);
byId('marks').onchange=()=>display(version);
function playSection(){
  byId('error').textContent='';
  player.currentTime=scenes[index].time-2.1;
  player.play().catch(error=>{
    if(error.name!=='AbortError')byId('error').textContent='请检查同目录的视频文件，或使用支持 H.264 的浏览器打开。';
  });
}
function showMovie(file,name){
  audio.pause();
  byId('now').textContent='V4.9 · '+name+' · '+scenes[index].tag;
  modal.showModal();
  player.onloadedmetadata=playSection;
  player.src=file;
}
player.ontimeupdate=()=>{if(player.currentTime>=scenes[index].time+5.7)player.pause();};
player.onerror=()=>{byId('error').textContent='未能读取视频，请检查此页与视频是否在同一目录。';};
modal.onclose=()=>player.pause();
byId('dismiss').onclick=()=>modal.close();
byId('again').onclick=playSection;
byId('film').onclick=()=>showMovie('__MASTER__','正片');
byId('replay').onclick=()=>showMovie('__REPLAY__','纯合成回听');
select(0);
</script></body></html>"""


if __name__=='__main__':
    for path in (FILM,TARGET,REPLAY):
        check(path)
    page = PAGE.replace('__MASTER__',TARGET.name).replace('__REPLAY__',REPLAY.name)
    page = page.replace('__DATA__',json.dumps(list(scenes()),ensure_ascii=False))
    path = OUTPUT/'V4.9 编曲变化对照.html'
    path.write_text(page,encoding='utf-8')
    print(path)
