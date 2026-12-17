"""Generates the controller-picture layouts (web/layouts/pad-*.json) and their
artwork (web/art/pad-*.svg) from one description, so the buttons always sit
on the drawing. Run: python3 tools/controllers.py

Coordinates are in art units (100 = one layout unit). Buttons are layout
items drawn on top of the art, so they light up, can be renamed, rebound
and hidden like any key. The art only has the body and decorations; its
colors come from overlay.css (.art .body, .well, ...) so "Controller color"
in the settings window can change them.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UNIT = 50

FACE_XBOX = {"Y": "#f5c542", "X": "#3d8bff", "B": "#ff4b4b", "A": "#43d164"}
FACE_PS = {"△": "#3fd3c6", "□": "#f08ad8", "○": "#ff5a5a", "✕": "#6fa8ff"}


def item(bind, cx, cy, w, h=None, label="", **kw):
    h = w if h is None else h
    it = {"label": label, "bind": bind, "cx": cx, "cy": cy, "w": w, "h": h}
    it.update(kw)
    return it


def dpad(cx, cy, cell, gap=4):
    """Four arrow pieces around a center point."""
    off = cell + gap
    return [
        item("pad:dpup", cx, cy - off / 2 - cell / 2 + gap / 2, cell, cell * 1.15, shape="dpad-up"),
        item("pad:dpdown", cx, cy + off / 2 + cell / 2 - gap / 2, cell, cell * 1.15, shape="dpad-down"),
        item("pad:dpleft", cx - off / 2 - cell / 2 + gap / 2, cy, cell * 1.15, cell, shape="dpad-left"),
        item("pad:dpright", cx + off / 2 + cell / 2 - gap / 2, cy, cell * 1.15, cell, shape="dpad-right"),
    ]


def face(cx, cy, spread, size, labels, colors, binds=("north", "west", "east", "south")):
    pos = [(0, -spread), (-spread, 0), (spread, 0), (0, spread)]
    return [
        item("pad:" + b, cx + dx, cy + dy, size, label=l, color=colors[l], shape="round")
        for b, l, (dx, dy) in zip(binds, labels, pos)
    ]


def stick(side, cx, cy, size):
    return {"type": "stick", "axes": [f"axis:{side}x", f"axis:{side}y"], "bind": f"pad:{side}stick",
            "cx": cx, "cy": cy, "w": size, "h": size, "label": ""}


def trigger(side, label, cx, cy, w, h):
    return {"type": "bar", "axis": f"axis:{side}trigger", "label": label, "vertical": True,
            "cx": cx, "cy": cy, "w": w, "h": h, "shape": "trigger", "small": True}


# ---------------------------------------------------------------- Xbox style
XBOX_BODY = """M330 200 L670 200 C745 188 805 205 842 250 C888 308 940 465 968 610
C992 735 962 818 885 818 C825 818 768 748 708 690 C676 660 646 650 606 650 L394 650
C354 650 324 660 292 690 C232 748 175 818 115 818 C38 818 8 735 32 610
C60 465 112 308 158 250 C195 205 255 188 330 200 Z"""

xbox = {
    "id": "pad-xbox", "name": "Xbox controller", "order": 4, "brand": "xbox",
    "description": "A picture of an Xbox-style controller. Every button lights up as you press it.",
    "size": (1000, 830),
    "art": f"""
  <path class="body" d="{XBOX_BODY}"/>
  <path class="panel" d="M352 212 L648 212 L620 312 L380 312 Z"/>
  <circle class="well" cx="245" cy="380" r="92"/>
  <circle class="well" cx="368" cy="528" r="82"/>
  <circle class="well" cx="622" cy="528" r="92"/>
  <rect class="detail" x="478" y="358" width="14" height="14" rx="2"/>
  <rect class="detail dim" x="500" y="358" width="14" height="14" rx="2"/>
  <rect class="detail dim" x="478" y="380" width="14" height="14" rx="2"/>
  <rect class="detail dim" x="500" y="380" width="14" height="14" rx="2"/>""",
    "items": [
        trigger("left", "LT", 262, 82, 108, 150),
        trigger("right", "RT", 738, 82, 108, 150),
        item("pad:leftshoulder", 245, 218, 210, 40, "LB", shape="bumper", small=True),
        item("pad:rightshoulder", 755, 218, 210, 40, "RB", shape="bumper", small=True),
        item("pad:guide", 500, 262, 76, label="", shape="round", glyph="guide"),
        item("pad:back", 424, 376, 46, label="⧉", shape="round", small=True),
        item("pad:start", 566, 376, 46, label="≡", shape="round", small=True),
        stick("left", 245, 380, 118),
        *dpad(368, 528, 44),
        stick("right", 622, 528, 118),
        *face(742, 372, 66, 62, ["Y", "X", "B", "A"], FACE_XBOX),
    ],
}

# ---------------------------------------------------------------- PS5 style
PS5_BODY = """M300 170 L700 170 C785 148 865 160 905 212 C955 280 988 455 992 570
C996 690 942 760 872 760 C812 760 772 705 732 645 C702 600 662 582 612 582 L388 582
C338 582 298 600 268 645 C228 705 188 760 128 760 C58 760 4 690 8 570
C12 455 45 280 95 212 C135 160 215 148 300 170 Z"""

ps5 = {
    "id": "pad-ps5", "name": "PS5 controller", "order": 5, "brand": "ps",
    "description": "A picture of a PS5-style controller with touchpad. Every button lights up as you press it.",
    "size": (1000, 770),
    "art": f"""
  <path class="body" d="{PS5_BODY}"/>
  <path class="lightbar" d="M296 178 C300 230 308 300 318 352 L326 352 C316 300 308 230 306 176 Z"/>
  <path class="lightbar" d="M704 178 C700 230 692 300 682 352 L674 352 C684 300 692 230 694 176 Z"/>
  <g class="detail dim">{''.join(f'<circle cx="{460 + 16 * i}" cy="{392 + (8 if i % 2 else 0)}" r="5"/>' for i in range(6))}</g>""",
    "items": [
        trigger("left", "L2", 185, 58, 128, 110),
        trigger("right", "R2", 815, 58, 128, 110),
        item("pad:leftshoulder", 190, 172, 150, 34, "L1", shape="bumper", small=True),
        item("pad:rightshoulder", 810, 172, 150, 34, "R1", shape="bumper", small=True),
        item("pad:touchpad", 500, 268, 360, 170, "", shape="touchpad"),
        item("pad:back", 268, 222, 24, 50, "", shape="pill"),
        item("pad:start", 732, 222, 24, 50, "", shape="pill"),
        *dpad(185, 310, 46),
        *face(812, 310, 72, 58, ["△", "□", "○", "✕"], FACE_PS),
        stick("left", 362, 452, 112),
        stick("right", 638, 452, 112),
        item("pad:guide", 500, 470, 46, label="", shape="round", glyph="guide"),
        item("pad:misc1", 500, 530, 52, 16, "", shape="pill"),
    ],
}

# ---------------------------------------------------------------- PS4 style
PS4_BODY = """M300 150 L700 150 C790 145 880 155 925 190 C975 235 990 350 993 470
C996 600 985 720 935 765 C895 800 835 790 805 740 C775 690 745 640 700 620 L300 620
C255 640 225 690 195 740 C165 790 105 800 65 765 C15 720 4 600 7 470
C10 350 25 235 75 190 C120 155 210 145 300 150 Z"""

ps4 = {
    "id": "pad-ps4", "name": "PS4 controller", "order": 6, "brand": "ps",
    "description": "A picture of a PS4-style controller with touchpad and light bar. Every button lights up as you press it.",
    "size": (1000, 810),
    "art": f"""
  <path class="body" d="{PS4_BODY}"/>
  <circle class="well" cx="200" cy="320" r="118"/>
  <circle class="well" cx="800" cy="320" r="118"/>
  <circle class="well" cx="372" cy="480" r="96"/>
  <circle class="well" cx="628" cy="480" r="96"/>
  <g class="detail dim">{''.join(f'<circle cx="{464 + 18 * i}" cy="{405 + (9 if i % 2 else 0)}" r="6"/>' for i in range(5))}</g>""",
    "items": [
        trigger("left", "L2", 200, 50, 120, 90),
        trigger("right", "R2", 800, 50, 120, 90),
        item("pad:leftshoulder", 200, 128, 170, 42, "L1", shape="bumper", small=True),
        item("pad:rightshoulder", 800, 128, 170, 42, "R1", shape="bumper", small=True),
        item("pad:touchpad", 500, 248, 320, 180, "", shape="touchpad", lightbar=True),
        item("pad:back", 312, 210, 26, 52, "", shape="pill"),
        item("pad:start", 688, 210, 26, 52, "", shape="pill"),
        *dpad(200, 320, 54),
        *face(800, 320, 74, 64, ["△", "□", "○", "✕"], FACE_PS),
        stick("left", 372, 480, 128),
        stick("right", 628, 480, 128),
        item("pad:guide", 500, 480, 48, label="", shape="round", glyph="guide"),
    ],
}


# ---------------------------------------------------------------- Guitar
# Single-cutaway guitar (like the user's Guitar Hero Les Paul), lying down
# with the neck to the right so it fits along the bottom of a stream.
GUITAR_BODY = """M330 160 C190 160 108 265 108 410 C108 555 190 660 330 660
C420 660 455 615 530 612 C610 610 690 600 742 548 C770 520 772 490 748 478
C735 470 750 458 772 452 L772 368 C760 290 715 232 640 222
C590 215 560 222 520 212 C470 195 420 160 330 160 Z"""
# Body to headstock: orange, blue, yellow, red, green (green is the first fret).
FRETS = [("pad:leftshoulder", "#ff8a1f"), ("pad:west", "#2f8cff"), ("pad:north", "#ffd32a"),
         ("pad:east", "#ff3b3b"), ("pad:south", "#2fd35a")]

guitar = {
    "id": "pad-guitar", "name": "Guitar", "order": 7, "theme": {"body": "#2443c4"},
    "description": "A picture of a Guitar Hero style guitar: frets, strum and whammy light up as you play.",
    "size": (1800, 720),
    "art": f"""
  <defs>
    <radialGradient id="burst" cx="0.45" cy="0.5" r="0.62">
      <stop offset="0.35" stop-color="#fff" stop-opacity="0.16"/>
      <stop offset="0.75" stop-color="#000" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.75"/>
    </radialGradient>
  </defs>
  <path class="body binding" d="{GUITAR_BODY}"/>
  <path d="{GUITAR_BODY}" fill="url(#burst)"/>
  <rect class="neck" x="760" y="368" width="770" height="84" rx="6"/>
  {''.join(f'<rect class="detail dim" x="{x}" y="372" width="3" height="76"/>' for x in range(830, 1220, 64))}
  <path class="neck" d="M1520 366 L1700 346 C1716 352 1724 372 1714 392 L1700 410 L1714 428 C1724 448 1716 468 1700 474 L1520 454 Z"/>
  {''.join(f'<circle class="peg" cx="{x}" cy="{y}" r="9"/>' for x, y in [(1580, 372), (1630, 366), (1680, 360), (1580, 448), (1630, 454), (1680, 460)])}
  <rect class="guard" x="292" y="352" width="44" height="116" rx="8"/>
  <rect class="guard" x="640" y="352" width="44" height="116" rx="8"/>
  <rect class="metal" x="236" y="372" width="22" height="76" rx="4"/>
  {''.join(f'<circle class="knob" cx="{x}" cy="{y}" r="22"/>' for x, y in [(210, 560), (290, 610), (180, 480)])}""",
    "items": [
        *[item(b, 1250 + 56 * i, 410, 44, 60, "", color=c, shape="fret") for i, (b, c) in enumerate(FRETS)],
        item(["pad:dpup", "pad:dpdown"], 488, 410, 240, 54, "STRUM", shape="strum", small=True),
        {"type": "bar", "label": "WHAMMY", "axis": "axis:rightx", "range": [-1, 1], "color": "#a77bff",
         "cx": 420, "cy": 566, "w": 220, "h": 30, "shape": "whammy", "small": True},
        item(["pad:back", "axis:righty>0.7", "axis:righty<-0.7"], 470, 262, 190, 44, "STAR POWER",
             color="#5ee7ff", shape="pill", small=True, stat=False),
        {"type": "kps", "label": "NPS", "cx": 1170, "cy": 600, "w": 250, "h": 64},
        {"type": "total", "label": "NOTES", "cx": 1440, "cy": 600, "w": 250, "h": 64},
    ],
}

def build(c):
    W, H = c["size"]
    items = []
    for it in c["items"]:
        it = dict(it)
        cx, cy, w, h = it.pop("cx"), it.pop("cy"), it.pop("w"), it.pop("h")
        out = {k: v for k, v in it.items() if k not in ("label", "bind")}
        if it.get("bind"):
            out = {"bind": it["bind"], **out}
        out = {"label": it.get("label", ""), **out}
        out.update(x=round((cx - w / 2) / 100, 3), y=round((cy - h / 2) / 100, 3),
                   w=round(w / 100, 3), h=round(h / 100, 3))
        items.append(out)
    layout = {
        "name": c["name"], "description": c["description"], "order": c["order"],
        "unit": UNIT, "gap": 0, **({"brand": c["brand"]} if c.get("brand") else {}), "skin": "pad",
        **({"theme": c["theme"]} if c.get("theme") else {}),
        "art": {"src": f"/art/{c['id']}.svg", "x": 0, "y": 0, "w": W / 100, "h": H / 100},
        "items": items,
    }
    with open(os.path.join(ROOT, "web/layouts", c["id"] + ".json"), "w") as f:
        f.write("{\n")
        keys = [k for k in layout if k != "items"]
        for k in keys:
            f.write(f'  {json.dumps(k)}: {json.dumps(layout[k], ensure_ascii=False)},\n')
        f.write('  "items": [\n')
        f.write(",\n".join("    " + json.dumps(i, ensure_ascii=False) for i in items))
        f.write("\n  ]\n}\n")
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none">'
           f'{c["art"]}\n</svg>\n')
    with open(os.path.join(ROOT, "web/art", c["id"] + ".svg"), "w") as f:
        f.write(svg)


for c in (xbox, ps5, ps4, guitar):
    build(c)
print("ok")
