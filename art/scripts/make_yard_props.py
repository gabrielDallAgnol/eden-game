#!/usr/bin/env python3
"""Generate 1:1 native isometric pixel-art replacements for all 31 village-life yard props + cart.png.

Reuses IsoCanvas and Eden's master palette + material-aware selective outlines directly from
make_buildings.py and make_knacks.py so every yard prop and the ox/hand cart blend seamlessly with
Eden's cottages, huts, lakehouse, well, and Phase 4/5 props.

Zero external API calls; Python stdlib + Pillow only.
Does NOT touch manifest.json, src/sprites.js, or src/view.js.
"""
import math
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_buildings import (
    ROOT, SPRITES, OUT, rgb, hhash,
    INK, SEAM_L, SEAM_R, SHAD,
    WOOD_L, WOOD_R, WOOD_T, POST_L, POST_R, POST_T, RAW_LOG,
    DAUB_L, DAUB_R, THATCH_L, THATCH_R, OLDTHATCH_L, OLDTHATCH_R, REED_L, REED_R,
    TEAL_L, TEAL_R, SHINGLE_L, SHINGLE_R, BARK_L, BARK_R,
    STONE_L, STONE_R, STONE_T, CLAY_L, CLAY_R,
    EARTH, GRASS_H, GLOW, WATER_D, HIDE_L, HIDE_R, DOOR_DARK,
    IsoCanvas, thatch_roof, shingle_roof,
)
from make_knacks import (
    CORD_L, CORD_M, CORD_D, FLINT_L, FLINT_M, FLINT_D,
    BONE_L, BONE_M, FISH_L, FISH_D, MEAT_L, MEAT_D,
    BERRY_R, FLOWER_W, FLOWER_Y, FLOWER_P,
)

# ==============================================================================
# HARMONIZED VILLAGE-LIFE ACCENT PALETTES (matched to Eden's warm palette)
# ==============================================================================
PUMP_L = [rgb("#f09a3c"), rgb("#dc7824"), rgb("#b8541c"), rgb("#883818")]
SAGE_L = [rgb("#80a668"), rgb("#62884c"), rgb("#48683a"), rgb("#344c2c")]
LAV_L = [rgb("#ae8ec4"), rgb("#8c6ca4"), rgb("#6a4e82")]
AWN_RED_L = [rgb("#cf5844"), rgb("#b44232"), rgb("#8e2f26")]
AWN_RED_R = [rgb("#a83c2e"), rgb("#8a2c24"), rgb("#6a201c")]
AWN_CRM_L = [rgb("#efe2c6"), rgb("#d8c8a8"), rgb("#bca988")]
AWN_CRM_R = [rgb("#cfc0a2"), rgb("#b4a286"), rgb("#96846c")]
AWN_GRN_L = [rgb("#7aa060"), rgb("#5e844a"), rgb("#466638")]
AWN_GRN_R = [rgb("#5c8048"), rgb("#466438"), rgb("#344c2c")]
SOAP_L = [rgb("#eef6f8"), rgb("#b4dce6"), rgb("#7cb6c8"), rgb("#548ca2")]
WATER_HI = rgb("#9ed0dc")
IRON_L = [rgb("#a4acb4"), rgb("#747c86"), rgb("#4c525c"), rgb("#30343c")]
MUSH_R = [rgb("#d24c3a"), rgb("#aa3428"), rgb("#7c221c")]
CHAR_D = rgb("#322828")
CUSH_L = [rgb("#ce6244"), rgb("#aa4832"), rgb("#823224")]
TUNIC_B = [rgb("#6e96a8"), rgb("#527688"), rgb("#3c586a")]
TUNIC_Y = [rgb("#e4ba58"), rgb("#c4963c"), rgb("#9c702c")]
LEAF_L = [rgb("#78a646"), rgb("#5a8434"), rgb("#3e6026")]
FISH_HI = rgb("#ccdbe2")


# ==============================================================================
# REUSABLE GEOMETRY HELPERS ON TOP OF IsoCanvas
# ==============================================================================
def draw_ellipsoid(cv, uc, vc, zc, ru, rv, rz, shader, bias=0.0):
    """Smooth 3D ellipsoid in isometric coordinates with clean lighting."""
    steps_lat = max(8, int(rz * 4.5))
    for il in range(steps_lat + 1):
        phi = -math.pi * 0.5 + (il / steps_lat) * math.pi
        cp = math.cos(phi)
        sp = math.sin(phi)
        z = zc + rz * sp
        na = max(12, int(max(ru, rv) * cp * 10) + 8)
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * ru * cp
            v = vc + math.sin(ang) * rv * cp
            lit = -(math.cos(ang) - math.sin(ang)) * cp / 1.414 + sp * 0.55
            tz = 0.5 * (sp + 1.0)
            c = shader(lit, tz, ang, u, v, z)
            if c is not None:
                cv.put_iso(u, v, z, c, bias)


def draw_barrel(cv, uc, vc, rad, z0, z1, bias=0.2, tilted=False):
    """Coopered oak barrel (upright or lying on its side) with dark iron hoops."""
    if not tilted:
        steps_z = max(8, int((z1 - z0) * 2.5))
        steps_a = max(24, int(rad * 12))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + (z1 - z0) * tz
            bulge = 1.0 + 0.16 * math.sin(tz * math.pi)
            r = rad * bulge
            is_hoop = (0.16 < tz < 0.27) or (0.73 < tz < 0.84)
            for ia in range(steps_a):
                ang = (ia / steps_a) * math.tau
                u = uc + math.cos(ang) * r
                v = vc + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                if is_hoop:
                    c = IRON_L[1] if lit > 0.15 else (IRON_L[2] if lit > -0.35 else IRON_L[3])
                else:
                    stave = int((ang / math.tau) * 10) % 2
                    if lit > 0.35:
                        c = WOOD_L[0] if stave == 0 else WOOD_L[1]
                    elif lit > -0.05:
                        c = WOOD_L[1] if stave == 0 else WOOD_L[2]
                    elif lit > -0.45:
                        c = WOOD_R[0] if stave == 0 else WOOD_R[1]
                    else:
                        c = WOOD_R[2]
                cv.put_iso(u, v, z, c, bias)
        steps_r = max(4, int(rad * 2.2))
        for ir in range(steps_r + 1):
            rr = (ir / steps_r) * rad
            na = max(8, int(rr * 10))
            for ia in range(na):
                ang = (ia / na) * math.tau
                u = uc + math.cos(ang) * rr
                v = vc + math.sin(ang) * rr
                if rr > rad * 0.80:
                    c = WOOD_T[0] if math.cos(ang) < 0 else WOOD_L[2]
                else:
                    plank = int((u + v) * 0.7) % 3
                    c = WOOD_T[1] if plank == 0 else (WOOD_L[1] if plank == 1 else SEAM_L)
                cv.put_iso(u, v, z1 - (0.6 if rr <= rad * 0.80 else 0.0), c, bias + 0.08)
    else:
        length = z1 - z0
        u_start = uc - length * 0.5
        steps_l = max(8, int(length * 2.5))
        steps_a = max(22, int(rad * 11))
        zc = z0 + rad
        for il in range(steps_l + 1):
            tl = il / steps_l
            u = u_start + length * tl
            bulge = 1.0 + 0.16 * math.sin(tl * math.pi)
            r = rad * bulge
            is_hoop = (0.16 < tl < 0.28) or (0.72 < tl < 0.84)
            for ia in range(steps_a):
                ang = (ia / steps_a) * math.tau
                v = vc + math.cos(ang) * r
                z = zc + math.sin(ang) * r
                lit = math.sin(ang) * 0.75 + math.cos(ang) * 0.35
                if is_hoop:
                    c = IRON_L[1] if lit > 0.15 else (IRON_L[2] if lit > -0.3 else IRON_L[3])
                else:
                    stave = int((ang / math.tau) * 9) % 2
                    if lit > 0.45:
                        c = WOOD_T[0] if stave == 0 else WOOD_L[0]
                    elif lit > 0.05:
                        c = WOOD_L[1] if stave == 0 else WOOD_L[2]
                    elif lit > -0.35:
                        c = WOOD_R[0]
                    else:
                        c = WOOD_R[2]
                cv.put_iso(u, v, z, c, bias)
        u_end = u_start + length
        steps_r = max(4, int(rad * 2.2))
        for ir in range(steps_r + 1):
            rr = (ir / steps_r) * rad
            na = max(8, int(rr * 10))
            for ia in range(na):
                ang = (ia / na) * math.tau
                v = vc + math.cos(ang) * rr
                z = zc + math.sin(ang) * rr
                if rr > rad * 0.78:
                    c = WOOD_R[1]
                else:
                    c = WOOD_L[2] if (int(z) % 3 != 0) else SEAM_R
                cv.put_iso(u_end, v, z, c, bias + 0.1)


def draw_crate(cv, u0, u1, v0, v1, z0, z1, bias=0.2, open_straw=False):
    """Slatted wooden trade crate with corner framing and diagonal brace."""
    def wall_sh(pal, seam):
        def sh(t, tz, u, v, z):
            if t < 0.15 or t > 0.85 or tz < 0.15 or tz > 0.85:
                return pal[0] if (tz > 0.85 or t < 0.15) else pal[2]
            if abs(t - tz) < 0.12:
                return pal[1]
            slat = int(tz * 6.0)
            if abs((tz * 6.0) - slat) < 0.18:
                return seam
            return pal[1] if (slat % 2 == 0) else pal[2]
        return sh

    def top_sh(tu, tv, u, v, z):
        if tu < 0.14 or tu > 0.86 or tv < 0.14 or tv > 0.86:
            return WOOD_T[0] if (tu < 0.5) else WOOD_T[1]
        if open_straw:
            s = int(tu * 7 + tv * 5) % 4
            return THATCH_L[0] if s == 0 else (THATCH_L[1] if s < 3 else THATCH_R[2])
        slat = int(tv * 5)
        if abs((tv * 5) - slat) < 0.16:
            return SEAM_L
        return WOOD_T[0] if (slat % 2 == 0) else WOOD_T[1]

    cv.box(u0, u1, v0, v1, z0, z1,
           wall_sh(WOOD_L, SEAM_L),
           wall_sh(WOOD_R, SEAM_R),
           top_sh, bias=bias, corner_ink=True)
    if open_straw:
        uc = (u0 + u1) * 0.5
        vc = (v0 + v1) * 0.5
        for du, dv, dz, col in (
            (-1.6, -0.5, 2.0, THATCH_L[0]),
            (0.4, 0.7, 2.4, THATCH_L[1]),
            (1.8, -0.5, 1.8, THATCH_L[0]),
            (-0.5, 1.2, 1.6, THATCH_R[1]),
        ):
            cv.line_iso((uc + du * 0.5, vc + dv * 0.5, z1 - 0.4),
                        (uc + du * 1.4, vc + dv * 1.3, z1 + dz), col, thick=1, bias=bias + 0.3)


def draw_flower_tuft(cv, u, v, z0, flower_cols, bias=0.5, size=2.4):
    """Compact green leaf cluster with crisp bright flower blossoms."""
    sc = size / 2.4
    for du, dv, dz, gc in (
        (-1.2, 0.4, 1.0, LEAF_L[1]),
        (1.1, -0.5, 1.2, LEAF_L[0]),
        (0.0, 1.0, 0.9, LEAF_L[2]),
        (0.2, -0.9, 1.4, LEAF_L[0]),
        (-0.5, -0.4, 2.0, LEAF_L[0]),
        (0.5, 0.3, 1.9, LEAF_L[1]),
    ):
        cv.put_iso(u + du * sc, v + dv * sc, z0 + dz, gc, bias=bias)
    for i, fc in enumerate(flower_cols):
        ang = i * 2.1 + 0.35
        r = 1.05 * sc if i > 0 else 0.2
        cv.put_iso(u + math.cos(ang) * r, v + math.sin(ang) * r, z0 + 2.4 + (i % 2) * 0.9, fc, bias=bias + 0.08)


