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


def xbox_dpad(cx, cy, arm_w=34, arm_l=40):
    """Connected + cross D-pad."""
    off = (arm_w + arm_l) / 2
    return [
        item("pad:dpup", cx, cy - off, arm_w, arm_l, shape="xbox-dpad-up"),
        item("pad:dpdown", cx, cy + off, arm_w, arm_l, shape="xbox-dpad-down"),
        item("pad:dpleft", cx - off, cy, arm_l, arm_w, shape="xbox-dpad-left"),
        item("pad:dpright", cx + off, cy, arm_l, arm_w, shape="xbox-dpad-right"),
    ]


def ps_dpad(cx, cy, size=50, gap=10):
    """Four PlayStation-style inward-pointing arrow buttons."""
    off = gap + size / 2
    w = round(size * 0.92)
    return [
        item("pad:dpup", cx, cy - off, w, size, shape="ps-dpad-up"),
        item("pad:dpdown", cx, cy + off, w, size, shape="ps-dpad-down"),
        item("pad:dpleft", cx - off, cy, size, w, shape="ps-dpad-left"),
        item("pad:dpright", cx + off, cy, size, w, shape="ps-dpad-right"),
    ]


def mirror_path(left, dy=0):
    """Smooth closed outline from its left half. `left` runs from the top
    center down the left side to the bottom center; the right side is its
    mirror image (x -> 1000 - x)."""
    right = [(1000 - x, y) for x, y in reversed(left[1:-1])]
    return smooth_path([(x, y + dy) for x, y in left + right])


def smooth_path(pts):
    """Smooth closed outline (Catmull-Rom through the points, as beziers)."""
    n = len(pts)
    out = [f"M{pts[0][0]:.0f} {pts[0][1]:.0f}"]
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out.append(f"C{c1[0]:.0f} {c1[1]:.0f} {c2[0]:.0f} {c2[1]:.0f} {p2[0]:.0f} {p2[1]:.0f}")
    return " ".join(out) + " Z"


def face(cx, cy, spread, size, labels, colors, binds=("north", "west", "east", "south")):
    pos = [(0, -spread), (-spread, 0), (spread, 0), (0, spread)]
    return [
        item("pad:" + b, cx + dx, cy + dy, size, label=l, color=colors[l], shape="round")
        for b, l, (dx, dy) in zip(binds, labels, pos)
    ]


def stick(side, cx, cy, size, thumb=0.62):
    """thumb: the thumb cap's size as a share of the ring (measured per controller)."""
    return {"type": "stick", "axes": [f"axis:{side}x", f"axis:{side}y"], "bind": f"pad:{side}stick",
            "cx": cx, "cy": cy, "w": size, "h": size, "label": "", "thumb": thumb}


def trigger(side, label, cx, cy, w, h, shape="trigger"):
    return {"type": "bar", "axis": f"axis:{side}trigger", "label": label, "vertical": True,
            "cx": cx, "cy": cy, "w": w, "h": h, "shape": shape, "small": True}


# ---------------------------------------------------------------- Xbox style
# Outline and parts measured from a detailed reference drawing of an Xbox One
# controller (left half, mirrored), drawn as our own curves.
XBOX_TOP = 110  # room above the body for LT/RT
# Front view of the real pad: each bumper (LB/RB) peeks out above the body's top
# edge as a black crescent: tall at its inner end (a rounded step next to the
# center), thinning as it follows the shoulder until it disappears into the
# side. XBOX_SHOULDER is the body's top edge under it (inner end out and down);
# XBOX_BUMPER_TOP the bumper's top edge (the old one-piece outline's shoulder).
XBOX_SHOULDER = [(372, 144), (340, 149), (300, 150), (260, 154), (222, 161), (190, 172), (165, 186), (146, 202), (131, 220)]
XBOX_BUMPER_TOP = [(375, 139), (371, 125), (359, 114), (338, 108), (312, 107), (284, 111), (254, 118), (226, 127),
                   (200, 138), (177, 151), (158, 165), (143, 181), (132, 199), (123, 218), (117, 237)]
