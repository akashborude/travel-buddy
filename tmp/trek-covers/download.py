import requests,json,html,re,time
from pathlib import Path
p=Path('tmp/trek-covers/research.json'); d=json.loads(p.read_text(encoding='utf-8'))
r=requests.get('https://commons.wikimedia.org/w/api.php',params={'action':'query','titles':'File:Malshej Ghat (51545521166).jpg','prop':'imageinfo','iiprop':'url|size|extmetadata','format':'json'},headers={'User-Agent':'TravelBuddyCoverResearch/1.0'},timeout=30); r.raise_for_status()
d['malshej']=list(r.json()['query']['pages'].values());p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
selected={
'aadrai-jungle-trek':'Malshej Ghat (51545521166).jpg',
'kalu-waterfall-trek':'Kalu Waterfall.jpg',
'harishchandragad-fort-trek':'Harishchandragad (33038131500).jpg',
'kalsubai-peak-trek':'Kalasubai from base.jpg',
'ratangad-fort-trek':'Viewing top of Ratangad (6718099319).jpg',
'vasota-trek-and-camping':'View of koyna river.jpg',
'kaas-plateau-trip':'Kass Plateau landscape.jpg',
'bhimashankar-to-bhorgiri':'Bhimashankar Wildlife Reserve.jpg',
'andharban-jungle-trek':'Andharban Forest.jpg',
'diveagar-beach-trip':'Diveagar Beach.jpg',
'kalpa-trek':'View from Kalpa.JPG'}
records=[]
for slug,name in selected.items():
    page=next(p for ps in d.values() for p in ps if p['title']=='File:'+name)
    info=page['imageinfo'][0]; meta=info['extmetadata']; clean=lambda x:html.unescape(re.sub('<[^>]+>','',meta.get(x,{}).get('value','')))
    assert clean('LicenseShortName').startswith('CC BY'), name
    url=info['url'].split('?')[0]
    out=Path('tmp/trek-covers')/(slug+'.jpg')
    if not out.exists():
        time.sleep(3)
        r=requests.get(url,headers={'User-Agent':'TravelBuddyCoverResearch/1.0'},timeout=60)
        if r.status_code==429:
            time.sleep(10)
            r=requests.get(info['url'],headers={'User-Agent':'TravelBuddyCoverResearch/1.0'},timeout=60)
        if r.status_code!=200:
            print('DOWNLOAD FAILED',slug,r.status_code,flush=True); continue
        out.write_bytes(r.content)
    records.append(dict(slug=slug,title=name,author=clean('Artist'),sourceUrl=info['descriptionurl'],originalUrl=url,license=clean('LicenseShortName'),licenseUrl=clean('LicenseUrl'),sourceWidth=info['width'],sourceHeight=info['height'],description=clean('ImageDescription'),note='Malshej Ghat regional landscape; not a documented photograph of the Aadrai trail.' if slug.startswith('aadrai') else ''))
    print(slug,out.stat().st_size,clean('LicenseShortName'),flush=True)
Path('tmp/trek-covers/selected.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')

