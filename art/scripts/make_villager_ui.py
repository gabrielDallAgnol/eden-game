#!/usr/bin/env python3
"""Generate crisp 1:1 native pixel-art villager gear overlays, thought bubbles,
medicinal herbs (2 wind frames each), peeking burrow rabbit, and pixel clouds for Eden.

Reuses Eden's master palette constants from make_buildings.py and make_knacks.py.
Zero external API calls; Python stdlib + Pillow only.
Does NOT modify manifest.json, src/sprites.js, or src/view.js.
"""
import math
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_buildings import (
    ROOT, SPRITES, OUT, rgb, hhash, selout_for,
    OUTLINE, INK, SEAM_L, SEAM_R, SHAD,
    WOOD_L, WOOD_R, WOOD_T, POST_L, POST_R,
    DAUB_L, DAUB_R, THATCH_L, THATCH_R, REED_L, REED_R,
    STONE_L, STONE_R, STONE_T, CLAY_L, CLAY_R,
    EARTH, GRASS_H, GLOW, WATER_D, HIDE_L, HIDE_R, DOOR_DARK,
)
from make_knacks import (
    CORD_L, CORD_M, CORD_D,
    FLINT_L, FLINT_M, FLINT_D,
    TAR_L, TAR_D,
    BONE_L, BONE_M,
    BERRY_R, FLOWER_W, FLOWER_Y, FLOWER_P,
)

# ==============================================================================
# 2D Native Pixel-Art Canvas Helper
# ==============================================================================
class PixCanvas:
    """Exact-size 1:1 native pixel canvas with crisp selective outlines."""

    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.px = [[None] * w for _ in range(h)]

    def put(self, x, y, col):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < self.w and 0 <= yi < self.h and col is not None:
            self.px[yi][xi] = col

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[y][x]
        return None

    def rect(self, x, y, w, h, col):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.put(xx, yy, col)

    def line(self, x0, y0, x1, y1, col):
        x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.put(x0, y0, col)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def stamp(self, rows, pal, ox=0, oy=0):
        for ry, row in enumerate(rows):
            for rx, ch in enumerate(row):
                if ch != "." and ch != " ":
                    c = pal.get(ch)
                    if c is not None:
                        self.put(ox + rx, oy + ry, c)

    def add_selout(self, outline_fn=None, diag=False):
        """Add 1px material-aware selective outline around painted pixels."""
        fn = outline_fn or selout_for
        dirs = ((0, 1), (1, 0), (-1, 0), (0, -1))
        if diag:
            dirs = dirs + ((1, 1), (-1, 1), (1, -1), (-1, -1))
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    continue
                nbr = None
                for dx, dy in dirs:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.px[ny][nx] is not None:
                        nbr = self.px[ny][nx]
                        break
                if nbr is not None:
                    add.append((x, y, fn(nbr, x, y) if fn.__code__.co_argcount >= 3 else fn(nbr)))
        for x, y, c in add:
            self.px[y][x] = c

    def to_image(self):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        pix = im.load()
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    pix[x, y] = self.px[y][x]
        return im


def gear_selout(col):
    """Material-aware selective outline tuned for villager gear (warm, crisp, never harsh black)."""
    r, g, b, _ = col
    # Golden straw / bast -> warm amber-brown
    if r > 175 and g > 120 and b < 140 and (r - b) > 55:
        return (104, 62, 38, 255)
    # Pale bone / fur / cream cord -> warm muted taupe-brown
    if r > 205 and g > 195 and b > 160:
        return (94, 78, 62, 255)
    # Flint / cool grey steel -> deep cool slate
    if abs(r - b) < 18 and abs(r - g) < 14 and r < 185:
        return (44, 46, 54, 255)
    # Red fletching -> deep burgundy
    if r > 150 and g < 90 and b < 80:
        return (86, 30, 28, 255)
    # Wood / buckskin / tar -> deep warm mahogany
    return (max(40, int(r * 0.44)), max(26, int(g * 0.38)), max(24, int(b * 0.40)), 255)


def herb_selout(col):
    """Soft botanical selective outline for meadow herbs."""
    r, g, b, _ = col
    # Green leaves & stems -> deep forest green
    if g > r + 8 and g > b + 4:
        return (36, 62, 32, 255)
    # Cobalt gentian blue -> deep indigo-navy
    if b > r + 30 and b > g + 10:
        return (32, 46, 108, 255)
    # Rose-pink yarrow -> muted plum-rose
    if r > 175 and b > 125 and r > g + 10:
        return (126, 66, 86, 255)
    # Cream meadowsweet / white garlic -> soft sage-ochre / warm olive-grey
    if r > 215 and g > 210 and b > 175:
        if r - b > 20:
            return (126, 108, 68, 255)
        return (84, 104, 80, 255)
    return (54, 52, 38, 255)