def draw_spoked_wheel_2d(cv, cx, cy, rad, depth, rim_col=IRON_L[2], wood_col=WOOD_L[1], hi_col=WOOD_T[0], spokes=6):
    """Crisp 2D-projected spoked timber wheel (ideal for side/3-4 cart & wheelbarrow)."""
    steps = max(24, int(rad * 10))
    for i in range(steps):
        ang = (i / steps) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        ox, oy = cx + ca * rad, cy + sa * rad
        ix, iy = cx + ca * (rad - 1.0), cy + sa * (rad - 1.0)
        c_rim = IRON_L[1] if sa < -0.2 else rim_col
        c_wood = hi_col if sa < -0.2 else wood_col
        cv.put_px(ox, oy, c_rim, depth)
        cv.put_px(ix, iy, c_wood, depth + 0.05)
    for k in range(spokes):
        ang = (k / spokes) * math.tau + 0.25
        for s in range(1, int(rad)):
            t = s / rad
            cv.put_px(cx + math.cos(ang) * (rad - 1.0) * t,
                      cy + math.sin(ang) * (rad - 1.0) * t,
                      wood_col if k % 2 == 0 else WOOD_R[0], depth - 0.02)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if abs(dx) + abs(dy) <= 1:
                cv.put_px(cx + dx, cy + dy, IRON_L[0] if (dx == 0 and dy == 0) else WOOD_R[1], depth + 0.15)


# ==============================================================================
# ALL 31 VILLAGE-LIFE YARD PROPS + CART (32 SPRITES TOTAL)
# ==============================================================================

# 1. prop_chopping_block (~26x22)
def make_prop_chopping_block():
    cv = IsoCanvas(46, 38, ox=21, oy=24)
    # Thick oak chopping stump (compact height, broad flat top)
    cv.cylinder(-3.0, 1.2, 5.2, 0, 6.4,
                lambda lit, tz, a, u, v, z: (
                    WOOD_R[2] if (int(a * 5) % 3 == 0) else
                    (WOOD_L[0] if lit > 0.3 else (WOOD_L[1] if lit > -0.15 else WOOD_R[1]))
                ),
                lambda rr, a, u, v, z: (
                    WOOD_L[2] if rr > 0.82 else
                    (RAW_LOG[3] if int(rr * 5) % 2 == 0 else WOOD_T[0])
                ), bias=0.2)
    # Embedded iron axe blade + bevel highlight in top of stump
    cv.box(-4.2, -1.6, 0.2, 1.8, 6.2, 10.2,
           lambda tu, tz, u, v, z: IRON_L[0] if tz < 0.35 else IRON_L[1],
           lambda tv, tz, u, v, z: IRON_L[2],
           lambda tu, tv, u, v, z: IRON_L[1], bias=0.45, corner_ink=False)
    # Hickory axe handle angling cleanly up-right
    cv.line_iso((-2.8, 1.0, 9.2), (3.8, -2.2, 13.6),
                lambda t, u, v, z: WOOD_T[0] if t > 0.4 else WOOD_L[1], thick=2, bias=0.5)
    # Split chestnut firewood pieces & pale wood chips scattered to the right
    cv.line_iso((3.6, 2.2, 1.4), (9.2, 0.2, 1.4),
                lambda t, u, v, z: RAW_LOG[3] if t > 0.72 else WOOD_L[1], thick=2, bias=0.42)
    cv.line_iso((5.2, 4.2, 1.2), (10.4, 2.4, 1.2),
                lambda t, u, v, z: RAW_LOG[3] if t > 0.74 else WOOD_R[0], thick=2, bias=0.44)
    for cu, cvv in ((3.2, 5.8), (6.8, 5.2), (1.8, 6.6)):
        cv.put_iso(cu, cvv, 0.8, RAW_LOG[3], bias=0.48)
        cv.put_iso(cu + 1.0, cvv, 0.8, WOOD_T[0], bias=0.48)
    cv.add_outline()
    return cv.to_image()


# 2. prop_cooking_spit (~36x28)
def make_prop_cooking_spit():
    cv = IsoCanvas(58, 46, ox=29, oy=31)
    # Cobbled fire-pit stone ring with glowing embers inside
    cv.cylinder(0, 0.5, 8.0, 0, 2.2,
                lambda lit, tz, a, u, v, z: STONE_L[1] if lit > 0.1 else STONE_R[1],
                lambda rr, a, u, v, z: (
                    (STONE_L[0] if int(a * 5) % 2 == 0 else STONE_L[1]) if rr > 0.68 else
                    (GLOW[0] if rr < 0.26 else (GLOW[1] if rr < 0.48 else (GLOW[2] if int(a * 4) % 2 == 0 else CHAR_D)))
                ), bias=0.1)
    # Crackling orange-gold ember flames
    for fu, fv, fh, fc in ((-1.5, 0.8, 4.8, GLOW[0]), (1.4, 0.6, 4.4, GLOW[1]), (0.0, -0.4, 5.2, GLOW[1]), (-2.8, 1.6, 3.6, GLOW[2])):
        cv.line_iso((fu, fv, 2.0), (fu, fv, fh), fc, thick=1, bias=0.3)
    # Two forked wooden spit poles spanning cleanly left-to-right across screen X
    for su, sv in ((-11.2, 4.0), (11.2, -3.5)):
        cv.post(su, sv, 0, 12.2, r=1.0, bias=0.35)
        cv.line_iso((su, sv, 11.4), (su, sv - 1.6, 14.2), WOOD_L[0], thick=1, bias=0.4)
        cv.line_iso((su, sv, 11.4), (su, sv + 1.6, 14.2), WOOD_R[0], thick=1, bias=0.4)
    # Horizontal wooden spit crossbar
    cv.line_iso((-12.4, 4.4, 11.6), (12.4, -3.9, 11.6), WOOD_T[0], thick=1, bias=0.5)
    # Plump roasting meat joint skewered over glowing embers
    draw_ellipsoid(cv, -1.0, 0.4, 11.2, 4.4, 2.8, 2.7,
                   lambda lit, tz, a, u, v, z: (
                       GLOW[1] if (tz < 0.24 and lit > -0.1) else
                       (MEAT_L if lit > 0.1 else MEAT_D)
                   ), bias=0.58)
    cv.put_iso(-5.6, 2.0, 11.4, BONE_L, bias=0.62)
    cv.put_iso(3.6, -1.0, 11.4, BONE_L, bias=0.62)
    # Dark iron cookpot hanging on right side of crossbar
    cv.line_iso((6.8, -2.0, 11.6), (6.8, -2.0, 8.8), IRON_L[2], thick=1, bias=0.55)
    cv.cylinder(6.8, -2.0, 2.3, 5.4, 8.8,
                lambda lit, tz, a, u, v, z: IRON_L[1] if lit > 0.15 else IRON_L[3],
                lambda rr, a, u, v, z: CLAY_L[0] if rr < 0.65 else IRON_L[0], bias=0.6)
    cv.add_outline()
    return cv.to_image()


# 3. prop_firewood_stack (~34x30)
def make_prop_firewood_stack():
    cv = IsoCanvas(56, 48, ox=28, oy=31)
    # Corner timber posts of the roofed lean-to firewood rack
    for pu, pv, zh in ((-8.2, -3.8, 14.2), (8.2, -3.8, 14.2), (-8.2, 3.8, 10.6), (8.2, 3.8, 10.6)):
        cv.post(pu, pv, 0, zh, r=1.0, bias=0.25)
    # Side horizontal slats
    for z in (3.6, 7.6):
        cv.line_iso((-8.2, -3.8, z), (-8.2, 3.8, z), WOOD_L[1], thick=1, bias=0.28)
        cv.line_iso((8.2, -3.8, z), (8.2, 3.8, z), WOOD_R[1], thick=1, bias=0.28)
    # Dark interior backing behind logs so each individual log end-grain pops cleanly!
    cv.quad_u(-7.5, 7.5, 2.8, 0.5, 10.0, lambda tu, tz, u, v, z: DOOR_DARK, bias=0.26)
    # Neatly stacked split chestnut logs with distinct individual cut ends & dark crevices
    for row in range(4):
        z = 1.4 + row * 2.3
        cols = 5 if row % 2 == 0 else 4
        x_off = 0.0 if row % 2 == 0 else 1.45
        for col in range(cols):
            u = -5.8 + col * 2.9 + x_off
            # Log shaft + bark shadow edge + bright pale cut end-grain dot
            cv.line_iso((u, -2.5, z), (u, 3.6, z),
                        lambda t, uu, vv, zz, rr=row, cc=col: (
                            (RAW_LOG[3] if (rr + cc) % 2 == 0 else WOOD_T[0]) if t > 0.78 else
                            (WOOD_L[1] if rr % 2 == 0 else WOOD_R[0])
                        ), thick=2, bias=0.33 + row * 0.04)
            # Crisp dark bottom shadow under each log end
            cv.put_iso(u, 4.0, z - 0.8, SEAM_R, bias=0.34 + row * 0.04)
    # Sloped wooden cedar-shingle lean-to roof
    cv.shed_roof(-8.2, 8.2, -4.0, 4.0, 14.8, 10.2,
                 shingle_roof(SHINGLE_L), overhang=1.8, plump=False, trim_col=INK, bias=0.65)
    cv.add_outline()
    return cv.to_image()


# 4. prop_table_bench (~36x26)
def make_prop_table_bench():
    cv = IsoCanvas(56, 44, ox=28, oy=28)
    # Back bench
    for pu in (-7.5, 6.5):
        cv.post(pu, -6.5, 0, 4.8, r=0.85, bias=0.12)
    cv.box(-9.0, 8.0, -7.8, -5.0, 4.5, 6.0,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tv < 0.5 else WOOD_T[1], bias=0.18, corner_ink=False)
    # Trestle table legs & stretcher
    for pu in (-7.2, 6.2):
        cv.post(pu, -2.6, 0, 9.0, r=0.95, bias=0.28)
        cv.post(pu, 2.6, 0, 9.0, r=0.95, bias=0.30)
        cv.line_iso((pu, -2.6, 2.8), (pu, 2.6, 2.8), WOOD_R[1], thick=1, bias=0.29)
    cv.line_iso((-7.2, 0, 2.8), (6.2, 0, 2.8), WOOD_L[2], thick=1, bias=0.29)
    # Table plank top
    cv.box(-9.8, 8.8, -3.8, 3.8, 8.6, 10.2,
           lambda tu, tz, u, v, z: WOOD_L[1] if tz > 0.4 else WOOD_L[2],
           lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: SEAM_L if (abs(tv - 0.33) < 0.05 or abs(tv - 0.67) < 0.05) else (WOOD_T[0] if tv < 0.5 else WOOD_T[1]),
           bias=0.38, corner_ink=False)
    # Bright terracotta clay bowl & wooden mug on top
    cv.cylinder(-2.2, -0.3, 2.5, 10.2, 12.6,
                lambda lit, tz, a, u, v, z: AWN_RED_L[0] if lit > 0.1 else CLAY_R[1],
                lambda rr, a, u, v, z: THATCH_L[0] if rr < 0.62 else AWN_RED_L[0], bias=0.52)
    cv.cylinder(3.4, 0.8, 1.3, 10.2, 12.6,
                lambda lit, tz, a, u, v, z: CLAY_L[0] if lit > 0 else CLAY_R[1],
                lambda rr, a, u, v, z: WOOD_R[2] if rr < 0.55 else CLAY_L[0], bias=0.54)
    # Front bench
    for pu in (-7.5, 6.5):
        cv.post(pu, 6.5, 0, 4.8, r=0.85, bias=0.55)
    cv.box(-9.0, 8.0, 5.0, 7.8, 4.5, 6.0,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tv < 0.5 else WOOD_T[1], bias=0.62, corner_ink=False)
    cv.add_outline()
    return cv.to_image()


