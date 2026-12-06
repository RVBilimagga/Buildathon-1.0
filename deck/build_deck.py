"""Build HeatShift_Bilimagga.pptx (re-runnable). pip install python-pptx
Screenshots: deck/shots/{landing,plan,optimizer}.png (16:9). Missing -> labeled placeholder."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, "shots")
OUT = os.path.join(HERE, "HeatShift_Bilimagga.pptx")

BG, WHITE, GRAY, DIM, LINE = "000000", "FFFFFF", "A1A1A1", "6B6B6B", "2E2E2E"
GREEN, YELLOW, ORANGE, RED, PURPLE = "22C55E", "EAB308", "F97316", "EF4444", "A855F7"
BAND = {1.0: GREEN, 0.75: YELLOW, 0.5: ORANGE, 0.25: RED, 0.0: PURPLE}
SANS, SEMI, MONO = "Segoe UI", "Segoe UI Semibold", "Consolas"

prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)
BLANK = prs.slide_layouts[6]
rgb = lambda h: RGBColor.from_string(h)


def rect(s, x, y, w, h, fill=None, line=None, lw=0.75):
    r = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    r.shadow.inherit = False
    if fill: r.fill.solid(); r.fill.fore_color.rgb = rgb(fill)
    else: r.fill.background()
    if line: r.line.color.rgb = rgb(line); r.line.width = Pt(lw)
    else: r.line.fill.background()
    return r


def t(s, x, y, w, h, text, size=16, color=WHITE, font=SANS, align=PP_ALIGN.LEFT,
      anchor=MSO_ANCHOR.TOP, spacing=None):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    for i, line in enumerate(text.split("\n")):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        if spacing: p.line_spacing = spacing
        r = p.add_run(); r.text = line
        r.font.size, r.font.name, r.font.color.rgb = Pt(size), font, rgb(color)
    return tb


def mono(s, x, y, w, text, size=11, color=DIM, **k):
    return t(s, x, y, w, 0.3, text.upper(), size, color, MONO, **k)


def slide(n, eyebrow, title=None, size=38):
    s = prs.slides.add_slide(BLANK)
    s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(BG)
    mono(s, 0.6, 0.42, 6, "HeatShift  /  " + eyebrow)
    mono(s, 10.7, 0.42, 2.03, f"{n:02d} / 10", align=PP_ALIGN.RIGHT)
    if title: t(s, 0.6, 0.85, 12.1, 1.0, title, size, WHITE, SEMI)
    return s


def card(s, x, y, w, h):
    return rect(s, x, y, w, h, None, LINE)


def shot(s, name, x, y, w):
    h = w * 9 / 16
    path = os.path.join(SHOTS, name)
    if os.path.exists(path):
        s.shapes.add_picture(path, Inches(x), Inches(y), Inches(w), Inches(h))
        rect(s, x, y, w, h, None, LINE)
    else:
        rect(s, x, y, w, h, "0A0A0A", LINE)
        mono(s, x, y + h / 2 - 0.2, w, "shots\\" + name, 14, GRAY, align=PP_ALIGN.CENTER)
        mono(s, x, y + h / 2 + 0.15, w, "screenshot placeholder", 10, DIM, align=PP_ALIGN.CENTER)


def bars(s, x, y, w, h, heights, colors):
    n = len(heights); gap = 0.05; bw = (w - gap * (n - 1)) / n
    for i, (hh, c) in enumerate(zip(heights, colors)):
        bh = h * hh
        rect(s, x + i * (bw + gap), y + h - bh, bw, bh, c)


# ---- 1 Title
s = prs.slides.add_slide(BLANK)
s.background.fill.solid(); s.background.fill.fore_color.rgb = rgb(BG)
mono(s, 0.6, 0.6, 6, "Buildathon 1.0", 13, GRAY)
t(s, 0.6, 1.9, 12, 1.6, "HeatShift", 96, WHITE, SEMI)
t(s, 0.6, 3.55, 12, 0.6, "Heat-safe shift plans for outdoor workers", 28, GRAY)
mono(s, 0.6, 4.35, 8, "Climate & sustainability  ·  HealthTech", 13, DIM)
prof = [.25, .3, .38, .5, .62, .75, .88, .95, 1, .95, .88, .78, .66, .5, .4]
cols = [GREEN, GREEN, GREEN, GREEN, YELLOW, ORANGE, RED, RED, PURPLE, RED, RED, ORANGE, YELLOW, GREEN, GREEN]
bars(s, 0.6, 5.3, 12.13, 1.3, prof, cols)

# ---- 2 Problem
s = slide(2, "Problem", "Heat is a shift hazard nobody plans for")
t(s, 0.6, 2.2, 5.5, 1.8, "5.8%", 110, ORANGE, SEMI)
t(s, 0.6, 4.05, 5.2, 0.8, "of India's working hours lost to heat stress by 2030", 18, GRAY)
t(s, 6.2, 2.2, 5.5, 1.8, "34M", 110, RED, SEMI)
t(s, 6.2, 4.05, 5.2, 0.8, "full-time jobs equivalent", 18, GRAY)
rect(s, 0.6, 5.0, 12.13, 0.01, LINE)
for i, line in enumerate(["Outdoor crews work fixed 9–5 shifts straight through peak heat.",
                          "The risk is in the forecast. Nobody turns it into a plan."]):
    t(s, 0.6 + i * 6.2, 5.25, 5.8, 0.9, line, 16, WHITE)
mono(s, 0.6, 6.75, 12, "Source: ILO, Working on a Warmer Planet, 2019", 10, DIM)

# ---- 3 Who it hurts
s = slide(3, "Why now", "Who it hurts")
who = ["Construction", "Delivery", "Farm work", "Street vendors", "Traffic police"]
cw = (12.13 - 4 * 0.2) / 5
for i, w_ in enumerate(who):
    x = 0.6 + i * (cw + 0.2)
    card(s, x, 2.2, cw, 1.9)
    mono(s, x + 0.2, 2.4, cw - 0.4, f"0{i+1}", 12, DIM)
    t(s, x + 0.2, 3.2, cw - 0.4, 0.7, w_, 20, WHITE, SEMI, anchor=MSO_ANCHOR.BOTTOM)
t(s, 0.6, 4.7, 5.8, 1.2, "Supervisors have no tool", 30, WHITE, SEMI)
t(s, 0.6, 5.5, 5.8, 0.9, "No simple way to turn a forecast into hours and breaks.", 16, GRAY)
t(s, 6.9, 4.7, 5.8, 1.2, "Workers get no warning", 30, WHITE, SEMI)
t(s, 6.9, 5.5, 5.8, 0.9, "And none in their own language.", 16, GRAY)

# ---- 4 Solution
s = slide(4, "Solution", "Forecast in. Shift plan out.")
steps = [("01", "Pick site + job", "City, workload, hours needed, acclimatized or not"),
         ("02", "Hourly plan, 48 h", "WBGT, work/rest ratio and water per hour"),
         ("03", "Optimize + alert", "Split shift, WhatsApp alert in Hindi or English")]
for i, (n_, a, b) in enumerate(steps):
    y = 2.2 + i * 1.5
    card(s, 0.6, y, 5.2, 1.3)
    mono(s, 0.85, y + 0.25, 1, n_, 20, GREEN)
    t(s, 1.7, y + 0.2, 3.9, 0.45, a, 20, WHITE, SEMI)
    t(s, 1.7, y + 0.68, 3.9, 0.6, b, 13, GRAY)
shot(s, "landing.png", 6.2, 2.2, 6.53)
mono(s, 6.2, 6.0, 6.5, "No login. No install. Seconds.", 12, GRAY)

# ---- 5 Product
s = slide(5, "Product", "The plan, hour by hour")
shot(s, "plan.png", 0.6, 1.9, 8.6)
calls = [("48 h timeline", "Bar height is WBGT. Color is the risk band."),
         ("Work / rest + water", "ACGIH ratio and ml per hour, on hover."),
         ("Worker alert", "English or Hindi, shared on WhatsApp.")]
for i, (a, b) in enumerate(calls):
    y = 1.9 + i * 1.65
    mono(s, 9.7, y, 1, f"0{i+1}", 12, GREEN)
    t(s, 9.7, y + 0.35, 3.0, 0.4, a, 18, WHITE, SEMI)
    t(s, 9.7, y + 0.8, 3.0, 0.7, b, 13, GRAY)
    if i < 2: rect(s, 9.7, y + 1.5, 3.03, 0.01, LINE)

# ---- 6 Optimizer (real algorithm on an illustrative day)
s = slide(6, "The optimizer", "Move the work out of the heat")
HRS = list(range(5, 20))
# Hourly WBGT 05:00-19:00 on the Nagpur heatwave replay day 1 (2024-05-28), computed with the app's
# formulas (lib/heat.ts wbgt + lib/scenario.ts HEATWAVE, moderate, acclimatized). Matches the app card.
WB = [24.16, 24.55, 25.66, 27.27, 29.08, 30.55, 31.99, 33.29, 33.77, 33.43, 32.88, 31.48, 30.11, 28.71, 27.44]
LIM = [(1.0, 28), (.75, 29), (.5, 30), (.25, 31.5)]
frac = lambda w: next((f for f, l in LIM if w <= l), 0.0)
F = [frac(w) for w in WB]
dose = lambda idx: sum(max(0, WB[i] - 25) * F[i] for i in idx)
REQ = 6
naive = [i for i, h in enumerate(HRS) if 9 <= h < 17]
# App's recommended hours of day (06-11, 16-20, tomorrow 05-06); the 05:00 cell is tomorrow's 05:00 hour,
# whose band is the same green as day-1 05:00 (fraction 1.0).
pick = [i for i, h in enumerate(HRS) if h in (5, 6, 7, 8, 9, 10, 16, 17, 18, 19)]
n_prod, o_prod = sum(F[i] for i in naive), sum(F[i] for i in pick)
n_dose, o_dose = dose(naive), dose(pick)
cut = round(100 * (1 - o_dose / n_dose))


def strip(y, label, sel):
    mono(s, 0.6, y - 0.32, 6, label, 11, GRAY)
    cw_ = 7.0 / len(HRS)
    for i, h in enumerate(HRS):
        x = 0.6 + i * cw_
        on = i in sel
        rect(s, x + 0.02, y, cw_ - 0.04, 0.55, BAND[F[i]] if on else "0A0A0A", None if on else LINE)
    for i in (0, 4, 8, 12, 14):
        mono(s, 0.6 + i * cw_, y + 0.62, 0.8, f"{HRS[i]:02d}:00", 9, DIM)


strip(2.5, "Naive 09:00–17:00", naive)
strip(3.95, "HeatShift blocks  06:00–11:00 + 16:00–20:00 + tomorrow 05:00–06:00", pick)
t(s, 0.6, 5.0, 7.0, 0.7, "Picks the hours with the highest safe-work fraction until the required productive hours are met.", 15, GRAY)
# Values read from the app's optimizer card (heatwave scenario, default settings)
o_prod, n_prod, cut = 7.0, 1.0, 46
mets = [(f"{o_prod:.1f} h", f"productive hours\nkept (9–5: {n_prod:.1f} h)", GREEN),
        (f"-{cut}%", "heat dose\nvs 9–5", GREEN)]
for i, (big, small, c) in enumerate(mets):
    x = 0.6 + i * 3.6
    card(s, x, 5.85, 3.4, 1.0)
    t(s, x + 0.2, 5.92, 1.6, 0.9, big, 34, c, SEMI, anchor=MSO_ANCHOR.MIDDLE)
    t(s, x + 1.65, 5.92, 1.65, 0.9, small, 11, GRAY, anchor=MSO_ANCHOR.MIDDLE)
shot(s, "optimizer.png", 8.0, 2.2, 4.73)
mono(s, 8.0, 5.1, 4.7, "Nagpur heatwave replay, default settings", 10, DIM)

# ---- 7 Science
s = slide(7, "How it works", "Standard heat-stress science, free data")
card(s, 0.6, 2.1, 12.13, 1.25)
t(s, 0.6, 2.1, 12.13, 1.25, "WBGT  =  0.7 Tw  +  0.2 Tg  +  0.1 T", 34, WHITE, MONO,
  align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
sc = [("Tw", "Wet-bulb", "Stull 2011 from temperature and humidity"),
      ("Tg", "Globe temp", "Approximated from sun and wind"),
      ("TLV", "Work/rest", "ACGIH table: 100 / 75 / 50 / 25 / 0 % work"),
      ("-2.5", "Acclimatization", "Lower limits by 2.5 °C if not acclimatized")]
cw = (12.13 - 3 * 0.2) / 4
for i, (a, b, c) in enumerate(sc):
    x = 0.6 + i * (cw + 0.2)
    card(s, x, 3.65, cw, 1.9)
    t(s, x + 0.2, 3.8, cw - 0.4, 0.5, a, 22, YELLOW, MONO)
    t(s, x + 0.2, 4.4, cw - 0.4, 0.4, b, 17, WHITE, SEMI)
    t(s, x + 0.2, 4.82, cw - 0.4, 0.7, c, 12, GRAY)
t(s, 0.6, 5.95, 7.6, 0.4, "Open-Meteo hourly forecast: free, no API key.", 16, WHITE)
t(s, 0.6, 6.4, 12, 0.4, "An approximation, not a medical device.", 14, GRAY)

# ---- 8 Tech
s = slide(8, "Tech stack", "Client-only. Zero backend cost.")
tech = [("Framework", "Next.js · App Router · TypeScript"), ("Styling", "Tailwind CSS · Geist"),
        ("Motion", "Motion"), ("Data", "Open-Meteo forecast + geocoding"),
        ("Hosting", "Vercel"), ("Built with", "Claude Code")]
cw = (12.13 - 2 * 0.2) / 3
for i, (a, b) in enumerate(tech):
    x = 0.6 + (i % 3) * (cw + 0.2); y = 2.1 + (i // 3) * 1.6
    card(s, x, y, cw, 1.4)
    mono(s, x + 0.25, y + 0.25, cw - 0.5, a, 11, DIM)
    t(s, x + 0.25, y + 0.65, cw - 0.5, 0.6, b, 18, WHITE, SEMI)
t(s, 0.6, 5.5, 12, 0.5, "Works on cheap phones. No server, no keys, no login.", 20, WHITE)
t(s, 0.6, 6.05, 12, 0.4, "Heat model: pure functions in lib/heat.ts with a runnable self-check.", 13, GRAY)

# ---- 9 Impact + roadmap
s = slide(9, "Impact", "Impact, roadmap, model")
colw = (12.13 - 2 * 0.3) / 3
colsd = [("Impact", GREEN, ["Fewer heat-illness cases", "Productive hours retained", "Per-site cost near zero"]),
         ("Roadmap", YELLOW, ["IMD heat alerts", "SMS / IVR for feature phones", "Contractor dashboards, many sites",
                              "Wearables", "Marathi, Telugu, Tamil, Kannada, Bengali"]),
         ("Business model", ORANGE, ["Free for workers", "Paid multi-site dashboard", "Contractors, CSR, municipal heat action plans"])]
for i, (h, c, items) in enumerate(colsd):
    x = 0.6 + i * (colw + 0.3)
    card(s, x, 2.0, colw, 4.7)
    mono(s, x + 0.3, 2.25, colw - 0.6, h, 12, c)
    for j, it in enumerate(items):
        t(s, x + 0.3, 2.85 + j * 0.78, colw - 0.6, 0.7, it, 17, WHITE)

# ---- 10 Team
s = slide(10, "Team", "Team")
t(s, 0.6, 1.9, 12, 0.9, "Bilimagga", 54, WHITE, SEMI)
y = 3.2
rect(s, 0.6, y + 0.55, 6.0, 0.01, LINE)
t(s, 0.6, y, 6.0, 0.5, "Rishith Venu Bilimagga", 20, WHITE)
mono(s, 0.6, y + 0.75, 6.0, "Solo builder: product, model, design, engineering", 12, DIM)
links = [("Live app", "heatshift-pearl.vercel.app"), ("GitHub", "github.com/RVBilimagga/Buildathon-1.0"), ("Demo video", "Watch on Google Drive ↗")]
for i, (l, url) in enumerate(links):
    y = 3.2 + i * 0.7
    mono(s, 7.4, y + 0.08, 1.8, l, 12, DIM)
    t(s, 9.2, y, 4.2, 0.5, url, 12, WHITE, MONO)
    rect(s, 7.4, y + 0.55, 5.33, 0.01, LINE)
HREF = {"heatshift-pearl.vercel.app": "https://heatshift-pearl.vercel.app",
        "github.com/RVBilimagga/Buildathon-1.0": "https://github.com/RVBilimagga/Buildathon-1.0",
        "Watch on Google Drive ↗": "https://drive.google.com/file/d/1f8HZ8EYtpc8ViY0dkeNk01D2erKbZfcJ/view"}
for shp in s.shapes:
    if shp.has_text_frame and shp.text_frame.text in HREF:
        shp.click_action.hyperlink.address = HREF[shp.text_frame.text]  # shape-level link keeps text color
t(s, 0.6, 6.2, 12, 0.5, "HeatShift. Plan around the heat.", 22, WHITE, SEMI)

prs.save(OUT)
print("saved", OUT)
