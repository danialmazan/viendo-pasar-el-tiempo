"""Generate additional LODs in the source grid. The 1927 flight goes through register.py. The renderer shifts 1957."""
import io,json,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
native=Path('raw/registration')
native.mkdir(exist_ok=True,parents=True)
from PIL import Image
root=Path('site')
maps=json.loads((root/'maps.json').read_text())
jobs=[]
for y in [1957,1927]:
 a,b,c,d=maps[str(y)]['box']
 for x,z in json.loads((root/'districts.json').read_text()):
  if x+440000<c and z+4474000<d and x+444000>a and z+4478000>b:
   jobs.append((y,x,z,4000,1800))
for x in [-1000,0,1000,2000]:
 for z in [-1000,0,1000,3000,4000,5000]:
  jobs.append((1957,x,z,1000,1700))
# Finer imagery around selected outer landmarks, in metres relative to the project origin.
for x,z,year in [(-6899, -4788, 1978), (-2741, -3115, 1978), (238, -4160, 1978), (4079, -2536, 1957), (5870, -151, 1978), (5621, 539, 1978), (5195, 6716, 1978), (-464, -8129, 1978), (3959, -6076, 1978), (8409, -1113, 1978), (9747, 8513, 1999), (7693, 5664, 1978), (-1215, 5010, 1978)]:
 for k in [2025,year]:
  if k==1957 or max(abs(x-1000),abs(z-1000))>3600:
   jobs.append((k,x-900,z-900,1800,2048))
def download(job):
 year,x,z,side,res=job
 name=maps[str(year)]['layer']
 key=f'{year}_fine_{x}_{z}_{side}'
 target=(native if year==1927 else root/'img')/(key+'.webp')
 if not target.exists():
  a,b=440000+x,4474000+z
  url=f'https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ows?service=WMS&version=1.1.1&request=GetMap&layers={name}&styles=&format=image/png&transparent=true&srs=EPSG:25830&bbox={a},{b},{a+side},{b+side}&width={res}&height={res}'
  data=subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','90',url])
  im=Image.open(io.BytesIO(data)).convert('RGBA')
  if not im.getbbox():return
  im.save(target,quality=80 if side==1000 else 69)
 print(key,flush=True)
 return [year,x,z,side,key]
with ThreadPoolExecutor(4) as pool:
 (root/'extra.json').write_text(json.dumps(list(filter(None,pool.map(download,reversed(jobs))))))