# 5. prop_planter (~24x18)
def make_prop_planter():
    cv = IsoCanvas(42, 34, ox=21, oy=22)
    # Low timber planter box
    cv.box(-7.0, 7.0, -3.5, 3.5, 0, 5.0,
           lambda tu, tz, u, v, z: (
               POST_L if (tu < 0.14 or tu > 0.86) else
               (SEAM_L if abs(tz - 0.5) < 0.08 else (WOOD_L[0] if tz > 0.5 else WOOD_L[1]))
           ),
           lambda tv, tz, u, v, z: (
               POST_R if (tv < 0.16 or tv > 0.84) else
               (SEAM_R if abs(tz - 0.5) < 0.08 else (WOOD_R[0] if tz > 0.5 else WOOD_R[1]))
           ),
           lambda tu, tv, u, v, z: (
               WOOD_T[0] if (tu < 0.12 or tu > 0.88 or tv < 0.16 or tv > 0.84) else
               (EARTH[2] if ((int(u + v) % 2) == 0) else EARTH[3])
           ), bias=0.2, corner_ink=True)
    # Lush green herbs & bright wildflowers rising from soil
    draw_flower_tuft(cv, -3.8, -0.3, 4.9, [FLOWER_Y, FLOWER_W, FLOWER_Y], bias=0.45, size=2.6)
    draw_flower_tuft(cv, 0.2, 0.3, 5.0, [FLOWER_P, BERRY_R, FLOWER_W], bias=0.48, size=2.8)
    draw_flower_tuft(cv, 4.0, -0.2, 4.9, [FLOWER_W, FLOWER_Y, BERRY_R], bias=0.46, size=2.6)
    cv.add_outline()
    return cv.to_image()


# 6. prop_bench_flowers (~32x24)
def make_prop_bench_flowers():
    cv = IsoCanvas(52, 40, ox=26, oy=26)
    # Rustic timber garden bench (compact height ~24px)
    for pu in (-6.0, 6.0):
        cv.post(pu, -2.2, 0, 10.2, r=0.9, bias=0.22)
        cv.post(pu, 2.2, 0, 4.6, r=0.9, bias=0.26)
    # Seat plank
    cv.box(-7.2, 7.2, -2.6, 3.0, 4.2, 5.6,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tv < 0.5 else WOOD_T[1], bias=0.32, corner_ink=False)
    # Backrest slats
    for z0, z1 in ((6.6, 8.1), (8.8, 10.3)):
        cv.box(-7.0, 7.0, -2.8, -1.6, z0, z1,
               lambda tu, tz, u, v, z: WOOD_L[0] if tz > 0.5 else WOOD_L[1],
               lambda tv, tz, u, v, z: WOOD_R[1],
               lambda tu, tv, u, v, z: WOOD_T[0], bias=0.35, corner_ink=False)
    # Flanking terracotta flower pots with lush colorful blooms
    for (pu, pv, cols) in ((-10.2, 1.4, [FLOWER_P, FLOWER_Y, FLOWER_W]), (10.2, 0.4, [BERRY_R, FLOWER_W, FLOWER_Y])):
        cv.cylinder(pu, pv, 2.4, 0, 4.4,
                    lambda lit, tz, a, u, v, z: (
                        CLAY_L[0] if (tz > 0.78 and lit > 0) else
                        (CLAY_L[1] if lit > 0.1 else CLAY_R[1])
                    ),
                    lambda rr, a, u, v, z: EARTH[2] if rr < 0.72 else CLAY_L[0], bias=0.45)
        draw_flower_tuft(cv, pu, pv, 4.3, cols, bias=0.55, size=2.6)
    cv.add_outline()
    return cv.to_image()


# 7. prop_haystack (~38x34)
def make_prop_haystack():
    cv = IsoCanvas(60, 52, ox=27, oy=36)
    # Plump domed golden-thatch haystack
    steps_z = 50
    h = 20.6
    rad = 11.4
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = h * tz
        if tz < 0.18:
            r = rad * (0.86 + 0.14 * (tz / 0.18))
        else:
            t2 = (tz - 0.18) / 0.82
            r = rad * math.sqrt(max(0.0, 1.0 - (t2 ** 1.75)))
        na = max(12, int(r * 11) + 8)
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = -2.2 + math.cos(ang) * r
            v = 0.2 + math.sin(ang) * r
            lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.45
            tier = int(tz * 6.5)
            tf = (tz * 6.5) - tier
            tuft = int((ang * 6.0) + tier * 1.9) % 3
            if tz > 0.84:
                c = THATCH_L[0]
            elif tf > 0.78 and tuft != 0:
                c = THATCH_R[2] if lit < 0.15 else THATCH_L[2]
            elif lit > 0.42:
                c = THATCH_L[0] if tuft != 2 else THATCH_L[1]
            elif lit > 0.02:
                c = THATCH_L[1] if tuft != 2 else THATCH_L[2]
            elif lit > -0.38:
                c = THATCH_R[1] if tuft != 2 else THATCH_R[2]
            else:
                c = THATCH_R[3]
            cv.put_iso(u, v, z, c, bias=0.2)
    # Stray straw wisps around base
    for su, sv in ((-11.2, 5.2), (-4.5, 9.6), (3.5, 8.6), (8.2, 4.2)):
        cv.line_iso((su, sv, 0.6), (su + 2.0, sv + 1.0, 0.8), THATCH_L[0], thick=1, bias=0.25)
    # Wooden pitchfork leaning cleanly in front of the right slope of the haystack (zero occlusion!)
    cv.line_iso((12.2, 6.2, 0.5), (6.4, 2.2, 18.6), POST_L, thick=2, bias=6.0)
    # Curved 3-tine dark-iron pitchfork head projecting clearly above right slope
    cv.line_iso((4.6, 1.4, 18.2), (8.2, 3.0, 18.2), IRON_L[2], thick=1, bias=6.2)
    for du, dv in ((-1.7, -0.7), (0.0, 0.0), (1.7, 0.7)):
        cv.line_iso((6.4 + du, 2.2 + dv, 18.2), (5.2 + du, 1.5 + dv, 22.4), IRON_L[0] if du <= 0 else IRON_L[2], thick=1, bias=6.4)
    cv.add_outline()
    return cv.to_image()


# 8. prop_scarecrow (~26x36)
def make_prop_scarecrow():
    cv = IsoCanvas(48, 54, ox=24, oy=42)
    # Small earthen/grass footing mound
    cv.dome(0, 0, 4.0, 0, 2.0,
            lambda lit, tz, a, u, v, z: GRASS_H[0] if tz > 0.45 else EARTH[1], bias=0.1)
    # Main vertical wooden stake
    cv.post(0, 0, 0, 23.5, r=1.0, bias=0.2)
    # Wide horizontal wooden crossbar arms aligned with screen X (u = -t, v = +t)
    cv.line_iso((-7.8, 3.2, 18.2), (7.8, -3.2, 18.2), WOOD_L[1], thick=2, bias=0.28)
    # Weathered burlap tunic draped on torso with tied rope belt
    cv.box(-3.4, 3.4, -2.2, 2.4, 8.8, 19.6,
           lambda tu, tz, u, v, z: (
               CORD_D if (0.36 < tz < 0.46) else
               (DAUB_L[0] if (tu < 0.45 and tz > 0.45) else (DAUB_L[1] if tz > 0.15 else DAUB_R[1]))
           ),
           lambda tv, tz, u, v, z: (
               CORD_D if (0.36 < tz < 0.46) else (DAUB_R[0] if tz > 0.45 else DAUB_R[2])
           ),
           lambda tu, tv, u, v, z: DAUB_L[0], bias=0.35, corner_ink=False)
    # Burlap sleeves over outstretched arms + golden straw cuffs poking out cleanly!
    cv.line_iso((-6.2, 2.5, 18.0), (-2.6, 1.0, 18.0), DAUB_L[1], thick=3, bias=0.38)
    cv.line_iso((2.6, -1.0, 18.0), (6.2, -2.5, 18.0), DAUB_R[0], thick=3, bias=0.38)
    for sx, sy, dx, dy in ((-6.8, 2.8, -2.4, 0.9), (6.8, -2.8, 2.4, -0.9)):
        cv.line_iso((sx, sy, 18.4), (sx + dx, sy + dy, 19.8), THATCH_L[0], thick=1, bias=0.45)
        cv.line_iso((sx, sy, 17.6), (sx + dx, sy + dy, 16.4), THATCH_L[1], thick=1, bias=0.45)
        cv.line_iso((sx, sy, 18.0), (sx + dx * 1.15, sy + dy * 1.15, 18.0), THATCH_L[0], thick=1, bias=0.46)
    # Straw tufts at hem
    for du in (-2.0, 0.2, 2.0):
        cv.line_iso((du, 1.2, 9.0), (du + 0.3, 1.4, 6.8), THATCH_L[0], thick=1, bias=0.36)
    # Round burlap sack head with stitched eyes
    draw_ellipsoid(cv, 0, 0, 22.8, 2.7, 2.7, 2.9,
                   lambda lit, tz, a, u, v, z: (
                       INK if (0.35 < tz < 0.55 and (abs(a - 1.2) < 0.22 or abs(a - 1.9) < 0.22)) else
                       (DAUB_L[0] if lit > 0.15 else DAUB_R[1])
                   ), bias=0.48)
    # Wide woven straw hat with terracotta hatband
    cv.cylinder(0, 0, 6.0, 25.0, 26.2,
                lambda lit, tz, a, u, v, z: THATCH_R[1] if lit < 0 else THATCH_L[1],
                lambda rr, a, u, v, z: (
                    AWN_RED_L[0] if (0.48 < rr < 0.62) else
                    (THATCH_L[0] if rr <= 0.48 else (THATCH_L[1] if int(a * 6) % 2 == 0 else THATCH_R[1]))
                ), bias=0.58)
    cv.dome(0, 0, 3.3, 25.8, 3.2,
            lambda lit, tz, a, u, v, z: (
                AWN_RED_L[0] if tz < 0.24 else
                (THATCH_L[0] if lit > 0.2 else (THATCH_L[1] if lit > -0.2 else THATCH_R[2]))
            ), bias=0.62)
    cv.add_outline()
    return cv.to_image()


# 9. prop_pumpkins (~26x18)
def make_prop_pumpkins():
    cv = IsoCanvas(44, 34, ox=22, oy=21)
    # Curly green vines & broad leaves snaking around the cluster
    cv.line_iso((-9.2, 2.2, 0.8), (-2.0, 5.4, 0.8), LEAF_L[1], thick=1, bias=0.12)
    cv.line_iso((-2.0, 5.4, 0.8), (6.5, 4.2, 0.8), LEAF_L[0], thick=1, bias=0.12)
    cv.line_iso((2.0, -4.5, 0.8), (8.8, -1.2, 0.8), LEAF_L[1], thick=1, bias=0.12)
    for lu, lv in ((-7.8, 3.4), (0.6, 6.2), (8.0, -0.4), (6.4, 4.6), (-4.0, -4.6)):
        cv.put_iso(lu, lv, 1.1, LEAF_L[0], bias=0.22)
        cv.put_iso(lu + 1.0, lv + 0.5, 1.1, LEAF_L[1], bias=0.22)
        cv.put_iso(lu - 0.8, lv + 0.6, 1.0, LEAF_L[2], bias=0.22)

    def pumpkin(uc, vc, r, h, bias):
        draw_ellipsoid(cv, uc, vc, h * 0.48, r, r, h * 0.52,
                       lambda lit, tz, a, u, v, z: (
                           PUMP_L[3] if (math.sin(a * 6.0) < -0.78 and tz < 0.85) else
                           (PUMP_L[0] if lit > 0.35 else (PUMP_L[1] if lit > -0.08 else (PUMP_L[2] if lit > -0.45 else PUMP_L[3])))
                       ), bias=bias)
        cv.line_iso((uc, vc, h * 0.92), (uc - 0.6, vc - 0.4, h + 2.0), WOOD_L[2], thick=1, bias=bias + 0.08)

    pumpkin(-1.5, -1.8, 4.4, 7.2, bias=0.25)
    pumpkin(-5.2, 3.0, 3.4, 5.6, bias=0.38)
    pumpkin(4.8, 1.6, 3.6, 6.0, bias=0.40)
    cv.add_outline()
    return cv.to_image()


