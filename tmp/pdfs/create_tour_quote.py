from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/TravelBuddy_Maharashtra_Quotation_23-27_Jan_2027.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
pdfmetrics.registerFont(TTFont('Arial', 'C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('ArialBold', 'C:/Windows/Fonts/arialbd.ttf'))
NAVY = HexColor('#0F1A14'); TEAL = HexColor('#1F4D3A'); GRAY = HexColor('#526553')
W, H = 595.28, 841.89
c = canvas.Canvas(str(OUT), pagesize=(W, H))
c.setTitle('Maharashtra Pilgrimage | 5 Days / 4 Nights | Package Quotation')
c.setAuthor('TravelBuddy Tours & Treks')

def text(x, y, value, size=10, color=NAVY, bold=False):
    c.setFillColor(color); c.setFont('ArialBold' if bold else 'Arial', size)
    c.drawString(x, y, value)

def para(value, x, top, width=499, size=10, color=NAVY, leading=15):
    p = Paragraph(value, ParagraphStyle('p', fontName='Arial', fontSize=size, leading=leading, textColor=color))
    _, height = p.wrap(width, 500)
    p.drawOn(c, x, top-height)
    return top-height

def base(page, label):
    c.setFillColor(NAVY); c.rect(0, H-140, W, 140, fill=1, stroke=0)
    # Reproduce the project's existing favicon.svg as native PDF vector artwork.
    c.saveState(); c.translate(48, H-18); c.scale(0.68, -0.68)
    c.setFillColor(HexColor('#0F1A14')); c.circle(32,32,31,fill=1,stroke=0)
    c.setFillColor(HexColor('#F5B700')); c.circle(32,30,14,fill=1,stroke=0)
    c.setFillColor(HexColor('#1F4D3A'))
    p = c.beginPath(); p.moveTo(6,46)
    for x,y in [(22,26),(30,36),(38,24),(58,46),(58,50),(6,50)]: p.lineTo(x,y)
    p.close(); c.drawPath(p,fill=1,stroke=0)
    c.setFillColor(HexColor('#F3EEDF'))
    for points in [[(22,26),(26,31),(22,32),(19,30)],[(38,24),(43,30),(38,31),(35,27)]]:
        p=c.beginPath(); p.moveTo(*points[0])
        for point in points[1:]: p.lineTo(*point)
        p.close(); c.drawPath(p,fill=1,stroke=0)
    c.restoreState()
    text(101, H-38, 'TravelBuddy', 22, white, True)
    text(102, H-53, 'TOURS & TREKS', 8.5, HexColor('#F5B700'), True)
    text(372, H-37, 'MAHARASHTRA', 10, HexColor('#F5B700'), True)
    text(372, H-52, 'PILGRIMAGE PACKAGE', 9, white)
    text(48, H-94, label, 26, white, True)
    text(48, H-119, '5 DAYS / 4 NIGHTS   •   13 GUESTS   •   PUNE TO PUNE', 10, white)
    c.setStrokeColor(HexColor('#D9E3E8')); c.line(48, 48, W-48, 48)
    text(48, 31, 'TravelBuddy Tours & Treks  |  23–27 JAN 2027  |  ESTIMATED QUOTATION', 7.5, GRAY)
    text(W-89, 31, f'{page} / 2', 8, GRAY)

base(1, 'Your package quotation')
text(48, 676, '23–27 January 2027', 17, NAVY, True)
para('AC Tempo Traveller • AC couple rooms • Breakfast & dinner', 48, 660, size=10.5)
c.setFillColor(HexColor('#F3EEDF')); c.roundRect(48, 544, 499, 81, 8, fill=1, stroke=0)
text(64, 603, 'ESTIMATED GROUP TOTAL', 9, TEAL, True)
text(64, 570, '₹2,01,400', 27, NAVY, True)
text(327, 603, 'PER PERSON · EQUAL SHARE', 9, TEAL, True)
text(327, 573, '₹15,492.31', 23, NAVY, True)
text(48, 519, 'Package cost breakdown', 14, NAVY, True)
rows = [
    ('AC hotel stay', '7 rooms × 4 nights × ₹3,500', '₹98,000'),
    ('Breakfast & dinner', '13 guests × 5 days × ₹1,000', '₹65,000'),
    ('AC Tempo Traveller', 'Estimated 1,200 km × ₹32/km', '₹38,400'),
]
c.setFillColor(NAVY); c.rect(48, 479, 499, 25, fill=1, stroke=0)
text(59, 487, 'COMPONENT', 9, white, True); text(220, 487, 'CALCULATION', 9, white, True); text(470, 487, 'AMOUNT', 9, white, True)
for i, (name, calc, amount) in enumerate(rows):
    y = 441-i*43
    c.setFillColor(HexColor('#F2F6F8') if i%2==0 else white); c.rect(48,y-13,499,43,fill=1,stroke=0)
    text(59,y,name,10,bold=True); text(220,y,calc,9); text(475,y,amount,10,bold=True)
text(59, 313, 'TOTAL FOR 13 GUESTS', 10, TEAL, True); text(465,313,'₹2,01,400',11,TEAL,True)
text(48, 276, 'Accommodation & meals', 12, NAVY, True)
y = para('7 AC rooms: 6 double-occupancy rooms for 12 guests + 1 single-occupancy room for the 13th guest, charged at the same full room rate. Four nights: Nashik (2) and Chhatrapati Sambhajinagar / Aurangabad (2).',48,261,size=9.5,leading=14)
y = para('Food allowance is ₹1,000 per person per day for breakfast and dinner together, for all 5 days. Day 1 breakfast and Day 5 dinner are planned en route. Lunch is excluded.',48,y-9,size=9.5,leading=14)
text(48, 155, 'Pricing basis', 12, NAVY, True)
para('This is an estimate, not a confirmed all-inclusive booking. The 1,200 km transport figure is a provisional budget, not a verified road-distance total. Final transport billing is at ₹32/km for agreed billable kilometres; minimum-km and garage-to-garage rules require operator confirmation. Travel year is assumed to be 2027.',48,140,size=9,leading=13)
c.showPage()

base(2, 'Your five-day journey')
days = [
 ('DAY 1  •  SAT, 23 JAN', 'Pune → Bhimashankar → Nashik', 'Early departure from Pune. Visit Bhimashankar Jyotirlinga, then continue to Nashik for hotel check-in and dinner.', 'Night stay: Nashik'),
 ('DAY 2  •  SUN, 24 JAN', 'Trimbakeshwar & Nashik', 'After breakfast, visit Trimbakeshwar Jyotirlinga and Kushavarta Kund. Brahmagiri visit / trek is optional, subject to time and fitness. Return to Nashik.', 'Night stay: Nashik'),
 ('DAY 3  •  MON, 25 JAN', 'Nashik → Shirdi → Shani Shingnapur → Aurangabad', 'Early breakfast and check-out. Short Panchavati visit, then Sai Baba darshan at Shirdi and Shani Shingnapur. Continue to Aurangabad; other Shirdi sights depend on queues and available time.', 'Night stay: Aurangabad'),
 ('DAY 4  •  TUE, 26 JAN', 'Grishneshwar Jyotirlinga', 'Visit Grishneshwar Jyotirlinga after breakfast. Remaining time is at leisure / for local sightseeing as time permits. Ellora is scheduled for Day 5 due to its weekly Tuesday closure.', 'Night stay: Aurangabad'),
 ('DAY 5  •  WED, 27 JAN', 'Ellora Caves → Pune', 'After breakfast, check out and visit Ellora Caves, including Kailasa Temple. Depart for Pune; dinner en route and late-evening / night drop, depending on traffic and sightseeing duration.', 'Tour ends: Pune'),
]
top = 680
for tag, title, body, night in days:
    text(48, top, tag, 8.5, TEAL, True)
    text(48, top-19, title, 11, NAVY, True)
    bottom = para(body,48,top-29,size=9.2,leading=12.5)
    text(48,bottom-15,night,9,GRAY,True)
    top = bottom-40
text(48, 176, 'Included', 11, TEAL, True)
para('AC Tempo Traveller for 13 guests plus driver; transport cost as budgeted. Seven AC rooms for four nights. Breakfast and dinner for five days.',48,164,size=9,leading=12)
text(48, 123, 'Excluded / payable separately', 11, TEAL, True)
para('All entry tickets, Ellora admission, paid / VIP darshan, guides, lunch and personal expenses. Toll, parking, permits, driver allowance and applicable taxes are not priced in this estimate and are payable extra, if charged. Hotel availability, vehicle terms and final extras must be confirmed before booking.',48,111,size=8.8,leading=12)
c.save()
reader = PdfReader(str(OUT))
assert len(reader.pages) == 2
content = '\n'.join(p.extract_text() for p in reader.pages)
assert '2,01,400' in content and '15,492.31' in content
assert 7*4*3500 + 13*5*1000 + 1200*32 == 201400
print(OUT)