# ==============================================================================
# PART 1: 7 VILLAGER WEARABLE / HELD OVERLAYS (facing right, for 36px adults)
# ==============================================================================
def make_gear_cape():
    """gear_cape.png (22x20): woven golden-tan straw/bast shoulder rain cape with cord clasp."""
    cv = PixCanvas(22, 20)
    pal = {
        "h": THATCH_L[0],      # bright golden straw highlight
        "g": THATCH_L[1],      # golden straw mid
        "m": THATCH_L[2],      # warm amber straw
        "d": THATCH_R[2],      # shaded amber straw
        "s": THATCH_R[3],      # deep straw fold shadow
        "r": REED_L[0],        # pale bast weave accent
        "c": rgb("#f4e8c4"),   # bright twisted cord clasp
        "k": CORD_M,           # cord clasp shade
        "n": WOOD_R[1],        # inner collar neck shade
    }
    rows = [
        "......mmnnnmm.......",
        "....hhgmddmmckk.....",
        "...hhgrmgmgccckg....",
        "..hhgmgrmgmgkmgd....",
        "..hgmgrmgmgmgmgdd...",
        ".hhgmrmgmgmgmgmdd...",
        ".hgmrmgmgdgdgmddds..",
        ".sdddmmdddmdmdddds..",
        ".hhgmgrmgmgmgmgdd...",
        "hhgrmgmgrmgmgmgdds..",
        "hgmgrmgmgrmgmgmgds..",
        "hgmgrmgmgmgrmgmgds..",
        "gmrgmgmgrmgmgmgdds..",
        "gmrgmgmggmgmgmgdds..",
        "gmgmgmdgmgmgdgmdds..",
        "mddmdmsddmddmsddds..",
        ".ddmmdmmddmmdmmdd...",
        "..mm..mm..mm..dd....",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_coat():
    """gear_coat.png (22x22): warm chestnut stitched buckskin winter mantle with pale cream fur collar."""
    cv = PixCanvas(22, 22)
    pal = {
        "w": rgb("#fbf6e8"),   # bright cream fur highlight
        "f": BONE_L,           # pale cream fur
        "u": BONE_M,           # shaded cream fur
        "v": rgb("#b6a484"),   # fur shadow crease
        "l": rgb("#be865a"),   # sunlit rich chestnut buckskin
        "b": rgb("#a26842"),   # warm chestnut buckskin
        "m": rgb("#865034"),   # mid chestnut
        "d": rgb("#683b28"),   # deep chestnut shadow
        "s": rgb("#4e2a1e"),   # fold shadow
        "t": CORD_L,           # pale sinew stitch marks
        "k": WOOD_R[1],        # inner throat shadow
    }
    rows = [
        ".....wwffkkffww.....",
        "....wwffuufuufww....",
        "...wwfffuwwfffuuf...",
        "...wffuvuffffuvuf...",
        "....uuvvvuuvvvuu....",
        "...llbbbbbmmbmtb....",
        "..llbbbbbbmmmbbb....",
        "..lbbbbbbmmmbmtb....",
        ".llbbbbbbmmmmbbdd...",
        ".lbbbbbbmmmmmbtdd...",
        ".lbbbbbbmmmmmbbdd...",
        ".lbbbbbmmdmmmbtdd...",
        "llbbbbbmmdmmmbbdds..",
        "lbbbbbbmmdmmmbtdds..",
        "lbbbbbmmdmmmmbbdds..",
        "lbbbbbmmdmmmdbtdds..",
        "mbbbbmmddmmmddbbds..",
        "mdbbmmdddmmmdddbds..",
        ".dtbtbtbtbtbtbtbd...",
        "..dddddddddddddd....",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_bow():
    """gear_bow.png (16x22): strung wooden recurve bow with pale cord string and fletched flint arrow."""
    cv = PixCanvas(16, 22)
    pal = {
        "w": WOOD_L[0],        # sunlit yew stave
        "b": WOOD_L[1],        # mid yew wood
        "d": WOOD_L[2],        # shaded bow wood
        "h": HIDE_L[1],        # leather grip wrap
        "s": BONE_L,           # taut pale cord string
        "c": CORD_M,           # cord shade
        "a": WOOD_T[0],        # pale arrow shaft
        "r": BERRY_R,          # red fletching
        "p": rgb("#f4eee0"),   # white feather fletching
        "g": rgb("#aeb6be"),   # flint arrowhead glint
        "f": FLINT_L,          # flint arrowhead light
        "k": FLINT_M,          # flint arrowhead mid
        "x": FLINT_D,          # flint arrowhead dark
    }
    rows = [
        ".....wwb......",
        "....wb........",
        "....wsb.......",
        ".....swb......",
        ".....s.wb..gf.",
        ".....s..wbgfkx",
        ".....s..wafkx.",
        ".....s.aahb...",
        ".....sa.whb...",
        "...p.as.whb...",
        "..prsa..wb....",
        ".pr..s..wb....",
        ".....s..wb....",
        ".....s.wb.....",
        ".....swb......",
        "....wsb.......",
        "....wb........",
        ".....wbd......",
        "......d.......",
        "..............",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_spear():
    """gear_spear.png (20x22): long warm-wood hunting spear with dark flint point & sinew binding."""
    cv = PixCanvas(20, 22)
    pal = {
        "w": WOOD_L[0],        # sunlit shaft
        "b": WOOD_L[1],        # mid shaft
        "d": WOOD_L[2],        # shaded shaft
        "c": rgb("#f0dfb4"),   # crisp pale sinew binding
        "k": CORD_M,           # sinew binding shade
        "g": rgb("#b6bec6"),   # sharp flint facet highlight
        "f": FLINT_L,          # flint light
        "m": FLINT_M,          # flint mid
        "x": FLINT_D,          # flint dark
    }
    rows = [
        ".................g",
        "...............ggf",
        "..............gfmx",
        ".............gfmmx",
        "............gfmmx.",
        "...........cfmmx..",
        "..........ckfmx...",
        ".........wckmx....",
        "........wbc.......",
        ".......wbd........",
        "......wbd.........",
        ".....wbd..........",
        "....wbd...........",
        "...wbd............",
        "..wbd.............",
        ".wbd..............",
        "wbd...............",
        "bd................",
        "d.................",
        "..................",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_harpoon():
    """gear_harpoon.png (20x22): wooden fishing shaft with pale barbed antler harpoon head & trailing cord."""
    cv = PixCanvas(20, 22)
    pal = {
        "w": WOOD_L[0],        # sunlit shaft
        "b": WOOD_L[1],        # mid shaft
        "d": WOOD_L[2],        # shaded shaft
        "h": rgb("#fbf6e6"),   # bright ivory antler highlight
        "a": BONE_L,           # pale antler head
        "m": BONE_M,           # shaded antler
        "t": TAR_L,            # pitch socket
        "c": CORD_L,           # trailing fishing cord light
        "k": CORD_M,           # trailing cord shade
    }
    rows = [
        ".................h",
        "...............hha",
        ".............hh.am",
        "............h..am.",
        "..............ham.",
        "...........hhham.m",
        "..........h..am..m",
        "............am....",
        "..........tcma....",
        ".........wbtk.....",
        "........wbd.c.....",
        ".......wbd..c.....",
        "......wbd...k.....",
        ".....wbd....c.....",
        "....wbd....k......",
        "...wbd...ck.......",
        "..wbd..cc.........",
        ".wbd..k...........",
        "wbd...............",
        "bd................",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_sickle():
    """gear_sickle.png (14x16): curved wooden haft with bright grey crescent flint blades."""
    cv = PixCanvas(14, 16)
    pal = {
        "w": WOOD_L[0],        # sunlit curved haft
        "b": WOOD_L[1],        # mid wood haft
        "d": WOOD_L[2],        # shaded haft
        "t": TAR_L,            # pitch adhesive inset
        "h": rgb("#eef2f6"),   # bright flint cutting edge glint
        "f": rgb("#c2c8ce"),   # bright grey flint blade
        "m": FLINT_L,          # mid flint shade
        "k": FLINT_M,          # flint shadow
    }
    rows = [
        "...wwwwbb...",
        "..wwbbddbb..",
        ".wbdttffhfb.",
        ".wb.hffktfb.",
        ".wb.hfmk.hfb",
        ".wb......hfm",
        "..wb......mk",
        "..wbd.......",
        "..wbd.......",
        "..wbd.......",
        ".wbd........",
        ".wbd........",
        "wbd.........",
        "bd..........",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


def make_gear_stick():
    """gear_stick.png (14x20): sturdy fire-hardened wooden digging stick with charred pointed tip."""
    cv = PixCanvas(14, 20)
    pal = {
        "w": WOOD_L[0],        # sunlit bark/wood
        "b": WOOD_L[1],        # mid wood
        "d": WOOD_L[2],        # shaded wood
        "r": WOOD_R[1],        # scorched transition wood
        "t": TAR_L,            # charred dark wood
        "x": TAR_D,            # deep fire-hardened tip
        "a": rgb("#685c58"),   # subtle charred sheen
    }
    rows = [
        "wb..........",
        "wbd.........",
        ".wbd........",
        "..wbd.......",
        "..wbbd......",
        "...wbd......",
        "....wbd.....",
        "....wbd.....",
        ".....wbd....",
        ".....wbd....",
        "......wbd...",
        "......rbd...",
        ".......rtd..",
        ".......atx..",
        "........tx..",
        "........atx.",
        ".........tx.",
        "..........x.",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(gear_selout)
    return cv.to_image()


# ==============================================================================
# PART 2: 19 THOUGHT BUBBLE SPRITES (bubble_<k>.png, each 17x18)
# ==============================================================================
BUB_FILL = rgb("#faf1dc")
BUB_TOP = rgb("#fffaf0")
BUB_LOW = rgb("#e8d8b6")
BUB_BORD = rgb("#5b4632")


def make_bubble_base():
    """Create 17x18 warm parchment thought bubble frame with rounded 1px pixel border & pointer tail."""
    cv = PixCanvas(17, 18)
    # Border outline
    for x in range(2, 15):
        cv.put(x, 0, BUB_BORD)
    cv.put(1, 1, BUB_BORD)
    cv.put(15, 1, BUB_BORD)
    for y in range(2, 13):
        cv.put(0, y, BUB_BORD)
        cv.put(16, y, BUB_BORD)
    cv.put(1, 13, BUB_BORD)
    cv.put(15, 13, BUB_BORD)
    for x in (2, 3, 4, 5, 6, 10, 11, 12, 13, 14):
        cv.put(x, 14, BUB_BORD)
    cv.put(6, 15, BUB_BORD)
    cv.put(10, 15, BUB_BORD)
    cv.put(7, 16, BUB_BORD)
    cv.put(9, 16, BUB_BORD)
    cv.put(8, 17, BUB_BORD)

    # Interior fill with subtle top lift & warm lower tint (#e8d8b6)
    for x in range(2, 15):
        cv.put(x, 1, BUB_TOP)
    for y in range(2, 11):
        for x in range(1, 16):
            cv.put(x, y, BUB_FILL)
    for y in range(11, 13):
        for x in range(1, 16):
            cv.put(x, y, BUB_LOW)
    for x in range(2, 15):
        cv.put(x, 13, BUB_LOW)
    # Tail interior
    for x in (7, 8, 9):
        cv.put(x, 14, BUB_LOW)
        cv.put(x, 15, BUB_LOW)
    cv.put(8, 16, BUB_LOW)
    return cv


# 19 crisp 11x11 (placed at ox=3, oy=2) pixel icons matching every key in src/art.js ICON
BUBBLE_ICONS = {
    "cold": (
        [
            ".....b.....",
            "..c..l..c..",
            "...c.b.c...",
            ".b..lbl..b.",
            "..clbwbcl..",
            "bbblwwwlbbb",
            "..clbwbcl..",
            ".b..lbl..b.",
            "...c.b.c...",
            "..c..l..c..",
            ".....b.....",
        ],
        {"b": rgb("#2c74bc"), "c": rgb("#4a98dc"), "l": rgb("#88d0f8"), "w": rgb("#eefaff")},
    ),
    "hot": (
        [
            ".....o.....",
            "..r..y..r..",
            "...r...r...",
            "....yyy....",
            "...yywyy...",
            "oy.ywwwy.yo",
            "...yywyy...",
            "....yyy....",
            "...r...r...",
            "..r..y..r..",
            ".....o.....",
        ],
        {"r": rgb("#d85024"), "o": rgb("#ee7c28"), "y": rgb("#f8be34"), "w": rgb("#fff090")},
    ),
    "ill": (
        [
            "...ddddd...",
            "..dgggggd..",
            ".dgllggggd.",
            ".dkgggggkd.",
            ".dgkgggkgd.",
            ".dgggggggd.",
            ".dgpdddpgd.",
            ".dgdkdkdgd.",
            "..dgggggd..",
            "...ddddd...",
            "...........",
        ],
        {"d": rgb("#3c5620"), "g": rgb("#84b444"), "l": rgb("#b4da6c"), "k": rgb("#222e14"), "p": rgb("#689036")},
    ),
    "hungry": (
        [
            "...........",
            "...........",
            "...........",
            ".lhhhhhhhl.",
            "hbkkkkkkkbh",
            "hbbkkkkkbbh",
            ".hbbbbbbbh.",
            "..hddbbdh..",
            "...ddddd...",
            "...........",
            "...........",
        ],
        {"l": rgb("#e0bc8a"), "h": WOOD_L[0], "b": WOOD_L[1], "d": WOOD_R[1], "k": rgb("#482c20")},
    ),
    "fed": (
        [
            ".....dk....",
            "....d..ll..",
            "...gg..gg..",
            "..gllgggg..",
            ".gllgggggg.",
            ".glggggggd.",
            ".ggggggggd.",
            "..ggggggd..",
            "...ggggd...",
            "....ddd....",
            "...........",
        ],
        {"d": rgb("#2d5e24"), "g": rgb("#52a43c"), "l": rgb("#98dc66"), "k": WOOD_R[1]},
    ),
    "afraid": (
        [
            "....ddd....",
            "...dlrrd...",
            "...dlrrd...",
            "...drrrd...",
            "...drrrd...",
            "....drd....",
            "....drd....",
            "...........",
            "....ddd....",
            "....drd....",
            "....ddd....",
        ],
        {"d": rgb("#7a1a18"), "r": rgb("#d83228"), "l": rgb("#ff7868")},
    ),
    "asleep": (
        [
            ".ddddd.....",
            ".lllll.....",
            "....dl.....",
            "...dl......",
            "..dl..dddd.",
            ".ddddd.lll.",
            ".lllll..dl.",
            ".......dl..",
            "......dddd.",
            "......llll.",
            "...........",
        ],
        {"d": rgb("#32386c"), "l": rgb("#606cb4")},
    ),
    "love": (
        [
            "...........",
            "..dd...dd..",
            ".drrd.drrd.",
            "drlrrdrlrrd",
            "drrrrrrrrrd",
            "drrrrrrrrrd",
            ".drrrrrrrd.",
            "..drrrrrd..",
            "...drrrd...",
            "....drd....",
            ".....d.....",
        ],
        {"d": rgb("#982246"), "r": rgb("#e44874"), "l": rgb("#ff9cb8")},
    ),
    "wet": (
        [
            ".....d.....",
            "....dbd....",
            "...dblbd...",
            "...dblbd...",
            "..dbwbbbd..",
            "..dbwbbbd..",
            "..dbbbbbd..",
            "..dbbbbbd..",
            "...dbbbd...",
            "....ddd....",
            "...........",
        ],
        {"d": rgb("#245288"), "b": rgb("#3c84cc"), "l": rgb("#76c2f4"), "w": rgb("#edf8ff")},
    ),
    "grief": (
        [
            "...........",
            "..dd...dd..",
            ".d.......d.",
            "..kk...kk..",
            "..kk...kk..",
            ".........b.",
            "...ddddd.lb",
            "..dd...ddbb",
            "..d.....d.d",
            "...........",
            "...........",
        ],
        {"d": rgb("#584c60"), "k": rgb("#362e3e"), "b": rgb("#4896dc"), "l": rgb("#b6e4ff")},
    ),
    "warm": (
        [
            "...........",
            "...........",
            "..kk...kk..",
            ".k..k.k..k.",
            "...........",
            ".pp.....pp.",
            ".pp.....pp.",
            "..k.....k..",
            "...kkkkk...",
            "...........",
            "...........",
        ],
        {"k": rgb("#483228"), "p": rgb("#ee888c")},
    ),
    "chat": (
        [
            "...........",
            "...........",
            "...........",
            "...........",
            ".lk..lk..lk",
            ".kk..kk..kk",
            "...........",
            "...........",
            "...........",
            "...........",
            "...........",
        ],
        {"k": rgb("#463428"), "l": rgb("#7e6452")},
    ),
    "play": (
        [
            ".....d.....",
            "....dyd....",
            "....dyd....",
            "ddddwywdddd",
            ".dyywwwyyd.",
            "..dyyyyyd..",
            "..dyyyyyd..",
            ".dyyd.dyyd.",
            ".dyd...dyd.",
            "..d.....d..",
            "...........",
        ],
        {"d": rgb("#b8741a"), "y": rgb("#f4bc30"), "w": rgb("#fff298")},
    ),
    "music": (
        [
            ".....dddd..",
            ".....dpppd.",
            ".....dp.dpd",
            ".....dp..d.",
            ".....dp....",
            ".....dp....",
            "..dddp.....",
            ".dplpp.....",
            ".dpppd.....",
            "..ddd......",
            "...........",
        ],
        {"d": rgb("#3c205c"), "p": rgb("#68429c"), "l": rgb("#a680dc")},
    ),
    "garden": (
        [
            "....ppp....",
            "...plplp...",
            "..pppyppp..",
            "...ppppp...",
            "....ppp....",
            ".....g.....",
            "...ggg.g...",
            "..g..ggg...",
            ".....g.....",
            "....ggg....",
            "...........",
        ],
        {"p": rgb("#de4c7c"), "l": rgb("#ff9cb8"), "y": rgb("#f8d244"), "g": rgb("#4a8e38")},
    ),
    "story": (
        [
            ".wwwwwwwww.",
            "wbbbbbbbbbw",
            "..kpppppk..",
            "..kpkkpk...",
            "..kpppppk..",
            "..kpkkkpk..",
            "..kpppppk..",
            "..kpkkppk..",
            "wbbbbbbbbbw",
            ".wwwwwwwww.",
            "...........",
        ],
        {"w": WOOD_L[0], "b": WOOD_R[1], "k": rgb("#5b4632"), "p": rgb("#efe0bc")},
    ),
    "carve": (
        [
            "......yy...",
            ".....y..y..",
            ".......y.l.",
            "......yllm.",
            ".....d.lm..",
            "....dwlm...",
            "...dwbd....",
            "..dwbd.....",
            ".dwbd......",
            ".dbd.......",
            "...........",
        ],
        {"y": rgb("#e0ae48"), "l": rgb("#dce2e8"), "m": rgb("#6c7480"), "w": WOOD_L[0], "b": WOOD_L[1], "d": WOOD_R[1]},
    ),
    "dance": (
        [
            "....dddddd.",
            "...dmmmmmd.",
            "...dm...md.",
            ".y.dm...md.",
            "...dm...md.",
            ".dddm.ddmd.",
            "dmlmd.dmlmd",
            "dmmmd.dmmmd",
            ".ddd...ddd.",
            ".........y.",
            "...........",
        ],
        {"d": rgb("#7c204a"), "m": rgb("#cc3c76"), "l": rgb("#ff8cb8"), "y": rgb("#f2bc38")},
    ),
    "hand": (
        [
            "....d.d....",
            "..d.s.s.d..",
            "..s.s.s.s..",
            "..s.s.s.s..",
            "d.sssssss..",
            "s.ssllsss..",
            ".ssssssss..",
            "..ssssssd..",
            "...ssssd...",
            "...dddd....",
            "...........",
        ],
        {"d": rgb("#8a522c"), "s": rgb("#d8965c"), "l": rgb("#f2c28e")},
    ),
}


def make_bubble(key):
    """Generate 17x18 thought bubble sprite for a given ICON key."""
    cv = make_bubble_base()
    rows, pal = BUBBLE_ICONS[key]
    cv.stamp(rows, pal, ox=3, oy=2)
    return cv.to_image()


# ==============================================================================
# PART 3: 4 DISTINCT MEDICINAL HERBS x 2 WIND FRAMES EACH (18x16)
# ==============================================================================
def make_herb_meadowsweet(lean):
    """herb_meadowsweet_{0,1}.png (18x16): feathery creamy-ivory plumes on reddish-green stems."""
    cv = PixCanvas(18, 16)
    pal = {
        "w": rgb("#fffbe6"),   # bright ivory plume
        "c": rgb("#f0e4b4"),   # warm cream plume
        "y": rgb("#d4c080"),   # cream shadow
        "r": rgb("#8a543c"),   # reddish-green upper stem
        "s": rgb("#547e36"),   # mid green stem
        "l": rgb("#7ca84e"),   # sunlit serrated leaf
        "g": rgb("#4c7c34"),   # mid leaf
        "d": rgb("#325826"),   # base leaf shadow
    }
    if lean == 0:
        rows = [
            ".......w........",
            "......wcw.......",
            "..w..wwcww..w...",
            ".wcw..cyy..wcw..",
            ".ccy...r...ccy..",
            "..r...lsg...r...",
            "..s..lggd...s...",
            ".lsg..ds...lsg..",
            "..gd...s....gd..",
            ".lgg..dsd..lgg..",
            "..dg...s....dg..",
            "...s..dgd...s...",
            "...d..ddd...d...",
            "....dddddddd....",
        ]
    else:
        rows = [
            ".........w......",
            "........wcw.....",
            "....w..wwcww..w.",
            "...wcw..cyy..wcw",
            "...ccy..r....ccy",
            "...r...lsg...r..",
            "..s...lggd...s..",
            ".lsg..ds...lsg..",
            "..gd...s...gd...",
            ".lgg..dsd..lgg..",
            "..dg...s...dg...",
            "...s..dgd..s....",
            "...d..ddd..d....",
            "....dddddddd....",
        ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(herb_selout)
    return cv.to_image()


def make_herb_yarrow(lean):
    """herb_yarrow_{0,1}.png (18x16): broad flat-topped soft rose-pink umbels over ferny foliage."""
    cv = PixCanvas(18, 16)
    pal = {
        "w": rgb("#fff2f6"),   # softest pale pink highlight
        "p": rgb("#f4ccd8"),   # soft rose-pink umbel
        "r": rgb("#d686a0"),   # deeper rose-pink floret
        "m": rgb("#b2647e"),   # umbel underside shade
        "l": rgb("#84b06e"),   # feathery silver-green fern highlight
        "g": rgb("#5c8a4a"),   # ferny leaf mid
        "d": rgb("#3a5e30"),   # deep foliage shade
    }
    if lean == 0:
        rows = [
            "....wwpppww.....",
            "...pprprprpp....",
            ".wpp.mmrmm..wpp.",
            "pprpp..g...pprpp",
            ".mmr...g....mmr.",
            "..g...lgl....g..",
            ".lgl..dgd...lgl.",
            "..g..lgggl...g..",
            ".lgd..dgd...dgl.",
            "..dg..lgl...gd..",
            ".lggd..g...dggl.",
            "..dg..dgd...gd..",
            "...d..ddd...d...",
            "....dddddddd....",
        ]
    else:
        rows = [
            "......wwpppww...",
            ".....pprprprpp..",
            "...wpp.mmrmm.wpp",
            "..pprpp.g..pprpp",
            "...mmr..g...mmr.",
            "...g...lgl...g..",
            "..lgl..dgd..lgl.",
            "..g...lgggl..g..",
            ".lgd..dgd...dgl.",
            "..dg..lgl...gd..",
            ".lggd..g...dggl.",
            "..dg..dgd...gd..",
            "...d..ddd...d...",
            "....dddddddd....",
        ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(herb_selout)
    return cv.to_image()


def make_herb_gentian(lean):
    """herb_gentian_{0,1}.png (18x16): vivid cobalt-blue trumpet/bell alpine blossoms & basal rosette."""
    cv = PixCanvas(18, 16)
    pal = {
        "t": rgb("#d4e6ff"),   # bright pale throat glint
        "l": rgb("#7ea0ff"),   # vivid sky-cobalt petal flare
        "b": rgb("#4468dc"),   # vivid cobalt-blue bell
        "n": rgb("#243c96"),   # deep alpine blue calyx
        "h": rgb("#629c46"),   # sunlit rosette leaf
        "g": rgb("#3e7434"),   # alpine rosette green
        "d": rgb("#264c24"),   # deep rosette base
    }
    if lean == 0:
        rows = [
            "......l.l.......",
            ".....ltbtl......",
            ".l.l..bbb...l.l.",
            "ltbtl.bnb..ltbtl",
            ".bbb...g....bbb.",
            ".bnb...g....bnb.",
            "..g....g.....g..",
            "..g...hgh....g..",
            "..g..hgggh...g..",
            ".hgh.ggdgg..hgh.",
            "hggghghghghhgggh",
            ".ddggggdgggggdd.",
            "..ddddddddddddd.",
            "....ddddddddd...",
        ]
    else:
        rows = [
            "........l.l.....",
            ".......ltbtl....",
            "...l.l..bbb..l.l",
            "..ltbtl.bnb.ltbt",
            "...bbb..g....bbb",
            "...bnb..g....bnb",
            "...g....g....g..",
            "..g....hgh...g..",
            "..g...hgggh..g..",
            ".hgh..ggdgg.hgh.",
            "hggghghghghhgggh",
            ".ddggggdgggggdd.",
            "..ddddddddddddd.",
            "....ddddddddd...",
        ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(herb_selout)
    return cv.to_image()


def make_herb_garlic(lean):
    """herb_garlic_{0,1}.png (18x16): broad glossy dark-green lance leaves & starry pure-white umbels."""
    cv = PixCanvas(18, 16)
    pal = {
        "w": rgb("#ffffff"),   # starry pure-white petals
        "c": rgb("#dce8d0"),   # cool pale green-white petal shade
        "y": rgb("#e8e4a8"),   # tiny cream stamen center
        "h": rgb("#6ea85c"),   # glossy lance leaf midrib highlight
        "g": rgb("#3c7838"),   # broad glossy dark-green lance leaf
        "d": rgb("#245028"),   # deep glossy leaf shade
    }
    if lean == 0:
        rows = [
            ".......w........",
            ".....w.y.w......",
            "..w...cwc....w..",
            "w.y.w..g...w.y.w",
            ".cwc...g....cwc.",
            "..g....g.....g..",
            "h.g...hg.....g.h",
            "hgg...hgg...ggh.",
            "ggd..hggd...dgg.",
            ".gdg.ggdg..gdg..",
            ".dgd.gdgg..dgd..",
            "..dd.gdgd..dd...",
            "...ddggdddgd....",
            "....ddddddd.....",
        ]
    else:
        rows = [
            ".........w......",
            ".......w.y.w....",
            "....w...cwc...w.",
            "..w.y.w..g..w.yw",
            "...cwc..g....cwc",
            "...g....g....g..",
            ".hg....hg....g.h",
            ".hgg..hgg...ggh.",
            ".ggd..hggd..dgg.",
            ".gdg..ggdg.gdg..",
            ".dgd..gdgg.dgd..",
            "..dd..gdgd.dd...",
            "...ddggdddgd....",
            "....ddddddd.....",
        ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(herb_selout)
    return cv.to_image()


# ==============================================================================
# PART 4: PEEKING BURROW RABBIT & 2 PIXEL CLOUDS
# ==============================================================================
def make_prop_peek():
    """prop_peek.png (14x12): adorable tiny rabbit head & upright pink-lined ears above a shaded burrow rim."""
    cv = PixCanvas(14, 12)
    # Harmonized directly with rabbit_walk.png & prop_burrow.png
    pal = {
        "l": rgb("#d4b186"),   # warm sunlit tan rabbit fur
        "a": rgb("#a88158"),   # mid rabbit fur
        "b": rgb("#7c5c3e"),   # shaded rabbit fur
        "p": rgb("#dca098"),   # soft pink inner ear
        "n": rgb("#c87e78"),   # tiny pink nose
        "c": rgb("#ebe0c8"),   # cream cheek/muzzle tuft
        "k": rgb("#221c1e"),   # bright dark eye
        "w": rgb("#f6f2e8"),   # tiny eye catchlight
        "e": EARTH[1],         # burrow rim light earth
        "d": EARTH[2],         # burrow rim mid earth
        "s": DOOR_DARK,        # shaded burrow hollow shadow
    }
    rows = [
        "..ab....ba..",
        "..ap....pa..",
        "..ap....pa..",
        "..ab....ba..",
        "..alllllla..",
        ".alllllllla.",
        ".alkwaakwla.",
        ".accannacca.",
        "esabssssbase",
        "edddssssddde",
    ]
    cv.stamp(rows, pal, ox=1, oy=1)
    cv.add_selout(lambda c: (58, 42, 34, 255))
    return cv.to_image()


def make_cloud(dark=False):
    """cloud_light.png / cloud_dark.png (72x36): cohesive hand-crafted pixel-art cumulus clouds
    with soft multi-tone shading and soft selective outline (never harsh black)."""
    cv = PixCanvas(72, 36)

    if not dark:
        # Warm sunlit cream-white top -> cool sky-periwinkle underbelly
        pal = [
            rgb("#fffdf6"),  # 0: sunlit warm ivory crest
            rgb("#f4f4ee"),  # 1: bright warm white
            rgb("#e0e8f0"),  # 2: soft daylight midtone
            rgb("#c2d0e0"),  # 3: gentle sky-blue lower puff shade
            rgb("#a0b4ca"),  # 4: cloud belly shadow
        ]
        puffs = [
            (15.0, 23.0, 11.5, 7.8, 0),
            (25.5, 16.5, 13.0, 10.5, 1),
            (38.5, 13.5, 14.5, 11.5, 2),
            (51.5, 18.0, 12.0, 9.2, 1),
            (58.5, 23.5, 10.0, 7.2, 0),
            (27.0, 24.5, 13.5, 7.2, 3),
            (41.5, 24.5, 14.5, 7.6, 3),
            (52.0, 25.0, 10.5, 6.4, 3),
        ]
        flat_y = 29.8
    else:
        # Cool brooding slate-blue raincloud
        pal = [
            rgb("#cfd8e2"),  # 0: lit cool upper edge
            rgb("#b0bccb"),  # 1: soft silver-slate highlight
            rgb("#8c9caf"),  # 2: mid slate raincloud
            rgb("#68788e"),  # 3: heavy raincloud shadow
            rgb("#4e5e74"),  # 4: deep brooding rain-belly
        ]
        puffs = [
            (14.5, 22.5, 12.0, 8.2, 0),
            (24.5, 15.5, 13.5, 10.8, 1),
            (37.0, 12.5, 15.0, 11.5, 2),
            (49.5, 15.5, 13.0, 10.2, 1),
            (58.5, 22.0, 10.5, 7.8, 0),
            (25.0, 24.5, 14.0, 7.6, 3),
            (40.0, 25.0, 15.5, 7.8, 3),
            (53.0, 24.5, 11.5, 7.0, 3),
        ]
        flat_y = 30.2

    inside = [[False] * 72 for _ in range(36)]
    lit_map = [[0.0] * 72 for _ in range(36)]

    for y in range(2, 34):
        for x in range(2, 70):
            scallop = math.sin(x * 0.24) * 0.9 + math.cos(x * 0.11 + 1.0) * 0.6
            if y > flat_y + scallop:
                continue
            wsum = 0.0
            lsum = 0.0
            for cx, cy, rx, ry, tier in puffs:
                nx = (x - cx) / rx
                ny = (y - cy) / ry
                d2 = nx * nx + ny * ny
                if d2 <= 1.0:
                    w = (1.0 - d2) ** 1.5 + 0.05
                    # Smooth billowing upper-left sunlight across overlapping puffs
                    l = -(nx * 0.42 + ny * 0.85) + (0.24 if tier == 2 else 0.12 if tier == 1 else -0.16 if tier == 3 else -0.02)
                    wsum += w
                    lsum += w * l
            if wsum > 0.0:
                inside[y][x] = True
                lit_map[y][x] = lsum / wsum

    for y in range(2, 34):
        for x in range(2, 70):
            if not inside[y][x]:
                continue
            top_d = 0
            while y - top_d - 1 >= 0 and inside[y - top_d - 1][x]:
                top_d += 1
            bot_d = 0
            while y + bot_d + 1 < 36 and inside[y + bot_d + 1][x]:
                bot_d += 1

            l = lit_map[y][x]
            if bot_d <= 1:
                tone = 4
            elif bot_d <= 3 and (y > 25 or l < 0.0):
                tone = 3 if l > -0.20 else 4
            elif top_d <= 1 and l > 0.02:
                tone = 0
            elif top_d <= 3 and l > 0.22:
                tone = 0
            elif l > 0.44:
                tone = 0
            elif l > 0.10:
                tone = 1
            elif l > -0.22:
                tone = 2
            elif l > -0.52:
                tone = 3
            else:
                tone = 4

            cv.put(x, y, pal[tone])

    def cloud_selout(nbr, x, y):
        r, g, b, _ = nbr
        if not dark:
            if y < 18 and r > 230:
                return rgb("#b8c8d8")
            if r > 215:
                return rgb("#9eb2c6")
            return rgb("#7c90a8")
        else:
            if y < 18 and r > 175:
                return rgb("#72849a")
            if r > 130:
                return rgb("#56667c")
            return rgb("#3d4b60")

    cv.add_selout(cloud_selout)
    return cv.to_image()


# ==============================================================================
# REVIEW SHEET GENERATOR (2x zoomed & cleanly labeled)
# ==============================================================================
def make_review_sheet(saved):
    Z = 2
    W = 1140
    bg = (96, 128, 76, 255)
    hdr_bg = (43, 58, 45, 255)
    hdr_fg = (255, 247, 220, 255)
    lbl_fg = (255, 250, 235, 255)

    sections = [
        ("1. Villager Gear Overlays (facing right - standalone + previewed on man_walk frame 0)",
         ["gear_cape", "gear_coat", "gear_bow", "gear_spear", "gear_harpoon", "gear_sickle", "gear_stick"],
         True),
        ("2a. Thought Bubbles (17x18) - Part 1",
         ["bubble_" + k for k in ["cold", "hot", "ill", "hungry", "fed", "afraid", "asleep", "love", "wet", "grief"]],
         False),
        ("2b. Thought Bubbles (17x18) - Part 2",
         ["bubble_" + k for k in ["warm", "chat", "play", "music", "garden", "story", "carve", "dance", "hand"]],
         False),
        ("3. Medicinal Herbs (18x16, Frame 0 upright / Frame 1 wind-leaned right)",
         ["herb_meadowsweet_0", "herb_meadowsweet_1", "herb_yarrow_0", "herb_yarrow_1",
          "herb_gentian_0", "herb_gentian_1", "herb_garlic_0", "herb_garlic_1"],
         False),
        ("4. Peeking Burrow Rabbit (14x12) & Pixel Clouds (72x36)",
         ["prop_peek", "cloud_light", "cloud_dark"],
         False),
    ]

    sheet = Image.new("RGBA", (W, 1200), bg)
    dr = ImageDraw.Draw(sheet)

    # Load man_walk frame 0 for optional visual fit preview row under gear
    man_path = os.path.join(SPRITES, "man_walk.png")
    man_f0 = Image.open(man_path).convert("RGBA").crop((0, 0, 28, 42)) if os.path.exists(man_path) else None

    y = 10
    for title, keys, is_gear in sections:
        dr.rectangle([(0, y), (W, y + 22)], fill=hdr_bg)
        dr.text((12, y + 5), title, fill=hdr_fg)
        y += 28

        imgs = [(k, saved[k]) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 18
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            # Draw subtle dark-grass backing swatch behind clouds so light outlines pop clearly
            if k.startswith("cloud_"):
                dr.rectangle([(x - 6, y - 4), (x + big.width + 6, y + max_h + 4)], fill=(116, 152, 184, 255))
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            lbl = k.replace("bubble_", "").replace("herb_", "")
            dr.text((x, y + max_h + 4), f"{lbl}", fill=lbl_fg)
            dr.text((x, y + max_h + 15), f"{im.width}x{im.height}", fill=(224, 236, 204, 255))
            x += max(big.width + 24, 102 if not k.startswith("cloud_") else big.width + 32)
        y += max_h + 34

        # Extra visual sanity check strip: gear fitted onto man_walk frame 0 (at 2x)
        if is_gear and man_f0 is not None:
            dr.text((18, y), "Visual fit check on adult villager (man_walk frame 0, 2x):", fill=(230, 240, 210, 255))
            y += 16
            offsets = {
                "gear_cape": (2, 13),
                "gear_coat": (2, 13),
                "gear_bow": (12, 12),
                "gear_spear": (12, 7),
                "gear_harpoon": (12, 7),
                "gear_sickle": (15, 16),
                "gear_stick": (14, 17),
            }
            px = 18
            for k, im in imgs:
                comp = Image.new("RGBA", (36, 44), (0, 0, 0, 0))
                comp.alpha_composite(man_f0, (2, 2))
                ox, oy = offsets[k]
                comp.alpha_composite(im, (ox, oy))
                big_c = comp.resize((comp.width * Z, comp.height * Z), Image.NEAREST)
                sheet.alpha_composite(big_c, (px, y))
                dr.text((px, y + big_c.height + 3), k.replace("gear_", ""), fill=lbl_fg)
                px += max(big_c.width + 30, 102)
            y += 44 * Z + 24

    sheet = sheet.crop((0, 0, W, min(sheet.height, y + 12)))
    dst = os.path.join(OUT, "villager_ui_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    gens = {
        # 1. 7 Villager wearable/held overlays
        "gear_cape": make_gear_cape,
        "gear_coat": make_gear_coat,
        "gear_bow": make_gear_bow,
        "gear_spear": make_gear_spear,
        "gear_harpoon": make_gear_harpoon,
        "gear_sickle": make_gear_sickle,
        "gear_stick": make_gear_stick,
        # 2. 19 Thought bubbles
        **{f"bubble_{k}": (lambda k=k: make_bubble(k)) for k in BUBBLE_ICONS},
        # 3. 4 Medicinal herbs x 2 wind frames
        "herb_meadowsweet_0": lambda: make_herb_meadowsweet(0),
        "herb_meadowsweet_1": lambda: make_herb_meadowsweet(1),
        "herb_yarrow_0": lambda: make_herb_yarrow(0),
        "herb_yarrow_1": lambda: make_herb_yarrow(1),
        "herb_gentian_0": lambda: make_herb_gentian(0),
        "herb_gentian_1": lambda: make_herb_gentian(1),
        "herb_garlic_0": lambda: make_herb_garlic(0),
        "herb_garlic_1": lambda: make_herb_garlic(1),
        # 4. Peeking rabbit & 2 clouds
        "prop_peek": make_prop_peek,
        "cloud_light": lambda: make_cloud(False),
        "cloud_dark": lambda: make_cloud(True),
    }

    saved = {}
    for key, fn in gens.items():
        im = fn()
        out_path = os.path.join(SPRITES, key + ".png")
        im.save(out_path)
        saved[key] = im
        print(f"  {key + '.png':26s} -> {im.width}x{im.height}")

    print(f"Generated {len(saved)} sprites into {SPRITES}")
    make_review_sheet(saved)


if __name__ == "__main__":
    main()