# 10. prop_wheat_sheaves (~30x26)
def make_prop_wheat_sheaves():
    cv = IsoCanvas(50, 44, ox=25, oy=28)
    # Trio of tied golden wheat stooks leaning together in a clear triangular harvest teepee!
    sheaves = [(-6.4, 2.8, 0.02), (6.4, -2.0, 0.04), (0.0, -2.8, -0.06)]
    for idx, (bu, bv, b_off) in enumerate(sheaves):
        steps_z = 32
        h = 14.5
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = h * tz
            uc = bu * (1.0 - tz * 0.72)
            vc = bv * (1.0 - tz * 0.72)
            if tz < 0.58:
                r = 3.5 - 1.6 * (tz / 0.58)
            else:
                r = 1.9 + 1.5 * ((tz - 0.58) / 0.42)
            is_tie = 0.52 < tz < 0.64
            na = max(12, int(r * 10))
            for ia in range(na):
                ang = (ia / na) * math.tau
                u = uc + math.cos(ang) * r
                v = vc + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                if is_tie:
                    c = WOOD_R[0] if lit > 0 else WOOD_R[2]
                else:
                    stalk = int((ang * 5.0) + idx) % 3
                    if tz > 0.72:
                        c = THATCH_L[0] if (lit > -0.1 and stalk != 2) else THATCH_L[1]
                    elif lit > 0.25:
                        c = THATCH_L[0] if stalk == 0 else THATCH_L[1]
                    elif lit > -0.2:
                        c = THATCH_L[1] if stalk != 2 else THATCH_L[2]
                    else:
                        c = THATCH_R[2] if stalk != 2 else THATCH_R[3]
                cv.put_iso(u, v, z, c, bias=0.2 + b_off)
        tu, tv = bu * 0.25, bv * 0.25
        for ang_i in range(5):
            ang = ang_i * 1.25 + idx
            cv.line_iso((tu, tv, h - 0.8), (tu + math.cos(ang) * 2.2, tv + math.sin(ang) * 2.2, h + 1.6),
                        THATCH_L[0] if ang_i % 2 == 0 else THATCH_L[1], thick=1, bias=0.45)
    cv.add_outline()
    return cv.to_image()


# 11. prop_trough (~30x18)
def make_prop_trough():
    cv = IsoCanvas(48, 32, ox=24, oy=19)
    # Two stout timber cradle blocks underneath
    for pu in (-6.2, 6.2):
        cv.box(pu - 1.3, pu + 1.3, -4.2, 4.2, 0, 1.5,
               lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
               lambda tu, tv, u, v, z: WOOD_T[1], bias=0.1, corner_ink=False)
    # Low hollowed timber trough filled with shimmering blue-teal water
    cv.box(-9.4, 9.4, -3.8, 3.8, 1.0, 5.2,
           lambda tu, tz, u, v, z: (
               SEAM_L if abs(tz - 0.5) < 0.09 else (WOOD_L[0] if tz > 0.78 else (WOOD_L[1] if tz > 0.3 else WOOD_L[2]))
           ),
           lambda tv, tz, u, v, z: (
               SEAM_R if abs(tz - 0.5) < 0.09 else (WOOD_R[0] if tz > 0.5 else WOOD_R[1])
           ),
           lambda tu, tv, u, v, z: (
               WOOD_T[0] if (tu < 0.11 or tu > 0.89 or tv < 0.18 or tv > 0.82) else
               (WATER_HI if ((0.22 < tu < 0.46 and abs(tv - 0.42) < 0.09) or (0.58 < tu < 0.78 and abs(tv - 0.62) < 0.09)) else
                (WATER_D[0] if (tu + tv) < 1.05 else WATER_D[1]))
           ), bias=0.25, corner_ink=True)
    cv.add_outline()
    return cv.to_image()


# 12. prop_herb_drying (~30x28)
def make_prop_herb_drying():
    cv = IsoCanvas(48, 44, ox=24, oy=28)
    # Wooden A-frame end uprights (compact height ~28px)
    for su in (-8.4, 8.4):
        cv.line_iso((su, -4.2, 0), (su, 0.0, 14.8), WOOD_L[1] if su < 0 else WOOD_R[0], thick=2, bias=0.22)
        cv.line_iso((su, 4.2, 0), (su, 0.0, 14.8), WOOD_L[0] if su < 0 else WOOD_R[1], thick=2, bias=0.26)
        cv.line_iso((su, -2.8, 4.8), (su, 2.8, 4.8), WOOD_L[2], thick=1, bias=0.24)
    # Top drying crossbar & mid brace
    cv.line_iso((-9.8, 0.0, 14.0), (9.8, 0.0, 14.0), WOOD_T[0], thick=2, bias=0.35)
    cv.line_iso((-8.4, 0.0, 8.8), (8.4, 0.0, 8.8), WOOD_L[2], thick=1, bias=0.20)
    # 4 tied hanging bunches of sage-green, lavender, and golden medicinal herbs
    bunches = [
        (-5.6, SAGE_L, FLOWER_W),
        (-1.8, LAV_L, None),
        (2.0, [THATCH_L[0], THATCH_L[1], THATCH_R[2]], FLOWER_Y),
        (5.6, SAGE_L, FLOWER_P),
    ]
    for bu, pal, dot in bunches:
        cv.line_iso((bu, 0.5, 13.8), (bu, 0.8, 11.6), CORD_L, thick=1, bias=0.45)
        for iz in range(9):
            tz = iz / 8.0
            z = 11.8 - tz * 7.2
            w = 0.8 + tz * 1.4
            for du in (-w, 0.0, w):
                c = pal[0] if (du < 0 and tz < 0.7) else (pal[1] if du == 0 else pal[-1])
                if dot is not None and tz > 0.62 and abs(du) > 0.3 and iz % 2 == 0:
                    c = dot
                cv.put_iso(bu + du, 1.0, z, c, bias=0.48)
    cv.add_outline()
    return cv.to_image()


# 13. prop_music_corner (~32x24)
def make_prop_music_corner():
    cv = IsoCanvas(52, 42, ox=26, oy=28)
    # Cozy hewn sitting log (back-left to center-back)
    cv.line_iso((-10.5, -1.8, 2.5), (1.8, -5.8, 2.5),
                lambda t, u, v, z: RAW_LOG[3] if t > 0.88 else (WOOD_L[0] if t < 0.45 else WOOD_L[1]),
                thick=4, bias=0.2)
    # Pale bone flute resting atop the sitting log with tiny finger holes
    cv.line_iso((-7.2, -2.8, 5.2), (-0.8, -4.8, 5.2),
                lambda t, u, v, z: INK if (0.28 < t < 0.78 and int(t * 14) % 3 == 0) else BONE_L,
                thick=1, bias=0.42)
    # Round wooden frame drum with taut parchment skin + drumstick in front-left
    cv.cylinder(-3.5, 4.8, 4.0, 0, 5.2,
                lambda lit, tz, a, u, v, z: (
                    CORD_L if (0.42 < tz < 0.56) else (WOOD_L[1] if lit > 0 else WOOD_R[1])
                ),
                lambda rr, a, u, v, z: (
                    WOOD_T[0] if rr > 0.78 else (DAUB_L[0] if rr < 0.48 else DAUB_L[1])
                ), bias=0.48)
    cv.line_iso((-5.8, 4.8, 5.8), (-0.4, 5.6, 6.2),
                lambda t, u, v, z: BONE_L if t > 0.80 else WOOD_L[2], thick=1, bias=0.56)
    # Graceful carved wooden folk harp/lyre standing upright on the right
    cv.line_iso((5.6, -2.4, 0.4), (5.6, -2.4, 14.2), WOOD_L[0], thick=2, bias=0.38)
    cv.line_iso((5.6, -2.4, 14.2), (11.2, -4.8, 12.2), WOOD_T[0], thick=2, bias=0.42)
    cv.line_iso((5.6, -2.4, 1.4), (10.6, -4.4, 3.8), WOOD_L[1], thick=2, bias=0.40)
    cv.line_iso((10.6, -4.4, 3.8), (11.2, -4.8, 12.2), WOOD_R[0], thick=2, bias=0.42)
    # Crisp vertical pale harp strings
    for s in (0.25, 0.50, 0.75):
        su = 5.6 + 5.2 * s
        sv = -2.4 - 2.2 * s
        cv.line_iso((su, sv, 2.2 + s * 1.4), (su, sv, 13.6 - s * 1.4), BONE_L, thick=1, bias=0.36)
    cv.add_outline()
    return cv.to_image()


# 14. prop_crates (~32x26)
def make_prop_crates():
    cv = IsoCanvas(52, 44, ox=26, oy=28)
    # Two sturdy base crates placed slightly wider in screen-X
    draw_crate(cv, -9.6, -2.0, -2.2, 5.0, 0, 6.8, bias=0.18, open_straw=False)
    draw_crate(cv, 1.0, 8.8, -4.2, 3.2, 0, 6.6, bias=0.22, open_straw=True)
    # Smaller top crate stacked slightly askew with golden straw peeking out
    draw_crate(cv, -4.8, 2.4, -3.5, 3.5, 6.8, 12.8, bias=0.42, open_straw=True)
    cv.add_outline()
    return cv.to_image()


# 15. prop_barrels (~30x24)
def make_prop_barrels():
    cv = IsoCanvas(48, 40, ox=24, oy=26)
    draw_barrel(cv, -4.2, -2.4, 4.3, 0, 10.2, bias=0.18, tilted=False)
    draw_barrel(cv, 4.8, -0.2, 4.1, 0, 9.0, bias=0.28, tilted=False)
    draw_barrel(cv, -1.8, 6.0, 3.5, 0, 8.0, bias=0.46, tilted=True)
    cv.add_outline()
    return cv.to_image()


# 16. prop_washing_line (~42x36)
def make_prop_washing_line():
    cv = IsoCanvas(66, 54, ox=33, oy=37)
    # Twin tall wooden posts spanning wide across screen X (u - v = -19 .. +19)
    u0_p, v0_p = -14.0, 4.5
    u1_p, v1_p = 14.0, -4.5
    cv.post(u0_p, v0_p, 0, 21.5, r=1.05, bias=0.22)
    cv.post(u1_p, v1_p, 0, 21.5, r=1.05, bias=0.22)
    # Top pegs
    cv.line_iso((u0_p - 1.2, v0_p + 0.4, 20.2), (u0_p + 1.2, v0_p - 0.4, 20.2), WOOD_T[0], thick=1, bias=0.28)
    cv.line_iso((u1_p - 1.2, v1_p + 0.4, 20.2), (u1_p + 1.2, v1_p - 0.4, 20.2), WOOD_T[0], thick=1, bias=0.28)
    # Sagging clothesline cord
    steps = 40
    for i in range(steps + 1):
        t = i / steps
        u = u0_p + (u1_p - u0_p) * t
        v = v0_p + (v1_p - v0_p) * t
        sag = math.sin(t * math.pi) * 2.2
        cv.put_iso(u, v, 20.2 - sag, CORD_L, bias=0.38)
    # 4 colorful woven tunics & linen cloths fluttering cleanly side by side!
    garments = [
        (0.10, 0.30, 9.6, AWN_RED_L, True),    # terracotta-red tunic
        (0.34, 0.52, 8.4, AWN_CRM_L, False),   # cream linen cloth
        (0.56, 0.76, 9.4, TUNIC_B, True),      # slate-blue tunic
        (0.80, 0.92, 6.4, TUNIC_Y, False),     # golden-ochre kerchief
    ]
    for t0, t1, drop, pal, is_tunic in garments:
        su_steps = max(8, int((t1 - t0) * 44))
        sz_steps = max(8, int(drop * 2.2))
        for iu in range(su_steps + 1):
            tu = iu / su_steps
            lt = t0 + (t1 - t0) * tu
            u = u0_p + (u1_p - u0_p) * lt
            v_base = v0_p + (v1_p - v0_p) * lt
            z_top = 20.2 - math.sin(lt * math.pi) * 2.2
            if iu in (1, su_steps - 1):
                cv.put_iso(u, v_base, z_top + 1.0, WOOD_T[0], bias=0.55)
            for iz in range(sz_steps + 1):
                tz = iz / sz_steps
                if is_tunic and tz > 0.40 and (tu < 0.22 or tu > 0.78):
                    continue
                # Gentle breeze flutter to the right
                billow = math.sin(tz * 2.3 + tu * 2.0) * 1.3 * tz
                z = z_top - tz * drop
                fold = math.sin(tu * math.pi * 3.0 + tz * 1.2)
                c = pal[0] if (fold > 0.25 and tz < 0.85) else (pal[1] if fold > -0.35 else pal[2])
                cv.put_iso(u + billow * 0.5, v_base + 0.5 + billow * 0.4, z, c, bias=0.45)
    cv.add_outline()
    return cv.to_image()


