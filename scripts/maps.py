from PIL import Image
import re,subprocess,io,json,concurrent.futures as cf
from pathlib import Path
native=Path('raw/registration')
native.mkdir(exist_ok=True,parents=True)
out=Path('site/img')
layers=['PLANO_GOMEZ_MORA_1622','PLANO_1656_TEXEIRA','1769_ESPINOSA_COLOR','1859_PLANO_ENSANCHE','Mosaico_IbanezIbero_1877_canalizaciones','1911_NUNEZ_GRANES','ORTO_1927_E10000_08_10','ORTO_1957_40000','ORTO_1978_E25000_40_10','ORTO_1999_15_20_v001','ORTO_2025_10_20']
meta={}
jobs=[]
for layer in layers:
 y=int(re.search(r'1[6789]\d\d|2025',layer)[0])
 w='ORTOFOTOS_COMPLETAS' if layer.startswith('ORTO') else 'CARTOTECA'
 box=list(map(float,re.findall(r'="([\d.]+)"',open('raw/'+('cart' if w=='CARTOTECA' else w)).read().split('<Name>'+layer+'</Name>')[1].split('BoundingBox CRS="EPSG:25830"')[1].split('/>')[0])))
 a,b,c,d=box
 meta[y]=dict(layer=layer,box=box,tiles=[])
 for size,ran,res in [(36000,[(-16000,-16000)],2200),(2000,[(i,j) for i in range(-4000,6000,2000) for j in range(-4000,6000,2000)],1600)]:
  for i,j in ran:
   x,z=440000+i,4474000+j
   if x>=c or z>=d or x+size<=a or z+size<=b:continue
   name=f'{y}_{i}_{j}'
   url=f'https://servpub.madrid.es/georaster/{w}/ows?service=WMS&version=1.1.1&request=GetMap&layers={layer}&styles=&format=image/png&transparent=true&srs=EPSG:25830&bbox={x},{z},{x+size},{z+size}&width={res}&height={res}'
   jobs.append((size,y,i,j,name,url))
def fetch(job):
 size,y,i,j,name,url=job
 f=(native if y in (1622,1927) else out)/(name+'.webp')
 if not f.exists():
  try:
   data=subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','90',url])
   im=Image.open(io.BytesIO(data)).convert('RGBA')
   if not im.getbbox():return
   im.save(f,quality=83 if abs(i)<=2000 and abs(j)<=2000 else 71)
  except Exception as e: raise RuntimeError(f'Could not build {name}') from e
 meta[y]['tiles'].append([i,j,size])
 print(name,f.stat().st_size,flush=True)
jobs.sort(key=lambda t:(-t[0],abs(t[2]+1000)+abs(t[3]+1000)))
with cf.ThreadPoolExecutor(4) as pool:list(pool.map(fetch,jobs))
Path('site/maps.json').write_text(json.dumps(meta))
