import json,requests,time
from pathlib import Path
p=Path('tmp/trek-covers/research.json'); d=json.loads(p.read_text(encoding='utf-8'))
headers={'User-Agent':'TravelBuddy-Covers/1.0 (https://www.instagram.com/travelbuddy.pune/; photo attribution import)'}
files={'ratangad-green':'Ratangad Flowers.jpg','harish-green':'View from the Konkan Kada (51373052026).jpg','kalsubai-clouds':'Sunrise from Kalsubai peak 1.jpg','aadrai-green':'View from Malshej (51545952243).jpg','kaas-flowers':'Flowers Kaas Plateau (110411125).jpeg','bhimashankar-green':'Bhimashankar trekking.jpg'}
r=requests.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','titles':'|'.join('File:'+v for v in files.values()),'prop':'imageinfo','iiprop':'url|size|extmetadata','format':'json'},headers=headers,timeout=30);r.raise_for_status();pages=list(r.json()['query']['pages'].values());d['scenic-candidates']=pages;p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
for slug,name in files.items():
    page=next(p for p in pages if p['title']=='File:'+name); info=page['imageinfo'][0];url=info['url'].split('?')[0];thumb=url.replace('/commons/','/commons/thumb/')+'/1280px-'+url.rsplit('/',1)[1]
    r=requests.get(thumb,headers=headers,timeout=30); print(slug,r.status_code,flush=True)
    if r.status_code==200: Path('tmp/trek-covers',slug+'.jpg').write_bytes(r.content)
    time.sleep(2)
Path('tmp/trek-covers/candidate-names.json').write_text(json.dumps(files),encoding='utf-8')