# 17. prop_laundry_tub (~24x20)
def make_prop_laundry_tub():
    cv = IsoCanvas(44, 36, ox=22, oy=23)
    # Wide wooden staved wash tub
    rad = 7.0
    cv.cylinder(0, 0.5, rad, 0, 6.6,
                lambda lit, tz, a, u, v, z: (
                    (IRON_L[1] if lit > 0.1 else IRON_L[3]) if (0.18 < tz < 0.30 or 0.70 < tz < 0.82) else
                    (WOOD_L[0] if lit > 0.3 else (WOOD_L[1] if lit > -0.1 else WOOD_R[1]))
                ),
                lambda rr, a, u, v, z: (
                    WOOD_T[0] if rr > 0.82 else
                    (SOAP_L[0] if (rr > 0.50 and math.sin(a * 6.0) > 0.15) else
                     (SOAP_L[1] if rr < 0.38 else SOAP_L[2]))
                ), bias=0.22)
    # Raised wooden stave handles on left/right
    for hu, hv in ((-6.8, 1.5), (6.8, -0.5)):
        cv.post(hu, hv, 6.2, 8.2, r=0.85, bias=0.28)
    # Corrugated wooden washboard leaning out of the soapy water
    for iz in range(15):
        tz = iz / 14.0
        z = 5.8 + tz * 6.2
        u = 0.6 + tz * 3.2
        v = -0.5 - tz * 2.2
        for du in (-2.2, -1.1, 0.0, 1.1, 2.2):
            if abs(du) > 1.8:
                c = WOOD_L[1]
            else:
                c = WOOD_T[0] if (iz % 2 == 0) else WOOD_L[2]
            cv.put_iso(u + du, v + du * 0.4, z, c, bias=0.52)
    # Crisp frothy white soap suds
    for bu, bv in ((-2.2, 1.8), (0.6, 0.8), (2.4, 1.6), (-0.8, 2.4)):
        cv.put_iso(bu, bv, 7.2, SOAP_L[0], bias=0.58)
    cv.add_outline()
    return cv.to_image()


# 18. prop_potted_plants (~24x18)
def make_prop_potted_plants():
    cv = IsoCanvas(44, 34, ox=22, oy=22)
    pots = [
        (0.0, -2.6, 2.8, 5.2, [BERRY_R, FLOWER_Y, BERRY_R], 0.22),
        (-6.0, 2.2, 2.5, 4.4, [FLOWER_Y, FLOWER_W, FLOWER_Y], 0.36),
        (5.8, 0.4, 2.5, 4.6, [FLOWER_P, BERRY_R, FLOWER_Y], 0.38),
    ]
    for pu, pv, pr, ph, cols, bias in pots:
        cv.cylinder(pu, pv, pr, 0, ph,
                    lambda lit, tz, a, u, v, z: (
                        CLAY_L[0] if (tz > 0.78 and lit > -0.1) else
                        (CLAY_L[1] if lit > 0.15 else (CLAY_R[0] if lit > -0.3 else CLAY_R[2]))
                    ),
                    lambda rr, a, u, v, z: EARTH[2] if rr < 0.72 else CLAY_L[0], bias=bias)
        draw_flower_tuft(cv, pu, pv, ph - 0.2, cols, bias=bias + 0.1, size=2.6)
    cv.add_outline()
    return cv.to_image()


# 19. prop_toy_horse (~20x16)
def make_prop_toy_horse():
    cv = IsoCanvas(38, 32, ox=19, oy=22)
    # Two curved wooden rocker runners
    for rv in (-2.0, 2.0):
        for i in range(18):
            t = i / 17.0
            u = -6.5 + 13.0 * t
            z = 0.4 + ((t - 0.5) * 2.0) ** 2 * 2.4
            cv.put_iso(u, rv, z, WOOD_L[1] if rv > 0 else WOOD_R[0], bias=0.15 + (0.05 if rv > 0 else 0.0))
            cv.put_iso(u, rv, z + 0.8, WOOD_T[0] if rv > 0 else WOOD_L[1], bias=0.15 + (0.05 if rv > 0 else 0.0))
    # Four little legs pegged to rockers
    for lu, lv in ((-3.5, -1.8), (-3.5, 1.8), (3.2, -1.8), (3.2, 1.8)):
        cv.line_iso((lu, lv, 1.5), (lu * 0.85, lv * 0.7, 6.2), WOOD_L[1] if lv > 0 else WOOD_R[1], thick=2, bias=0.28)
    # Carved wooden horse body with warm red painted saddle blanket
    cv.box(-4.0, 3.6, -1.5, 1.5, 5.2, 8.6,
           lambda tu, tz, u, v, z: AWN_RED_L[0] if (0.30 < tu < 0.70 and tz > 0.35) else (WOOD_L[0] if tz > 0.5 else WOOD_L[1]),
           lambda tv, tz, u, v, z: WOOD_R[0],
           lambda tu, tv, u, v, z: AWN_RED_L[0] if (0.30 < tu < 0.70) else WOOD_T[0],
           bias=0.38, corner_ink=False)
    # Arched wooden neck & clearer carved horse head/snout
    cv.line_iso((2.8, 0.0, 7.6), (5.2, 0.0, 12.2), WOOD_L[0], thick=3, bias=0.45)
    cv.line_iso((5.0, 0.0, 12.2), (8.2, -0.4, 10.6), WOOD_T[0], thick=2, bias=0.48)
    cv.put_iso(5.4, 0.8, 12.0, INK, bias=0.55)
    cv.put_iso(4.4, 0.0, 13.5, WOOD_L[0], bias=0.50)
    # Rope mane & tail
    cv.line_iso((2.0, 0.0, 9.2), (4.2, 0.0, 12.6), CORD_L, thick=1, bias=0.52)
    cv.line_iso((-4.2, 0.0, 7.6), (-6.4, 0.0, 5.2), CORD_L, thick=2, bias=0.42)
    cv.add_outline()
    return cv.to_image()


# 20. prop_fish_rack (~36x30)
def make_prop_fish_rack():
    cv = IsoCanvas(58, 48, ox=29, oy=31)
    # Timber A-frame drying posts spanning wide in screen X
    u0, v0 = -11.4, 1.6
    u1, v1 = 11.4, -1.6
    for su, sv, left in ((u0, v0, True), (u1, v1, False)):
        cv.line_iso((su, sv - 3.6, 0), (su, sv, 15.6), WOOD_L[1] if left else WOOD_R[0], thick=2, bias=0.20)
        cv.line_iso((su, sv + 3.6, 0), (su, sv, 15.6), WOOD_L[0] if left else WOOD_R[1], thick=2, bias=0.25)
    # Two horizontal drying rails
    cv.line_iso((u0 - 1.2, v0 + 0.2, 14.8), (u1 + 1.2, v1 - 0.2, 14.8), WOOD_T[0], thick=2, bias=0.35)
    cv.line_iso((u0, v0, 7.8), (u1, v1, 7.8), WOOD_L[2], thick=1, bias=0.22)
    # 5 silver-blue gutted fish hanging cleanly across the rail
    for idx in range(5):
        t = 0.14 + idx * 0.18
        fu = u0 + (u1 - u0) * t
        fv = v0 + (v1 - v0) * t
        cv.line_iso((fu, fv + 0.4, 14.8), (fu, fv + 0.7, 13.0), CORD_L, thick=1, bias=0.44)
        drop = 6.6 if idx % 2 == 0 else 6.0
        for iz in range(11):
            tz = iz / 10.0
            z = 13.0 - tz * drop
            w = math.sin(tz * math.pi) * 1.4 if tz < 0.78 else (tz - 0.72) * 3.4
            for du in (-w, 0.0, w):
                c = FISH_HI if (du < 0 and tz < 0.75) else (FISH_L if du == 0 else FISH_D)
                if tz > 0.78:
                    c = FISH_D
                cv.put_iso(fu + du, fv + 0.9, z, c, bias=0.48)
    # Woven wicker fish basket underneath
    cv.cylinder(-1.2, 4.2, 4.2, 0, 4.6,
                lambda lit, tz, a, u, v, z: (
                    THATCH_R[2] if int(tz * 5) % 2 == 0 else (THATCH_L[0] if lit > 0.1 else THATCH_R[1])
                ),
                lambda rr, a, u, v, z: (
                    (FISH_HI if int(a * 3) % 2 == 0 else FISH_L) if rr < 0.68 else THATCH_L[2]
                ), bias=0.55)
    cv.add_outline()
    return cv.to_image()


# 21. prop_coop (~38x34)
def make_prop_coop():
    cv = IsoCanvas(58, 50, ox=29, oy=33)
    # Short corner timber legs raising the coop slightly
    for pu, pv in ((-7.0, -5.0), (7.0, -5.0), (-7.0, 5.0), (7.0, 5.0)):
        cv.post(pu, pv, 0, 3.2, r=1.0, bias=0.15)
    # Rustic planked timber coop walls with slatted hatch on front-left face
    def front_wall(tu, tz, u, v, z):
        if tu < 0.12 or tu > 0.88:
            return POST_L
        if 0.28 < tu < 0.68 and 0.12 < tz < 0.74:
            if abs(tu - 0.28) < 0.05 or abs(tu - 0.68) < 0.05 or abs(tz - 0.74) < 0.06:
                return WOOD_L[2]
            return WOOD_L[1] if (int(tu * 14) % 3 == 0 and tz > 0.45) else DOOR_DARK
        return SEAM_L if (int(z) % 3 == 0) else (WOOD_L[0] if tz > 0.5 else WOOD_L[1])

    def side_wall(tv, tz, u, v, z):
        if tv < 0.14 or tv > 0.86:
            return POST_R
        if 0.30 < tv < 0.70 and 0.38 < tz < 0.72:
            return WOOD_R[0] if (int(tv * 10) % 2 == 0) else DOOR_DARK
        return SEAM_R if (int(z) % 3 == 0) else WOOD_R[1]

    cv.box(-7.5, 7.5, -5.4, 5.4, 2.4, 10.6, front_wall, side_wall, None, bias=0.25, corner_ink=True)
    cv.gable_wall_v(7.5, -5.4, 5.4, 10.2, 10.6, 17.5,
                    lambda tv, tz, u, v, z: SEAM_R if int(v) % 3 == 0 else WOOD_R[0], bias=0.28)
    # Plump golden-thatch gable roof
    cv.gable_roof_along_u(-7.5, 7.5, -5.4, 5.4, 9.8, 18.2,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=2.1, plump=True, bias=0.45)
    # Slatted wooden chicken ramp descending from front hatch
    for ir in range(14):
        tr = ir / 13.0
        v = 5.4 + tr * 6.2
        z = 3.6 * (1.0 - tr)
        is_rung = (ir % 4 == 1)
        for du in (-1.9, -0.9, 0.0, 0.9, 1.9):
            cv.put_iso(-0.4 + du, v, z, WOOD_L[2] if is_rung else WOOD_T[0], bias=0.58)
    # Nesting golden straw tufts & tiny feed dish beside ramp
    for su, sv in ((-4.8, 7.8), (4.0, 7.2), (-3.2, 9.2), (2.2, 8.8)):
        cv.line_iso((su, sv, 0.8), (su + 1.8, sv + 0.8, 1.2), THATCH_L[0], thick=1, bias=0.6)
    cv.cylinder(6.2, 7.6, 2.0, 0, 1.8,
                lambda lit, tz, a, u, v, z: CLAY_L[1] if lit > 0 else CLAY_R[1],
                lambda rr, a, u, v, z: THATCH_L[0] if rr < 0.65 else CLAY_L[0], bias=0.62)
    cv.add_outline()
    return cv.to_image()


