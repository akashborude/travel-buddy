import sys, re
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent/'python-libs'))
import fitz

ROOT=Path(__file__).resolve().parents[2]
SRC=Path(r'C:\Users\Akash Borude\Downloads\TIB- Himachal Backpacking.2026_.pdf')
OUT=ROOT/'output/pdf/TravelBuddy-Himachal-Backpacking-2026-Official-Logo.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
d=fitz.open(SRC)
logo_positions=[]
for p in d:
    logo_positions.append([fitz.Rect(im['bbox']) for im in p.get_image_info(xrefs=True) if im['xref']==192])
# Remove original logo and payment screenshot at the PDF resource level.
d[1].delete_image(192)
d[20].delete_image(860)
d[22].delete_image(907)
fontbuf=Path(r'C:\Windows\Fonts\arialbd.ttf').read_bytes()
font=fitz.Font(fontbuffer=fontbuf)
green=(31/255,77/255,58/255)
gold=(245/255,183/255,0)

def text(p,rect,s,size=16,color=green,align=1,bold=False):
    name='hebo' if bold else 'helv'
    r=fitz.Rect(rect)
    while (fitz.get_text_length(s,fontname=name,fontsize=size)>r.width or size*1.75>r.height) and size>6:
        size-=0.25
    result=p.insert_textbox(r,s,fontname=name,fontsize=size,color=color,align=align)
    if result<0: raise ValueError(('Text does not fit',s,r,result))

LOGO=r'E:\Travel Buddy\Logo\Asset 1@300x-8 (1).png'
def official_logo(p,r):
    # A slate backing preserves the supplied white name and black tagline.
    p.draw_rect(r,color=None,fill=(76/255,105/255,113/255))
    p.insert_image(r,filename=LOGO,keep_proportion=True)

def badge(p,r):
    cx=(r.x0+r.x1)/2
    if p.number in (1,2):
        r=fitz.Rect(519,12,587,72.4)
    else:
        width=105 if r.height>65 else 86
        h=width*1705/1919
        r=fitz.Rect(cx-width/2,r.y0,cx+width/2,r.y0+h)
    official_logo(p,r)

for i,p in enumerate(d):
    edits=[]
    spans=[s for b in p.get_text('dict')['blocks'] if 'lines' in b for l in b['lines'] for s in l['spans']]
    for s in spans:
        old=s['text']; new=None
        if 'TIB COMMUNITY PRESENTS' in old: new='TRAVELBUDDY COMMUNITY PRESENTS'
        elif 'TIB Community' in old: new=old.replace('TIB Community','TravelBuddy')
        elif '7972 456 459' in old and i!=20: new=old.replace('7972 456 459','95886 22011')
        elif i==22 and ('3200+' in old or '234K+' in old or old=='Instagram'):
            new={'(4.9 star 3200+ reviews)':'TOURS & TREKS','234K+  followers':'@travelbuddy.pune','Instagram':'Instagram'}[old]
        if new is not None:
            p.add_redact_annot(fitz.Rect(s['bbox']),fill=False,cross_out=False)
            edits.append((s,new))
    if i==20:
        # Keep the original title, background and footer; replace payment fields.
        for s in spans:
            if 190<s['bbox'][1]<470:
                p.add_redact_annot(fitz.Rect(s['bbox']),fill=False,cross_out=False)
        p.add_redact_annot(fitz.Rect(10,190,594,675),fill=False,cross_out=False)
        for link in p.get_links(): p.delete_link(link)
    if i==22:
        p.add_redact_annot(fitz.Rect(100,609,294,649),fill=False,cross_out=False)
    p.apply_redactions(images=0,graphics=1 if i in (20,22) else 0)
    for s,new in edits:
        p.insert_font(fontname='TBQuicksand',fontbuffer=fontbuf)
        rect=fitz.Rect(s['bbox']); fs=s['size']; origin=fitz.Point(s['origin'])
        if i==0:
            fs=12.8
        elif i==22:
            fs=min(fs,17)
        else:
            fs=min(fs,rect.width/max(font.text_length(new,fontsize=1),.01))
        color=fitz.sRGB_to_pdf(s['color'])
        p.insert_text(origin,new,fontname='TBQuicksand',fontsize=fs,color=color)
    for r in logo_positions[i]: badge(p,r)

p=d[20]
text(p,(45,208,220,237),'PhonePe / GPay',16,(1,0,0),align=0,bold=True)
text(p,(250,208,590,238),'7028840530@hdfcbank',16,align=0,bold=True)
text(p,(45,280,220,310),'Payment to',16,(1,0,0),align=0,bold=True)
text(p,(250,280,590,310),'AKASH PRAKASH BORUDE',15,align=0,bold=True)
text(p,(250,310,590,338),'TravelBuddy Tours & Treks',15,align=0)
text(p,(45,385,220,415),'Scan & pay',16,(1,0,0),align=0,bold=True)
p.insert_image(fitz.Rect(252,365,402,660),filename=r'C:\Users\Akash Borude\Downloads\WhatsApp Image 2026-10-31 at 9.51.05 PM.jpeg',keep_proportion=True)
# Replace the footer contact on the payment page separately.
for r in p.search_for('+91 7972 456 459'):
    p.add_redact_annot(r,fill=False,cross_out=False)
p.apply_redactions(images=0,graphics=0)
p.insert_font(fontname='TBQuicksand',fontbuffer=fontbuf)
p.insert_text((281.7,826.4),'+91 95886 22011',fontname='TBQuicksand',fontsize=17.63,color=(1,1,1))
p=d[22]
official_logo(p,fitz.Rect(123,508,273,641.3))
official_logo(d[0],fitz.Rect(12,14,82,76.2))
p.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(350,530,530,680),'uri':'https://www.instagram.com/travelbuddy.pune/'})
for p in d:
    if p.number>=5 and p.number!=17:
        for r in p.search_for('95886 22011'):
            p.insert_link({'kind':fitz.LINK_URI,'from':r,'uri':'https://wa.me/919588622011'})
d.set_metadata({'title':'TravelBuddy | Himachal Backpacking 2026','author':'TravelBuddy Tours & Treks','subject':'Manali - Kasol - Jibhi - Sissu | 9D/8N'})
d.save(OUT,garbage=4,deflate=True)
d.close()
check=fitz.open(OUT)
alltext='\n'.join(p.get_text() for p in check)
for banned in ['TIB','That Indian Backpacker','7972 456 459','9346950413','KKBK0001757','234K+','3200+']:
    assert banned.lower() not in alltext.lower(),banned
assert len(check)==23
for i,p in enumerate(check):
    p.get_pixmap(matrix=fitz.Matrix(1,1)).save(ROOT/f'tmp/pdfs/official-{i+1:02}.png')
print(OUT)




