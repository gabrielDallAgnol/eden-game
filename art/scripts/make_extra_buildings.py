#!/usr/bin/env python3
"""Generate 5 additional cohesive Eden village building sprites at 1:1 native pixel resolution.

Buildings generated directly into assets/sprites/:
  1. lakehouse_b.png (~92x86): Second Wood Age riverbank stilt-dwelling with reed thatch & fishing net
  2. smithy.png      (~94x86): Timber-and-cobble blacksmith forge shed with hearth, anvil & trough
  3. masonsyard.png  (~96x84): Stone-mason's timber workshop with ashlar blocks & A-frame hoist
  4. limekiln.png    (~76x78): Cylindrical cobbled-stone lime kiln tower with timber loading deck
  5. church.png      (~104x118): Village stone chapel with bell-gable, bronze bell & lancet windows

Reuses IsoCanvas and the unified Eden master palette from art/scripts/make_buildings.py.
Uses only Python stdlib + Pillow. Does NOT modify manifest.json, src/sprites.js, or src/view.js.
"""
import math
import os
import sys
from PIL import Image, ImageDraw

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import make_buildings as mb  # noqa: E402
from make_buildings import (  # noqa: E402
    BARK_L,
    BARK_R,
    CLAY_L,
    CLAY_R,
    DAUB_L,
    DAUB_R,
    DOOR_DARK,
    DOOR_WOOD_L,
    DOOR_WOOD_R,
    EARTH,
    GLOW,
    GRASS_H,
    HIDE_L,
    HIDE_R,
    INK,
    OUTLINE,
    POST_L,
    POST_R,
    POST_T,
    RAW_LOG,
    REED_L,
    REED_R,
    SEAM_L,
    SEAM_R,
    SHAD,
    SHINGLE_L,
    SHINGLE_R,
    STONE_L,
    STONE_R,
    STONE_T,
    TEAL_L,
    TEAL_LINE,
    TEAL_R,
    THATCH_L,
    THATCH_R,
    WATER_D,
    WIN_PANE,
    WOOD_L,
    WOOD_R,
    WOOD_T,
    IsoCanvas,
    plank_wall,
    rgb,
    shingle_roof,
    stone_shader,
    thatch_roof,
)

ROOT = mb.ROOT
SPRITES = mb.SPRITES
OUT = mb.OUT
os.makedirs(OUT, exist_ok=True)

# Alias Eden's slate-teal roof palette (recolored automatically by src/sprites.js reTealRoof in ?look=new)
SLATE_L = TEAL_L
SLATE_R = TEAL_R
SLATE_LINE = TEAL_LINE

# Harmonized material sub-palettes (all compliant with make_buildings.selout_for)
ASHLAR_L = [rgb("#ddd8cb"), rgb("#c8c3b6"), rgb("#aba69a"), rgb("#79756d")]
ASHLAR_R = [rgb("#b3aea1"), rgb("#999489"), rgb("#7b776f"), rgb("#595654")]
ASHLAR_T = [rgb("#e7e2d6"), rgb("#d2cdc0"), rgb("#b8b3a6")]

OCHRE_STONE_L = [rgb("#cec3aa"), rgb("#b6ab94"), rgb("#958b78"), rgb("#686258")]
OCHRE_STONE_R = [rgb("#9f9581"), rgb("#837b6c"), rgb("#666057"), rgb("#4b4746")]

IRON = [rgb("#8e949e"), rgb("#646872"), rgb("#454852"), rgb("#2a2c34")]
BRONZE = [rgb("#e6bc6a"), rgb("#c69246"), rgb("#96642e"), rgb("#5c3a1e")]
SMOKE = [rgb("#dedad2"), rgb("#beb9b0"), rgb("#98948e")]
WATER_FOAM = rgb("#95bcc8")
NET_L = rgb("#ded4b4")
NET_D = rgb("#9f9372")
NET_CORK = rgb("#7e4c36")
COAL = [rgb("#524d54"), rgb("#3b373e"), rgb("#28252b")]
ROPE_L = rgb("#dfc488")
ROPE_D = rgb("#a68452")


def plump_gable_roof_along_v(
    cv, u0, u1, v0, v1, z_eave, z_peak, sh_left, sh_right, lip_l, lip_r, ridge_col=None, overhang=2.8, bias=0.45
):
    """Plump rounded thatch gable roof with material-matched cushion lip (reed or golden thatch)."""
    um = (u0 + u1) * 0.5
    ru0, ru1 = u0 - overhang, u1 + overhang
    rv0, rv1 = v0 - overhang, v1 + overhang
    half = max(1.0, (ru1 - ru0) * 0.5)
    steps_u = max(4, int((ru1 - ru0) * 2.5))
    steps_v = max(4, int((rv1 - rv0) * 2.5))
    for iv in range(steps_v + 1):
        tv = iv / steps_v
        v = rv0 + (rv1 - rv0) * tv
        for iu in range(steps_u + 1):
            tu = iu / steps_u
            u = ru0 + (ru1 - ru0) * tu
            slope_t = abs(u - um) / half
            prof = slope_t ** 1.32
            scallop = math.sin(v * 0.85) * 0.85 if slope_t > 0.85 else 0.0
            z = z_peak - (z_peak - z_eave) * prof - scallop
            c = sh_left(slope_t, tv, u, v, z) if u <= um else sh_right(slope_t, tv, u, v, z)
            if c is not None:
                cv.put_iso(u, v, z, c, bias + (0.45 if slope_t < 0.08 else 0.0))
            if ridge_col and slope_t < 0.08:
                cv.put_iso(u, v, z + 0.7, ridge_col, bias + 0.65)
            if tv > 0.94 or slope_t > 0.94:
                cv.put_iso(u, v, z - 1.2, lip_l if u <= um else lip_r, bias + 0.25)
                cv.put_iso(u, v, z - 2.3, lip_r, bias + 0.15)


