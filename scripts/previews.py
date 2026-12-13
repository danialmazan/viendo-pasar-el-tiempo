from PIL import Image
import json,sys
for y,entry in json.load(open('site/maps.json')).items():
 if sys.argv[1:] and y not in sys.argv[1:]: continue
 im=Image.new('RGBA',(1500,1500))
 for x,z,d in entry['tiles']:
  if d==2000:
   tile=Image.open(f'site/img/{y}_{x}_{z}.webp').resize((300,300),Image.Resampling.LANCZOS)
   im.paste(tile,((x+4000)*3//20,(4000-z)*3//20))
 im.save(f'site/img/{y}_preview.webp',quality=69)
