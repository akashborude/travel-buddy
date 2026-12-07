import requests,json,time
from pathlib import Path
p=Path('tmp/trek-covers/research.json'); d=json.loads(p.read_text(encoding='utf-8'))
headers={'User-Agent':'TravelBuddy-Covers/1.0 (https://www.instagram.com/travelbuddy.pune/; photo attribution import)'}
for name in ['Ratangad monsoon filetype:bitmap','Kalsubai clouds filetype:bitmap','Konkan Kada green filetype:bitmap','Malshej valley filetype:bitmap']:
    r=requests.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','generator':'search','gsrsearch':name,'gsrnamespace':6,'gsrlimit':8,'prop':'imageinfo','iiprop':'url|size|extmetadata','format':'json'},headers=headers,timeout=30)
    if r.status_code!=200: print(name,r.status_code,flush=True);continue
    pages=list(r.json().get('query',{}).get('pages',{}).values());d[name]=pages;p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8');print(name,[(x['title'],x['imageinfo'][0]['width']) for x in pages],flush=True)
    time.sleep(2)
