import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdir,mkdtemp,writeFile,copyFile,rename,rm} from 'node:fs/promises';
import path from 'node:path';

function execute(command,args,cwd) {
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd,stdio:'inherit',windowsHide:true});
    child.once('error',reject);
    child.once('exit',(code,signal)=>code===0?resolve():reject(Error(command+' exited '+(signal??code))));
  });
}

const concatInput=['-hide_banner','-loglevel','error','-nostdin','-y','-f','concat','-safe','1','-i','cuts.ffconcat'];
async function writeList(job,parts,fps){
  const list=['ffconcat version 1.0'];
  for(const {name,frames} of parts)list.push('file '+name,'duration '+(frames/fps).toFixed(9));
  await writeFile(path.join(job,'cuts.ffconcat'),list.join('\n')+'\n');
}
export async function exportPicture({entry,options,job,name,first,frames,fps,end}){
  const output=path.join(job,name);
  function capture(dir,file,begin,stop){
    const args=[entry,...options,'--picture-reel','--start',String(begin/fps),'--end',String(stop),
      '--work-dir',dir,'--out',file];
    return execute(process.execPath,args,process.cwd());
  }
  try{await capture(job,output,first,end);return;}
  catch(e){console.log('Reopening WebGL for '+name+' ('+e.message+')');}
  if(frames<=3*fps){await capture(job,output,first,end);return;}
  const recovery=await mkdtemp(path.join(job,'pickup-')),parts=[];
  try{
    for(let offset=0;offset<frames;offset+=3*fps){
      const size=Math.min(frames-offset,3*fps),part='part-'+parts.length+'.mp4';
      const stop=offset+size===frames?end:(first+offset+size)/fps;
      await exportPicture({entry,options,job:recovery,name:part,first:first+offset,frames:size,fps,end:stop});
      parts.push({name:part,frames:size});
    }
    await writeList(recovery,parts,fps);
    const joined=path.join(recovery,'joined.mp4');
    await execute('ffmpeg',[...concatInput,'-map','0:v:0','-c:v','copy','-an',joined],recovery);
    await rename(joined,output);
  }finally{await rm(recovery,{recursive:true,force:true,maxRetries:5,retryDelay:250});}
}

export async function muxPictureReels({job,parts,audio,output,first,count,fps,filmLabel}){
  const adjacent=path.join(path.dirname(output),'.'+randomUUID()+'.partial.mp4');
  const complete=path.join(job,'complete.mp4');
  try{
    await writeList(job,parts,fps);
    await execute('ffmpeg',[...concatInput,'-ss',String(first/fps),'-i',audio,'-map','0:v:0','-map','1:a:0',
      '-c:v','copy','-c:a','aac','-b:a','320k','-t',String(count/fps),'-metadata','title=快晴 · '+filmLabel,
      '-metadata','artist=Orangestar feat. 初音ミク','-movflags','+faststart+write_colr',complete],job);
    await mkdir(path.dirname(output),{recursive:true});
    try{await rename(complete,output);}
    catch(e){if(e.code!=='EXDEV')throw e;await copyFile(complete,adjacent);await rename(adjacent,output);}
    console.log(output);
  }finally{await rm(adjacent,{force:true}).catch(()=>{});}
}

// Every camera, material and sung cue is sampled by absolute song time.
// Short picture-only reels bound the lifetime of a headless WebGL context.
// The soundtrack is encoded directly from the source, once for the entire cut.
export async function exportReels({entry,argv,scratch,output,audio,first,count,fps,end,filmLabel}) {
  await mkdir(scratch,{recursive:true});
  const job=await mkdtemp(path.join(scratch,'reels-'));
  const options=[],overrides=new Set(['--out','--start','--end','--work-dir']);
  for(let i=0;i<argv.length;i++){
    if(overrides.has(argv[i]))i++;
    else options.push(argv[i]);
  }
  const parts=[],limit=10*fps;
  try{
    for(let offset=0;offset<count;offset+=limit){
      const frames=Math.min(limit,count-offset),slot=Math.floor(offset/limit);
      const name='picture-'+String(slot).padStart(3,'0')+'.mp4';
      const begin=(first+offset)/fps,stop=offset+frames===count?end:(first+offset+frames)/fps;
      console.log('Picture '+(slot+1)+'/'+Math.ceil(count/limit)+' | '+begin+'–'+stop+'s');
      await exportPicture({entry,options,job,name,first:first+offset,frames,fps,end:stop});
      parts.push({name,frames});
    }
    await muxPictureReels({job,parts,audio,output,first,count,fps,filmLabel});
  }finally{
    if(path.dirname(job)===scratch&&path.basename(job).startsWith('reels-'))
      await rm(job,{recursive:true,force:true,maxRetries:5,retryDelay:250}).catch(()=>{});
  }
}
