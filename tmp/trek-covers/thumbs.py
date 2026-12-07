import requests,json,time
from pathlib import Path
p=Path('tmp/trek-covers/research.json'); d=json.loads(p.read_text(encoding='utf-8'))
selected={'kalu-waterfall-trek':'Kalu Waterfall.jpg','harishchandragad-fort-trek':'Harishchandragad (33038131500).jpg','vasota-trek-and-camping':'View of koyna river.jpg','kaas-plateau-trip':'Kass Plateau landscape.jpg','bhimashankar-to-bhorgiri':'Bhimashankar Wildlife Reserve.jpg','andharban-jungle-trek':'Andharban Forest.jpg','diveagar-beach-trip':'Diveagar Beach.jpg','kalpa-trek':'View from Kalpa.JPG'}
for slug,name in selected.items():
    page=next(p for ps in d.values() for p in ps if p['title']=='File:'+name);info=page['imageinfo'][0];url=info['url'].split('?')[0]
    thumb=url.replace('/commons/','/commons/thumb/')+'/1280px-'+url.rsplit('/',1)[1]
    r=requests.get(thumb,headers={'User-Agent':'TravelBuddy-Covers/1.0 (https://www.instagram.com/travelbuddy.pune/; photo attribution import)'},timeout=30)
    print(slug,r.status_code,len(r.content),flush=True)
    if r.status_code==200: Path('tmp/trek-covers',slug+'.jpg').write_bytes(r.content)
    time.sleep(2)

