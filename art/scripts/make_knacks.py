#!/usr/bin/env python3
"""Generate Phase 4 smaller village assets & all bigger-matrix Wood Age invention/knack drawings for Eden.

Reuses IsoCanvas and Eden's literal master palette + selective outlines directly from make_buildings.py
so every single small prop and invention looks drawn by the exact same artist as hut.png, cottage.png,
lakehouse.png, and well.png.

19 bigger-matrix invention/knack props (knack_*.png):
  cord, tar, nets, harpoons, bow, thrower, harenets, pits, cache, drying_rack,
  sickle, quern, oven, tanning (needle/clothes), capes, ferment, flake, daub, gather

10 upgraded Phase 4 small assets replacing flat code-drawn art.js sprites:
  prop_burrow, prop_den, prop_grave, prop_basket, prop_woodpile_{0,1,2},
  prop_log_seat, prop_bench, prop_bench_carved

Zero external API calls; Python stdlib + Pillow only.
"""
import json, math, os, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_buildings import (
    ROOT, SPRITES, OUT, rgb, hhash,
    INK, SEAM_L, SEAM_R, WOOD_L, WOOD_R, WOOD_T, POST_L, POST_R, POST_T, RAW_LOG,
    DAUB_L, DAUB_R, THATCH_L, THATCH_R, REED_L, REED_R,
    STONE_L, STONE_R, STONE_T, CLAY_L, CLAY_R,
    EARTH, GRASS_H, GLOW, WATER_D, HIDE_L, HIDE_R, DOOR_DARK,
    IsoCanvas, stone_shader,
)

# Accent colors harmonized directly to Eden's warm chestnut / stone / parchment palette
CORD_L = rgb("#d8c28e")
CORD_M = rgb("#b89c68")
CORD_D = rgb("#8c7046")
FLINT_L = rgb("#7e848a")
FLINT_M = rgb("#565c64")
FLINT_D = rgb("#32363e")
TAR_L = rgb("#463c42")
TAR_D = rgb("#241e22")
BONE_L = rgb("#ece3cc")
BONE_M = rgb("#cfc2a4")
FISH_L = rgb("#9cb2bc")
FISH_D = rgb("#667c8a")
MEAT_L = rgb("#b85440")
MEAT_D = rgb("#82362a")
BERRY_R = rgb("#c84638")
FLOWER_W = rgb("#f4ecd6")
FLOWER_Y = rgb("#e6c04e")
FLOWER_P = rgb("#cc7ea0")


# ==============================================================================
# PART 1: 19 BIGGER-MATRIX INVENTION / KNACK PROPS (knack_*.png)
# ==============================================================================
def make_knack_cord():
    """Rope-twisting wooden peg frame with coiled golden-hemp cord skeins & fibre bundle."""
    cv = IsoCanvas(46, 44, ox=23, oy=28)
    # A-frame timber twisting rack
    cv.post(-9, 0, 0, 17, r=1.1, bias=0.2)
    cv.post(9, 0, 0, 17, r=1.1, bias=0.2)
    cv.line_iso((-11, 0, 14), (11, 0, 14), WOOD_L[0], thick=2, bias=0.35)
    cv.line_iso((-9, 0, 5), (9, 0, 5), WOOD_L[2], thick=1, bias=0.25)
    # Hanging twisted cord skeins looped across the crossbar
    for su in (-5.5, -1.0, 3.5):
        cv.line_iso((su, 0.8, 14), (su, 1.5, 6.5), CORD_L, thick=2, bias=0.45)
        cv.line_iso((su + 1.2, 0.8, 14), (su + 1.2, 1.5, 6.5), CORD_M, thick=1, bias=0.48)
    # Fat coiled rope sitting on the ground out front
    for r in (4.8, 3.4, 2.0):
        cv.cylinder(5, 8.5, r, 0, 2.4,
                    lambda lit, tz, a, u, v, z: CORD_L if lit > 0.1 else CORD_M,
                    lambda rr, a, u, v, z: CORD_D if rr < 0.45 else CORD_L, bias=0.55)
    # Bundle of cut plant fibres leaning on the left
    cv.line_iso((-11, 6, 0), (-7, 2, 10), GRASS_H[0], thick=2, bias=0.5)
    cv.line_iso((-9.5, 7, 0), (-6, 2.5, 9), THATCH_L[1], thick=1, bias=0.55)
    cv.add_outline()
    return cv.to_image()


def make_knack_tar():
    """Birch-bark tar-burning clay mound, pale birch-bark rolls & glistening black tar pot with dipping stick."""
    cv = IsoCanvas(46, 42, ox=23, oy=26)
    # Smouldering clay-plastered bark-burning mound
    cv.dome(-3, -2, 10.0, 0, 11.5,
            lambda lit, tz, a, u, v, z: (
                TAR_D if tz > 0.84 else
                CLAY_L[1] if lit > 0.25 else (CLAY_R[0] if lit > -0.2 else CLAY_R[2])
            ), bias=0.1)
    # Glowing vent slot at base
    cv.box(-5, 0, 4, 9.5, 0, 3.8,
           lambda tu, tz, u, v, z: GLOW[1] if (0.25 < tu < 0.75 and tz < 0.65) else CLAY_R[2],
           lambda tv, tz, u, v, z: CLAY_R[2], lambda tu, tv, u, v, z: CLAY_L[2], bias=0.35, corner_ink=False)
    # Dark ceramic tar catch-pot filled with glossy black birch pitch + stirring stick
    cv.cylinder(9.5, 6.5, 4.2, 0, 6.8,
                lambda lit, tz, a, u, v, z: CLAY_L[1] if lit > 0.15 else CLAY_R[2],
                lambda rr, a, u, v, z: TAR_L if rr < 0.4 else (TAR_D if rr < 0.78 else CLAY_L[0]), bias=0.5)
    cv.line_iso((9.5, 6.5, 6.0), (14, 4.0, 14.0), lambda t, u, v, z: TAR_D if t < 0.35 else WOOD_L[0], thick=1, bias=0.65)
    # Curled pale birch-bark rolls stacked on the left
    for k in range(2):
        cv.line_iso((-13, 6 + k * 2.6, 1.5), (-7, 9 + k * 2.6, 1.5), BONE_L if k == 0 else BONE_M, thick=2, bias=0.55)
    cv.add_outline()
    return cv.to_image()


