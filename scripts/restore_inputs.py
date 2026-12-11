"""Restore V4.6 release inputs into the checkout, preserving existing files."""
import hashlib
import shutil
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1]).resolve()
cache.mkdir(parents=True,exist_ok=True)
for asset in ('reference-inputs.zip','v46-render-inputs.zip'):
    archive = cache / asset
    if not archive.exists():
        subprocess.run(['gh','release','download','v4.6','--repo','SomeVincentZyuMaths/orangestar-kaisei-pv',
                        '--pattern',asset,'--dir',str(cache)],check=True)
    with ZipFile(archive) as data:
        for member in data.infolist():
            target = (root/member.filename).resolve()
            if not target.is_relative_to(root):raise ValueError(member.filename)
            if target.exists():
                with target.open('rb') as old, data.open(member) as saved:
                    if hashlib.file_digest(old,'sha256').digest()!=hashlib.file_digest(saved,'sha256').digest():
                        raise FileExistsError(f'Existing file differs: {target}')
                continue
            target.parent.mkdir(parents=True,exist_ok=True)
            with data.open(member) as src, target.open('xb') as dst:
                try:shutil.copyfileobj(src,dst)
                except BaseException:
                    dst.close()
                    target.unlink()
                    raise