XBOX_BODY_LEFT = [(500, 131), (440, 132), (400, 137), *XBOX_SHOULDER, (112, 250), (96, 292),
                  (70, 340), (44, 416), (17, 532), (5, 601), (0, 651), (3, 702), (14, 732), (31, 751), (58, 766),
                  (88, 772), (116, 772), (145, 765), (169, 753), (194, 736), (284, 654), (321, 628),
                  (361, 614), (435, 607), (500, 607)]


def catmull(pts, n=6):
    """Points along an open Catmull-Rom curve through pts."""
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2 = pts[max(i - 1, 0)], pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t
                                    + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3) for j in (0, 1)))
    return out + [pts[-1]]


def bumper_shape(top, edge, gap=4):
    """The bumper's outline: its top edge, then back along the body edge
    lifted by `gap` (a thin seam so it reads as its own piece). Returns
    (cx, cy, w, h) and the outline as % of that box, for the CSS clip-path of
    .shape-xbox-bumper-l (the right one is its mirror)."""
    import math
    lower = []
    c = catmull(edge)
    for i, (x, y) in enumerate(c):
        a, b = c[max(i - 1, 0)], c[min(i + 1, len(c) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy)
        nx, ny = dy / ln, -dx / ln
        if ny > 0:
            nx, ny = -nx, -ny
        lower.append((x + nx * gap, y + ny * gap))
    poly = catmull(top) + lower[::-1]
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    x0, y0, x1, y1 = min(xs), min(ys), max(xs), max(ys)
    pct = [(round((x - x0) / (x1 - x0) * 100, 1), round((y - y0) / (y1 - y0) * 100, 1)) for x, y in poly]
    return ((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0), pct


XBOX_LB, XBOX_LB_PCT = bumper_shape(XBOX_BUMPER_TOP, XBOX_SHOULDER)
# The recessed top panel around the home button, as a line.
XBOX_PANEL = "M170 210 C230 184 300 170 352 178 C382 188 392 232 430 244 L570 244 C608 232 618 188 648 178 C700 170 770 184 830 210"

xbox = {
    "id": "pad-xbox", "name": "Xbox controller", "order": 7, "brand": "xbox",
    "description": "A picture of an Xbox controller. Every button lights up as you press it.",
    "size": (1000, 780),
    "art": f"""
  <path class="body" d="{mirror_path(XBOX_BODY_LEFT)}"/>
  <path class="seam" d="{XBOX_PANEL}"/>
  <rect class="detail dim" x="400" y="150" width="200" height="9" rx="4.5"/>
  <circle class="well" cx="371" cy="483" r="80"/>
  <rect class="dpad-center" x="342" y="454" width="58" height="58"/>""",
    "items": [
        trigger("left", "LT", 250, 50, 118, 92, shape="xbox-trigger-l"),
        trigger("right", "RT", 750, 50, 118, 92, shape="xbox-trigger-r"),
        item("pad:leftshoulder", *XBOX_LB, "LB", shape="xbox-bumper-l", small=True),
        item("pad:rightshoulder", 1000 - XBOX_LB[0], *XBOX_LB[1:], "RB", shape="xbox-bumper-r", small=True),
        item("pad:guide", 499, 210, 64, label="", shape="round", glyph="guide"),
        item("pad:back", 426, 315, 46, label="⧉", shape="round", small=True),
        item("pad:start", 573, 315, 46, label="≡", shape="round", small=True),
        stick("left", 246, 316, 160, thumb=0.54),
        *xbox_dpad(371, 483, 57, 49),
        stick("right", 628, 471, 160, thumb=0.54),
        *face(772, 316, 71, 70, ["Y", "X", "B", "A"], FACE_XBOX),
        # Added after 0.1.7: new items go last, users' edits are keyed by index.
        item("pad:misc1", 500, 370, 52, 30, "↑", shape="pill", small=True),
    ],
}

# ---------------------------------------------------------------- PS5 style
# Proportions measured from a reference picture of a real DualSense (outline,
# center section, button centers), then drawn as our own smooth curves.
# Two-tone like the real one: "Controller color" sets the wings, the center
# section stays dark.
PS5_TOP = 70  # room above the body for L2/R2

PS5_BODY_LEFT = [(500, 10), (375, 15), (262, 26), (190, 34), (122, 52), (93, 75), (68, 127), (52, 170),
                 (33, 232), (15, 313), (7, 359), (0, 441), (0, 504), (6, 562), (15, 595), (29, 628),
                 (50, 652), (72, 662), (104, 668), (140, 670), (155, 658), (163, 640), (212, 514),
                 (241, 452), (271, 435), (329, 435), (500, 435)]
PS5_PANEL_LEFT = [(500, 243), (388, 243), (352, 245), (326, 254), (300, 266), (260, 295),
                  (224, 336), (205, 365), (171, 431), (143, 498), (120, 570), (102, 631), (96, 652),
                  (118, 668), (175, 705), (230, 560), (262, 492), (300, 462), (500, 462)]
# The inner edge above runs past the body on purpose: the panel is clipped to
# the body, so the black always meets the inside of the grips exactly.

ps5 = {
    "id": "pad-ps5", "name": "PS5 controller", "order": 8, "brand": "ps",
    "theme": {"body": "#ececf0", "part": "#26262d", "panel": "#111114"},
    "description": "A picture of a PS5 controller with touchpad. Every button lights up as you press it.",
    "size": (1000, 670 + PS5_TOP),
    "art": f"""
  <defs><clipPath id="ps5-body"><path d="{mirror_path(PS5_BODY_LEFT, PS5_TOP)}"/></clipPath></defs>
  <path class="body" d="{mirror_path(PS5_BODY_LEFT, PS5_TOP)}"/>
  <path class="panel-dark" clip-path="url(#ps5-body)" d="{mirror_path(PS5_PANEL_LEFT, PS5_TOP)}"/>
  <path class="rim" d="M302 {PS5_TOP + 17} L697 {PS5_TOP + 17} L648 {PS5_TOP + 229} L351 {PS5_TOP + 229} Z" stroke-linejoin="round"/>
  <path class="lightbar-line" d="M296 {PS5_TOP + 22} L346 {PS5_TOP + 226}"/>
  <path class="lightbar-line" d="M704 {PS5_TOP + 22} L654 {PS5_TOP + 226}"/>
  <g class="detail dim">{''.join(f'<circle cx="{466 + 17 * i}" cy="{PS5_TOP + 260}" r="4.5"/>' for i in range(5))}{''.join(f'<circle cx="{474 + 17 * i}" cy="{PS5_TOP + 274}" r="4.5"/>' for i in range(4))}</g>""",
    "items": [
        trigger("left", "L2", 193, 34, 120, 56, shape="ps-trigger-l"),
        trigger("right", "R2", 807, 34, 120, 56, shape="ps-trigger-r"),
        item("pad:leftshoulder", 193, PS5_TOP + 20, 137, 40, "L1", shape="ps-bumper-l", small=True),
        item("pad:rightshoulder", 807, PS5_TOP + 20, 137, 40, "R1", shape="ps-bumper-r", small=True),
        item("pad:touchpad", 499, PS5_TOP + 120, 390, 209, "", shape="ps5-touchpad"),
        item("pad:back", 267, PS5_TOP + 87, 22, 40, "", shape="pill"),
        item("pad:start", 733, PS5_TOP + 87, 22, 40, "", shape="pill"),
        item("pad:dpup", 187, 217, 55, 70, shape="ps-dpad-up"),
        item("pad:dpdown", 187, 309, 55, 70, shape="ps-dpad-down"),
        item("pad:dpleft", 140, 263, 70, 55, shape="ps-dpad-left"),
        item("pad:dpright", 235, 263, 70, 55, shape="ps-dpad-right"),
        *face(815, 263, 73, 68, ["△", "□", "○", "✕"], FACE_PS),
        stick("left", 338, 399, 120),
        stick("right", 658, 399, 120),
        item("pad:guide", 500, 398, 46, label="", shape="round", glyph="guide"),
        item("pad:misc1", 500, PS5_TOP + 384, 50, 13, "", shape="pill"),
    ],
}

# ---------------------------------------------------------------- PS4 style
# Outline measured from a reference drawing of a real DualShock 4 and drawn
# as our own smooth curve (left half, mirrored).
PS4_BODY_LEFT = [(500, 142), (299, 142), (281, 135), (279, 123), (265, 118), (212, 113), (165, 128),
                 (163, 137), (153, 142), (123, 188), (103, 233), (74, 348), (52, 472), (42, 596),
                 (55, 633), (85, 665), (129, 682), (159, 682), (194, 670), (216, 651), (232, 630),
                 (280, 491), (290, 482), (316, 476), (500, 475)]

ps4 = {
    "id": "pad-ps4", "name": "PS4 controller", "order": 9, "brand": "ps",
    "description": "A picture of a PS4-style controller with touchpad and light bar. Every button lights up as you press it.",
    "size": (1000, 700),
    "art": f"""
  <path class="body" d="{mirror_path(PS4_BODY_LEFT)}"/>
  <circle class="well" cx="213" cy="273" r="104"/>
  <circle class="well" cx="786" cy="273" r="104"/>
  <circle class="body" cx="353" cy="398" r="88"/>
  <circle class="body" cx="647" cy="398" r="88"/>
  <circle class="well" cx="353" cy="398" r="82"/>
  <circle class="well" cx="647" cy="398" r="82"/>
  <g class="detail dim">{''.join(f'<circle cx="{465 + 17 * i}" cy="{350 + (8 if i % 2 else 0)}" r="4.5"/>' for i in range(5))}</g>""",
    "items": [
        trigger("left", "L2", 221, 88, 92, 34, shape="ps-trigger-l"),
        trigger("right", "R2", 779, 88, 92, 34, shape="ps-trigger-r"),
        item("pad:leftshoulder", 221, 124, 114, 26, "L1", shape="ps-bumper-l", small=True),
        item("pad:rightshoulder", 779, 124, 114, 26, "R1", shape="ps-bumper-r", small=True),
        item("pad:touchpad", 501, 223, 304, 166, "", shape="ps4-touchpad", lightbar=True),
        item("pad:back", 314, 184, 25, 48, "", shape="pill"),
        item("pad:start", 688, 184, 25, 48, "", shape="pill"),
        item("pad:dpup", 213, 230, 50, 60, shape="ps-dpad-up"),
        item("pad:dpdown", 213, 316, 50, 60, shape="ps-dpad-down"),
        item("pad:dpleft", 168, 273, 60, 50, shape="ps-dpad-left"),
        item("pad:dpright", 257, 273, 60, 50, shape="ps-dpad-right"),
        *face(786, 272, 67, 56, ["△", "□", "○", "✕"], FACE_PS),
        stick("left", 353, 398, 156),
        stick("right", 647, 398, 156),
        item("pad:guide", 499, 403, 46, label="", shape="round", glyph="guide"),
    ],
}


# ---------------------------------------------------------------- Guitar
# Stratocaster-style guitar lying down, neck to the right, so it fits along
# the bottom of a stream. Proportions measured from a stock vector guitar
# (body, horns, pickguard, neck taper, in-line headstock, part spots), then
# redrawn here as our own point lists. No brand headstock shape or logo.
GUITAR_BODY = smooth_path([
    # butt end, then the top (longer) horn
    (30, 396), (30, 300), (37, 216), (55, 158), (86, 110), (135, 72), (201, 52), (262, 55),
    (324, 67), (372, 84), (455, 123), (515, 142), (548, 142), (624, 127), (691, 107),
    (735, 100), (785, 100), (823, 110), (853, 127), (868, 150), (862, 170), (842, 181),
    (799, 186), (768, 198), (742, 224), (729, 250), (730, 280), (750, 300),
    # neck pocket, then the shorter bottom horn
    (760, 307), (760, 393), (668, 400), (650, 420), (642, 452), (646, 482), (662, 503),
    (690, 519), (738, 533), (753, 550), (749, 574), (726, 591), (690, 599), (645, 598),
    (600, 587), (556, 571), (505, 576), (440, 590), (335, 610), (262, 630), (205, 636),
    (160, 632), (118, 614), (84, 586), (58, 548), (42, 505), (33, 455),
])
GUITAR_GUARD = smooth_path([
    (354, 213), (440, 224), (523, 255), (601, 258), (662, 241), (684, 246), (690, 265),
    (681, 300), (700, 310), (700, 390), (640, 397), (617, 425), (614, 462), (628, 504),
    (656, 530), (722, 554), (692, 571), (640, 571), (590, 554), (536, 530), (490, 524),
    (440, 535), (360, 573), (290, 600), (248, 606), (226, 593), (230, 566), (282, 496),
    (306, 455), (310, 300), (318, 242),
])
GUITAR_HEAD = smooth_path([
    (1478, 304), (1498, 286), (1530, 290), (1735, 356), (1758, 374), (1771, 400),
    (1768, 428), (1745, 447), (1718, 449), (1696, 436), (1678, 413), (1640, 420),
    (1579, 432), (1528, 436), (1505, 412), (1478, 396),
])
NUT, HEEL = 1481, 632  # the neck runs into the body up to the neck pickup
# Real fret spacing from the nut: scale length = nut to the bridge saddles.
FRET_X = [NUT - (NUT - 290) * (1 - 2 ** (-n / 12)) for n in range(1, 22)]
# Fret buttons sit between frets 1-5. Body to headstock: orange, blue,
# yellow, red, green (green is the first fret, next to the headstock).
FRETS = [("pad:leftshoulder", "#ff8a1f"), ("pad:west", "#2f8cff"), ("pad:north", "#ffd32a"),
         ("pad:east", "#ff3b3b"), ("pad:south", "#2fd35a")]
FRET_SLOT = [NUT] + FRET_X[:5]
FRET_CX = [round((FRET_SLOT[i] + FRET_SLOT[i + 1]) / 2) for i in range(5)][::-1]
INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]
PICKUPS = (345, 600)       # bridge and neck pickups
WHAMMY = (300, 440)        # where the arm leaves the bridge

guitar = {
    "id": "pad-guitar", "name": "Guitar (double-cut)",
    "group": "guitar", "groupName": "Guitar", "variant": "Double-cut (Strat style)", "trails": True, "flippable": True, "order": 10, "theme": {"body": "#2443c4"},
    "description": "A picture of a Guitar Hero style guitar: frets, strum and whammy light up as you play.",
    "size": (1800, 690),
    "art": f"""
  <defs>
    <radialGradient id="burst" cx="0.38" cy="0.55" r="0.62">
      <stop offset="0.3" stop-color="#fff" stop-opacity="0.14"/>
      <stop offset="0.72" stop-color="#000" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.7"/>
    </radialGradient>
  </defs>
  <path class="body" d="{GUITAR_BODY}"/>
  <path d="{GUITAR_BODY}" fill="url(#burst)"/>
  <path class="guard" d="{GUITAR_GUARD}"/>
  {''.join(f'<rect class="neck" x="{x - 17}" y="290" width="34" height="120" rx="9"/>' for x in PICKUPS)}
  {''.join(f'<circle class="detail dim" cx="{x}" cy="{303 + 18.8 * i:.0f}" r="4"/>' for x in PICKUPS for i in range(6))}
  <rect class="metal" x="236" y="276" width="60" height="168" rx="6"/>
  {''.join(f'<rect class="detail dim" x="246" y="{288 + 29 * i}" width="40" height="8" rx="3"/>' for i in range(6))}
  <path class="body" d="M{HEEL} 304 L{NUT} 310 L{NUT} 390 L{HEEL} 396 Z" style="fill:#6b3f1d"/>
  <path class="neck" d="M{HEEL} 308 L{NUT} 313 L{NUT} 387 L{HEEL} 392 Z"/>
  {''.join(f'<rect class="detail dim" x="{x - 1.5:.0f}" y="312" width="3" height="76"/>' for x in FRET_X)}
  {''.join(f'<circle class="detail dim" cx="{(FRET_X[n - 2] + FRET_X[n - 1]) / 2:.0f}" cy="350" r="6"/>' for n in INLAYS if n > 6)}
  <circle class="detail dim" cx="{(FRET_X[10] + FRET_X[11]) / 2:.0f}" cy="330" r="6"/>
  <circle class="detail dim" cx="{(FRET_X[10] + FRET_X[11]) / 2:.0f}" cy="370" r="6"/>
  <path class="neck" d="{GUITAR_HEAD}"/>
  <rect x="{NUT - 4}" y="310" width="8" height="80" fill="#efe6d0"/>
  {''.join(f'<circle class="peg" cx="{1532 + 43 * i}" cy="{283 + 13.5 * i}" r="12"/>' for i in range(6))}
  {''.join(f'<circle class="metal" cx="{1532 + 43 * i}" cy="{318 + 13.5 * i}" r="6"/>' for i in range(6))}
  <ellipse class="metal" cx="180" cy="512" rx="26" ry="16" opacity="0.8"/>
  <circle class="metal" cx="{WHAMMY[0]}" cy="{WHAMMY[1]}" r="15"/>
  {''.join(f'<circle class="knob" cx="{x}" cy="{y}" r="22"/>' for x, y in [(359, 462), (324, 516), (276, 568)])}""",
    "items": [
        *[item(b, FRET_CX[i], 350, 46, 60, "", color=c, shape="fret") for i, (b, c) in enumerate(FRETS)],
        # Strum lies along the strings between the two pickups, like on the real guitars.
        # One strum bar that rocks up or down with strum up / strum down.
        item(["pad:dpup", "pad:dpdown"], (PICKUPS[0] + PICKUPS[1]) / 2, 350, 196, 60, "STRUM",
             shape="strum", small=True, trail=False, rock=True),
        # Whammy: an arm from the bridge (it turns around its left end and swings when pushed).
        {"type": "bar", "label": "WHAMMY", "axis": "axis:rightx", "range": [-1, 1], "color": "#a77bff",
         "cx": WHAMMY[0] + 105, "cy": WHAMMY[1], "w": 210, "h": 20, "shape": "whammy",
         "angle": 38, "swing": -14},
        # Star power: a square button next to the bridge.
        item(["pad:back", "axis:righty>0.7", "axis:righty<-0.7"], 266, 226, 62, 62, "★",
             color="#5ee7ff", shape="square", stat=False, trail=False),
        {"type": "kps", "label": "NPS", "cx": 1150, "cy": 560, "w": 250, "h": 64},
        {"type": "total", "label": "NOTES", "cx": 1420, "cy": 560, "w": 250, "h": 64},
    ],
}

# ---------------------------------------------------------------- Guitar (single-cut)
# Single-cutaway guitar (Les Paul style), neck to the right. Outline and part
# spots measured from a Les Paul silhouette icon (Noun Project, used only as a
# reference: straightened, traced, scaled to a 24.75" scale = 1156 units) and
# redrawn here as our own point lists. CRKD-style controls: strum between the
# pickups, whammy and star power at the bridge. Plain headstock (not the
# trademarked open-book shape), no logo.
LP_NUT, LP_BRIDGE = 1532, 376
LP_BODY = smooth_path([
    # top (bass) side from the lower bout to the round upper bout at the neck
    (268, 53), (329, 56), (387, 74), (444, 109), (524, 177), (546, 186), (580, 186), (664, 150),
    (708, 141), (756, 151), (796, 181), (816, 214), (829, 256), (832, 299),
    # under the neck, then the cutaway and the horn
    (812, 301), (770, 398), (762, 401), (723, 419), (708, 437), (700, 460), (706, 501),
    (716, 517), (748, 543), (747, 554), (722, 564), (689, 563), (587, 522), (545, 519),
    (515, 533), (442, 594), (403, 620), (346, 643), (292, 652), (246, 650), (195, 637),
    (148, 611), (109, 576), (85, 545), (63, 505), (44, 437), (40, 325), (56, 229), (88, 160),
    (140, 103), (201, 67),
])
LP_GUARD = smooth_path([
    (402, 404), (723, 404), (707, 421), (687, 453), (673, 461), (539, 507), (438, 549),
    (411, 550), (401, 538), (406, 470),
])
LP_HEAD = smooth_path([
    (1528, 311), (1570, 302), (1700, 288), (1800, 280), (1836, 288), (1848, 320), (1850, 350),
    (1848, 380), (1836, 412), (1800, 420), (1700, 412), (1570, 398), (1528, 389),
])
LP_HEEL = 672                     # the fretboard ends just past the neck pickup
LP_FRET_X = [LP_NUT - (LP_NUT - LP_BRIDGE) * (1 - 2 ** (-n / 12)) for n in range(1, 23)]
LP_SLOT = [LP_NUT] + LP_FRET_X[:5]
LP_FRET_CX = [round((LP_SLOT[i] + LP_SLOT[i + 1]) / 2) for i in range(5)][::-1]
LP_PICKUPS = (446, 636)           # bridge and neck pickups
LP_WHAMMY = (382, 438)            # the arm leaves the bridge's treble end
LP_KNOBS = [(182, 480), (287, 483), (226, 558), (332, 566)]
LP_PEGS = [1636, 1700, 1763]      # tuners: buttons stick out past the headstock edges

guitar_lp = {
    "id": "pad-guitar-lp", "name": "Guitar (single-cut)",
    "group": "guitar", "groupName": "Guitar", "variant": "Single-cut (Les Paul style)", "trails": True, "flippable": True, "order": 11, "theme": {"body": "#2a4fd6"},
    "description": "A picture of a Les Paul style Guitar Hero guitar: frets, strum and whammy light up as you play.",
    "size": (1870, 700),
    "art": f"""
  <defs>
    <radialGradient id="burst-lp" cx="0.3" cy="0.55" r="0.62">
      <stop offset="0.25" stop-color="#fff" stop-opacity="0.16"/>
      <stop offset="0.7" stop-color="#000" stop-opacity="0.06"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
  </defs>
  <path class="body binding" d="{LP_BODY}"/>
  <path d="{LP_BODY}" fill="url(#burst-lp)"/>
  <path class="guard" d="{LP_GUARD}"/>
  <path d="M{LP_HEEL} 301 L{LP_NUT} 310 L{LP_NUT} 390 L{LP_HEEL} 399 Z" fill="#efe6d0"/>
  <path class="neck" d="M{LP_HEEL} 306 L{LP_NUT} 313 L{LP_NUT} 387 L{LP_HEEL} 394 Z"/>
  {''.join(f'<rect class="detail dim" x="{x - 1.5:.0f}" y="312" width="3" height="76"/>' for x in LP_FRET_X)}
  {''.join(f'<rect class="detail dim" x="{(LP_FRET_X[n - 2] + LP_FRET_X[n - 1]) / 2 - 9:.0f}" y="328" width="18" height="44" rx="2"/>' for n in (7, 9, 12, 15, 17, 19, 21))}
  {''.join(f'<rect class="peg" x="{x - 4}" y="{y - 4}" width="8" height="{352 - y}"/><rect class="peg" x="{x - 12}" y="{y - 30}" width="24" height="28" rx="7"/><rect class="peg" x="{x - 4}" y="348" width="8" height="{352 - y}"/><rect class="peg" x="{x - 12}" y="{702 - y}" width="24" height="28" rx="7"/>' for x, y in zip(LP_PEGS, (296, 290, 284)))}
  <path class="neck" d="{LP_HEAD}"/>
  <rect x="{LP_NUT - 4}" y="310" width="8" height="80" fill="#efe6d0"/>
  {''.join(f'<circle class="metal" cx="{x}" cy="315" r="7"/><circle class="metal" cx="{x}" cy="385" r="7"/>' for x in LP_PEGS)}
  {''.join(f'<rect class="guard" x="{x - 32}" y="286" width="64" height="128" rx="10" stroke="#00000033" stroke-width="3"/>' for x in LP_PICKUPS)}
  {''.join(f'<circle cx="{x}" cy="{300 + 20 * i}" r="4.5" fill="#b9b2a2"/>' for x in LP_PICKUPS for i in range(6))}
  <rect class="metal" x="{LP_BRIDGE - 12}" y="270" width="24" height="160" rx="6"/>
  {''.join(f'<rect class="detail dim" x="{LP_BRIDGE - 8}" y="{294 + 21 * i}" width="16" height="10" rx="2"/>' for i in range(6))}
  <rect class="metal" x="291" y="262" width="32" height="176" rx="14"/>
  <circle class="metal" cx="{LP_WHAMMY[0]}" cy="{LP_WHAMMY[1]}" r="15"/>
  <circle class="well" cx="726" cy="213" r="31"/>
  <circle class="knob" cx="726" cy="213" r="13"/>
  {''.join(f'<circle class="knob" cx="{x}" cy="{y}" r="23"/>' for x, y in LP_KNOBS)}""",
    "items": [
        *[item(b, LP_FRET_CX[i], 350, 46, 60, "", color=c, shape="fret") for i, (b, c) in enumerate(FRETS)],
        # One strum bar that rocks up or down with strum up / strum down.
        item(["pad:dpup", "pad:dpdown"], sum(LP_PICKUPS) / 2, 350, 124, 60, "STRUM", shape="strum", small=True,
             trail=False, rock=True),
        {"type": "bar", "label": "WHAMMY", "axis": "axis:rightx", "range": [-1, 1], "color": "#a77bff",
         "cx": LP_WHAMMY[0] + 110, "cy": LP_WHAMMY[1], "w": 220, "h": 20, "shape": "whammy",
         "angle": 32, "swing": -14},
        item(["pad:back", "axis:righty>0.7", "axis:righty<-0.7"], 336, 214, 62, 62, "★",
             color="#5ee7ff", shape="square", stat=False, trail=False),
        {"type": "kps", "label": "NPS", "cx": 1180, "cy": 560, "w": 250, "h": 64},
        {"type": "total", "label": "NOTES", "cx": 1450, "cy": 560, "w": 250, "h": 64},
    ],
}

# ---------------------------------------------------------------- Drums
drums = {
    "id": "pad-drums", "name": "Drum kit (picture)", "order": 12,
    "description": "A picture of a drum kit: four pads, cymbal and foot kick pedal light up as you play.",
    "size": (1040, 720),
    "art": """
  <path fill="none" stroke="#2c2c36" stroke-width="18" stroke-linecap="round"
        d="M130 620 L130 290 C130 210 260 150 520 150 C780 150 910 210 910 290 L910 620"/>
  <path fill="none" stroke="#3c3c48" stroke-width="8" stroke-linecap="round"
        d="M130 620 L130 290 C130 210 260 150 520 150 C780 150 910 210 910 290 L910 620"/>
  <circle class="well" cx="520" cy="495" r="145"/>
  <circle class="body" cx="520" cy="495" r="118"/>
  <line x1="720" y1="215" x2="845" y2="145" stroke="#4a4a58" stroke-width="12" stroke-linecap="round"/>""",
    "items": [
        item("pad:east", 170, 295, 176, label="", color="#ff3b3b", shape="drum-pad"),
        item("pad:north", 365, 210, 172, label="", color="#ffd32a", shape="drum-pad"),
        item("pad:west", 575, 210, 172, label="", color="#2f8cff", shape="drum-pad"),
        item("pad:south", 770, 295, 176, label="", color="#2fd35a", shape="drum-pad"),
        item("pad:rightshoulder", 885, 145, 176, 136, "CYM", color="#ff8a1f", shape="cymbal", small=True),
        item("pad:leftshoulder", 520, 540, 136, 200, "KICK", color="#ff8a1f", shape="pedal", small=True),
        {"type": "kps", "label": "HITS/S", "cx": 270, "cy": 610, "w": 240, "h": 64},
        {"type": "total", "label": "HITS", "cx": 770, "cy": 610, "w": 240, "h": 64},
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
        # Pictures of one thing in different styles show as one choice with a style select.
        **{k: c[k] for k in ("group", "groupName", "variant", "trails", "flippable") if k in c},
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


if __name__ == "__main__":
    import sys
    only = set(sys.argv[1:])  # e.g. `python3 tools/controllers.py pad-xbox` rebuilds just that one
    for c in (xbox, ps5, ps4, guitar, guitar_lp, drums):
        if not only or c["id"] in only:
            build(c)
    if "--css" in only or not only or "pad-xbox" in only:
        L = ", ".join(f"{x}% {y}%" for x, y in XBOX_LB_PCT)
        R = ", ".join(f"{round(100 - x, 1)}% {y}%" for x, y in XBOX_LB_PCT)
        print("overlay.css .shape-xbox-bumper-l clip-path: polygon(" + L + ")")
        print("overlay.css .shape-xbox-bumper-r clip-path: polygon(" + R + ")")
    print("ok")