def make_knack_nets():
    """Riverbank timber poles draped with knotted fishing net, stone sinkers & wooden floats."""
    cv = IsoCanvas(50, 46, ox=25, oy=31)
    cv.post(-13, -2, 0, 22, r=1.1, bias=0.2)
    cv.post(12, 2, 0, 22, r=1.1, bias=0.25)
    cv.line_iso((-13, -2, 20.5), (12, 2, 20.5), WOOD_L[0], thick=1, bias=0.35)
    # Draped knotted diamond mesh net sagging gracefully between poles
    steps_t = 22
    for it in range(steps_t + 1):
        t = it / steps_t
        u = -12 + 23 * t
        v = -1.8 + 3.6 * t
        sag = math.sin(t * math.pi) * 3.8
        z_top = 20.2 - sag * 0.4
        z_bot = 6.5 - sag
        for iz in range(int(z_top - z_bot) + 1):
            z = z_bot + iz
            # Crisscross mesh pattern
            if ((it + iz) % 3 == 0) or ((it - iz) % 3 == 0) or iz == 0 or iz == int(z_top - z_bot):
                c = CORD_L if (iz > 6 and it % 2 == 0) else CORD_M
                if iz == 0 and it % 4 == 0:
                    c = STONE_L[1]  # stone net sinker!
                if iz == int(z_top - z_bot) and it % 5 == 0:
                    c = WOOD_T[0]   # cork/wood float!
                cv.put_iso(u, v + 0.6, z, c, bias=0.45)
    # Small woven fish basket at foot of right pole
    cv.cylinder(9, 7.5, 3.2, 0, 4.8,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                lambda rr, a, u, v, z: FISH_L if rr < 0.6 else THATCH_L[0], bias=0.6)
    cv.add_outline()
    return cv.to_image()


