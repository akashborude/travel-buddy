from pathlib import Path
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'output/pdf/Konkan_Family_Birthday_Itinerary.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
navy = colors.HexColor('#163A43')
teal = colors.HexColor('#147D80')
muted = colors.HexColor('#53686C')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleCustom', fontName='Helvetica-Bold', fontSize=26, leading=30, textColor=navy, spaceAfter=10))
styles.add(ParagraphStyle(name='Sub', fontName='Helvetica', fontSize=11, leading=16, textColor=muted, spaceAfter=12))
styles.add(ParagraphStyle(name='SectionCustom', fontName='Helvetica-Bold', fontSize=13, leading=17, textColor=teal, spaceBefore=13, spaceAfter=8))
styles.add(ParagraphStyle(name='Copy', fontName='Helvetica', fontSize=9.5, leading=14, textColor=navy, spaceAfter=7))
styles.add(ParagraphStyle(name='SmallCustom', fontName='Helvetica', fontSize=8, leading=11, textColor=muted, spaceAfter=5))
styles.add(ParagraphStyle(name='CellCustom', fontName='Helvetica', fontSize=9, leading=12, textColor=navy))
story=[]
def p(text, style='Copy'):
    return Paragraph(text, styles[style])
def add(text, style='Copy'):
    story.append(p(text,style))
def schedule(rows):
    table=Table([[p(a,'CellCustom'),p(b,'CellCustom')] for a,b in rows], colWidths=[98,409], hAlign='LEFT')
    table.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(0,-1),colors.HexColor('#EAF3F2')),('LINEBELOW',(0,0),(-1,-1),0.4,colors.HexColor('#DCE6E5')),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]))
    story.append(table)
def footer(c,d):
    c.setStrokeColor(colors.HexColor('#DCE6E5')); c.line(44,40,551,40)
    c.setFont('Helvetica',8); c.setFillColor(muted)
    c.drawString(44,27,'KONKAN FAMILY ESCAPE  |  Family itinerary')
    c.drawRightString(551,27,str(d.page))

add('A Konkan birthday escape','TitleCustom')
add('3 DAYS / 2 NIGHTS  •  PUNE TO PUNE','Sub')
add('<b>Ganpatipule - Aare-Ware - Ratnadurg Fort - Kunkeshwar</b>')
add('A family journey combining temple blessings, a coastal sunset and a private birthday evening. Stay one night near Ganpatipule and one near Kunkeshwar to avoid returning north.')
add('<b>Planning basis:</b> Birthday on Day 2; private car; dates to be confirmed. This is a driving-heavy three-day trip. Weekday travel can reduce crowds, but public temples and beaches cannot be guaranteed crowd-free.','SmallCustom')
add('DAY 1  |  Ganpatipule & Aare-Ware sunset','SectionCustom')
schedule([
('5:30 am','Depart Pune. Breakfast and comfort breaks en route. Allow approximately 7-9 hours including stops.'),
('1:00-3:30 pm','Target arrival near Ganpatipule, lunch, hotel check-in and rest.'),
('3:30-4:30 pm','Ganpatipule Temple darshan. Queue time may vary.'),
('Before sunset','Drive to Aare-Ware and arrive 45-60 minutes before the date-specific sunset time. Enjoy the beach and family photographs.'),
('Evening','Return to the hotel for dinner. Overnight near Ganpatipule / Malgund.')])
add('If arrival is delayed, move darshan to early Day 2 and preserve the sunset slot. Sunrise/sunset and temple timings will be confirmed once dates are fixed.','SmallCustom')
add('DAY 2  |  Fort, temple & birthday celebration','SectionCustom')
schedule([
('7:30-8:30 am','Breakfast, checkout and departure towards Ratnagiri.'),
('9:30-10:30 am','Visit Ratnadurg Fort. Keep the walk comfortable for children and elders.'),
('10:30 am onward','Continue towards Kunkeshwar with a lunch break. Allow about 4-5 hours of driving across the day, excluding visits and meals.'),
('2:30-3:30 pm','Target arrival at the Kunkeshwar / Devgad property. Check in and rest.'),
('4:30-5:30 pm','Kunkeshwar Shiva Temple visit for birthday blessings.'),
('6:30-8:30 pm','Private cake-cutting, simple decorations, family games and dinner at the property. Overnight near Kunkeshwar / Devgad.')])

story.append(PageBreak())
add('The journey home','TitleCustom')
add('DAY 3  |  Kunkeshwar to Pune','SectionCustom')
schedule([
('7:00-8:00 am','Breakfast and an optional short beach walk if ready early.'),
('8:00-8:30 am','Checkout and depart for Pune. Keep the day free of additional sightseeing.'),
('5:30-7:00 pm','Target Pune arrival. Allow approximately 9-10.5 hours including lunch and comfort breaks; traffic and route choice affect timing.')])
add('The final road route will depend on pickup location, selected hotels and road conditions. All arrival times are planning estimates.','SmallCustom')
add('BIRTHDAY CELEBRATION ARRANGEMENTS','SectionCustom')
add('Reserve a private dining area and a covered backup space for the birthday evening. Confirm cake refrigeration, decoration permission and the child\'s preferred menu with the property.')
add('Plan simple decorations, a family cake-cutting and age-appropriate games. Confirm the celebration space is reserved for the family before booking.')
add('STAY & TRAVEL NOTES','SectionCustom')
add('Night 1: Near Ganpatipule / Malgund. Night 2: Near Kunkeshwar / Devgad. Choose family-friendly accommodation with an in-house restaurant and convenient parking.')
add('Prefer weekdays outside long weekends and major temple festivals. Keep children supervised at beaches and fort edges; plan walks and sand play rather than assuming quiet water is safe for swimming.')
add('<b>To finalise:</b> Travel dates, birthday date, adult/child count and ages, Pune pickup address, room preferences and celebration arrangements.')
add('<b>Planning references</b> (checked 10 November 2026): <link href="https://www.getmecab.com/round-trip/pune-to-ganpatipule" color="#147D80">Pune-Ganpatipule distance</link> | <link href="https://www.clearcarrental.com/ganpatipule-to-kunkeshwar-distance" color="#147D80">Ganpatipule-Kunkeshwar distance</link>.','SmallCustom')
doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=44,leftMargin=44,topMargin=38,bottomMargin=53,title='Konkan Family Birthday Escape - 3 Days / 2 Nights',author='Travel Planning')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT)
