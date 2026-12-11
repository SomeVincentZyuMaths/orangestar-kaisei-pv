import {spawnSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';

const rate=32000, fps=30;

// Pack the two stereo channels into one complex FFT. The mean power at k
// and its conjugate bin retains both channels, including out-of-phase notes.
function analyzer(size, pcm) {
  const real=new Float64Array(size),imag=new Float64Array(size),window=new Float64Array(size);
  const cos=new Float64Array(size/2),sin=new Float64Array(size/2),reverse=new Uint16Array(size);
  for(let i=0;i<size;i++){
    reverse[i]=(reverse[i>>1]>>1)|((i&1)*(size>>1));
    window[i]=.5-.5*Math.cos(2*Math.PI*i/(size-1));
  }
  for(let k=0;k<size/2;k++){cos[k]=Math.cos(2*Math.PI*k/size);sin[k]=-Math.sin(2*Math.PI*k/size);}
  const total=new Float64Array(size/2+2);
  return center=>{
    const start=center-size/2;
    for(let i=0;i<size;i++){
      const j=(start+i)*2, dest=reverse[i], gain=window[i];
      real[dest]=(pcm[j]??0)*gain;
      imag[dest]=(pcm[j+1]??0)*gain;
    }
    for(let width=2;width<=size;width*=2){
      const half=width/2,step=size/width;
      for(let offset=0;offset<size;offset+=width){
        for(let j=0;j<half;j++){
          const a=offset+j,b=a+half,k=j*step;
          const x=real[b]*cos[k]-imag[b]*sin[k], y=real[b]*sin[k]+imag[b]*cos[k];
          real[b]=real[a]-x;imag[b]=imag[a]-y;real[a]+=x;imag[a]+=y;
        }
      }
    }
    for(let k=0;k<=size/2;k++){
      const m=(size-k)%size;
      total[k+1]=total[k]+(real[k]**2+imag[k]**2+real[m]**2+imag[m]**2)/(.75*size*size);
    }
    return total;
  };
}

export async function writeSpectrum(audio,file,bands=80){
  if(bands!==80&&bands!==160)throw Error('Unsupported spectrum band count '+bands);
  const decoded=spawnSync('ffmpeg',['-nostdin','-v','error','-i',audio,'-map','0:a:0','-ac','2',
    '-ar',String(rate),'-f','f32le','pipe:1'],{maxBuffer:120*1024*1024,windowsHide:true});
  if(decoded.error||decoded.status!==0)throw decoded.error??Error(decoded.stderr.toString());
  const pcm=new Float32Array(decoded.stdout.buffer,decoded.stdout.byteOffset,decoded.stdout.length/4);
  const frames=Math.ceil(pcm.length/(2*rate)*fps)+1,db=new Float32Array(frames*bands);
  const edges=Array.from({length:bands+1},(_,i)=>40*(14600/40)**(i/bands));
  const detail=bands/80;
  for(const [lo,hi,size] of [[0,310,8192*detail],[310,2400,2048*detail],[2400,16000,1024*detail]]){
    const fft=analyzer(size,pcm),selected=[];
    for(let i=0;i<bands;i++){
      const mid=Math.sqrt(edges[i]*edges[i+1]);
      if(mid>=lo&&mid<hi)selected.push([i,edges[i]*size/rate+.5,edges[i+1]*size/rate+.5]);
    }
    for(let f=0;f<frames;f++){
      const sum=fft(Math.round(f*rate/fps));
      const at=x=>{const k=Math.floor(x);return sum[k]+(sum[k+1]-sum[k])*(x-k);};
      for(const [i,a,b] of selected)db[f*bands+i]=10*Math.log10(Math.max(1e-13,at(b)-at(a)));
    }
  }
  const ceiling=new Float32Array(bands),column=new Float32Array(frames);
  for(let i=0;i<bands;i++){
    for(let f=0;f<frames;f++)column[f]=db[f*bands+i];
    column.sort();ceiling[i]=Math.max(-39,Math.min(-13,column[Math.floor(frames*.96)]));
  }
  const packed=Buffer.alloc(12+frames*bands);
  packed.write('KSP1');packed.writeUInt16LE(bands,4);packed.writeUInt16LE(fps,6);packed.writeUInt32LE(frames,8);
  const level=new Float32Array(bands),raw=new Float32Array(bands);
  for(let f=0;f<frames;f++){
    for(let i=0;i<bands;i++)raw[i]=Math.max(0,Math.min(1,(db[f*bands+i]-ceiling[i]+34)/36))**1.55;
    for(let i=0;i<bands;i++){
      const v=.84*raw[i]+.08*(raw[Math.max(0,i-1)]+raw[Math.min(bands-1,i+1)]);
      level[i]+=(v-level[i])*(v>level[i]?.82:.31);
      packed[12+f*bands+i]=Math.round(255*level[i]);
    }
  }
  await writeFile(file,packed);
}