# 22. prop_woodworking_bench (~36x26)
def make_prop_woodworking_bench():
    cv = IsoCanvas(56, 44, ox=28, oy=27)
    # Four stout timber legs + lower shelf stretcher
    for pu, pv in ((-9.6, -3.2), (9.6, -3.2), (-9.6, 3.2), (9.6, 3.2)):
        cv.post(pu, pv, 0, 8.2, r=1.05, bias=0.20)
    cv.box(-9.6, 9.6, -2.8, 2.8, 2.2, 3.0,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WOOD_T[1], bias=0.22, corner_ink=False)
    # Heavy butcher-block workbench top
    cv.box(-11.2, 11.2, -4.0, 4.0, 7.6, 9.8,
           lambda tu, tz, u, v, z: WOOD_L[1] if tz > 0.35 else WOOD_L[2],
           lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: SEAM_L if abs(tv - 0.5) < 0.05 else (WOOD_T[0] if tv < 0.5 else WOOD_T[1]),
           bias=0.35, corner_ink=True)
    # Wooden bench vise clamped on front-left apron + screw handle
    cv.box(-8.6, -4.4, 4.0, 5.8, 5.2, 9.2,
           lambda tu, tz, u, v, z: WOOD_L[0] if tz > 0.5 else WOOD_L[1],
           lambda tv, tz, u, v, z: WOOD_R[0],
           lambda tu, tv, u, v, z: WOOD_T[0], bias=0.48, corner_ink=False)
    cv.line_iso((-6.5, 5.8, 7.0), (-6.5, 8.0, 7.0), RAW_LOG[3], thick=2, bias=0.52)
    cv.line_iso((-8.2, 7.6, 7.0), (-4.8, 7.6, 7.0), WOOD_L[0], thick=1, bias=0.55)
    # Pale freshly planed plank being worked on top
    cv.box(-6.8, 1.8, -2.2, 0.6, 9.8, 10.9,
           lambda tu, tz, u, v, z: RAW_LOG[3], lambda tv, tz, u, v, z: WOOD_T[1],
           lambda tu, tv, u, v, z: RAW_LOG[3] if tu < 0.65 else WOOD_T[0], bias=0.50, corner_ink=False)
    # Dark oak joiner's mallet on right (clear contrast against pale tabletop!)
    cv.line_iso((3.6, 1.8, 10.4), (7.8, -1.2, 10.4), WOOD_L[0], thick=1, bias=0.54)
    cv.box(6.2, 9.2, -2.6, -0.2, 9.9, 12.4,
           lambda tu, tz, u, v, z: POST_R, lambda tv, tz, u, v, z: INK,
           lambda tu, tv, u, v, z: POST_L, bias=0.56, corner_ink=False)
    # Bright iron-bladed chisel
    cv.line_iso((1.6, 2.2, 10.4), (6.2, 2.8, 10.4),
                lambda t, u, v, z: IRON_L[0] if t < 0.55 else AWN_RED_L[0], thick=2, bias=0.55)
    # Curled wood shavings on bench and floor
    for su, sv, sz in ((-1.2, 2.2, 10.4), (0.8, 2.6, 10.4), (-2.6, 6.2, 0.8), (2.0, 5.8, 0.8), (5.0, 5.0, 0.8)):
        cv.put_iso(su, sv, sz, RAW_LOG[3], bias=0.60)
        cv.put_iso(su + 1.0, sv + 0.5, sz, THATCH_L[0], bias=0.60)
    cv.add_outline()
    return cv.to_image()


# 23. prop_loom (~32x30)
def make_prop_loom():
    cv = IsoCanvas(52, 46, ox=26, oy=31)
    # Upright warp-weighted loom frame oriented wider across screen X
    u0, v0 = -8.6, 2.2
    u1, v1 = 8.6, -2.2
    for su, sv, left in ((u0, v0, True), (u1, v1, False)):
        cv.line_iso((su, sv + 1.2, 0), (su, sv - 1.6, 18.2), WOOD_L[0] if left else WOOD_R[0], thick=2, bias=0.28)
        cv.line_iso((su, sv - 5.2, 0), (su, sv - 1.0, 14.8), WOOD_L[2] if left else WOOD_R[2], thick=1, bias=0.18)
    # Top cloth beam & mid heddle bar
    cv.line_iso((u0 - 1.4, v0 - 1.4, 17.4), (u1 + 1.4, v1 - 1.4, 17.4), WOOD_T[0], thick=2, bias=0.38)
    cv.line_iso((u0 - 0.6, v0 + 0.3, 9.2), (u1 + 0.6, v1 + 0.3, 9.2), WOOD_L[1], thick=1, bias=0.48)
    # Lower pale linen warp threads + rounded grey stone loom weights
    for iu in range(9):
        t = 0.10 + (iu / 8.0) * 0.80
        u = u0 + (u1 - u0) * t
        v = v0 + (v1 - v0) * t
        cv.line_iso((u, v + 0.8, 3.8), (u, v - 1.2, 16.8), BONE_L if iu % 2 == 0 else CORD_L, thick=1, bias=0.34)
        if iu % 2 == 0:
            cv.cylinder(u, v + 1.0, 1.1, 1.8, 4.0,
                        lambda lit, tz, a, uu, vv, zz: STONE_L[1] if lit > 0 else STONE_R[2],
                        lambda rr, a, uu, vv, zz: STONE_T[0], bias=0.45)
    # Partially woven warm ochre/terracotta-red patterned tapestry cloth on upper half
    for iz in range(16):
        tz = iz / 15.0
        z = 9.8 + tz * 7.4
        stripe = int(tz * 6.0)
        for iu in range(26):
            tu = iu / 25.0
            t = 0.08 + tu * 0.84
            u = u0 + (u1 - u0) * t
            v = v0 + (v1 - v0) * t + 0.3 - tz * 1.6
            if stripe in (0, 3):
                c = AWN_RED_L[0] if (iu % 3 != 0) else AWN_RED_L[1]
            elif stripe in (1, 4):
                c = TUNIC_Y[0] if (iu % 2 == 0) else TUNIC_Y[1]
            elif stripe == 2:
                c = AWN_CRM_L[0] if ((iu + iz) % 2 == 0) else AWN_RED_L[0]
            else:
                c = AWN_RED_L[1]
            cv.put_iso(u, v, z, c, bias=0.42)
    cv.add_outline()
    return cv.to_image()


# 24. prop_beehives (~32x24)
def make_prop_beehives():
    cv = IsoCanvas(52, 40, ox=26, oy=25)
    # Low timber hive bench
    for pu, pv in ((-8.6, -2.2), (8.6, -2.2), (-8.6, 2.2), (8.6, 2.2)):
        cv.post(pu, pv, 0, 4.4, r=0.9, bias=0.18)
    cv.box(-10.0, 10.0, -3.4, 3.4, 3.8, 5.2,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tv < 0.5 else WOOD_T[1], bias=0.25, corner_ink=False)
    # Pair of coiled golden-straw skep beehives resting side by side on the bench
    for idx, hu in enumerate((-4.8, 4.8)):
        steps_z = 24
        h = 9.0 if idx == 0 else 8.4
        rad = 4.1
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = 5.2 + h * tz
            r = rad * math.sqrt(max(0.0, 1.0 - (tz ** 1.9)))
            coil = int(tz * 5.5)
            cf = (tz * 5.5) - coil
            na = max(12, int(r * 11) + 6)
            for ia in range(na):
                ang = (ia / na) * math.tau
                u = hu + math.cos(ang) * r
                v = 0.0 + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.35
                # Crisp dark arched bee entrance facing front-left/front (ang around pi/2)
                if tz < 0.34 and abs(ang - 1.50) < 0.44:
                    c = DOOR_DARK
                elif cf > 0.72:
                    c = THATCH_R[2] if lit > 0 else THATCH_R[3]
                elif lit > 0.28:
                    c = THATCH_L[0]
                elif lit > -0.12:
                    c = THATCH_L[1]
                else:
                    c = THATCH_R[1]
                cv.put_iso(u, v, z, c, bias=0.40 + idx * 0.02)
        cv.put_iso(hu, 0.0, 5.2 + h + 0.7, THATCH_L[0], bias=0.48)
    # Tiny golden honeybees hovering near entrances
    for bu, bv, bz in ((-5.4, 5.2, 7.6), (4.2, 5.0, 7.2)):
        cv.put_iso(bu, bv, bz, GLOW[0], bias=0.62)
    cv.add_outline()
    return cv.to_image()


# 25 & 26. prop_stall_red & prop_stall_green (~48x46)
def _make_market_stall(awning_l, awning_r, variant="red"):
    cv = IsoCanvas(70, 64, ox=35, oy=42)
    # Four timber corner posts (proportioned cleanly to ~48x46!)
    for pu, pv, zh in ((-11.8, -6.2, 23.2), (11.8, -6.2, 23.2), (-11.8, 6.2, 18.2), (11.8, 6.2, 18.2)):
        cv.post(pu, pv, 0, zh, r=1.15, bias=0.22)
    cv.line_iso((-11.8, -6.2, 9.2), (11.8, -6.2, 9.2), WOOD_L[2], thick=1, bias=0.18)
    # Solid wooden market counter at front
    cv.box(-11.8, 11.8, -1.2, 5.8, 0, 9.2,
           lambda tu, tz, u, v, z: (
               POST_L if (tu < 0.08 or tu > 0.92 or abs(tu - 0.5) < 0.04) else
               (SEAM_L if (int(z) % 3 == 0) else (WOOD_L[0] if tz > 0.72 else WOOD_L[1]))
           ),
           lambda tv, tz, u, v, z: (
               POST_R if (tv < 0.12 or tv > 0.88) else
               (SEAM_R if (int(z) % 3 == 0) else WOOD_R[1])
           ),
           lambda tu, tv, u, v, z: SEAM_L if abs(tv - 0.5) < 0.06 else (WOOD_T[0] if tv < 0.5 else WOOD_T[1]),
           bias=0.30, corner_ink=True)

    if variant == "red":
        # Baskets of bright red apples, golden grain, and leafy greens on counter
        for bu, content_col, hi_col in ((-7.2, BERRY_R, GLOW[1]), (-0.4, THATCH_L[0], THATCH_L[1]), (6.4, LEAF_L[0], LEAF_L[1])):
            cv.cylinder(bu, 2.2, 2.8, 9.2, 12.2,
                        lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                        lambda rr, a, u, v, z, cc=content_col, hc=hi_col: (
                            (cc if int(a * 4) % 2 == 0 else hc) if rr < 0.72 else THATCH_L[0]
                        ), bias=0.45)
        draw_crate(cv, -9.6, -3.6, 6.8, 11.2, 0, 5.0, bias=0.55, open_straw=False)
        for du, dv in ((-7.6, 8.6), (-5.4, 9.0), (-6.4, 7.8)):
            cv.put_iso(du, dv, 5.6, PUMP_L[0], bias=0.62)
        cv.cylinder(5.8, 8.8, 2.6, 0, 4.2,
                    lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                    lambda rr, a, u, v, z: BERRY_R if rr < 0.68 else THATCH_L[0], bias=0.56)
    else:
        # Clay jars/amphorae, rolled woven cloth bundles & herb baskets
        for ju, jh, jr in ((-7.4, 4.8, 2.2), (-3.0, 4.2, 1.8)):
            cv.pot(ju, 2.0, 9.1, rad=jr, h=jh, bias=0.46)
        for k, (cu, col) in enumerate(((2.4, DAUB_L[0]), (5.6, AWN_RED_L[0]), (8.4, TUNIC_Y[0]))):
            cv.line_iso((cu, 0.2, 10.5), (cu, 4.6, 10.5), col, thick=3, bias=0.46 + k * 0.02)
        cv.pot(-6.6, 8.8, 0.0, rad=2.6, h=6.0, bias=0.56)
        cv.cylinder(5.4, 8.8, 2.6, 0, 4.2,
                    lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[2],
                    lambda rr, a, u, v, z: SAGE_L[0] if rr < 0.68 else THATCH_L[0], bias=0.56)

    # Pitched striped cloth awning sloping cleanly from back (z=24.4) to front (z=17.4)
    ru0, ru1 = -13.8, 13.8
    rv0, rv1 = -8.2, 8.2
    steps_u = int((ru1 - ru0) * 2.5)
    steps_v = int((rv1 - rv0) * 2.5)
    for iu in range(steps_u + 1):
        tu = iu / steps_u
        u = ru0 + (ru1 - ru0) * tu
        stripe = int(tu * 7.0) % 2
        for iv in range(steps_v + 1):
            tv = iv / steps_v
            v = rv0 + (rv1 - rv0) * tv
            sag = math.sin(tv * math.pi) * 0.7
            z = 24.4 - tv * 7.0 - sag
            if stripe == 0:
                c = awning_l[0] if tv < 0.35 else (awning_l[1] if tv < 0.78 else awning_l[2])
            else:
                c = AWN_CRM_L[0] if tv < 0.35 else (AWN_CRM_L[1] if tv < 0.78 else AWN_CRM_L[2])
            cv.put_iso(u, v, z, c, bias=0.68)
        scallop_h = 2.4 + math.sin(tu * 7.0 * math.pi) * 1.0
        for iz in range(int(scallop_h * 2) + 1):
            dz = iz * 0.5
            c = awning_r[0] if (stripe == 0) else AWN_CRM_R[0]
            if dz > scallop_h - 0.8:
                c = awning_r[2] if (stripe == 0) else AWN_CRM_R[2]
            cv.put_iso(u, rv1, 17.4 - dz, c, bias=0.72)
    for iv in range(steps_v + 1):
        tv = iv / steps_v
        v = rv0 + (rv1 - rv0) * tv
        z_top = 24.4 - tv * 7.0
        for dz in (0.5, 1.2, 1.8):
            cv.put_iso(ru1, v, z_top - dz, awning_r[1] if dz < 1.5 else awning_r[2], bias=0.71)

    cv.add_outline()
    return cv.to_image()