def make_knack_harpoons():
    """Leaning timber shore-rack with three bone-barbed fishing harpoons & coiled line."""
    cv = IsoCanvas(46, 48, ox=23, oy=33)
    # Low crossed timber stand
    cv.line_iso((-10, -3, 0), (-10, 4, 10), WOOD_L[2], thick=2, bias=0.2)
    cv.line_iso((8, -3, 0), (8, 4, 10), WOOD_R[1], thick=2, bias=0.2)
    cv.line_iso((-11, 2, 8.5), (9, 2, 8.5), WOOD_L[1], thick=2, bias=0.3)
    # 3 leaning harpoon shafts with sharp pale bone barbed tips!
    for k, hu in enumerate((-7, -1, 5)):
        cv.line_iso((hu - 2, 8, 0), (hu + 2, -2, 24 - k), WOOD_L[0] if k % 2 == 0 else WOOD_L[1], thick=1, bias=0.45)
        # Pale bone barbed harpoon head
        tx, ty, tz = hu + 2.5, -3.0, 26.5 - k
        cv.line_iso((hu + 1.8, -1.8, 22.5 - k), (tx, ty, tz), BONE_L, thick=2, bias=0.55)
        cv.put_iso(tx - 1.5, ty + 0.5, tz - 2.2, BONE_M, bias=0.58)
        cv.put_iso(tx + 1.4, ty - 0.5, tz - 2.2, BONE_L, bias=0.58)
    # Coiled harpoon line beside base
    cv.cylinder(-9, 9, 3.2, 0, 2.0, lambda lit, tz, a, u, v, z: CORD_M, lambda rr, a, u, v, z: CORD_L, bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_knack_bow():
    """Bowyer's hunting rack with strung curved yew bow & hide quiver of feathered arrows."""
    cv = IsoCanvas(46, 46, ox=23, oy=31)
    # Forked wooden hunting stand
    cv.post(-6, 0, 0, 20, r=1.1, bias=0.2)
    cv.post(6, 0, 0, 18, r=1.1, bias=0.2)
    cv.line_iso((-7, 0, 14), (7, 0, 14), WOOD_L[1], thick=1, bias=0.3)
    # Curved yew hunting bow resting upright with taut pale bowstring!
    for i in range(24):
        t = i / 23.0
        z = 4.0 + t * 20.0
        bend = math.sin(t * math.pi) * 5.2
        cv.put_iso(-10.5 - bend, 2.5, z, WOOD_L[0] if bend > 3.0 else WOOD_L[2], bias=0.55)
        cv.put_iso(-10.5 - bend + 1, 2.5, z, WOOD_L[1], bias=0.54)
    cv.line_iso((-10.5, 2.5, 4.5), (-10.5, 2.5, 23.5), BONE_L, thick=1, bias=0.5)
    # Hide quiver leaning on right side bristling with feathered arrows
    cv.line_iso((6.5, 6.5, 0), (8.5, 1.5, 13.5), HIDE_L[1], thick=4, bias=0.45)
    for au in (-1.2, 0.3, 1.8):
        cv.line_iso((8.0 + au, 2.0, 13), (9.5 + au, 0.5, 19.5), WOOD_T[0], thick=1, bias=0.55)
        cv.put_iso(9.8 + au, 0.2, 20.2, BONE_L, bias=0.6)   # white fletching feathers!
        cv.put_iso(9.3 + au, 0.6, 19.2, BERRY_R, bias=0.58)
    # Small straw archery target bale / fletching log behind
    cv.cylinder(-1, 6.5, 3.8, 0, 4.5,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                lambda rr, a, u, v, z: BERRY_R if rr < 0.35 else THATCH_L[0], bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_knack_thrower():
    """Carved bone-hooked spear-thrower (atlatl) & bundle of feathered hunting darts on a forked stake."""
    cv = IsoCanvas(44, 46, ox=22, oy=31)
    cv.post(0, 0, 0, 15, r=1.1, bias=0.2)
    cv.line_iso((-3, 0, 15), (0, 0, 12), WOOD_L[1], thick=1, bias=0.25)
    cv.line_iso((3, 0, 15), (0, 0, 12), WOOD_R[1], thick=1, bias=0.25)
    # Bundle of 3 long darts leaning through the fork
    for k, off in enumerate((-3.5, 0.0, 3.5)):
        cv.line_iso((-6 + off, 7, 0), (5 + off, -3, 23 - k), WOOD_L[0] if k == 1 else WOOD_L[1], thick=1, bias=0.45)
        cv.put_iso(5.5 + off, -3.5, 24 - k, FLINT_L, bias=0.55)   # flint dart point
        cv.put_iso(-6 + off, 7, 1.5, BONE_L, bias=0.5)
    # Curved bone-hooked spear-thrower resting across the base
    cv.line_iso((-10, 6, 3), (4, 8, 9), BONE_L, thick=2, bias=0.6)
    cv.put_iso(5, 8.2, 10.5, BONE_M, bias=0.65)
    cv.add_outline()
    return cv.to_image()


def make_knack_harenets():
    """Low staked woodland hare-snare net stretched between willow pegs."""
    cv = IsoCanvas(46, 36, ox=23, oy=23)
    pegs = [(-13, 3), (-3, -4), (8, -2), (14, 6)]
    for pu, pv in pegs:
        cv.post(pu, pv, 0, 10.5, r=0.9, bias=0.35)
    for k in range(len(pegs) - 1):
        (u0, v0), (u1, v1) = pegs[k], pegs[k + 1]
        for s in range(14):
            t = s / 13.0
            u = u0 + (u1 - u0) * t
            v = v0 + (v1 - v0) * t
            for z in range(2, 10):
                if (s + z) % 2 == 0 or z == 9:
                    cv.put_iso(u, v, z, CORD_L if z > 6 else CORD_M, bias=0.4)
    # Grass tufts grounding the pegs
    for gu, gv in ((-12, 5), (2, 1), (12, 8)):
        cv.put_iso(gu, gv, 1.2, GRASS_H[0], bias=0.5)
        cv.put_iso(gu + 1, gv, 2.2, GRASS_H[1], bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_knack_pits():
    """Sunken lined Wood Age storage pit: cobbled rim, woven reed lid resting ajar revealing golden grain & nuts."""
    cv = IsoCanvas(48, 38, ox=24, oy=22)
    # Earthen spoil berm & cobbled stone lining ring
    cv.cylinder(0, 0, 13.5, 0, 2.6,
                lambda lit, tz, a, u, v, z: EARTH[1] if lit > 0 else EARTH[2],
                lambda rr, a, u, v, z: (
                    STONE_L[0] if (0.68 < rr < 0.90 and math.sin(a * 8) > -0.3) else
                    STONE_R[1] if (0.68 < rr < 0.90) else
                    EARTH[1] if rr >= 0.90 else
                    THATCH_L[0] if (rr < 0.55 and (int(a * 6) % 2 == 0)) else THATCH_L[2]
                ), bias=0.1)
    # Heaped golden grain & hazelnuts peeking from inside the lined pit
    cv.dome(-2.5, 1.5, 6.2, 1.5, 3.2,
            lambda lit, tz, a, u, v, z: (
                WOOD_L[2] if hhash(int(u * 2), int(v * 2), 19) < 0.16 else
                THATCH_L[0] if lit > 0.1 else THATCH_L[1]
            ), bias=0.25)
    # Woven circular reed-thatch cover lid tilted ajar on the back-right rim!
    cv.cylinder(7.5, -5.5, 8.2, 2.8, 4.6,
                lambda lit, tz, a, u, v, z: REED_R[1],
                lambda rr, a, u, v, z: REED_L[0] if (int(rr * 5) % 2 == 0) else REED_L[1], bias=0.45)
    cv.add_outline()
    return cv.to_image()


def make_knack_cache():
    """Early raised 4-pole timber food cache platform keeping hides & fruit baskets dry off the ground."""
    cv = IsoCanvas(48, 48, ox=24, oy=31)
    for pu, pv in ((-9, -7), (9, -7), (-9, 7), (9, 7)):
        cv.post(pu, pv, 0, 13.5, r=1.2, bias=0.2)
    # Lash-pole deck
    cv.box(-11, 11, -8.5, 8.5, 13, 15,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: SEAM_L if (int(u) % 3 == 0) else WOOD_T[0], bias=0.35, corner_ink=False)
    # Hide-wrapped food bundle & woven fruit basket sitting safely on the platform
    cv.dome(-3.5, -1, 5.5, 15, 6.5,
            lambda lit, tz, a, u, v, z: HIDE_L[0] if lit > 0.2 else (HIDE_L[1] if lit > -0.2 else HIDE_R[1]), bias=0.5)
    cv.line_iso((-7, 2, 18), (0, -3, 18), CORD_L, thick=1, bias=0.6)
    cv.cylinder(5.5, 2.5, 3.6, 15, 19.5,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                lambda rr, a, u, v, z: BERRY_R if (rr < 0.72 and int(a * 4) % 2 == 0) else THATCH_L[0], bias=0.55)
    cv.add_outline()
    return cv.to_image()


def make_knack_drying_rack():
    """Tall timber A-frame meat, fish & herb smoking/drying rack over glowing smoke embers."""
    cv = IsoCanvas(50, 48, ox=25, oy=32)
    # Low smoke-ember stone ring underneath
    cv.cylinder(0, 1, 6.8, 0, 1.6,
                lambda lit, tz, a, u, v, z: STONE_R[1],
                lambda rr, a, u, v, z: GLOW[1] if rr < 0.35 else (GLOW[3] if rr < 0.65 else EARTH[3]), bias=0.05)
    # A-frame timber posts + twin drying bars
    for au in (-12, 12):
        cv.line_iso((au, -7.5, 0), (au, 0, 24), WOOD_L[1], thick=2, bias=0.2)
        cv.line_iso((au, 7.5, 0), (au, 0, 24), WOOD_R[1], thick=2, bias=0.25)
    cv.line_iso((-14, 0, 22), (14, 0, 22), WOOD_L[0], thick=2, bias=0.35)
    cv.line_iso((-11, 3.5, 15), (11, 3.5, 15), WOOD_L[2], thick=1, bias=0.38)
    # Hanging split fish, smoked venison strips, and herb bundles
    for k, hu in enumerate((-8, -4, 0, 4, 8)):
        kind = k % 3
        ct = MEAT_L if kind == 0 else (FISH_L if kind == 1 else GRASS_H[0])
        cb = MEAT_D if kind == 0 else (FISH_D if kind == 1 else GRASS_H[2])
        cv.line_iso((hu, 0.5, 21), (hu, 0.5, 13.5), lambda t, u, v, z, a=ct, b=cb: a if t < 0.5 else b, thick=2, bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_knack_sickle():
    """Hourglass-tied golden wheat sheaf with a bold crescent antler-and-flint harvest sickle resting beside it."""
    cv = IsoCanvas(46, 42, ox=22, oy=27)
    # Hourglass bound golden wheat sheaf (flared ears at top, cinched waist at middle!)
    for iz in range(32):
        tz = iz / 31.0
        z = tz * 15.5
        rad = 5.6 * (1.0 - 0.34 * math.sin(tz * math.pi)) + (1.2 if tz > 0.78 else 0.0)
        for ia in range(24):
            a = (ia / 24.0) * math.tau
            lit = -(math.cos(a) - math.sin(a)) / 1.414
            if 0.42 < tz < 0.52:
                c = CORD_D
            elif tz > 0.76:
                c = THATCH_L[0] if (lit > -0.1 and int(a * 6) % 2 == 0) else THATCH_L[1]
            else:
                c = THATCH_L[1] if lit > 0.1 else THATCH_R[2]
            cv.put_iso(-6.0 + math.cos(a) * rad, math.sin(a) * rad, z, c, bias=0.2)
    # Flat grey whetstone on the right
    cv.box(3, 12, 3, 9, 0, 2.6, lambda tu, tz, u, v, z: STONE_L[1], lambda tv, tz, u, v, z: STONE_R[1], lambda tu, tv, u, v, z: STONE_T[0], bias=0.35, corner_ink=False)
    # Bold crescent antler/wood sickle leaning cleanly against the sheaf & whetstone!
    cv.line_iso((10, 8, 2.5), (5, 4, 9.5), WOOD_L[1], thick=2, bias=0.55)
    for i in range(18):
        t = i / 17.0
        ang = -0.2 + t * 2.35
        u = 5.5 + math.cos(ang) * 6.0
        v = 4.5 - t * 1.5
        z = 11.5 + math.sin(ang) * 6.5
        cv.put_iso(u, v, z, BONE_L if t < 0.65 else BONE_M, bias=0.62)
        cv.put_iso(u - 0.9, v + 0.3, z - 0.9, FLINT_L if i % 2 == 0 else FLINT_M, bias=0.65)
    cv.add_outline()
    return cv.to_image()


def make_knack_quern():
    """Saddle grinding stone (quern) on a flat timber stump with stone muller, pale flour dusting & grain bowl."""
    cv = IsoCanvas(44, 38, ox=22, oy=24)
    # Wide flat timber stump base
    cv.cylinder(-2, 0, 9.5, 0, 6.5,
                lambda lit, tz, a, u, v, z: WOOD_L[1] if lit > 0.1 else WOOD_R[1],
                lambda rr, a, u, v, z: WOOD_T[1], bias=0.1)
    # Hollowed grey granite saddle quern stone resting on top, dusted with pale flour
    cv.box(-9.5, 5.5, -5.5, 5.5, 6.5, 10.2,
           stone_shader(STONE_L), stone_shader(STONE_R),
           lambda tu, tv, u, v, z: BONE_L if (0.20 < tu < 0.80 and 0.25 < tv < 0.75) else STONE_T[0], bias=0.35, corner_ink=False)
    # Smooth rounded handheld grinding muller stone
    cv.dome(-2, 0, 3.2, 9.8, 3.4, lambda lit, tz, a, u, v, z: STONE_T[0] if lit > 0.1 else STONE_R[0], bias=0.55)
    # Wooden bowl of golden grain beside stump
    cv.cylinder(9.5, 6.5, 3.8, 0, 3.8,
                lambda lit, tz, a, u, v, z: WOOD_L[1] if lit > 0 else WOOD_R[2],
                lambda rr, a, u, v, z: THATCH_L[0] if rr < 0.75 else WOOD_T[1], bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_knack_oven():
    """Low domed clay earth-oven on fieldstones with glowing ember mouth, baking stone & warm flatbread."""
    cv = IsoCanvas(48, 42, ox=24, oy=26)
    cv.cylinder(0, 0, 12.0, 0, 3.2,
                lambda lit, tz, a, u, v, z: STONE_L[1] if lit > 0 else STONE_R[2],
                lambda rr, a, u, v, z: STONE_T[1], bias=0.05)
    cv.dome(0, 0, 10.5, 2.8, 14.0,
            lambda lit, tz, a, u, v, z: (
                CLAY_R[3] if tz > 0.88 else
                CLAY_L[0] if lit > 0.3 else (CLAY_L[1] if lit > -0.1 else CLAY_R[1])
            ), bias=0.2)
    # Glowing arched baking mouth
    cv.box(-4.2, 4.2, 5.5, 11.8, 2.5, 9.5,
           lambda tu, tz, u, v, z: (
               GLOW[0] if (0.30 < tu < 0.70 and tz < 0.40) else
               GLOW[2] if (0.20 < tu < 0.80 and tz < 0.65) else
               DOOR_DARK if (0.20 < tu < 0.80 and tz < 0.80) else CLAY_L[1]
           ),
           lambda tv, tz, u, v, z: CLAY_R[1], lambda tu, tv, u, v, z: CLAY_L[0], bias=0.45, corner_ink=False)
    # Warm baked round flatbread on a wooden peel out front
    cv.cylinder(10.5, 8.5, 3.5, 0, 2.2,
                lambda lit, tz, a, u, v, z: THATCH_L[2],
                lambda rr, a, u, v, z: THATCH_L[0] if rr < 0.7 else THATCH_L[2], bias=0.55)
    cv.add_outline()
    return cv.to_image()


def make_knack_tanning():
    """Timber hide-stretching & sewing frame with taut deerskin laced by sinew cords + bone needle basket."""
    cv = IsoCanvas(46, 48, ox=23, oy=32)
    # Upright rectangular lacing frame tilted slightly back
    cv.post(-10, -2, 0, 22, r=1.1, bias=0.2)
    cv.post(10, -2, 0, 22, r=1.1, bias=0.2)
    cv.line_iso((-11, -2, 21), (11, -2, 21), WOOD_L[0], thick=2, bias=0.3)
    cv.line_iso((-11, -2, 5), (11, -2, 5), WOOD_L[2], thick=2, bias=0.3)
    # Taut stretched golden-tan deerskin hide laced cleanly to the rails
    cv.quad_u(-7.5, 7.5, -1.5, 7.5, 18.8,
              lambda tu, tz, u, v, z: (
                  HIDE_L[0] if (0.2 < tu < 0.8 and tz > 0.45) else
                  HIDE_L[1] if (0.1 < tu < 0.9) else HIDE_L[2]
              ), bias=0.4)
    # Pale sinew lacing cords pulling hide corners to the timber poles
    for lu, lz in ((-9.5, 19.5), (9.5, 19.5), (-9.5, 7), (9.5, 7), (-9.5, 13), (9.5, 13)):
        cv.line_iso((lu, -1.8, lz), (lu * 0.72, -1.5, lz), CORD_L, thick=1, bias=0.45)
    # Small bone-needle & hide-scraper wicker basket beside base
    cv.cylinder(8, 6, 3.2, 0, 4.2,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                lambda rr, a, u, v, z: BONE_L if rr < 0.55 else THATCH_L[0], bias=0.55)
    cv.add_outline()
    return cv.to_image()


def make_knack_capes():
    """Wooden coat-stand post draped with a layered woven grass-and-bast rain cape."""
    cv = IsoCanvas(40, 46, ox=20, oy=32)
    cv.post(0, 0, 0, 24, r=1.2, bias=0.15)
    cv.line_iso((-8, 0, 19), (8, 0, 19), WOOD_L[0], thick=2, bias=0.25)
    # Layered thatched grass-and-bast rain cape draped over the shoulders
    for iz in range(15):
        tz = iz / 14.0
        z = 7.0 + tz * 13.0
        rad = 7.8 * (1.0 - tz * 0.48)
        tier = (iz % 5 == 0)
        for ia in range(24):
            a = (ia / 24.0) * math.tau
            lit = -(math.cos(a) - math.sin(a)) / 1.414
            c = REED_R[3] if tier else (REED_L[0] if lit > 0.25 else (REED_L[1] if lit > -0.2 else REED_R[2]))
            cv.put_iso(math.cos(a) * rad, math.sin(a) * rad * 0.7, z, c, bias=0.42)
    cv.add_outline()
    return cv.to_image()


def make_knack_ferment():
    """Hide-wrapped fermented-fish curing bundles & clay crock weighted down with smooth river cobbles."""
    cv = IsoCanvas(46, 36, ox=23, oy=23)
    # Shallow stone-ringed cool earth bed
    cv.cylinder(0, 0, 12.0, 0, 2.0,
                lambda lit, tz, a, u, v, z: STONE_R[1],
                lambda rr, a, u, v, z: STONE_T[1] if rr > 0.78 else EARTH[2], bias=0.05)
    # Plump hide-wrapped curing skin tied with cord & weighted with smooth grey cobbles
    cv.dome(-3.5, 0, 6.2, 1.8, 5.2,
            lambda lit, tz, a, u, v, z: HIDE_L[0] if lit > 0.2 else (HIDE_L[1] if lit > -0.2 else HIDE_R[1]), bias=0.25)
    cv.line_iso((-8, 0, 4.5), (1, 0, 4.5), CORD_L, thick=1, bias=0.35)
    for su, sv in ((-5, 1), (-1.5, -1.5)):
        cv.dome(su, sv, 2.2, 6.2, 2.0, lambda lit, tz, a, u, v, z: STONE_T[0] if lit > 0 else STONE_R[1], bias=0.45)
    # Sealed terracotta curing crock beside the skin
    cv.cylinder(6.5, 3.0, 3.8, 1.5, 8.2,
                lambda lit, tz, a, u, v, z: CLAY_L[0] if lit > 0.2 else CLAY_R[1],
                lambda rr, a, u, v, z: HIDE_L[0] if rr < 0.8 else CORD_D, bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_knack_flake():
    """Flint-knapping boulder anvil surrounded by dark glossy flint cores, sharp stone blades & antler billet."""
    cv = IsoCanvas(44, 36, ox=22, oy=23)
    # Broad flat boulder anvil stone
    cv.cylinder(-2, 0, 9.0, 0, 6.2,
                lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.2 else (STONE_L[2] if lit > -0.3 else STONE_R[2]),
                lambda rr, a, u, v, z: STONE_T[0] if rr < 0.7 else STONE_T[1], bias=0.1)
    # Dark glossy flint core & freshly struck sharp blades on the anvil
    cv.dome(-3, -1, 3.4, 6.2, 3.6, lambda lit, tz, a, u, v, z: FLINT_L if lit > 0.15 else FLINT_D, bias=0.35)
    cv.line_iso((1, 2, 6.5), (5, 3, 6.8), FLINT_L, thick=2, bias=0.4)
    # Pale curved antler knapping hammer billet resting across the stone
    cv.line_iso((-8, 4, 6.5), (-2, 5.5, 7.2), BONE_L, thick=2, bias=0.45)
    # Scattered flint flakes on the ground
    for fu, fv in ((8, 5), (10, 1), (5, 8), (-9, 7)):
        cv.put_iso(fu, fv, 0.8, FLINT_L, bias=0.3)
        cv.put_iso(fu + 1, fv, 0.8, FLINT_M, bias=0.3)
    cv.add_outline()
    return cv.to_image()


def make_knack_daub():
    """Timber clay-mixing trough filled with wet warm ochre daub, golden chopped straw sheaf & wooden paddle."""
    cv = IsoCanvas(48, 38, ox=24, oy=24)
    # Low timber mixing box filled with smooth ochre wet clay
    cv.box(-12, 8, -6, 6, 0, 6.0,
           lambda tu, tz, u, v, z: WOOD_L[1] if tz > 0.3 else WOOD_L[2],
           lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: (
               DAUB_L[0] if (0.15 < tu < 0.85 and 0.2 < tv < 0.8 and (tu + tv) < 1.1) else
               DAUB_L[2] if (0.15 < tu < 0.85 and 0.2 < tv < 0.8) else WOOD_T[1]
           ), bias=0.2)
    # Mixing paddle sticking out of the wet daub
    cv.line_iso((1, 0, 5.5), (7, -3, 15.0), lambda t, u, v, z: DAUB_L[1] if t < 0.3 else WOOD_L[0], thick=2, bias=0.45)
    # Golden bundle of chopped binding straw beside the trough
    cv.line_iso((9, 5, 2.5), (16, 1, 2.5), THATCH_L[0], thick=4, bias=0.45)
    cv.line_iso((12, 3.5, 1.5), (12.5, 3.0, 4.5), CORD_D, thick=1, bias=0.52)
    cv.add_outline()
    return cv.to_image()


def make_knack_gather():
    """Woven foraging wicker basket brimming with wild roots & nuts, flanked by fire-hardened digging sticks."""
    cv = IsoCanvas(42, 42, ox=21, oy=27)
    cv.cylinder(-2, 1, 6.2, 0, 8.2,
                lambda lit, tz, a, u, v, z: (
                    THATCH_R[2] if int(tz * 6) % 2 == 0 else
                    (THATCH_L[0] if lit > 0.1 else THATCH_R[1])
                ),
                lambda rr, a, u, v, z: (
                    CLAY_L[0] if (rr < 0.72 and int(a * 5) % 3 == 0) else
                    WOOD_L[0] if (rr < 0.72 and int(a * 5) % 3 == 1) else
                    GRASS_H[0] if rr < 0.72 else THATCH_L[1]
                ), bias=0.25)
    # Two pointed fire-hardened wooden digging sticks leaning against the basket
    cv.line_iso((5, 7, 0), (1, -2, 20), lambda t, u, v, z: TAR_D if t < 0.15 else WOOD_L[0], thick=2, bias=0.45)
    cv.line_iso((9, 5, 0), (4, -3, 18), lambda t, u, v, z: TAR_D if t < 0.15 else WOOD_L[1], thick=1, bias=0.48)
    cv.add_outline()
    return cv.to_image()


def make_knack_needle():
    """Sewing work-block with a folded buckskin hide, a pale curved bone needle threaded with sinew, and a tiny bone awl."""
    cv = IsoCanvas(42, 34, ox=21, oy=22)
    # Low flat wooden sewing block / lap board
    cv.box(-9, 9, -6, 6, 0, 4.2,
           lambda tu, tz, u, v, z: WOOD_L[1] if tz > 0.35 else WOOD_L[2],
           lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if (tu + tv) < 0.9 else WOOD_T[1], bias=0.1)
    # Folded warm tanned buckskin swatch resting on the board
    cv.box(-6.5, 6.0, -4.0, 4.2, 4.2, 6.2,
           lambda tu, tz, u, v, z: HIDE_L[0] if tz > 0.3 else HIDE_L[1],
           lambda tv, tz, u, v, z: HIDE_R[0],
           lambda tu, tv, u, v, z: HIDE_L[0] if (tu < 0.55) else HIDE_L[1], bias=0.25)
    # Crisp pale ivory bone needle lying diagonally across the hide (eye at upper-right, sharp tip lower-left)
    cv.line_iso((-6, 3.5, 6.8), (6, -3.5, 8.2), lambda t, u, v, z: DOOR_DARK if (0.82 < t < 0.92) else (BONE_L if t > 0.25 else BONE_M), thick=2, bias=0.5)
    # Trailing sinew thread curving out of the needle eye onto the board
    for i in range(18):
        t = i / 17.0
        ang = t * math.pi * 1.4
        u = 6.2 + math.sin(ang) * 4.2
        v = -3.2 + t * 8.0
        cv.put_iso(u, v, 6.5 if t < 0.6 else 4.8, CORD_L if i % 2 == 0 else CORD_D, bias=0.55)
    # Small bone awl tucked beside the board
    cv.line_iso((-10, -2, 1.5), (-4, -6, 3.5), BONE_L, thick=1, bias=0.4)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 2: 10 UPGRADED PHASE 4 SMALL ASSETS (replacing flat code-drawn art.js sprites!)
# ==============================================================================
def make_prop_burrow():
    """Cozy isometric rabbit burrow mound with grass-tufted earthy rim & shaded entrance hole."""
    cv = IsoCanvas(38, 28, ox=19, oy=18)
    cv.dome(0, 0, 10.5, 0, 6.8,
            lambda lit, tz, a, u, v, z: (
                GRASS_H[0] if (tz > 0.55 and lit > 0) else
                GRASS_H[1] if tz > 0.50 else
                EARTH[0] if lit > 0.2 else (EARTH[1] if lit > -0.2 else EARTH[2])
            ), bias=0.1)
    # Dark shaded entrance tunnel on front-left side
    cv.dome(-2.5, 5.8, 4.4, 0, 4.8,
            lambda lit, tz, a, u, v, z: DOOR_DARK if tz < 0.78 else EARTH[3], bias=0.35)
    # Scattered dug-out soil fan out front
    cv.quad_top(-6, 2, 7.5, 12.5, 0.2,
                lambda tu, tv, u, v, z: EARTH[1] if ((int(u + v) % 2) == 0) else EARTH[0], bias=0.05)
    cv.add_outline()
    return cv.to_image()


def make_prop_den():
    """Rugged cobbled-boulder wolf den cave mouth with soft olive moss ridge & deep cavern shadow."""
    cv = IsoCanvas(50, 38, ox=25, oy=24)
    boulders = [(-9, -2, 8.5, 11.5), (8, -2, 8.0, 10.5), (0, -5, 10.5, 14.5), (-11, 5, 5.5, 6.0), (11, 4, 5.5, 6.0)]
    for bi, (bu, bv, br, bh) in enumerate(boulders):
        cv.dome(bu, bv, br, 0, bh,
                lambda lit, tz, a, u, v, z, idx=bi: (
                    rgb("#6f844c") if (idx == 2 and tz > 0.84 and lit > 0.2) else
                    STONE_R[3] if (int(z) % 5 == 0 and int(a * 3) == (idx % 3)) else
                    STONE_L[0] if lit > 0.34 else (STONE_L[1] if lit > -0.08 else (STONE_R[1] if lit > -0.45 else STONE_R[3]))
                ), bias=0.15)
    # Deep dark arched wolf cave opening
    cv.dome(0, 5.5, 6.8, 0, 8.8,
            lambda lit, tz, a, u, v, z: DOOR_DARK if tz < 0.82 else STONE_R[3], bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_prop_grave():
    """Reverent mossy fieldstone burial cairn with wooden marker post & wildflowers."""
    cv = IsoCanvas(36, 34, ox=18, oy=22)
    cv.dome(0, 1, 8.2, 0, 4.8,
            lambda lit, tz, a, u, v, z: (
                STONE_L[0] if (lit > 0.25 and int(a * 4) % 2 == 0) else
                STONE_L[1] if lit > -0.1 else STONE_R[2]
            ), bias=0.15)
    # Upright carved cedar headstone/post behind cairn
    cv.post(-2, -3.5, 0, 13.5, r=1.4, bias=0.3)
    # Little wildflowers laid at the foot
    for fu, fv, fc in ((4.5, 5.5, FLOWER_W), (1.5, 7.0, FLOWER_Y), (-3.5, 6.0, FLOWER_P)):
        cv.put_iso(fu, fv, 1.0, GRASS_H[0], bias=0.45)
        cv.put_iso(fu, fv, 2.2, fc, bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_prop_basket():
    """Crisp woven golden-wicker harvest basket brimming with apples & grain."""
    cv = IsoCanvas(26, 24, ox=13, oy=16)
    cv.cylinder(0, 0, 5.4, 0, 6.8,
                lambda lit, tz, a, u, v, z: (
                    THATCH_R[2] if int(tz * 5) % 2 == 0 else
                    (THATCH_L[0] if lit > 0.1 else THATCH_R[1])
                ),
                lambda rr, a, u, v, z: (
                    BERRY_R if (rr < 0.72 and int(a * 4) % 2 == 0) else
                    THATCH_L[0] if rr < 0.72 else THATCH_L[2]
                ), bias=0.2)
    cv.add_outline()
    return cv.to_image()


def make_prop_woodpile(tier):
    """Isometric stacked split firewood piles (1, 2, or 3 rows)."""
    cv = IsoCanvas(34, 28, ox=17, oy=18)
    rows = tier + 1
    for r in range(rows):
        count = 4 - r
        for k in range(count):
            v = -3.5 + (k + r * 0.5) * 2.6
            z = 1.6 + r * 2.4
            cv.line_iso((-6.5, v, z), (6.5, v, z),
                        lambda t, u, v2, z2, rr=r: RAW_LOG[3] if t > 0.88 else (RAW_LOG[0] if rr == rows - 1 else RAW_LOG[1]),
                        thick=2, bias=0.2 + r * 0.15)
    cv.add_outline()
    return cv.to_image()


def make_prop_log_seat():
    """Smooth hewn campfire sitting log with pale cut end-grain."""
    cv = IsoCanvas(32, 22, ox=16, oy=13)
    cv.line_iso((-8.5, -2.5, 2.4), (8.5, 2.5, 2.4),
                lambda t, u, v, z: RAW_LOG[3] if t > 0.88 else (WOOD_L[0] if t < 0.5 else WOOD_L[1]),
                thick=4, bias=0.2)
    cv.add_outline()
    return cv.to_image()


def make_prop_bench(carved=False):
    """Isometric chestnut timber village bench (plain or carved with backrest)."""
    cv = IsoCanvas(36, 30, ox=18, oy=19)
    for pu in (-8, 7):
        cv.post(pu, -2, 0, 5.2, r=1.1, bias=0.2)
        cv.post(pu, 3, 0, 5.2, r=1.1, bias=0.25)
    # Seat plank
    cv.box(-10, 9, -3.5, 4.0, 5.0, 6.8,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tv < 0.5 else WOOD_T[1], bias=0.35, corner_ink=False)
    if carved:
        for pu in (-8, 7):
            cv.post(pu, -3.2, 5.5, 13.5, r=1.0, bias=0.3)
        cv.box(-9.5, 8.5, -3.8, -2.2, 9.2, 12.8,
               lambda tu, tz, u, v, z: DAUB_L[0] if (abs(tu - 0.5) < 0.12 and 0.25 < tz < 0.75) else WOOD_L[0],
               lambda tv, tz, u, v, z: WOOD_R[1],
               lambda tu, tv, u, v, z: WOOD_T[0], bias=0.42, corner_ink=False)
    cv.add_outline()
    return cv.to_image()


def make_review_sheet():
    Z = 2
    rows = [
        ("Bigger-Matrix Knacks — Part 1 (cord, tar, nets, harpoons, bow, thrower, harenets, pits, cache, drying_rack)",
         ["knack_cord", "knack_tar", "knack_nets", "knack_harpoons", "knack_bow",
          "knack_thrower", "knack_harenets", "knack_pits", "knack_cache", "knack_drying_rack"]),
        ("Bigger-Matrix Knacks — Part 2 (sickle, quern, oven, tanning, needle, capes, ferment, flake, daub, gather)",
         ["knack_sickle", "knack_quern", "knack_oven", "knack_tanning", "knack_needle", "knack_capes",
          "knack_ferment", "knack_flake", "knack_daub", "knack_gather"]),
        ("Upgraded Phase 4 Small Assets (burrow, den, grave, basket, woodpile 0..2, log_seat, bench, bench_carved)",
         ["prop_burrow", "prop_den", "prop_grave", "prop_basket", "prop_woodpile_0",
          "prop_woodpile_1", "prop_woodpile_2", "prop_log_seat", "prop_bench", "prop_bench_carved"]),
    ]
    W, H = 1320, 620
    sheet = Image.new("RGBA", (W, H), (96, 128, 76, 255))
    dr = ImageDraw.Draw(sheet)
    y = 10
    for title, keys in rows:
        dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
        dr.text((12, y + 5), title, fill=(255, 247, 220, 255))
        y += 28
        imgs = [(k, Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA")) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 16
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            lbl = k.replace("knack_", "").replace("prop_", "")
            dr.text((x, y + max_h + 3), lbl, fill=(255, 250, 235, 255))
            x += max(big.width + 18, 96)
        y += max_h + 26
    sheet = sheet.crop((0, 0, W, min(H, y + 10)))
    dst = os.path.join(OUT, "knacks_props_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    man_path = os.path.join(SPRITES, "manifest.json")
    man = json.load(open(man_path))
    gens = {
        "knack_cord": make_knack_cord,
        "knack_tar": make_knack_tar,
        "knack_nets": make_knack_nets,
        "knack_harpoons": make_knack_harpoons,
        "knack_bow": make_knack_bow,
        "knack_thrower": make_knack_thrower,
        "knack_harenets": make_knack_harenets,
        "knack_pits": make_knack_pits,
        "knack_cache": make_knack_cache,
        "knack_drying_rack": make_knack_drying_rack,
        "knack_sickle": make_knack_sickle,
        "knack_quern": make_knack_quern,
        "knack_oven": make_knack_oven,
        "knack_tanning": make_knack_tanning,
        "knack_needle": make_knack_needle,
        "knack_capes": make_knack_capes,
        "knack_ferment": make_knack_ferment,
        "knack_flake": make_knack_flake,
        "knack_daub": make_knack_daub,
        "knack_gather": make_knack_gather,
        "prop_burrow": make_prop_burrow,
        "prop_den": make_prop_den,
        "prop_grave": make_prop_grave,
        "prop_basket": make_prop_basket,
        "prop_woodpile_0": lambda: make_prop_woodpile(0),
        "prop_woodpile_1": lambda: make_prop_woodpile(1),
        "prop_woodpile_2": lambda: make_prop_woodpile(2),
        "prop_log_seat": make_prop_log_seat,
        "prop_bench": lambda: make_prop_bench(False),
        "prop_bench_carved": lambda: make_prop_bench(True),
    }
    for key, fn in gens.items():
        im = fn()
        fn_out = key + ".png"
        im.save(os.path.join(SPRITES, fn_out))
        man[key] = {"file": fn_out, "frames": 1, "w": im.width, "h": im.height}
        print(f"  {key:20s} -> {im.width}x{im.height}")
    with open(man_path, "w") as f:
        json.dump(man, f, indent=1)
    print("Updated manifest.json with", len(man), "entries.")
    make_review_sheet()


if __name__ == "__main__":
    main()
