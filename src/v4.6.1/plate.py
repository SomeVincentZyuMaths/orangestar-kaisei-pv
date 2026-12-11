"""Render resumable native 60 Hz reels; place temporary reels on the output drive."""
import argparse
import subprocess
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('work',type=Path)
parser.add_argument('three',type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[2]
work=args.work.resolve()
work.mkdir(parents=True,exist_ok=True)
duration=264.308027
plan=[9,10]+[i for i in range(27) if i not in (9,10)]
for index in plan:
    start=index*10
    end=min(start+10,duration)
    path=work/f'shot-{index:02}.mp4'
    if path.exists():continue
    cmd=['node','src/v3/render.mjs','--version','4.2','--apricot-world-plate','--picture-reel','--fps','60',
         '--start',str(start),'--end',str(end),'--three-dir',str(args.three.resolve()),
         '--work-dir',str(work/'capture'),'--out',str(path)]
    for attempt in range(3):
        if subprocess.run(cmd,cwd=root).returncode==0:break
    else:raise RuntimeError(f'Failed reel {index}')
manifest=work/'reels.txt'
manifest.write_text(''.join(f"file shot-{i:02}.mp4\n" for i in range(27)),encoding='ascii')
subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','1','-i',str(manifest),'-c','copy',str(work/'world.mp4')],check=True)
