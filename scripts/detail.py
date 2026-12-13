import json,subprocess,io
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from pathlib import Path
native=Path('raw/registration')
native.mkdir(exist_ok=True,parents=True)
def download(job):
 year,name,x,y=job
 target=(native if year==1927 else Path('site/img'))/f'{year}_detail_{x}_{y}.webp'
 if target.exists():return
 a,b=440000+x,4474000+y
 w='ORTOFOTOS_COMPLETAS' if year>=1927 else 'CARTOTECA'
 url=f'https://servpub.madrid.es/georaster/{w}/ows?service=WMS&version=1.1.1&request=GetMap&layers={name}&styles=&format=image/png&transparent=true&srs=EPSG:25830&bbox={a},{b},{a+1000},{b+1000}&width=2400&height=2400'
 data=subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','120',url])
 Image.open(io.BytesIO(data)).save(target,quality=83)
 print(target,flush=True)
maps=json.load(open('site/maps.json'))
with ThreadPoolExecutor(3) as pool:list(pool.map(download,[(y,maps[str(y)]['layer'],x,z) for x in [0,-1000,1000] for z in [0,-1000,1000] for y in [1927,2025,1656]]))
