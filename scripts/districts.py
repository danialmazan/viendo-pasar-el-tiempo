from PIL import Image
import io,subprocess,json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
add=json.load(open('site/addresses.json'))
tiles={(x//4000*4000,y//4000*4000) for street in add.values() for _,x,y in street}
maps=json.load(open('site/maps.json'))
def download(p):
 year,x,y=p
 target=Path(f'site/img/{year}_district_{x}_{y}.webp')
 if target.exists():return
 a,b=440000+x,4474000+y
 name=maps[str(year)]['layer']
 url=f'https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ows?service=WMS&version=1.1.1&request=GetMap&layers={name}&styles=&format=image/jpeg&srs=EPSG:25830&bbox={a},{b},{a+4000},{b+4000}&width=1500&height=1500'
 data=subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','90',url])
 Image.open(io.BytesIO(data)).save(target,quality=74)
 print(target,flush=True)
print(len(tiles),flush=True)
with ThreadPoolExecutor(3) as pool:list(pool.map(download,[(y,x,z) for y in [2025,1978,1999] for x,z in sorted(tiles)]))
Path('site/districts.json').write_text(json.dumps(sorted(tiles)))
