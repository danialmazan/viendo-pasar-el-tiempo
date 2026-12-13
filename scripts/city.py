import re,zipfile,json,struct,collections
from pathlib import Path
def records(file,suffix):
 z=zipfile.ZipFile('raw/'+file+'.zip')
 with z.open(next(n for n in z.namelist() if n.endswith(suffix))) as f:
  tail=''
  while data:=f.read(1024*1024):
   *items,tail=(tail+data.decode('latin1')).split('</gml:featureMember>')
   yield from items
names={}
points=collections.defaultdict(list)
for s in records('ad','.gml'):
 if '<AD:Address ' in s:
  x,y=map(float,re.search('<gml:pos>([^<]+)',s)[1].split())
  points[s.split('TN.28.900.')[-1].split('"')[0]].append([s.split('<AD:designator>')[-1].split('<')[0].strip(),round(x-440000),round(y-4474000)])
 elif '<AD:ThoroughfareName ' in s:
  names[s.split('TN.28.900.')[1].split('"')[0]]=s.split('<GN:text>')[1].split('<')[0].strip()
addresses={names[k]:v for k,v in points.items() if k in names}
print(len(addresses),sum(map(len,addresses.values())),flush=True)
Path('site/addresses.json').write_text(json.dumps(addresses,separators=(',',':')))
dates={}
for s in records('bu','.building.gml'):
 m=re.search('<bu-core2d:beginning>([0-9]{4})-',s)
 if m:dates[s.split('<base:localId>')[1].split('<')[0]]=int(m[1])
print(len(dates),flush=True)
tiles=collections.defaultdict(bytearray)
count=0
for s in records('bu','.buildingpart.gml'):
 year=dates.get(s.split('<base:localId>')[1].split('_part')[0])
 m=re.search('numberOfFloorsAboveGround>([0-9]+)<',s)
 if not year or not m or not 0<int(m[1])<100:continue
 for p in s.split('<gml:PolygonPatch>')[1:]:
  rings=re.findall('<gml:posList[^>]*>([^<]+)',p)
  if not rings:continue
  x,y=map(float,rings[0].split()[:2])
  i,j=int((x-440000)//500),int((y-4474000)//500)
  vals=[year,int(m[1]),len(rings)]
  for ring in rings:
   a=[round((float(n)-(4474000+j*500 if k%2 else 440000+i*500))*10) for k,n in enumerate(ring.split()[:-2])]
   vals.extend([len(a)//2,*a])
  if min(vals)<-32768 or max(vals)>32767:continue
  tiles[f'{i}_{j}']+=struct.pack('<%dh'%len(vals),*vals)
  count+=1
for key,data in tiles.items():Path('site/city/'+key+'.bin').write_bytes(data)
Path('site/city.json').write_text(json.dumps(list(tiles)))
print(count,len(tiles))