def make_prop_stall_red():
    return _make_market_stall(AWN_RED_L, AWN_RED_R, variant="red")


def make_prop_stall_green():
    return _make_market_stall(AWN_GRN_L, AWN_GRN_R, variant="green")


# 27. prop_rocking_chair (~24x26)
def make_prop_rocking_chair():
    cv = IsoCanvas(44, 42, ox=22, oy=27)
    # Curved wooden rockers
    for ru in (-4.4, 4.4):
        for i in range(18):
            t = i / 17.0
            v = -5.8 + 11.6 * t
            z = 0.4 + ((t - 0.5) * 2.0) ** 2 * 2.0
            cv.put_iso(ru, v, z, WOOD_L[1] if ru < 0 else WOOD_R[1], bias=0.18)
            cv.put_iso(ru, v, z + 0.9, WOOD_T[0] if ru < 0 else WOOD_R[0], bias=0.18)
    # Front legs & tall rear backrest posts
    for pu in (-4.2, 4.2):
        cv.post(pu, 3.5, 1.0, 8.8, r=0.85, bias=0.30)
        cv.post(pu, -3.5, 1.0, 15.2, r=0.85, bias=0.24)
        cv.line_iso((pu, -3.5, 8.8), (pu, 4.0, 8.8), WOOD_T[0] if pu < 0 else WOOD_R[0], thick=2, bias=0.45)
    # Seat base
    cv.box(-4.6, 4.6, -3.6, 3.8, 4.6, 6.0,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0], bias=0.34, corner_ink=False)
    # Plump warm woven red-ochre cushion
    cv.box(-3.6, 3.6, -2.6, 2.8, 6.0, 7.6,
           lambda tu, tz, u, v, z: CUSH_L[1], lambda tv, tz, u, v, z: CUSH_L[2],
           lambda tu, tv, u, v, z: CUSH_L[0] if ((int(tu * 6) + int(tv * 6)) % 2 == 0) else CUSH_L[1],
           bias=0.42, corner_ink=False)
    # Tall spindle-slat backrest
    cv.line_iso((-4.4, -3.5, 14.8), (4.4, -3.5, 14.8), WOOD_T[0], thick=2, bias=0.38)
    cv.line_iso((-4.4, -3.5, 11.8), (4.4, -3.5, 11.8), WOOD_L[1], thick=1, bias=0.36)
    for su in (-2.0, 0.0, 2.0):
        cv.line_iso((su, -3.5, 6.2), (su, -3.5, 14.6), WOOD_L[0] if su <= 0 else WOOD_R[0], thick=1, bias=0.35)
    cv.add_outline()
    return cv.to_image()


# 28. prop_wheelbarrow (~28x20)
def make_prop_wheelbarrow():
    cv = IsoCanvas(46, 36, ox=23, oy=24)
    # Long wooden push-handles
    for hv in (-2.5, 2.5):
        cv.line_iso((-10.2, hv, 6.0), (8.0, hv * 0.5, 3.8), WOOD_L[0] if hv > 0 else WOOD_R[0], thick=2, bias=0.26)
    # Rear wooden rest legs
    for hv in (-2.3, 2.3):
        cv.line_iso((-5.2, hv, 0.4), (-5.2, hv, 5.6), WOOD_L[2] if hv > 0 else WOOD_R[2], thick=2, bias=0.22)
    # Sloped timber hopper bed
    cv.box(-5.8, 4.4, -3.3, 3.3, 4.6, 9.2,
           lambda tu, tz, u, v, z: SEAM_L if abs(tz - 0.5) < 0.08 else (WOOD_L[0] if tz > 0.5 else WOOD_L[1]),
           lambda tv, tz, u, v, z: SEAM_R if abs(tz - 0.5) < 0.08 else WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if (tu < 0.12 or tu > 0.88 or tv < 0.15 or tv > 0.85) else EARTH[2],
           bias=0.35, corner_ink=True)
    # Heaped earth + bright orange produce & green leafy tops
    draw_ellipsoid(cv, -0.6, 0.0, 9.0, 4.0, 2.4, 2.5,
                   lambda lit, tz, a, u, v, z: (
                       EARTH[0] if lit > 0.25 else (EARTH[1] if lit > -0.15 else EARTH[2])
                   ), bias=0.45)
    draw_ellipsoid(cv, -1.6, 0.6, 11.2, 1.8, 1.5, 1.4,
                   lambda lit, tz, a, u, v, z: PUMP_L[0] if lit > 0 else PUMP_L[2], bias=0.54)
    for lu, lv, lz in ((1.0, -0.4, 11.4), (2.0, -0.6, 11.8), (0.6, 0.6, 11.6)):
        cv.put_iso(lu, lv, lz, LEAF_L[0], bias=0.56)
    # Spoked wooden wheel at front-right
    wx, wy = cv.proj(8.4, 0.0, 4.0)
    draw_spoked_wheel_2d(cv, wx, wy, rad=4.1, depth=8.4 + 0.0 + 0.55, spokes=6)
    cv.add_outline()
    return cv.to_image()


# 29. prop_lantern (~20x34)
def make_prop_lantern():
    cv = IsoCanvas(40, 52, ox=20, oy=39)
    # Small mossy cobble footing
    cv.dome(-2.2, 0.0, 3.6, 0, 2.4,
            lambda lit, tz, a, u, v, z: (
                GRASS_H[0] if (tz > 0.55 and lit > 0.1) else
                (STONE_L[0] if lit > 0.2 else STONE_R[1])
            ), bias=0.12)
    # Tall timber street lantern post
    cv.post(-2.2, 0.0, 0, 25.5, r=1.1, bias=0.22)
    # Timber cap & diagonal brace
    cv.box(-3.7, -0.7, -1.5, 1.5, 25.2, 26.8,
           lambda tu, tz, u, v, z: WOOD_L[0], lambda tv, tz, u, v, z: WOOD_R[0],
           lambda tu, tv, u, v, z: WOOD_T[0], bias=0.28, corner_ink=False)
    cv.line_iso((-1.4, 0.0, 20.0), (2.8, -0.6, 24.0), WOOD_L[1], thick=1, bias=0.30)
    # Dark iron bracket extending cleanly right
    cv.line_iso((-1.2, 0.0, 24.4), (6.0, -1.4, 24.4), IRON_L[2], thick=1, bias=0.36)
    cv.line_iso((5.8, -1.4, 24.4), (5.8, -1.4, 22.8), IRON_L[1], thick=1, bias=0.38)
    # Hanging iron lantern cage with bright, unmistakable warm amber glow!
    cv.dome(5.8, -1.4, 2.7, 21.4, 2.0,
            lambda lit, tz, a, u, v, z: IRON_L[1] if lit > 0.1 else IRON_L[3], bias=0.48)
    cv.box(3.6, 8.0, -3.6, 0.8, 15.8, 21.6,
           lambda tu, tz, u, v, z: (
               IRON_L[3] if (tu < 0.10 or tu > 0.90 or tz < 0.10 or tz > 0.90) else
               (GLOW[0] if (0.24 < tu < 0.76 and 0.26 < tz < 0.76) else
                (GLOW[1] if (0.14 < tu < 0.86 and 0.16 < tz < 0.86) else GLOW[2]))
           ),
           lambda tv, tz, u, v, z: (
               IRON_L[3] if (tv < 0.10 or tv > 0.90 or tz < 0.10 or tz > 0.90) else
               (GLOW[0] if (0.28 < tv < 0.72 and 0.30 < tz < 0.72) else GLOW[1])
           ),
           None, bias=0.44, corner_ink=False)
    # Iron bottom finial
    cv.put_iso(5.8, -1.4, 15.0, IRON_L[2], bias=0.48)
    cv.add_outline()
    return cv.to_image()


# 30. prop_signpost (~24x28)
def make_prop_signpost():
    cv = IsoCanvas(46, 46, ox=23, oy=33)
    # Mossy fieldstone cobble base
    cv.dome(0, 0, 4.4, 0, 2.6,
            lambda lit, tz, a, u, v, z: (
                GRASS_H[0] if (tz > 0.55 and int(a * 4) % 2 == 0) else
                (STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.15 else STONE_R[2]))
            ), bias=0.14)
    # Tall carved oak post
    cv.post(0, 0, 0, 20.6, r=1.1, bias=0.24)
    # Upper directional plank arrow pointing cleanly LEFT (-x -> -u, +v)
    for iz in range(8):
        tz = iz / 7.0
        z = 14.6 + tz * 3.8
        for iu in range(24):
            tu = iu / 23.0
            u = -8.2 + tu * 9.8
            v = 3.2 - tu * 2.2
            if tu < 0.24 and abs(tz - 0.5) > (tu / 0.24) * 0.5:
                continue
            is_text = (0.30 < tu < 0.80 and abs(tz - 0.5) < 0.14 and (iu % 3 != 0))
            c = SEAM_L if is_text else (WOOD_T[0] if tz > 0.75 else (WOOD_L[0] if tz > 0.25 else WOOD_L[2]))
            cv.put_iso(u, v, z, c, bias=0.45)
    # Lower directional plank arrow pointing cleanly RIGHT (+x -> +u, -v)
    for iz in range(8):
        tz = iz / 7.0
        z = 9.4 + tz * 3.8
        for iu in range(24):
            tu = iu / 23.0
            u = -1.6 + tu * 9.8
            v = 1.4 - tu * 3.0
            if tu > 0.76 and abs(tz - 0.5) > ((1.0 - tu) / 0.24) * 0.5:
                continue
            is_text = (0.20 < tu < 0.70 and abs(tz - 0.5) < 0.14 and (iu % 3 != 0))
            c = SEAM_L if is_text else (WOOD_T[0] if tz > 0.75 else (WOOD_L[0] if tz > 0.25 else WOOD_L[2]))
            cv.put_iso(u, v, z, c, bias=0.48)
    cv.add_outline()
    return cv.to_image()