def ashlar_shader(pal, mortar=None):
    """Dressed pale ashlar limestone masonry with clean staggered rectangular courses."""
    mc = mortar if mortar is not None else pal[3]

    def sh(t, tz, u, v, z):
        row = int(z // 4.0)
        rf = z - row * 4.0
        along = (u + v) + (row & 1) * 3.5
        col = int(along // 7.0)
        cf = along - col * 7.0
        if rf < 0.7 or cf < 0.7:
            return mc
        idx = (col * 5 + row * 3) % 5
        if idx == 0:
            return pal[0]
        if idx < 4:
            return pal[1]
        return pal[2]

    return sh


def draw_water_ripple(cv, uc, vc, rad, z=0.0, bias=-0.25, dashed=False):
    """Crisp thin riverbank water ripple ring around a submerged stilt base."""
    steps = max(24, int(rad * 12))
    for ia in range(steps):
        if dashed and (ia % 5 == 0):
            continue
        ang = (ia / steps) * math.tau
        u = uc + math.cos(ang) * rad
        v = vc + math.sin(ang) * rad
        lit = -(math.cos(ang) - math.sin(ang)) / 1.414
        c = WATER_FOAM if lit > 0.4 else (WATER_D[0] if lit > -0.15 else WATER_D[1])
        cv.put_iso(u, v, z, c, bias)


def draw_smoke_puff(cv, uc, vc, zc, rad, bias=0.9):
    """Small hand-pixeled smoke wisp puff."""
    steps_z = max(5, int(rad * 3))
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = zc - rad * 0.65 + rad * 1.45 * tz
        r = rad * math.sin(max(0.08, tz * math.pi))
        na = max(12, int(r * 10))
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * r
            v = vc + math.sin(ang) * r
            lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.42
            c = SMOKE[0] if lit > 0.25 else (SMOKE[1] if lit > -0.22 else SMOKE[2])
            cv.put_iso(u, v, z, c, bias)


# ==============================================================================
# 1. LAKEHOUSE_B (~92x86): Riverbank Stilt-Dwelling with Reed Thatch & Fishing Net
# ==============================================================================
def make_lakehouse_b():
    """Second Wood Age riverbank stilt-dwelling: tall piles above water ripples, cantilevered
    landing deck with mooring post & ladder, warm log walls, plump reed-thatch gable roof with
    crossed ridge finials, #462c38 side window, and drying fishing net along the porch rail."""
    cv = IsoCanvas(116, 108, ox=56, oy=64)

    # Submerged timber stilt piles (broader riverbank footprint)
    stilts = [
        (-19, -12), (0, -12), (19, -12),
        (-19, 4), (19, 4),
        (-19, 19), (0, 19), (19, 19),
    ]

    # Delicate concentric riverbank water ripple rings around each pile base
    for su, sv in stilts:
        draw_water_ripple(cv, su, sv, 5.4, z=0.0, bias=-0.35, dashed=True)
        draw_water_ripple(cv, su, sv, 2.7, z=0.2, bias=-0.26, dashed=False)
    # Subtle water shimmer lines between stilts
    for (u0, v0), (u1, v1) in (
        ((-12, 21.5), (-6, 21.5)),
        ((6, 21.5), (12, 21.5)),
        ((22.0, 9.0), (22.0, 15.0)),
        ((-22.0, 10.0), (-22.0, 15.0)),
    ):
        cv.line_iso((u0, v0, 0.0), (u1, v1, 0.0), WATER_FOAM, thick=1, bias=-0.22)

    # Tall timber pile stilts standing above the water
    for su, sv in stilts:
        cv.post(su, sv, 0.0, 16.5, r=1.45, bias=0.08)

    # Diagonal X-bracing beams between stilts (cohesive with lakehouse.png!)
    braces = [
        ((-19, 4, 3.5), (-19, 19, 15.5)), ((-19, 19, 3.5), (-19, 4, 15.5)),
        ((19, -12, 3.5), (19, 4, 15.5)), ((19, 4, 3.5), (19, -12, 15.5)),
        ((19, 4, 3.5), (19, 19, 15.5)), ((19, 19, 3.5), (19, 4, 15.5)),
        ((-19, 19, 4.0), (0, 19, 15.5)), ((0, 19, 4.0), (19, 19, 15.5)),
    ]
    for p0, p1 in braces:
        cv.line_iso(p0, p1, WOOD_R[1] if p0[0] == 19 else WOOD_L[2], thick=1, bias=0.14)

    # Under-deck longitudinal stringer beams & cantilevered front knee braces
    cv.line_iso((-21.5, 19, 15.5), (21.5, 19, 15.5), WOOD_L[2], thick=2, bias=0.20)
    cv.line_iso((19, -13, 15.5), (19, 22.0, 15.5), WOOD_R[2], thick=2, bias=0.20)
    for ku in (-19, 0, 19):
        cv.line_iso((ku, 19, 11.0), (ku, 22.2, 16.2), WOOD_L[3], thick=1, bias=0.22)
    for kv in (-12, 4, 19):
        cv.line_iso((19, kv, 11.0), (22.2, kv, 16.2), WOOD_R[3], thick=1, bias=0.22)

    # Cantilevered wooden landing deck platform (wraps front AND right side!)
    cv.box(
        -21.5, 22.0, -13.5, 22.5, 16.0, 18.4,
        lambda tu, tz, u, v, z: SEAM_L if int(u) % 5 == 0 else WOOD_L[2],
        lambda tv, tz, u, v, z: SEAM_R if int(v) % 5 == 0 else WOOD_R[2],
        lambda tu, tv, u, v, z: (
            SEAM_L if int(u) % 4 == 0 else (WOOD_T[0] if (int(u) // 4) % 2 == 0 else WOOD_T[1])
        ),
        bias=0.28,
        corner_ink=True,
    )

    # Warm horizontal log cabin walls set back on the cantilevered deck (u=-18..14, v=-12..7)
    # Leaves a generous sunlit wrap-around landing deck on front (+v) and right (+u)!
    cv.box(
        -18, 14, -12, 7, 18.4, 34.5,
        plank_wall(WOOD_L, door=(0.24, 0.56, 18.8, 31.5), window=[(0.66, 0.86, 23.0, 30.0)]),
        plank_wall(WOOD_R, window=[(0.24, 0.72, 22.5, 30.5)], shaded=True),
        None,
        bias=0.36,
    )
    # Vertical plank front gable triangle
    cv.gable_wall_u(-18, 14, 7, 34.5, 34.5, 49.0, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.38)

    # Plump reed-thatch gable roof with ridge along v
    plump_gable_roof_along_v(
        cv, -18, 14, -12, 7, 33.5, 51.0,
        thatch_roof(REED_L), thatch_roof(REED_R),
        lip_l=REED_L[2], lip_r=REED_R[3],
        ridge_col=REED_L[0], overhang=3.4, bias=0.58,
    )

    # Crossed timber ridge finials at both gable peaks (centered at um = -2.0)
    um = -2.0
    for fv in (-15.2, 10.6):
        cv.line_iso((um - 3.2, fv, 48.0), (um + 2.8, fv, 56.5), WOOD_L[0], thick=2, bias=0.78)
        cv.line_iso((um + 2.8, fv, 48.0), (um - 3.2, fv, 56.5), WOOD_L[1], thick=2, bias=0.78)

    # Deck railings: front-left flanking the ladder opening, and spacious right landing rail
    rail_posts = [(-20.5, 21.6), (-7.5, 21.6), (3.5, 21.6), (21.0, 12.5), (21.0, 3.0), (21.0, -7.0)]
    for pu, pv in rail_posts:
        cv.post(pu, pv, 18.4, 25.6, r=1.05, bias=0.68)

    # Taller stout mooring post at the front-right deck corner with coiled hemp rope
    cv.post(21.0, 21.6, 18.4, 30.2, r=1.55, bias=0.74)
    for rz in (22.8, 24.4, 26.0):
        cv.cylinder(
            21.0, 21.6, 2.05, rz, rz + 1.1,
            lambda lit, tz, a, u, v, z: ROPE_L if lit > 0.1 else ROPE_D,
            None,
            bias=0.80,
        )

    # Horizontal porch rail bars + vertical balusters
    for u0, u1 in ((-20.5, -7.5), (3.5, 21.0)):
        cv.line_iso((u0, 21.6, 25.0), (u1, 21.6, 25.0), WOOD_L[0], thick=2, bias=0.70)
        cv.line_iso((u0, 21.6, 21.4), (u1, 21.6, 21.4), WOOD_L[2], thick=1, bias=0.69)
        for bu in range(int(u0) + 3, int(u1), 3):
            cv.line_iso((bu, 21.6, 18.6), (bu, 21.6, 24.8), WOOD_L[2], thick=1, bias=0.67)
    cv.line_iso((21.0, -7.0, 25.0), (21.0, 21.6, 25.0), WOOD_R[0], thick=2, bias=0.70)
    cv.line_iso((21.0, -7.0, 21.4), (21.0, 21.6, 21.4), WOOD_R[2], thick=1, bias=0.69)
    for bv in (-4, -1, 6, 9, 15, 18):
        cv.line_iso((21.0, bv, 18.6), (21.0, bv, 24.8), WOOD_R[2], thick=1, bias=0.67)

    # Drying fishing net draped prominently in a graceful catenary swag along the right & front-right rails!
    # Front-right porch rail swag (u = 5.5..19.5, v = 22.4)
    for iu in range(29):
        tu = iu / 28.0
        u = 5.5 + 14.0 * tu
        swag = math.sin(tu * math.pi) * 8.2 + 2.6
        z_top = 25.4
        steps_z = max(5, int(swag * 2))
        for iz in range(steps_z + 1):
            z = z_top - swag * (iz / steps_z)
            d1 = int(round(u + z)) % 3 == 0
            d2 = int(round(u - z)) % 3 == 0
            if iz == steps_z:
                c = NET_CORK if iu % 5 == 0 else NET_D
                cv.put_iso(u, 22.5, z, c, bias=0.84)
            elif d1 or d2:
                cv.put_iso(u, 22.4, z, NET_L if (iz < steps_z * 0.45) else NET_D, bias=0.82)

    # Right landing rail secondary net drape (u = 22.2, v = 3.5..17.5)
    for iv in range(29):
        tv = iv / 28.0
        v = 3.5 + 14.0 * tv
        swag = math.sin(tv * math.pi) * 7.6 + 2.4
        z_top = 25.4
        steps_z = max(5, int(swag * 2))
        for iz in range(steps_z + 1):
            z = z_top - swag * (iz / steps_z)
            d1 = int(round(v + z)) % 3 == 0
            d2 = int(round(v - z)) % 3 == 0
            if iz == steps_z:
                c = NET_CORK if iv % 5 == 0 else NET_D
                cv.put_iso(22.3, v, z, c, bias=0.84)
            elif d1 or d2:
                cv.put_iso(22.2, v, z, NET_L if (iz < steps_z * 0.45) else NET_D, bias=0.82)

    # Wooden ladder descending cleanly from front deck opening down into the water
    for lu in (-5.6, 1.4):
        cv.line_iso((lu, 28.0, 0.5), (lu, 21.6, 19.0), WOOD_L[1], thick=2, bias=0.88)
    for rz in range(3, 18, 3):
        t = (rz - 0.5) / 18.5
        rv = 28.0 - 6.4 * t
        cv.line_iso((-5.2, rv, rz), (1.0, rv, rz), WOOD_T[0], thick=1, bias=0.92)
    draw_water_ripple(cv, -2.0, 28.0, 4.4, z=0.0, bias=-0.20, dashed=True)

    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# 2. SMITHY (~94x86): Timber-and-Cobble Blacksmith Forge Shed
# ==============================================================================
def make_smithy():
    """Timber-and-cobble blacksmith forge shed: heavy cobbled stone hearth & squat smoking
    chimney stack on back-left, open timber-posted awning over glowing orange forge fire,
    dark iron anvil on an oak stump block, wooden quenching trough, and shingled lean-to roof."""
    cv = IsoCanvas(116, 108, ox=58, oy=64)

    # Packed earth & soot-dusted cobbled smithy yard floor
    def floor_sh(tu, tv, u, v, z):
        if -16 < u < 6 and -6 < v < 12 and (int(u + v) % 3 == 0):
            return EARTH[3]
        if int(u) % 5 == 0 and int(v) % 4 == 0:
            return STONE_R[2]
        return EARTH[1] if (int(u + v) % 4 != 0) else EARTH[2]

    cv.quad_top(-23, 23, -15, 18, 0.0, floor_sh, bias=-0.30)

    # Back-right timber-and-stone shelter wall along v = -14
    cv.box(
        -7, 20, -15, -13, 0.0, 29.0,
        plank_wall(WOOD_R, z_stone=7.5, st_pal=STONE_R, shaded=True),
        plank_wall(WOOD_R, z_stone=7.5, st_pal=STONE_R, shaded=True),
        None,
        bias=0.05,
        corner_ink=False,
    )
    # Hanging iron blacksmith tools (tongs & sledgehammer) on back wall
    cv.line_iso((3, -12.5, 12), (3, -12.5, 20), IRON[1], thick=1, bias=0.16)
    cv.line_iso((1.5, -12.5, 19.5), (4.5, -12.5, 19.5), IRON[0], thick=2, bias=0.18)
    cv.line_iso((9, -12.5, 11.5), (9, -12.5, 19.5), IRON[2], thick=1, bias=0.16)
    cv.line_iso((8, -12.5, 18.5), (10, -12.5, 20.5), IRON[1], thick=1, bias=0.17)

    # Heavy cobbled stone hearth base on the back-left (u = -21..-4, v = -13..7, z = 0..10.0)
    def hearth_u(tu, tz, u, v, z):
        # Arched coal-store / ash-pit niche under the hearth
        if 0.24 < tu < 0.72 and z < 5.5:
            return DOOR_DARK if z > 2.0 else COAL[1]
        # Warm firelight glow along top rim of hearth front
        if tz > 0.80 and 0.22 < tu < 0.85:
            return GLOW[3] if tz > 0.90 else CLAY_L[2]
        return stone_shader(STONE_L)(tu, tz, u, v, z)

    def hearth_v(tv, tz, u, v, z):
        if tz > 0.72 and 0.25 < tv < 0.88:
            return GLOW[3] if tz > 0.88 else CLAY_L[2]
        return stone_shader(STONE_R)(tv, tz, u, v, z)

    cv.box(
        -21, -4, -13.5, 7.5, 0.0, 10.2,
        hearth_u, hearth_v,
        lambda tu, tv, u, v, z: (
            GLOW[0] if (0.34 < tu < 0.88 and 0.34 < tv < 0.88) else
            GLOW[2] if (0.24 < tu < 0.94 and 0.22 < tv < 0.94) else
            COAL[0] if (0.16 < tu < 0.96 and 0.16 < tv < 0.96) else
            STONE_T[1]
        ),
        bias=0.22,
        corner_ink=True,
    )

    # Back-left stone fireback pier rising into the chimney stack (strictly behind the open forge fire!)
    cv.box(
        -21, -11.5, -13.5, -2.5, 10.2, 29.0,
        stone_shader(STONE_L),
        lambda tv, tz, u, v, z: GLOW[3] if (tz < 0.36 and tv > 0.25) else stone_shader(STONE_R)(tv, tz, u, v, z),
        None,
        bias=0.24,
        corner_ink=True,
    )

    # Bright glowing orange-amber forge fire burning prominently in the open hearth bed!
    for fu, fv, zh, r0 in ((-8.0, 2.2, 12.2, 4.3), (-5.6, 4.8, 9.5, 3.2), (-10.8, 4.2, 8.8, 3.0)):
        steps_z = int(zh * 2.4)
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            rad = r0 * (1.0 - tz * 0.82)
            sway = math.sin(tz * 4.5 + fu) * 0.85
            for ia in range(16):
                ang = (ia / 16.0) * math.tau
                c = GLOW[3] if tz > 0.78 else (GLOW[2] if tz > 0.44 else (GLOW[1] if tz > 0.16 else GLOW[0]))
                cv.put_iso(
                    fu + sway + math.cos(ang) * rad,
                    fv + math.sin(ang) * rad,
                    10.2 + zh * tz,
                    c,
                    bias=0.42 + tz * 0.08,
                )

    # Open timber-posted awning frame (raised front eave z=24 so forge fire, anvil & trough stay 100% visible!)
    for pu, pv, ph in (
        (-20, 12.5, 24.0), (-2, 12.5, 24.0), (20, 12.5, 24.0),
        (20, -13.5, 34.0), (20, 0, 29.0), (-5, -13.5, 34.0),
    ):
        cv.post(pu, pv, 0.0, ph, r=1.55, bias=0.52)
    # Eaves beams & diagonal knee braces
    cv.line_iso((-20, 12.5, 23.5), (20, 12.5, 23.5), WOOD_L[0], thick=2, bias=0.55)
    cv.line_iso((20, -13.5, 33.5), (20, 12.5, 23.5), WOOD_R[1], thick=2, bias=0.55)
    cv.line_iso((-20, 12.5, 18.0), (-15.0, 12.5, 23.5), WOOD_L[2], thick=1, bias=0.54)
    cv.line_iso((20, 12.5, 18.0), (15.0, 12.5, 23.5), WOOD_L[2], thick=1, bias=0.54)
    cv.line_iso((20, 12.5, 18.0), (20, 7.5, 25.0), WOOD_R[2], thick=1, bias=0.54)

    # Shingled lean-to roof (weathered dark bark/cedar shingles — clean unobstructed slope!)
    cv.shed_roof(
        -20.5, 20.5, -13.5, 12.5, 34.5, 23.8,
        shingle_roof(BARK_L, INK),
        overhang=2.8,
        trim_col=SEAM_R,
        bias=0.72,
    )

    # Squat cobbled stone chimney stack punching cleanly up through the back-left of the roof!
    cv.box(
        -19.5, -10.5, -12.5, -3.5, 29.5, 44.5,
        stone_shader(STONE_L),
        stone_shader(STONE_R),
        lambda tu, tv, u, v, z: DOOR_DARK if (0.20 < tu < 0.80 and 0.20 < tv < 0.80) else STONE_T[0],
        bias=0.84,
        corner_ink=True,
    )
    # Stone chimney crown rim
    cv.box(
        -20.4, -9.6, -13.4, -2.6, 42.2, 44.8,
        lambda tu, tz, u, v, z: STONE_L[0] if tz > 0.45 else STONE_L[2],
        lambda tv, tz, u, v, z: STONE_R[0] if tz > 0.45 else STONE_R[2],
        lambda tu, tv, u, v, z: DOOR_DARK if (0.24 < tu < 0.76 and 0.24 < tv < 0.76) else STONE_T[0],
        bias=0.88,
        corner_ink=False,
    )
    # Airy detached curling smoke puffs floating cleanly above the chimney flue
    draw_smoke_puff(cv, -14.5, -8.5, 51.8, 2.3, bias=0.92)
    draw_smoke_puff(cv, -13.0, -11.5, 56.2, 2.7, bias=0.94)
    draw_smoke_puff(cv, -10.5, -14.5, 60.4, 2.0, bias=0.96)

    # Oak stump block + horned dark-iron anvil prominently placed in the sunlit open bay!
    au, av = 3.5, 7.5
    cv.cylinder(
        au, av, 4.0, 0.0, 8.2,
        lambda lit, tz, a, u, v, z: (
            SEAM_R if int(a * 6) % 2 == 0 and lit < -0.15 else
            WOOD_L[1] if lit > 0.25 else (WOOD_L[2] if lit > -0.15 else WOOD_R[2])
        ),
        lambda rr, a, u, v, z: RAW_LOG[3] if rr < 0.72 else WOOD_T[2],
        bias=0.44,
    )
    # Anvil base foot
    cv.box(
        au - 3.4, au + 3.4, av - 2.2, av + 2.2, 8.2, 10.0,
        lambda tu, tz, u, v, z: IRON[2], lambda tv, tz, u, v, z: IRON[3],
        lambda tu, tv, u, v, z: IRON[1], bias=0.50, corner_ink=False,
    )
    # Anvil narrow waist
    cv.box(
        au - 2.1, au + 2.1, av - 1.4, av + 1.4, 10.0, 12.2,
        lambda tu, tz, u, v, z: IRON[2], lambda tv, tz, u, v, z: IRON[3],
        None, bias=0.51, corner_ink=False,
    )
    # Anvil broad flat steel face
    cv.box(
        au - 3.8, au + 4.2, av - 2.1, av + 2.1, 12.2, 14.8,
        lambda tu, tz, u, v, z: IRON[1] if tz > 0.5 else IRON[2],
        lambda tv, tz, u, v, z: IRON[2] if tz > 0.5 else IRON[3],
        lambda tu, tv, u, v, z: IRON[0] if (0.14 < tu < 0.86) else IRON[1],
        bias=0.52,
        corner_ink=False,
    )
    # Anvil tapered pointed horn (bick) pointing left
    for ih in range(11):
        t = ih / 10.0
        hu = au - 3.8 - t * 4.2
        hr = 1.7 * (1.0 - t * 0.78)
        hz_lo = 12.8 + t * 1.2
        hz_hi = 14.7 - t * 0.3
        cv.box(
            hu - 0.5, hu + 0.5, av - hr, av + hr, hz_lo, hz_hi,
            lambda tu, tz, u, v, z: IRON[1],
            lambda tv, tz, u, v, z: IRON[2],
            lambda tu, tv, u, v, z: IRON[0],
            bias=0.53,
            corner_ink=False,
        )
    # Glowing heated iron bar resting across the anvil face
    cv.line_iso((au - 1.4, av - 1.6, 15.2), (au + 1.8, av + 1.8, 15.2), GLOW[1], thick=1, bias=0.58)

    # Wooden quenching trough (front-right, banded with iron hoops & brimming with cool water!)
    cv.box(
        11.5, 22.0, 9.5, 16.8, 0.0, 7.2,
        lambda tu, tz, u, v, z: IRON[3] if (abs(tz - 0.26) < 0.09 or abs(tz - 0.78) < 0.09) else (WOOD_L[1] if int(u) % 3 else WOOD_L[2]),
        lambda tv, tz, u, v, z: IRON[3] if (abs(tz - 0.26) < 0.09 or abs(tz - 0.78) < 0.09) else WOOD_R[1],
        lambda tu, tv, u, v, z: (
            WATER_FOAM if (0.28 < tu < 0.44 and 0.34 < tv < 0.48) else
            WATER_D[0] if (0.14 < tu < 0.86 and 0.18 < tv < 0.82) else
            WOOD_T[1]
        ),
        bias=0.64,
        corner_ink=True,
    )

    # Dark charcoal pile beside front-left of hearth
    cv.dome(
        -15.0, 12.0, 4.6, 0.0, 5.0,
        lambda lit, tz, a, u, v, z: COAL[0] if lit > 0.2 else (COAL[1] if lit > -0.25 else COAL[2]),
        bias=0.42,
    )

    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# 3. MASONSYARD (~96x84): Stone-Mason's Timber Workshop with A-Frame Hoist
# ==============================================================================
def make_masonsyard():
    """Stone-mason's timber workshop: open timber shed roof on stout oak posts over pale
    dressed ashlar limestone blocks, wooden A-frame lifting hoist with coiled hemp rope,
    stacked dressed stone slabs, and cobbled yard base."""
    cv = IsoCanvas(118, 104, ox=58, oy=62)

    # Broad cobbled yard base with dusty pale limestone chips around work area
    def yard_sh(tu, tv, u, v, z):
        if tu < 0.05 or tu > 0.95 or tv < 0.05 or tv > 0.95:
            return EARTH[2]
        row = int((u - v) // 4)
        col = int((u + v + (row & 1) * 2) // 4)
        if int(u - v) % 4 == 0 or int(u + v + (row & 1) * 2) % 4 == 0:
            return STONE_R[2]
        idx = (row * 3 + col * 5) % 4
        return STONE_T[0] if idx == 0 else (STONE_T[1] if idx < 3 else STONE_L[2])

    cv.box(
        -24.5, 24.5, -17.5, 17.5, 0.0, 1.8,
        lambda tu, tz, u, v, z: STONE_L[2],
        lambda tv, tz, u, v, z: STONE_R[2],
        yard_sh,
        bias=-0.25,
        corner_ink=False,
    )

    # Low back stone-and-timber screen along v = -15.5
    cv.box(
        -22, 4, -16.0, -14.2, 1.8, 13.5,
        stone_shader(STONE_L), stone_shader(STONE_R),
        lambda tu, tv, u, v, z: WOOD_T[1],
        bias=0.05,
        corner_ink=False,
    )

    # Stout oak posts supporting the open mason's shed (u = -22..5, v = -15..7)
    for pu, pv in ((-22.0, -15.0), (-8.5, -15.0), (4.5, -15.0), (-22.0, 7.0), (-8.5, 7.0), (4.5, 7.0)):
        cv.post(pu, pv, 1.8, 25.0, r=1.65, bias=0.22)
    # Eaves beams & diagonal knee braces
    cv.line_iso((-22.0, 7.0, 24.0), (4.5, 7.0, 24.0), WOOD_L[0], thick=2, bias=0.28)
    cv.line_iso((4.5, -15.0, 24.0), (4.5, 7.0, 24.0), WOOD_R[1], thick=2, bias=0.28)
    cv.line_iso((-22.0, 7.0, 18.5), (-17.0, 7.0, 24.0), WOOD_L[2], thick=1, bias=0.27)
    cv.line_iso((4.5, 7.0, 18.5), (-0.5, 7.0, 24.0), WOOD_L[2], thick=1, bias=0.27)
    # Exposed timber gable truss on the open right end of the shed (u = 4.5)
    cv.line_iso((4.5, -15.0, 24.5), (4.5, -4.0, 38.0), WOOD_R[0], thick=2, bias=0.34)
    cv.line_iso((4.5, 7.0, 24.5), (4.5, -4.0, 38.0), WOOD_R[0], thick=2, bias=0.34)
    cv.line_iso((4.5, -4.0, 24.5), (4.5, -4.0, 38.0), WOOD_R[1], thick=1, bias=0.33)

    # Sturdy wooden mason's work-trestle & large pale dressed ashlar block under the shed
    for lu, lv in ((-17.0, -7.5), (-4.0, -7.5), (-17.0, 1.5), (-4.0, 1.5)):
        cv.post(lu, lv, 1.8, 9.0, r=1.15, bias=0.14)
    cv.box(
        -18.0, -3.0, -8.5, 2.5, 8.0, 10.0,
        lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
        lambda tu, tv, u, v, z: WOOD_T[0], bias=0.18, corner_ink=False,
    )
    # Pale dressed ashlar limestone block on the trestle
    cv.box(
        -16.2, -4.8, -6.8, 1.0, 10.0, 17.0,
        ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
        lambda tu, tv, u, v, z: ASHLAR_T[0] if (tu < 0.72 and tv < 0.72) else ASHLAR_T[1],
        bias=0.24,
        corner_ink=True,
    )
    # Second dressed ashlar block on floor inside shed
    cv.box(
        -2.2, 4.2, -7.5, 0.5, 1.8, 8.5,
        ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
        lambda tu, tv, u, v, z: ASHLAR_T[0],
        bias=0.20,
        corner_ink=True,
    )

    # Warm cedar-shingle gable roof over the open workshop shed
    cv.gable_roof_along_u(
        -22.0, 4.5, -15.0, 7.0, 24.0, 39.5,
        shingle_roof(SHINGLE_L, SEAM_R), shingle_roof(SHINGLE_R, INK),
        ridge_col=WOOD_T[0], overhang=3.0, trim_col=SEAM_R, bias=0.50,
    )

    # Stacked dressed limestone slabs in front-left yard (crisp dark shadow seams between slabs!)
    for si, (su0, su1, sv0, sv1, sz0, sz1) in enumerate((
        (-21.5, -6.0, 9.5, 16.2, 1.8, 5.2),
        (-20.6, -7.0, 9.8, 15.8, 5.2, 8.4),
        (-19.2, -8.5, 10.2, 15.2, 8.4, 11.4),
    )):
        cv.box(
            su0, su1, sv0, sv1, sz0, sz1,
            lambda tu, tz, u, v, z: (
                ASHLAR_L[3] if (tz < 0.24 or tu > 0.94 or tu < 0.06) else
                (ASHLAR_L[0] if tz > 0.75 else ASHLAR_L[1])
            ),
            lambda tv, tz, u, v, z: (
                ASHLAR_R[3] if (tz < 0.24 or tv > 0.94) else ASHLAR_R[2]
            ),
            lambda tu, tv, u, v, z: (
                ASHLAR_L[3] if (tu < 0.05 or tv > 0.94) else
                (ASHLAR_T[0] if (int(u) % 7 != 0) else ASHLAR_T[1])
            ),
            bias=0.58 + si * 0.04,
            corner_ink=True,
        )
    # Cut ashlar quoin block standing beside the slab stack
    cv.box(
        -4.2, 1.5, 11.0, 16.0, 1.8, 9.2,
        ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
        lambda tu, tv, u, v, z: ASHLAR_T[0],
        bias=0.60,
        corner_ink=True,
    )

    # Tall Wooden A-Frame Lifting Hoist Gantry on right/front-right yard (stands proud at z = 36!)
    # Left A-frame legs (u = 9.5)
    cv.line_iso((9.5, -6.5, 1.8), (9.5, 3.0, 36.5), WOOD_L[1], thick=2, bias=0.56)
    cv.line_iso((9.5, 12.5, 1.8), (9.5, 3.0, 36.5), WOOD_L[0], thick=2, bias=0.68)
    cv.line_iso((9.5, -2.5, 16.0), (9.5, 8.5, 16.0), WOOD_L[2], thick=1, bias=0.57)
    # Right A-frame legs (u = 22.5)
    cv.line_iso((22.5, -6.5, 1.8), (22.5, 3.0, 36.5), WOOD_R[0], thick=2, bias=0.60)
    cv.line_iso((22.5, 12.5, 1.8), (22.5, 3.0, 36.5), WOOD_R[1], thick=2, bias=0.70)
    cv.line_iso((22.5, -2.5, 16.0), (22.5, 8.5, 16.0), WOOD_R[2], thick=1, bias=0.62)
    # Heavy horizontal hoist ridge beam & pulley drum
    cv.line_iso((7.8, 3.0, 36.5), (24.2, 3.0, 36.5), WOOD_T[0], thick=3, bias=0.74)
    cv.box(
        14.6, 17.4, 1.8, 4.2, 33.0, 36.0,
        lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
        lambda tu, tv, u, v, z: WOOD_T[1], bias=0.76, corner_ink=False,
    )
    # Taut hemp hoist rope & cradle sling suspending a dressed pale ashlar block mid-air!
    cv.line_iso((16.0, 3.0, 33.2), (16.0, 3.0, 19.5), ROPE_L, thick=1, bias=0.77)
    cv.line_iso((16.0, 3.0, 20.5), (12.2, 0.2, 15.8), ROPE_L, thick=1, bias=0.78)
    cv.line_iso((16.0, 3.0, 20.5), (19.8, 5.8, 15.8), ROPE_D, thick=1, bias=0.78)
    # Suspended pale dressed ashlar block hanging beneath the A-frame hoist
    cv.box(
        12.0, 20.0, -0.5, 6.5, 9.2, 16.2,
        ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
        lambda tu, tv, u, v, z: ASHLAR_T[0] if (0.12 < tu < 0.88) else ASHLAR_T[1],
        bias=0.65,
        corner_ink=True,
    )
    cv.line_iso((12.0, 6.7, 12.8), (20.0, 6.7, 12.8), ROPE_L, thick=1, bias=0.78)
    cv.line_iso((20.2, -0.5, 12.8), (20.2, 6.5, 12.8), ROPE_D, thick=1, bias=0.78)

    # Chunky coiled hemp rope resting beside the front hoist leg
    cv.cylinder(
        16.2, 13.8, 3.6, 1.8, 5.2,
        lambda lit, tz, a, u, v, z: (
            SEAM_R if int(tz * 5) in (1, 3) else (ROPE_L if lit > 0.1 else ROPE_D)
        ),
        lambda rr, a, u, v, z: (
            STONE_T[2] if rr < 0.34 else (ROPE_D if int(rr * 6) % 2 == 0 else ROPE_L)
        ),
        bias=0.80,
    )

    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# 4. LIMEKILN (~76x78): Cylindrical Cobbled-Stone Lime Kiln Tower
# ==============================================================================
def make_limekiln():
    """Cylindrical cobbled-stone lime kiln tower: tapered grey-ochre stone masonry drum,
    warm timber-framed upper loading platform with wooden ramp/ladder, arched dark fire-mouth
    glowing warm orange-amber at base, and pale limestone rubble pile beside it."""
    cv = IsoCanvas(96, 102, ox=44, oy=68)

    uc, vc = -3.0, -2.0

    # Cobbled stone plinth footing around tower base
    cv.cylinder(
        uc, vc, 16.2, 0.0, 3.0,
        lambda lit, tz, a, u, v, z: (
            STONE_R[3] if int(a * 8) % 4 == 0 else
            (STONE_L[1] if lit > 0.15 else STONE_R[1])
        ),
        lambda rr, a, u, v, z: STONE_T[1] if rr > 0.8 else EARTH[1],
        bias=-0.10,
    )

    # Tall tapered grey-ochre cobbled stone masonry drum (z = 2.8..44.5)
    z0, z1 = 2.8, 44.5
    steps_z = int((z1 - z0) * 2.4)
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = z0 + (z1 - z0) * tz
        rad = 15.0 * (1.0 - 0.26 * tz) + (0.75 if tz > 0.92 else 0.0)
        na = max(38, int(rad * 12))
        row = int(z // 3.0)
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * rad
            v = vc + math.sin(ang) * rad
            lit = -(math.cos(ang) - math.sin(ang)) / 1.414
            col_f = ang * 5.4 + (row & 1) * 0.5
            col_i = int(col_f)
            is_mortar = (int(z) % 3 == 0) or ((col_f - col_i) < 0.13)
            warm = ((col_i * 7 + row * 3) % 3 == 0)
            pal_l = OCHRE_STONE_L if warm else STONE_L
            pal_r = OCHRE_STONE_R if warm else STONE_R
            if is_mortar:
                c = STONE_R[3]
            elif tz > 0.93 and lit > 0.0:
                c = ASHLAR_T[1] if warm else STONE_T[0]
            elif lit > 0.32:
                c = pal_l[0] if (col_i + row) % 2 == 0 else pal_l[1]
            elif lit > -0.05:
                c = pal_l[1] if (col_i + row) % 3 != 0 else pal_l[2]
            elif lit > -0.45:
                c = pal_r[0] if (col_i + row) % 2 == 0 else pal_r[1]
            else:
                c = pal_r[2]
            cv.put_iso(u, v, z, c, bias=0.12)

    # Crisp circular stone parapet rim & recessed lime-calcining throat (pale lime crust + warm deep glow)
    rad_top = 11.8
    for ir in range(28):
        rr = (ir / 27.0) * rad_top
        na = max(12, int(rr * 10))
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * rr
            v = vc + math.sin(ang) * rr
            frac = rr / rad_top
            if frac > 0.72:
                c = ASHLAR_T[0] if (int(ang * 6) % 2 == 0) else STONE_T[1]
            elif frac > 0.54:
                c = ASHLAR_L[2]
            elif frac > 0.25:
                c = DOOR_DARK
            else:
                c = GLOW[2] if frac > 0.12 else GLOW[1]
            cv.put_iso(u, v, z1, c, bias=0.22)

    # Projecting cobbled stone arched fire-mouth at front-left base (glowing warm orange-amber!)
    def firemouth_u(tu, tz, u, v, z):
        dx = (tu - 0.50) / 0.29
        in_rect = abs(dx) < 1.0 and tz < 0.48
        in_arch = tz >= 0.48 and (dx * dx + ((tz - 0.48) / 0.28) ** 2) < 1.0
        ring_dist = dx * dx + ((tz - 0.48) / 0.28) ** 2
        if in_rect or in_arch:
            if tz < 0.24 and abs(dx) < 0.55:
                return GLOW[0]
            if tz < 0.40 and abs(dx) < 0.74:
                return GLOW[1]
            if tz < 0.56 and abs(dx) < 0.88:
                return GLOW[2]
            if tz < 0.68:
                return GLOW[3]
            return DOOR_DARK
        if tz >= 0.45 and 1.0 <= ring_dist <= 1.58:
            return OCHRE_STONE_L[0] if (int(tu * 10) % 2 == 0) else STONE_L[2]
        return stone_shader(OCHRE_STONE_L)(tu, tz, u, v, z)

    cv.box(
        uc - 7.0, uc + 7.0, vc + 9.2, vc + 17.2, 0.5, 16.0,
        firemouth_u,
        stone_shader(OCHRE_STONE_R),
        lambda tu, tv, u, v, z: STONE_T[0] if tv < 0.65 else STONE_T[1],
        bias=0.45,
        corner_ink=True,
    )

    # Warm timber-framed upper loading platform on the right side of the tower (z = 32..34.2)
    for pu, pv in ((16.0, -10.5), (16.0, 5.0), (6.5, 6.8)):
        cv.post(pu, pv, 0.0, 33.0, r=1.4, bias=0.35)
    # Cross-bracing on the tall timber support bents
    cv.line_iso((16.0, -10.5, 14.0), (16.0, 5.0, 26.0), WOOD_R[2], thick=1, bias=0.37)
    cv.line_iso((16.0, 5.0, 14.0), (16.0, -10.5, 26.0), WOOD_R[2], thick=1, bias=0.37)
    cv.line_iso((6.5, 6.8, 18.0), (16.0, 5.0, 32.0), WOOD_L[2], thick=1, bias=0.40)

    # Timber plank loading deck collar wrapping upper right side of kiln
    cv.box(
        4.5, 17.4, -11.5, 7.5, 32.0, 34.2,
        lambda tu, tz, u, v, z: WOOD_L[2],
        lambda tv, tz, u, v, z: WOOD_R[2],
        lambda tu, tv, u, v, z: (
            SEAM_L if int(v) % 3 == 0 else (WOOD_T[0] if (int(v) // 3) % 2 == 0 else WOOD_T[1])
        ),
        bias=0.52,
        corner_ink=True,
    )
    # Safety railing posts & top rails around loading deck
    for pu, pv in ((16.6, -11.0), (16.6, 6.6), (6.5, 6.6)):
        cv.post(pu, pv, 34.2, 41.0, r=1.0, bias=0.60)
    cv.line_iso((6.5, 6.6, 40.2), (16.6, 6.6, 40.2), WOOD_L[0], thick=2, bias=0.62)
    cv.line_iso((6.5, 6.6, 37.2), (16.6, 6.6, 37.2), WOOD_L[2], thick=1, bias=0.61)
    cv.line_iso((16.6, -11.0, 40.2), (16.6, -4.5, 40.2), WOOD_R[0], thick=2, bias=0.62)

    # Limestone charge rocks piled on the upper loading deck
    for lu, lv, lr in ((10.5, -6.0, 2.6), (13.2, -4.2, 2.1), (11.5, -2.5, 2.2)):
        cv.dome(
            lu, lv, lr, 34.2, lr * 1.15,
            lambda lit, tz, a, u, v, z: ASHLAR_T[0] if lit > 0.25 else (ASHLAR_L[1] if lit > -0.2 else ASHLAR_R[1]),
            bias=0.58,
        )

    # Cleated wooden loading ramp/ladder ascending cleanly from ground on right up to the platform!
    for rv in (-3.2, 3.0):
        cv.line_iso((28.0, rv, 0.5), (16.8, rv, 33.2), WOOD_L[1] if rv > 0 else WOOD_R[1], thick=2, bias=0.70)
    for step in range(1, 12):
        t = step / 12.0
        ru = 28.0 + (16.8 - 28.0) * t
        rz = 0.5 + 32.7 * t
        cv.line_iso((ru, -2.8, rz), (ru, 2.6, rz), WOOD_T[0] if step % 2 == 0 else WOOD_T[1], thick=2, bias=0.73)
    # Ramp handrail
    cv.line_iso((28.0, 3.0, 6.0), (16.8, 3.0, 39.0), WOOD_L[0], thick=1, bias=0.75)
    cv.line_iso((28.0, 3.0, 0.5), (28.0, 3.0, 6.2), WOOD_L[2], thick=1, bias=0.74)

    # Faceted pale limestone rubble pile beside the front-left base of the kiln (crisp chunk crevices!)
    rubble = [
        (-17.5, 9.0, 4.6, 5.4),
        (-13.2, 11.8, 3.8, 4.4),
        (-20.2, 12.4, 3.3, 3.6),
        (-16.2, 14.0, 3.0, 3.4),
        (-11.0, 15.2, 2.6, 2.8),
        (-14.5, 9.0, 3.4, 4.2),
    ]
    for idx_r, (ru, rv, rr, rh) in enumerate(rubble):
        cv.dome(
            ru, rv, rr, 0.0, rh,
            lambda lit, tz, a, u, v, z, k=idx_r: (
                ASHLAR_R[3] if (tz < 0.22 or int((a + k) * 3.5) % 5 == 0) else
                ASHLAR_T[0] if lit > 0.35 else
                ASHLAR_L[1] if lit > 0.0 else
                ASHLAR_R[1] if lit > -0.4 else ASHLAR_R[3]
            ),
            bias=0.50 + idx_r * 0.015,
        )

    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# 5. CHURCH (~104x118): Village Stone Chapel with Bell-Gable & Lancet Windows
# ==============================================================================
def make_church():
    """Village stone chapel: pale dressed limestone & cobble nave walls with stepped buttresses,
    steep slate-teal shingle roof (SLATE_L/SLATE_R for ?look=new), tall stone bell-gable facade
    with bronze bell visible in arched belfry alcove, arched warm oak double door, and tall
    #462c38 lancet windows for night lighting."""
    cv = IsoCanvas(128, 142, ox=64, oy=96)

    U, V0, V1 = 21.0, -25.0, 20.5
    Z_WALL = 30.0
    Z_PEAK = 63.0

    # Mixed pale dressed ashlar & warm cobble chapel nave wall shader
    def chapel_wall(pal_a, pal_s, shaded=False, lancets=None, arch_door=None, gable_lancet=None):
        def sh(t, tz, u, v, z):
            # Arched warm oak double door on front-left facade
            if arch_door is not None:
                d0, d1, dz0, dz1 = arch_door
                if d0 <= t <= d1 and dz0 <= z <= dz1:
                    dm = (d0 + d1) * 0.5
                    half = (d1 - d0) * 0.5
                    dx = (t - dm) / half
                    arch_z = dz0 + (dz1 - dz0) * 0.68
                    in_door = (z <= arch_z) or (dx * dx + ((z - arch_z) / (dz1 - arch_z)) ** 2 <= 1.0)
                    if not in_door:
                        ring = dx * dx + ((z - arch_z) / (dz1 - arch_z)) ** 2
                        if ring <= 1.52:
                            return pal_a[0] if int(t * 24) % 2 == 0 else pal_a[2]
                        if ring <= 1.72:
                            return pal_a[3]
                    else:
                        if abs(dx) > 0.88 or (z > arch_z and dx * dx + ((z - arch_z) / (dz1 - arch_z)) ** 2 > 0.82):
                            return INK
                        if abs(dx) < 0.055:
                            return INK
                        # Dark iron strap hinges on both oak leaves
                        if abs(z - (dz0 + 5.0)) < 0.7 or abs(z - (dz0 + 12.2)) < 0.7:
                            if 0.16 < abs(dx) < 0.82:
                                return IRON[2]
                        # Iron ring handles
                        if abs(z - (dz0 + 8.6)) < 0.95 and (0.14 < abs(dx) < 0.25):
                            return IRON[1]
                        slat = int((u + v) * 0.85) % 4
                        if slat == 0:
                            return SEAM_R if shaded else SEAM_L
                        d_pal = DOOR_WOOD_R if shaded else DOOR_WOOD_L
                        return d_pal[0] if slat == 1 else d_pal[1]

            # Tall pointed lancet windows (#462c38 WIN_PANE for night lighting!)
            if lancets:
                for (w0, w1, wz0, wz1) in lancets:
                    if w0 <= t <= w1 and wz0 <= z <= wz1:
                        wm = (w0 + w1) * 0.5
                        wh = (w1 - w0) * 0.5
                        dx = (t - wm) / wh
                        arch_z = wz0 + (wz1 - wz0) * 0.68
                        in_glass = (z <= arch_z) or (abs(dx) + ((z - arch_z) / (wz1 - arch_z)) ** 1.25 <= 1.0)
                        if not in_glass:
                            if abs(dx) + ((z - arch_z) / (wz1 - arch_z)) ** 1.25 <= 1.32:
                                return pal_a[0] if not shaded else pal_a[1]
                        else:
                            if z < wz0 + 1.4:
                                return ASHLAR_T[1] if not shaded else pal_a[0]
                            if abs(dx) > 0.78 or (z > arch_z and abs(dx) + ((z - arch_z) / (wz1 - arch_z)) ** 1.25 > 0.80):
                                return INK
                            if abs(z - (wz0 + (wz1 - wz0) * 0.44)) < 0.55:
                                return pal_a[2]
                            return WIN_PANE

            # Front gable lancet window above entrance door
            if gable_lancet is not None:
                g0, g1, gz0, gz1 = gable_lancet
                if g0 <= t <= g1 and gz0 <= z <= gz1:
                    gm = (g0 + g1) * 0.5
                    gh = (g1 - g0) * 0.5
                    dx = (t - gm) / gh
                    arch_z = gz0 + (gz1 - gz0) * 0.65
                    in_glass = (z <= arch_z) or (abs(dx) + ((z - arch_z) / (gz1 - arch_z)) ** 1.2 <= 1.0)
                    if in_glass:
                        if z < gz0 + 1.3:
                            return ASHLAR_T[0]
                        if abs(dx) > 0.75 or (z > arch_z and abs(dx) + ((z - arch_z) / (gz1 - arch_z)) ** 1.2 > 0.78):
                            return INK
                        return WIN_PANE

            # Dressed stone corner quoins
            if t < 0.08 or t > 0.92:
                q_row = int(z // 3.5)
                if int(z) % 3 == 0:
                    return pal_a[3]
                return pal_a[0] if (q_row % 2 == 0) else pal_a[1]

            # Darker fieldstone base plinth course
            if z < 5.2:
                if abs(z - 5.2) < 0.7:
                    return pal_a[0] if not shaded else pal_a[1]
                return stone_shader(pal_s)(t, tz, u, v, z)

            # Soft under-eave shadow on side nave wall
            if shaded and z > Z_WALL - 2.4:
                return pal_a[3]

            # Pale dressed limestone & cobble coursing
            row = int(z // 3.5)
            rf = z - row * 3.5
            along = (u + v) + (row & 1) * 3.0
            col = int(along // 6.0)
            cf = along - col * 6.0
            if rf < 0.65 or cf < 0.65:
                return pal_a[3]
            idx = (col * 5 + row * 7) % 6
            if idx == 0:
                return pal_a[0]
            if idx < 4:
                return pal_a[1]
            return pal_s[1] if idx == 4 else pal_a[2]

        return sh

    # Main chapel nave walls (front-left facade with arched oak double door, front-right nave with 3 tall lancets)
    nave_lancets = [
        (0.14, 0.28, 9.5, 25.5),
        (0.43, 0.57, 9.5, 25.5),
        (0.72, 0.86, 9.5, 25.5),
    ]
    cv.box(
        -U, U, V0, V1, 0.0, Z_WALL,
        chapel_wall(ASHLAR_L, STONE_L, shaded=False, arch_door=(0.30, 0.70, 2.2, 23.8)),
        chapel_wall(ASHLAR_R, STONE_R, shaded=True, lancets=nave_lancets),
        None,
        bias=0.10,
        corner_ink=True,
    )

    # Broad pale limestone entry steps in front of the arched oak double door
    cv.box(
        -10.2, 10.2, V1, V1 + 5.2, 0.0, 1.8,
        lambda tu, tz, u, v, z: ASHLAR_L[2], lambda tv, tz, u, v, z: ASHLAR_R[2],
        lambda tu, tv, u, v, z: ASHLAR_T[0] if tv < 0.55 else ASHLAR_T[1],
        bias=0.32,
        corner_ink=False,
    )
    cv.box(
        -8.8, 8.8, V1, V1 + 2.6, 1.8, 3.4,
        lambda tu, tz, u, v, z: ASHLAR_L[1], lambda tv, tz, u, v, z: ASHLAR_R[1],
        lambda tu, tv, u, v, z: ASHLAR_T[0],
        bias=0.35,
        corner_ink=False,
    )

    # Projecting stepped stone buttresses along front-right nave wall (4 buttresses framing the 3 lancet bays!)
    for bv in (-23.8, -9.2, 5.0, 19.2):
        cv.box(
            U, U + 3.8, bv - 1.7, bv + 1.7, 0.0, 15.2,
            ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
            lambda tu, tv, u, v, z: ASHLAR_T[0],
            bias=0.26,
            corner_ink=True,
        )
        cv.box(
            U, U + 2.4, bv - 1.5, bv + 1.5, 15.2, 27.2,
            ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
            lambda tu, tv, u, v, z: ASHLAR_T[0],
            bias=0.28,
            corner_ink=True,
        )

    # Matching stepped stone corner buttresses flanking the front-left chapel facade
    for bu in (-20.0, 20.0):
        cv.box(
            bu - 1.7, bu + 1.7, V1, V1 + 3.5, 0.0, 15.5,
            ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
            lambda tu, tv, u, v, z: ASHLAR_T[0],
            bias=0.26,
            corner_ink=True,
        )
        cv.box(
            bu - 1.5, bu + 1.5, V1, V1 + 2.2, 15.5, 28.0,
            ashlar_shader(ASHLAR_L), ashlar_shader(ASHLAR_R),
            lambda tu, tv, u, v, z: ASHLAR_T[0],
            bias=0.28,
            corner_ink=True,
        )

    # Steep slate-teal shingle roof (uses SLATE_L/SLATE_R = TEAL_L/TEAL_R so ?look=new recolors it!)
    cv.gable_roof_along_v(
        -U, U, V0, V1 - 1.8, Z_WALL - 1.5, Z_PEAK,
        shingle_roof(SLATE_L, SLATE_LINE), shingle_roof(SLATE_R, SLATE_LINE),
        ridge_col=SLATE_L[0], overhang=3.0, plump=False, trim_col=SLATE_LINE, bias=0.42,
    )

    # Front stone gable wall rising proud above the roof edge (parapet gable with stone coping!)
    cv.gable_wall_u(
        -U - 0.8, U + 0.8, V1, Z_WALL - 0.5, Z_WALL + 0.8, Z_PEAK + 3.4,
        chapel_wall(ASHLAR_L, STONE_L, shaded=False, gable_lancet=(0.41, 0.59, 33.5, 48.5)),
        bias=0.58,
    )
    for step in range(44):
        t = step / 43.0
        u_r = (U + 0.8) * (1.0 - t)
        z_r = (Z_WALL + 0.8) + (Z_PEAK + 3.4 - (Z_WALL + 0.8)) * t
        cv.line_iso((u_r, V1 - 2.6, z_r), (u_r, V1 + 0.2, z_r), ASHLAR_T[0], thick=2, bias=0.62)
        cv.line_iso((u_r, V1 - 2.6, z_r - 1.8), (u_r, V1, z_r - 1.8), ASHLAR_R[1], thick=1, bias=0.60)
        u_l = -(U + 0.8) * (1.0 - t)
        cv.line_iso((u_l, V1 - 2.2, z_r), (u_l, V1 + 0.2, z_r), ASHLAR_T[0], thick=2, bias=0.62)

    # Tall stone bell-gable (bell-cote) rising cleanly from the gable peak with OPEN arched belfry alcove!
    bc_u0, bc_u1 = -8.2, 8.2
    bc_v0, bc_v1 = V1 - 2.8, V1
    bc_z0, bc_z1 = 57.5, 88.5
    bc_peak = 94.8

    def in_belfry_opening(u, z):
        if abs(u) > 4.2 or z < 65.0 or z > 84.0:
            return False
        if z <= 77.5:
            return True
        dx = u / 4.2
        dz = (z - 77.5) / 6.5
        return (dx * dx + dz * dz) <= 1.0

    steps_u = 46
    steps_z = 88
    for iz in range(steps_z + 1):
        z = bc_z0 + (bc_peak - bc_z0) * (iz / steps_z)
        for iu in range(steps_u + 1):
            tu = iu / steps_u
            u = bc_u0 + (bc_u1 - bc_u0) * tu
            top_z = bc_z1 + (bc_peak - bc_z1) * max(0.0, 1.0 - abs(u) / bc_u1)
            if z > top_z:
                continue
            if in_belfry_opening(u, z):
                if u < -2.3:
                    cv.put_iso(u + 1.5, bc_v0 + 0.5, z, ASHLAR_R[2], bias=0.66)
                continue
            row = int(z // 3.5)
            col = int((u + 20 + (row & 1) * 2.5) // 5.0)
            if z > top_z - 1.5:
                c = ASHLAR_T[0]
            elif abs(z - 64.6) < 0.9 and abs(u) < 5.0:
                c = ASHLAR_T[0]
            elif int(z) % 3 == 0 or int(u + 20 + (row & 1) * 2.5) % 5 == 0:
                c = ASHLAR_L[3]
            else:
                c = ASHLAR_L[0] if (col + row) % 3 == 0 else ASHLAR_L[1]
            cv.put_iso(u, bc_v1, z, c, bias=0.72)

    # Shaded right side & pitched coping of bell-gable
    cv.quad_v(bc_u1, bc_v0, bc_v1, bc_z0, bc_z1, ashlar_shader(ASHLAR_R), bias=0.70)
    for step in range(22):
        t = step / 21.0
        u_r = bc_u1 * (1.0 - t)
        z_r = bc_z1 + (bc_peak - bc_z1) * t
        cv.line_iso((u_r, bc_v0, z_r), (u_r, bc_v1, z_r), ASHLAR_T[0], thick=2, bias=0.75)
        u_l = -bc_u1 * (1.0 - t)
        cv.line_iso((u_l, bc_v0, z_r), (u_l, bc_v1, z_r), ASHLAR_T[0], thick=2, bias=0.75)

    # Dark oak yoke beam & gleaming bronze bell hanging cleanly inside the arched belfry alcove!
    bell_v = (bc_v0 + bc_v1) * 0.5
    cv.line_iso((-4.0, bell_v, 78.2), (4.0, bell_v, 78.2), WOOD_R[2], thick=2, bias=0.69)
    for iz in range(24):
        tz = iz / 23.0
        z = 68.5 + 9.2 * tz
        r = 3.1 * (1.0 - 0.52 * (tz ** 0.72)) + (0.45 if tz < 0.18 else 0.0)
        for ia in range(22):
            ang = (ia / 22.0) * math.tau
            u = math.cos(ang) * r
            v = bell_v + math.sin(ang) * r * 0.65
            lit = -(math.cos(ang) - math.sin(ang)) / 1.414
            if tz < 0.14:
                c = BRONZE[2] if lit < 0.2 else BRONZE[1]
            elif lit > 0.35:
                c = BRONZE[0]
            elif lit > -0.1:
                c = BRONZE[1]
            elif lit > -0.45:
                c = BRONZE[2]
            else:
                c = BRONZE[3]
            cv.put_iso(u, v, z, c, bias=0.70)
    cv.put_iso(0.0, bell_v, 67.2, INK, bias=0.71)
    cv.put_iso(0.0, bell_v, 68.0, BRONZE[3], bias=0.71)

    # Carved stone cross finial atop the bell-gable peak (completely unclipped!)
    cv.line_iso((0.0, bc_v1 - 0.8, 94.5), (0.0, bc_v1 - 0.8, 102.5), ASHLAR_T[0], thick=2, bias=0.82)
    cv.line_iso((-2.8, bc_v1 - 0.8, 99.5), (2.8, bc_v1 - 0.8, 99.5), ASHLAR_L[0], thick=2, bias=0.83)

    # Small stone finial at rear roof peak
    cv.line_iso((0.0, V0 - 1.5, Z_PEAK), (0.0, V0 - 1.5, Z_PEAK + 5.5), ASHLAR_T[0], thick=2, bias=0.55)

    cv.add_outline()
    return cv.to_image()


def make_review_sheet(generated_keys):
    """Build a 2x-zoomed labeled review sheet comparing the 5 new buildings with Eden reference buildings."""
    Z = 2
    ref_keys = ["lakehouse", "hut", "cottage", "workshop", "kiln", "hall", "well"]

    W, H = 1480, 760
    sheet = Image.new("RGBA", (W, H), (104, 134, 82, 255))
    dr = ImageDraw.Draw(sheet)

    def draw_row(title, keys, y):
        dr.rectangle([(0, y), (W, y + 24)], fill=(43, 58, 45, 255))
        dr.text((12, y + 6), title, fill=(255, 247, 220, 255))
        y += 32
        imgs = [(k, Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA")) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 20
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            dr.text((x, y + max_h + 4), f"{k} ({im.width}x{im.height})", fill=(255, 250, 235, 255))
            x += max(big.width + 24, 120)
        return y + max_h + 30

    y = 10
    y = draw_row("New Cohesive Eden Buildings (2x Nearest-Neighbor Zoom)", generated_keys, y)
    y = draw_row("Reference Eden Buildings for Visual Cohesion Check (2x Zoom)", ref_keys, y)

    sheet = sheet.crop((0, 0, W, min(H, y + 12)))
    dst = os.path.join(OUT, "extra_buildings_review.png")
    sheet.save(dst)
    print(f"Saved review sheet: {dst} ({sheet.width}x{sheet.height})")


def main():
    generators = {
        "lakehouse_b": make_lakehouse_b,
        "smithy": make_smithy,
        "masonsyard": make_masonsyard,
        "limekiln": make_limekiln,
        "church": make_church,
    }
    print("Generating 5 extra Eden buildings into", SPRITES)
    for key, fn in generators.items():
        im = fn()
        out_path = os.path.join(SPRITES, key + ".png")
        im.save(out_path)
        print(f"  {key + '.png':18s} -> {im.width}x{im.height}  ({out_path})")
    make_review_sheet(list(generators.keys()))


if __name__ == "__main__":
    main()
