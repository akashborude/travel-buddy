import json,time
from pathlib import Path
import requests
names=['Aadrai filetype:bitmap','Kalu waterfall filetype:bitmap','Harishchandragad filetype:bitmap','Kalsubai filetype:bitmap','Ratangad filetype:bitmap','Vasota filetype:bitmap','Kaas plateau landscape filetype:bitmap','Bhimashankar forest filetype:bitmap','Andharban filetype:bitmap','Diveagar filetype:bitmap','Kalpa filetype:bitmap','Malshej forest filetype:bitmap']
path=Path('tmp/trek-covers/research.json')
all_data=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
for name in names:
    if name in all_data: continue
    for attempt in range(3):
        try:
            r=requests.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','generator':'search','gsrsearch':name,'gsrnamespace':6,'gsrlimit':12,'prop':'imageinfo','iiprop':'url|size|extmetadata','format':'json'},headers={'User-Agent':'TravelBuddyCoverResearch/1.0 (travel photography attribution)'},timeout=25)
            data=r.json()
            if 'error' in data: raise ValueError(data['error'])
            pages=list(data.get('query',{}).get('pages',{}).values())
            all_data[name]=pages
            path.write_text(json.dumps(all_data,ensure_ascii=False,indent=2),encoding='utf-8')
            print(name, [(p['title'],p['imageinfo'][0]['width'],p['imageinfo'][0]['height']) for p in pages],flush=True)
            break
        except Exception as e:
            print(name, str(e)[:100],flush=True); time.sleep(2)