# 31. prop_stump_mushrooms (~24x20)
def make_prop_stump_mushrooms():
    cv = IsoCanvas(42, 36, ox=21, oy=23)
    steps_z = 22
    h = 8.2
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = h * tz
        r_base = 5.1 * (1.28 - 0.28 * min(1.0, tz * 2.2))
        na = max(24, int(r_base * 11))
        for ia in range(na):
            ang = (ia / na) * math.tau
            root_flute = 1.0 + (0.18 * (1.0 - tz) * math.sin(ang * 4.0))
            r = r_base * root_flute
            u = math.cos(ang) * r
            v = math.sin(ang) * r
            lit = -(math.cos(ang) - math.sin(ang)) / 1.414
            is_moss = (tz > 0.58 and lit > 0.05 and math.sin(ang * 3.0 + 1.0) > 0.15)
            if is_moss:
                c = GRASS_H[0] if lit > 0.35 else GRASS_H[1]
            elif int(ang * 5.0) % 3 == 0:
                c = WOOD_R[2]
            elif lit > 0.28:
                c = WOOD_L[0]
            elif lit > -0.15:
                c = WOOD_L[1]
            else:
                c = WOOD_R[1]
            cv.put_iso(u, v, z, c, bias=0.2)
    for ir in range(12):
        rr = (ir / 11.0) * 5.0
        na = max(8, int(rr * 10))
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = math.cos(ang) * rr
            v = math.sin(ang) * rr
            if rr > 4.1:
                c = GRASS_H[0] if math.cos(ang) < 0 else WOOD_L[2]
            else:
                c = RAW_LOG[3] if (ir % 3 == 0) else WOOD_T[1]
            cv.put_iso(u, v, h, c, bias=0.28)

    def mushroom(mu, mv, z0, stem_h, cap_r, red=True, bias=0.45):
        cv.line_iso((mu, mv, z0), (mu, mv, z0 + stem_h), BONE_L, thick=1, bias=bias)
        cv.dome(mu, mv, cap_r, z0 + stem_h - 0.5, cap_r * 1.1,
                lambda lit, tz, a, u, v, z: (
                    (FLOWER_W if (tz > 0.35 and (int(a * 3.5) % 2 == 0) and tz < 0.75) else
                     (MUSH_R[0] if lit > 0.15 else MUSH_R[1]))
                    if red else
                    (DAUB_L[0] if lit > 0.1 else DAUB_R[0])
                ), bias=bias + 0.05)

    mushroom(-5.8, 3.2, 0.4, 2.4, 2.1, red=True, bias=0.48)
    mushroom(-3.2, 5.4, 0.4, 1.8, 1.5, red=False, bias=0.52)
    mushroom(4.6, 3.8, 0.4, 2.6, 2.2, red=True, bias=0.50)
    mushroom(6.8, 1.4, 0.4, 1.8, 1.5, red=False, bias=0.46)
    mushroom(1.2, 6.2, 0.4, 2.0, 1.7, red=True, bias=0.54)
    cv.add_outline()
    return cv.to_image()


# 32. cart.png (~40x28) — facing RIGHT (+x) so ox pulls it from the right!
def make_cart():
    """Sturdy two-wheeled wooden hand/ox cart facing right (+x) with spoked wheels, slatted rails, forward shafts & grain sacks."""
    cv = IsoCanvas(60, 46, ox=25, oy=33)
    # Far (back) spoked wheel peeking behind the bed
    fx, fy = cv.proj(2.0, -5.8, 5.8)
    draw_spoked_wheel_2d(cv, fx, fy, rad=5.5, depth=-10.0, rim_col=IRON_L[3], wood_col=WOOD_R[1], hi_col=WOOD_L[2], spokes=6)

    # Axle beam connecting wheels
    cv.line_iso((0.5, -5.5, 5.8), (0.5, 5.5, 5.8), WOOD_R[1], thick=2, bias=-0.2)

    # Two sturdy forward pulling shafts extending cleanly to the RIGHT (+x)
    cv.line_iso((3.6, -2.5, 7.2), (11.6, -10.5, 8.6), WOOD_R[0], thick=2, bias=-0.1)   # far shaft
    cv.line_iso((3.6, 3.5, 7.2), (11.8, -4.7, 8.6), WOOD_L[0], thick=2, bias=0.42)     # near shaft
    cv.line_iso((6.8, -5.7, 7.6), (6.8, 0.3, 7.6), WOOD_L[1], thick=1, bias=0.15)

    # Back wooden slatted rail & floor deck
    for ix in range(21):
        u = -9.2 + ix * 0.62
        v = 5.2 - ix * 0.62
        for iv in range(9):
            dv = iv * 0.84
            c = WOOD_T[1] if (iv % 2 == 0) else WOOD_L[2]
            cv.put_iso(u + dv * 0.5, v + dv * 0.5, 7.2, c, bias=-0.05)
        cv.put_iso(u, v, 11.4, WOOD_R[0], bias=-0.08)
        cv.put_iso(u, v, 12.2, WOOD_L[1], bias=-0.08)
        cv.put_iso(u, v, 15.2, WOOD_R[0], bias=-0.08)
        cv.put_iso(u, v, 16.0, WOOD_T[1], bias=-0.08)
        if ix in (0, 6, 13, 20):
            for z in range(7, 17):
                cv.put_iso(u, v, z, POST_R, bias=-0.06)

    # Left-rear tailgate plank panel
    for iv in range(10):
        dv = iv * 0.76
        for z in range(7, 16):
            c = SEAM_L if (z % 3 == 0) else (WOOD_L[0] if z > 12 else WOOD_L[1])
            cv.put_iso(-9.2 + dv * 0.5, 5.2 + dv * 0.5, z, c, bias=0.05)

    # Plump tied burlap grain sacks piled richly inside the cart!
    sacks = [
        (-5.0, 4.0, 12.4, 3.7, 2.8, 3.9, 0.12),
        (-0.8, 0.8, 13.0, 3.9, 2.8, 4.1, 0.16),
        (-2.8, 2.2, 16.4, 3.4, 2.6, 3.2, 0.22),
    ]
    for su, sv, sz, ru, rv, rz, sb in sacks:
        draw_ellipsoid(cv, su, sv, sz, ru, rv, rz,
                       lambda lit, tz, a, u, v, z: (
                           CORD_D if (0.76 < tz < 0.86) else
                           (DAUB_L[0] if lit > 0.25 else (DAUB_L[1] if lit > -0.15 else DAUB_R[1]))
                       ), bias=sb)
        cv.put_iso(su, sv, sz + rz + 0.5, DAUB_L[0], bias=sb + 0.04)

    # Near (front) wooden sideboard & open slatted cargo rails
    for ix in range(21):
        u = -5.8 + ix * 0.62
        v = 8.6 - ix * 0.62
        for z in (7.2, 8.1, 9.0, 9.9):
            c = WOOD_L[0] if z > 9.2 else (WOOD_L[1] if z > 7.8 else WOOD_L[2])
            cv.put_iso(u, v, z, c, bias=0.35)
        for z in (12.6, 13.4, 15.8, 16.6):
            c = WOOD_T[0] if z in (13.4, 16.6) else WOOD_L[1]
            cv.put_iso(u, v, z, c, bias=0.36)
        if ix in (0, 6, 13, 20):
            for z in range(7, 18):
                cv.put_iso(u, v, z, POST_L if z > 11 else POST_R, bias=0.38)

    # Prominent near spoked timber wheel with iron tire (front-center-bottom)
    nx, ny = cv.proj(0.2, 4.8, 5.8)
    draw_spoked_wheel_2d(cv, nx, ny, rad=6.1, depth=20.0, rim_col=IRON_L[2], wood_col=WOOD_L[1], hi_col=WOOD_T[0], spokes=6)

    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# GENERATOR REGISTRY & 2X-ZOOMED LABELED REVIEW SHEET
# ==============================================================================
GENERATORS = [
    ("prop_chopping_block", make_prop_chopping_block),
    ("prop_cooking_spit", make_prop_cooking_spit),
    ("prop_firewood_stack", make_prop_firewood_stack),
    ("prop_table_bench", make_prop_table_bench),
    ("prop_planter", make_prop_planter),
    ("prop_bench_flowers", make_prop_bench_flowers),
    ("prop_haystack", make_prop_haystack),
    ("prop_scarecrow", make_prop_scarecrow),
    ("prop_pumpkins", make_prop_pumpkins),
    ("prop_wheat_sheaves", make_prop_wheat_sheaves),
    ("prop_trough", make_prop_trough),
    ("prop_herb_drying", make_prop_herb_drying),
    ("prop_music_corner", make_prop_music_corner),
    ("prop_crates", make_prop_crates),
    ("prop_barrels", make_prop_barrels),
    ("prop_washing_line", make_prop_washing_line),
    ("prop_laundry_tub", make_prop_laundry_tub),
    ("prop_potted_plants", make_prop_potted_plants),
    ("prop_toy_horse", make_prop_toy_horse),
    ("prop_fish_rack", make_prop_fish_rack),
    ("prop_coop", make_prop_coop),
    ("prop_woodworking_bench", make_prop_woodworking_bench),
    ("prop_loom", make_prop_loom),
    ("prop_beehives", make_prop_beehives),
    ("prop_stall_red", make_prop_stall_red),
    ("prop_stall_green", make_prop_stall_green),
    ("prop_rocking_chair", make_prop_rocking_chair),
    ("prop_wheelbarrow", make_prop_wheelbarrow),
    ("prop_lantern", make_prop_lantern),
    ("prop_signpost", make_prop_signpost),
    ("prop_stump_mushrooms", make_prop_stump_mushrooms),
    ("cart", make_cart),
]


def make_review_sheet(generated):
    Z = 2
    rows = [
        ("Row 1 - Hearth, Yard & Farm Props (1-8)", [k for k, _ in GENERATORS[0:8]]),
        ("Row 2 - Harvest, Craft & Yard Life (9-16)", [k for k, _ in GENERATORS[8:16]]),
        ("Row 3 - Laundry, Workshop & Livestock (17-24)", [k for k, _ in GENERATORS[16:24]]),
        ("Row 4 - Market Stalls, Village Street & Cart (25-32)", [k for k, _ in GENERATORS[24:32]]),
    ]
    W, H = 1240, 860
    sheet = Image.new("RGBA", (W, H), (96, 128, 76, 255))
    dr = ImageDraw.Draw(sheet)
    y = 10
    for title, keys in rows:
        dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
        dr.text((12, y + 5), title, fill=(255, 247, 220, 255))
        y += 28
        imgs = [(k, generated[k]) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 16
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            lbl = k.replace("prop_", "")
            dr.text((x, y + max_h + 3), f"{lbl}", fill=(255, 250, 235, 255))
            dr.text((x, y + max_h + 15), f"{im.width}x{im.height}", fill=(224, 232, 198, 255))
            x += max(big.width + 24, 140)
        y += max_h + 36
    sheet = sheet.crop((0, 0, W, min(H, y + 10)))
    dst = os.path.join(OUT, "yard_props_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    generated = {}
    for key, fn in GENERATORS:
        im = fn()
        fn_out = key + ".png"
        im.save(os.path.join(SPRITES, fn_out))
        generated[key] = im
        print(f"  {fn_out:28s} -> {im.width}x{im.height}")
    make_review_sheet(generated)


if __name__ == "__main__":
    main()
