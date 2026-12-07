import requests,json
from pathlib import Path
p=Path('tmp/trek-covers/research.json'); d=json.loads(p.read_text(encoding='utf-8'))
titles=['File:Diveagar Beach.jpg','File:View from Kalpa.JPG']
r=requests.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','titles':'|'.join(titles),'prop':'imageinfo','iiprop':'url|size|extmetadata','format':'json'},headers={'User-Agent':'TravelBuddyCoverResearch/1.0'},timeout=30)
print(r.status_code)
if r.status_code==200:
    d['extra']=list(r.json().get('query',{}).get('pages',{}).values());p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8'); print([(x['title'],x.get('imageinfo',[{}])[0].get('width')) for x in d['extra']])
