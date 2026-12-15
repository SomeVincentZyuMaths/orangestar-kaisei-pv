// In src/v3, run `npm ci`, then `node render.mjs` to export to the project's output folder.
// `node render.mjs --preview` serves the interactive film. --start and --end use song time in seconds.
import {createServer} from 'node:http';
import {createReadStream,existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,mkdtemp,rename,rm,access,stat,copyFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';

const here=path.dirname(fileURLToPath(import.meta.url)),project=path.resolve(here,'../..');
const require=createRequire(import.meta.url),argv=process.argv.slice(2);
const value=(flag,def)=>argv.includes(flag)?argv[argv.indexOf(flag)+1]:def;
const version=value('--version','3'),newArt=path.join(here,'../v3.1');
const looks=new Map([['3.2a1','赛璐璐 · 盛夏日照'],['3.2a2','赛璐璐 · 雨后逆光'],
  ['3.2b1','自然质感 · 盛夏日照'],['3.2b2','自然质感 · 雨后逆光'],['3.3','风过字间'],['3.4','雨巷向海'],['3.5','檐雨穿晴'],['3.6','雨声入海'],['3.7','追光出海'],['3.8','拱门外的晴海'],['4.0','雨落成谱'],['4.1','雨后声部'],['4.2','晴海归航']]);
const annotated=version==='4.2',vocalScore=version==='4.1'||annotated,ensemble=version==='4.0'||vocalScore,terrace=version==='3.8'||ensemble,reprise=version==='3.7'||terrace,longFilm=version==='3.6'||reprise,sculpted=version==='3.5'||longFilm,coastal=version==='3.4';
const bands=reprise?160:80;
const shortCut=coastal||version==='3.5',reels=coastal||sculpted,crossing=version==='3.3'||reels;
const look=looks.get(version),flight=version==='3.1'||Boolean(look);
if(!flight&&version!=='3')throw Error('Unknown film version '+version);
const preview=argv.includes('--preview'),key=randomUUID(),stem='快晴 - Orangestar,初音ミク';
const [width,height]=value('--size','1920x1080').split('x').map(Number);
const fps=Number(value('--fps',reels?30:24)),duration=264.308027;
const start=Number(value('--start',shortCut?67:0)),end=Number(value('--end',shortCut?127:duration));
if(!Number.isInteger(fps)||fps<1||fps>120||![width,height].every(x=>Number.isInteger(x)&&x>=64&&x%2===0)||!(start>=0&&end>start&&end<=duration+.001))throw Error('Invalid size, fps or time range');
const first=Math.round(start*fps),count=(Math.abs(end-duration)<.001?Math.ceil(end*fps):Math.round(end*fps))-first;
if(count<1)throw Error('Empty frame range');
const stills=argv.includes('--stills')?value('--stills','').split(',').map(Number):null;
if(stills?.some(t=>!(t>=0&&t<=duration)))throw Error('Invalid still time');
const segmentStamp=t=>String(Math.floor(t/60)).padStart(2,'0')+'m'+String(Math.floor(t%60)).padStart(2,'0')+'s'+(Number.isInteger(t)?'':String(Math.round((t%1)*1000)).padStart(3,'0'));
const isFull=start===0&&Math.abs(end-duration)<.001;
const filmLabel=look?'V'+version.toUpperCase()+' '+look:
  (flight?(isFull?'V3.1 三语飞行篇':'V3.1 三语飞行片段'):(isFull?'V3 Three.js 无人篇':'V3 Three.js 片段'));
const defaultName=longFilm&&isFull?'快晴 - '+look+' (V'+version+' 全片).mp4':
  '快晴 - '+(isFull?'海风折纸':segmentStamp(start)+'至'+segmentStamp(end))+' ('+filmLabel+').mp4';
const directories=crossing?['V'+version]:look?['V3.2',version.slice(-2).toUpperCase()]:[flight?'V3.1':'V3.0'];
const outputDir=path.join(project,'output',ensemble?'V4':'V3',...directories);
const output=path.resolve(value('--out',path.join(outputDir,defaultName)));
const shotDir=value('--still-dir','');
if(stills&&!shotDir)throw Error('--stills requires --still-dir');
const threeBuild=value('--three-dir',process.env.KAISEI_THREE_BUILD)||path.dirname(require.resolve('three'));
await access(path.join(threeBuild,'three.module.js'));
const scoreDir=value('--score-dir','');
const cleanScene=annotated && argv.includes('--clean-scene');
const sceneData=cleanScene ? value('--scene-data','') : '';
const job={first,count,fps,width,height,stills,printScore:Boolean(scoreDir)};
const audio=path.join(project,'music',stem+'.mp3'),font=path.join(here,'../assets/fonts/ShipporiMincho-Regular.ttf');
const tempName='orangestar-kaisei-v'+version.replace('.','');
const scratch=path.resolve(value('--work-dir',process.env.KAISEI_RENDER_TEMP||path.join(process.platform==='win32'?'D:/temp/codex':os.tmpdir(),tempName)));
const pictureReel=reels&&argv.includes('--picture-reel');
const webDir=value('--web-dir','');
const gradeDir=value('--grade-dir','');
if(scoreDir){
  const completeWorld=annotated && argv.includes('--summer-bay') && argv.includes('--coda-world-plate') && argv.includes('--rain-terrace');
  if(!completeWorld || !pictureReel || !gradeDir || webDir || preview || width!==1920 || height!==1080 || fps!==60)
    throw Error('Use src/v5.1/export.py for the 1080p60 score print');
}
if(webDir && (!annotated || !argv.includes('--coda-world-plate') || !argv.includes('--rain-terrace')))
  throw Error('The static player needs the complete V4.2 world and V4.10 terrace');
let spectrumFile=value('--spectrum-file',sceneData ? path.join(sceneData,'spectrum.bin') : '');
if(!webDir&&reels&&!pictureReel&&!preview&&!stills&&width*height>=1600*900&&count>12*fps){
  const {exportReels}=await import('../v3.4/export.mjs');
  let analysis;
  try{
    const options=[...argv];
    if(longFilm&&!spectrumFile){
      await mkdir(scratch,{recursive:true});
      analysis=await mkdtemp(path.join(scratch,'spectrum-'));
      spectrumFile=path.join(analysis,'music.bin');
      await (await import('../v3.6/spectrum.mjs')).writeSpectrum(audio,spectrumFile,bands);
      options.push('--spectrum-file',spectrumFile);
    }
    await exportReels({entry:fileURLToPath(import.meta.url),argv:options,scratch,output,audio,first,count,fps,end,filmLabel});
  }finally{if(analysis)await rm(analysis,{force:true,recursive:true});}
  process.exit(0);
}
if(!webDir)await mkdir(scratch,{recursive:true});
const temp=webDir||await mkdtemp(path.join(scratch,'render-'));
const partial=path.join(temp,'movie.partial.mp4');
const adjacent=path.join(path.dirname(output),'.'+path.basename(output,'.mp4')+'.'+key+'.partial.mp4');
let ff,ffDone,stderr='',browser,server,stopped=false,successful=false,lastActivity=Date.now(),started=Date.now(),reported=-1,port;
let committedFrames=0,packetQueue=Promise.resolve();
let resolveJob,rejectJob;const finished=new Promise((resolve,reject)=>{resolveJob=resolve;rejectJob=reject;});
finished.catch(()=>{});
const fixedFiles=new Map(['index.html','movie.js','geometry.js','harbor.js','direction.js','lettering.js','noise.glsl','sky.frag','paint.frag','paint.vert','finish.frag'].map(n=>['/'+n,path.join(here,n)]));
fixedFiles.set('/',path.join(here,'index.html'));fixedFiles.set('/font.ttf',font);fixedFiles.set('/audio.mp3',audio);
if(flight){
  fixedFiles.set('/direction.js',path.join(newArt,'camera.js'));
  fixedFiles.set('/base-direction.js',path.join(here,'direction.js'));
  fixedFiles.set('/lettering.js',path.join(newArt,'lettering.js'));
  fixedFiles.set('/airtype.js',path.join(newArt,'airtype.js'));
  fixedFiles.set('/bold.ttf',path.join(here,'../assets/fonts/ShipporiMincho-Bold.ttf'));
}
if(look){
  for(const name of ['lighting.js','light.glsl','paint.frag','sky.frag','finish.frag'])
    fixedFiles.set('/'+name,path.join(here,'../v3.2',name));
}
if(crossing){
  fixedFiles.set('/previous-camera.js',path.join(newArt,'camera.js'));
  fixedFiles.set('/previous-airtype.js',path.join(newArt,'airtype.js'));
  for(const name of ['direction.js','airtype.js','kite.js'])
    fixedFiles.set('/'+name,path.join(here,'../v3.3',name));
}
if(coastal){
  const art=path.join(here,'../v3.4');
  fixedFiles.set('/fold-direction.js',path.join(here,'../v3.3/direction.js'));
  fixedFiles.set('/crossing-type.js',path.join(here,'../v3.3/airtype.js'));
  for(const name of ['direction.js','airtype.js','shore.js','garden.js','memory.js','coastal-sky.glsl'])
    fixedFiles.set('/'+name,path.join(art,name));
  for(const name of ['alley','wet'])fixedFiles.set('/'+name+'.png',path.join(here,'../v2/assets',name+'.png'));
  for(const name of ['rain-ground','rain-bloom','bell-ground','bell-glass','cloudbank','surfaces','botany','elevations'])
    fixedFiles.set('/'+name+'.webp',path.join(art,'assets',name+'.webp'));
}
if(sculpted){
  const art=path.join(here,'../v3.5');
  for(const name of ['film.js','direction.js','airtype.js','village.js','garden.js','street-layout.js','light.glsl','sky.frag','paint.frag','finish.frag'])
    fixedFiles.set('/'+name,path.join(art,name));
  fixedFiles.set('/shore.js',path.join(here,'../v3.4/shore.js'));
  fixedFiles.set('/coast-camera.js',path.join(here,'../v3.4/direction.js'));
  fixedFiles.set('/fold-direction.js',path.join(here,'../v3.3/direction.js'));
}
if(longFilm){
  if(!webDir&&!spectrumFile){
    spectrumFile=path.join(temp,'music.bin');
    await (await import('../v3.6/spectrum.mjs')).writeSpectrum(audio,spectrumFile,bands);
  }
  for(const name of ['direction.js','airtype.js','score-scene.js','spectrum.glsl'])
    fixedFiles.set('/'+name,path.join(here,'../v3.6',name));
  fixedFiles.set('/spectrum.bin',path.resolve(spectrumFile));
}
if(reprise){
  for(const name of ['direction.js','airtype.js','spectrum.glsl','overlook.js'])
    fixedFiles.set('/'+name,path.join(here,'../v3.7',name));
  fixedFiles.set('/long-direction.js',path.join(here,'../v3.6/direction.js'));
  fixedFiles.set('/score-airtype.js',path.join(here,'../v3.6/airtype.js'));
  for(const name of ['light.glsl','paint.frag','sky.frag','finish.frag'])
    fixedFiles.set('/harbour33-'+name,path.join(here,'../v3.2',name));
}
if(terrace){
  const art=path.join(here,'../v3.8');
  fixedFiles.set('/reprise-direction.js',path.join(here,'../v3.7/direction.js'));
  for(const name of ['direction.js','terrace.js','terrace.glsl','surfaces.js','coast.js','coast.glsl','seawater.glsl'])fixedFiles.set('/'+name,path.join(art,name));
}
if(ensemble){
  const art=path.join(here,'../v4');
  fixedFiles.set('/original-score.js',path.join(here,'../v3.6/score-scene.js'));
  fixedFiles.set('/score-scene.js',path.join(art,'scene.js'));
  for(const name of ['arrangement.bin','world.glsl','spectrum.glsl'])fixedFiles.set('/'+name,path.join(art,name));
}
if(vocalScore){
  const art=path.join(here,'../v4.1');
  fixedFiles.set('/lettering.js',path.join(art,'layout.js'));
  fixedFiles.set('/lyric-fonts.js',path.join(newArt,'lettering.js'));
  for(const name of ['performance.bin','tracks.js','voices.js','spectrum.glsl'])
    fixedFiles.set('/'+name,path.join(art,name));
}
if(annotated){
  const art=path.join(here,'../v4.2');
  fixedFiles.set('/score-layout.js',fixedFiles.get('/lettering.js'));
  fixedFiles.set('/terrace-direction.js',fixedFiles.get('/direction.js'));
  fixedFiles.set('/lettering.js',path.join(art,'layout.js'));
  for(const name of ['direction.js','adaptive-score.js','vocal-words.js','materials.glsl','bench.js'])
    fixedFiles.set('/'+name,path.join(art,name));
}
if(annotated && argv.includes('--world-plate'))fixedFiles.set('/lettering.js',path.join(here,'../v4.5/world.js'));
if(annotated && (argv.includes('--red-world-plate')||argv.includes('--apricot-world-plate'))){
  fixedFiles.set('/lettering.js',path.join(here,argv.includes('--apricot-world-plate')?'../v4.6.1/world.js':'../v4.6/world.js'));
  fixedFiles.set('/plate-base.js',path.join(here,'../v4.5/world.js'));
}
if(annotated && argv.includes('--coda-world-plate')){
  fixedFiles.set('/lettering.js',path.join(here,'../v4.7/world.js'));
  fixedFiles.set('/plate-base.js',path.join(here,'../v4.5/world.js'));
}
const summerBay=annotated && argv.includes('--summer-bay');
const town=argv.includes('--town');
if(town){
  if(!summerBay || !argv.includes('--rain-terrace'))throw Error('V6 requires summer bay and rain terrace');
  for(const name of ['town.js','loggia.js','street.js','quay.js','paths.js','chime.js','walk.js','ward.js'])
    fixedFiles.set('/'+name,path.join(here,'../v6',name));
}
if(summerBay){
  for(const name of ['channel.js','channel.glsl'])
    fixedFiles.set('/'+name,path.join(here,'../v5.1',name));
}
if(sceneData)fixedFiles.set('/arrangement.bin',path.join(sceneData,'arrangement.bin'));
if(cleanScene)
  fixedFiles.set('/lettering.js',path.join(here,'../v5.1/clean.js'));
const rainTerrace=annotated && argv.includes('--rain-terrace');
if(rainTerrace){
  const art=path.join(here,'../v4.10');
  fixedFiles.set('/original-terrace.js',fixedFiles.get('/terrace.js'));
  fixedFiles.set('/original-direction.js',fixedFiles.get('/direction.js'));
  for(const name of ['terrace.js','direction.js','squall.glsl'])fixedFiles.set('/'+name,path.join(art,name));
}
if(scoreDir){
  for(const name of ['score.js','glass.js','header.js'])fixedFiles.set('/'+name,path.join(here,'../v5',name));
  for(const name of ['print.js','grade.js','grade.glsl'])fixedFiles.set('/'+name,path.join(here,'../v5.1',name));
  for(const name of ['font.woff2','bold.woff2','chinese.woff2','events.json','voice.bin','mix.bin','layout.bin','arrangement.bin','spectrum.bin'])
    fixedFiles.set('/'+name,path.join(scoreDir,name));
  for(const name of ['grades.json','curves.bin','palette.bin'])
    fixedFiles.set('/'+name,path.join(gradeDir,name));
}
if(reels&&!webDir&&!scoreDir&&!cleanScene){
  fixedFiles.set('/chinese.ttf',path.resolve(value('--zh-font',process.env.KAISEI_ZH_FONT||'C:/Windows/Fonts/NotoSerifSC-VF.ttf')));
  await access(fixedFiles.get('/chinese.ttf'));
}
for(const name of ['three.module.js','three.core.js'])fixedFiles.set('/three/'+name,path.join(threeBuild,name));
if(webDir){
  // Share the exact film module graph with the local renderer. Media and
  // subset fonts are supplied separately by the versioned V5 data pack.
  await mkdir(path.join(webDir,'three'),{recursive:true});
  for(const [url,source] of fixedFiles){
    if(!/\.(js|frag|vert|glsl)$/.test(url))continue;
    await copyFile(source,path.join(webDir,url.slice(1)));
  }
  const license=path.join(threeBuild,'LICENSE.txt');
  await copyFile(existsSync(license)?license:path.join(threeBuild,'../LICENSE'),path.join(webDir,'three/LICENSE.txt'));
  process.exit(0);
}
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.glsl':'text/plain','.frag':'text/plain','.vert':'text/plain','.ttf':'font/ttf','.mp3':'audio/mpeg','.png':'image/png','.webp':'image/webp'};
async function loadLrc(suffix) {
  const data=await readFile(path.join(project,'lyric',stem+suffix+'.lrc'),'utf8');
  return [...data.matchAll(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/gm)].map(m=>({t0:60*Number(m[1])+Number(m[2]),text:m[3].trim()}));
}
async function loadTiming(){
  if(scoreDir||sceneData)return JSON.parse(await readFile(path.join(scoreDir||sceneData,'timing.json'),'utf8'));
  const timingsFile=path.join(here,'../build/alignment.json');
  const timings=existsSync(timingsFile)?JSON.parse(await readFile(timingsFile,'utf8')):null;
  if(flight){
    const original=(await import('../v3.1/score.mjs')).buildScore(timings);
    return {lines:vocalScore?(await import('../v4.1/english.mjs')).withEnglish(original):original};
  }
  const [jp,zh,romaji]=await Promise.all(['','.zh','.romaji'].map(loadLrc));
  const lines=jp.map((s,i)=>{
    const match=timings?.find(l=>Math.abs(l.t0-s.t0)<.015);
    const next=jp[i+1]?.t0??s.t0+6;
    return {t0:s.t0,t1:Math.min(next,match?.t1??Math.min(next,s.t0+6.8)),ja:s.text,
      zh:zh.find(l=>Math.abs(l.t0-s.t0)<.015)?.text||'',romaji:romaji.find(l=>Math.abs(l.t0-s.t0)<.015)?.text||''};
  }).filter(l=>l.ja);
  return {lines};
}
const {lines,visualCredit:defaultCredit}=await loadTiming();
function stamp(t) {
  let ms=Math.round(t*1000);const h=Math.floor(ms/3600000);ms%=3600000;const m=Math.floor(ms/60000);ms%=60000;
  const two=x=>String(x).padStart(2,'0');return two(h)+':'+two(m)+':'+two(Math.floor(ms/1000))+','+String(ms%1000).padStart(3,'0');
}
async function subtitles(lang) {
  const zero=first/fps,last=(first+count)/fps;
  const cues=lines.filter(l=>l[lang]&&l.t1>zero&&l.t0<last).map((l,i)=>(i+1)+'\n'+stamp(Math.max(l.t0,zero)-zero)+' --> '+stamp(Math.min(l.t1,last)-zero)+'\n'+l[lang]+'\n');
  if(!cues.length)return null;
  const file=path.join(temp,lang+'.srt');await writeFile(file,cues.join('\n'));return file;
}
async function begin() {
  if(ff||stills)throw Error('Invalid stream');
  await mkdir(path.dirname(output),{recursive:true});
  const tracks=flight?[]:(await Promise.all(['zh','romaji'].map(subtitles))).filter(Boolean);
  const args=['-hide_banner','-loglevel','error','-nostdin','-y','-framerate',String(fps)];
  if(scoreDir)args.push('-r',String(fps),'-f','h264');
  else args.push('-f','mjpeg');
  args.push('-i','pipe:0');
  if(!pictureReel)args.push('-ss',String(first/fps),'-i',audio);
  for(const track of tracks)args.push('-f','srt','-i',track);
  args.push('-map','0:v:0');
  if(!pictureReel)args.push('-map','1:a:0');
  tracks.forEach((_,i)=>args.push('-map',String(2+i)+':s:0'));
  if(scoreDir)args.push('-c:v','copy','-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv');
  else args.push('-vf','scale=in_color_matrix=bt601:out_color_matrix=bt709:out_range=tv,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-g',String(fps*2),
    '-x264-params','colorprim=bt709:transfer=bt709:colormatrix=bt709','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709');
  if(!pictureReel)args.push('-c:a','aac','-b:a','320k');
  if(tracks.length){args.push('-c:s','mov_text');tracks.forEach((f,i)=>{
    const chinese=path.basename(f)==='zh.srt';
    args.push('-metadata:s:s:'+i,'language='+(chinese?'zho':'jpn'),'-metadata:s:s:'+i,'handler_name='+(chinese?'中文':'Romaji'),'-disposition:s:'+i,'0');
  });}
  args.push('-t',String(count/fps),'-metadata','title=快晴 · 海风折纸'+(flight?' V'+version.toUpperCase():'')+(look?' '+look:''),'-metadata','artist=Orangestar feat. 初音ミク','-movflags','+faststart+write_colr',partial);
  ff=spawn('ffmpeg',args,{stdio:['pipe','ignore','pipe'],windowsHide:true});
  ffDone=new Promise((resolve,reject)=>{ff.on('error',reject);ff.on('close',code=>code===0?resolve():reject(Error('ffmpeg '+code+': '+stderr)));});
  ffDone.catch(rejectJob);ff.stdin.on('error',e=>rejectJob(Error('Encoder input: '+e.message+' '+stderr)));
  ff.stderr.on('data',b=>{stderr=(stderr+b.toString()).slice(-3200);});
  console.log('Capture: '+width+'x'+height+', '+count+' frames at '+fps+' fps');
}
async function bytes(req,limit) {const parts=[];let size=0;for await(const b of req){size+=b.length;if(size>limit)throw Error('Request too large');parts.push(b);}return Buffer.concat(parts);}
function reply(res,status,body='ok',type='text/plain'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);}
async function handle(req,res) {
  const u=new URL(req.url,'http://localhost'),name=u.pathname;
  if(req.method==='GET'){
    if(sculpted && /\.(png|jpe?g|webp|avif|gif|ktx2?|exr|hdr|mp4)$/i.test(name))
      throw Error('Unexpected external visual in V'+version+' '+name);
    if(sculpted && argv.includes('--audit-assets')) console.log('GET '+name);
    if(name==='/job'){reply(res,200,JSON.stringify(job),'application/json');return;}
    if(name==='/timing.json'){
      const visualCredit=value('--visual-credit',defaultCredit);
      reply(res,200,JSON.stringify({lines,version,rainTerrace,summerBay,cleanScene,visualCredit,town}),'application/json');return;
    }
    const file=fixedFiles.get(name);if(!file){reply(res,404);return;}
    await access(file);res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
    if(name==='/audio.mp3'){
      const {size}=await stat(file),range=req.headers.range;
      res.setHeader('Accept-Ranges','bytes');
      if(range){
        const match=/^bytes=(\d+)-(\d*)$/.exec(range);
        const from=match?Number(match[1]):-1,to=match?.[2]?Math.min(size-1,Number(match[2])):size-1;
        if(from<0||from>=size||to<from){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return;}
        res.writeHead(206,{'Content-Range':'bytes '+from+'-'+to+'/'+size,'Content-Length':to-from+1});
        const slice=createReadStream(file,{start:from,end:to});res.on('close',()=>slice.destroy());slice.pipe(res);return;
      }
      res.setHeader('Content-Length',size);
    }
    const stream=createReadStream(file);stream.on('error',e=>res.destroy(e));stream.pipe(res);return;
  }
  if(preview||req.method!=='POST'||u.searchParams.get('key')!==key){reply(res,403);return;}
  lastActivity=Date.now();
  if(name==='/failure'){const err=(await bytes(req,12000)).toString();reply(res,200);rejectJob(Error(err));return;}
  if(name==='/ready'){console.log('Three.js GPU: '+(await bytes(req,2048)).toString());}
  else if(name==='/begin'){if(!ff)await begin();}
  else if(name==='/packet'){
    if(!ff)throw Error('Encoder not initialized');
    const from=Number(u.searchParams.get('from')),progress=Number(u.searchParams.get('frames'));
    if(!Number.isInteger(from)||!Number.isInteger(progress)||from<0||progress<=from||progress>count||progress-from>12)throw Error('Invalid batch range');
    const payload=await bytes(req,96e6);
    const append=packetQueue.then(async()=>{
      if(progress<=committedFrames)return;
      if(from!==committedFrames)throw Error('Frame sequence interrupted at '+committedFrames);
      await new Promise((resolve,reject)=>ff.stdin.write(payload,e=>e?reject(e):resolve()));
      committedFrames=progress;
      const step=Math.floor(10*progress/count);
      if(step>reported){reported=step;console.log(progress+'/'+count+' frames, '+Math.round((Date.now()-started)/1000)+'s');}
    });
    packetQueue=append;await append;
  }else if(name==='/still'){
    const i=Number(u.searchParams.get('i'));if(!Number.isInteger(i)||stills?.[i]===undefined)throw Error('Invalid still');
    await mkdir(shotDir,{recursive:true});
    await writeFile(path.join(shotDir,'frame-'+String(i).padStart(2,'0')+'-'+stills[i]+'.png'),await bytes(req,48e6));
  }else if(name==='/complete'){
    if(!stills){
      if(!ff||committedFrames!==count)throw Error('Incomplete video stream');
      ff.stdin.end();await ffDone;
      try {await rename(partial,output);}
      catch(e){if(e.code!=='EXDEV')throw e;await copyFile(partial,adjacent);await rename(adjacent,output);}
      console.log(output);
    }
    successful=true;reply(res,200);resolveJob();return;
  }else {reply(res,404);return;}
  reply(res,200);
}
const timer=setInterval(()=>{if(!preview&&Date.now()-lastActivity>(pictureReel&&ff&&!scoreDir?55000:150000))rejectJob(Error('Renderer stopped reporting progress'));},5000);
timer.unref();
try{
  server=createServer((req,res)=>handle(req,res).catch(e=>{
    if(req.aborted||e.code==='ECONNRESET'){res.destroy();return;}
    if(!res.headersSent)reply(res,500,e.message);else res.destroy();rejectJob(e);
  }));
  server.keepAliveTimeout=60000;
  server.listen(0,'127.0.0.1');await once(server,'listening');port=server.address().port;
  const base='http://127.0.0.1:'+port+'/';
  if(preview)console.log('Preview: '+base);
  else{
    const chrome=value('--browser',process.env.CHROME_PATH)||[
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'
    ].find(existsSync);
    if(!chrome)throw Error('Pass a Chromium executable with --browser');
    const args=['--headless=new','--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--no-first-run','--no-default-browser-check',
      '--disable-component-update','--disable-extensions','--disable-sync','--disable-crash-reporter','--disable-breakpad',
      '--user-data-dir='+path.join(temp,'browser'),'--disk-cache-dir='+path.join(temp,'disk-cache'),'--window-size=1280,720',base+'?key='+key];
    if(process.platform==='win32')args.unshift('--use-angle='+value('--angle','d3d11'));
    if(argv.includes('--angle'))args.unshift('--enable-unsafe-swiftshader');
    browser=spawn(chrome,args,{stdio:'ignore',windowsHide:true});
    browser.on('error',rejectJob);browser.on('exit',code=>{if(!stopped&&!successful)rejectJob(Error('Chromium exited '+code));});
  }
  process.once('SIGINT',()=>rejectJob(Error('Interrupted')));
  await finished;
}catch(e){console.error(e.stack||e);process.exitCode=1;}
finally {
  stopped=true;clearInterval(timer);
  if(ff&&!successful){ff.kill();await ffDone?.catch(()=>{});}if(browser)browser.kill();
  if(server){server.closeAllConnections();server.close();}
  if(!successful)await rm(adjacent,{force:true}).catch(()=>{});
  if(path.dirname(path.resolve(temp))===scratch&&path.basename(temp).startsWith('render-'))
    await rm(temp,{recursive:true,force:true,maxRetries:5,retryDelay:300}).catch(()=>{});
}
