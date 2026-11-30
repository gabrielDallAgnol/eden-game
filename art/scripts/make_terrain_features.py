#!/usr/bin/env python3
"""Generate crisp 1:1 native isometric terrain, mountain, cliff, waterfall, and volcanic sprites for Eden.

Standalone generator using only Python stdlib + Pillow, reusing IsoCanvas and master palette
constants from art/scripts/make_buildings.py. ZERO external API calls. Does NOT modify
manifest.json, src/sprites.js, or src/view.js.

Generates 14 sprites into assets/sprites/:
  1. Mountain Crags & Highland Rock Outcrops:
     - crag_a.png (~52x42): jagged stratified highland granite outcrop with mossy ledges & scree
     - crag_b.png (~56x46): twin tilted slate-grey mountain rock spires with heather & moss
     - crag_peak.png (~74x62): alpine mountain crag massif with limestone ridges & snow crevices
  2. Isometric Cliff-Step Rock Ledges (2:1 isometric axes):
     - ledge_x.png (~44x26): mossy terrace lip running along +X (sunlit vertical rock face)
     - ledge_y.png (~44x26): mossy terrace lip running along +Y (shadowed vertical rock face)
  3. Animated Cascading Waterfalls (3 frames x 2 orientations = 6 sprites):
     - waterfall_x_0..2.png (~42x36): frothy turquoise waterfall over wet stratified +X rock lip
     - waterfall_y_0..2.png (~42x36): mirrored 3-frame animated waterfall along +Y
  4. Volcanic & Lava Concept Sprites:
     - volcano_vent.png (~74x62): dark jagged basalt volcanic cone with magma caldera & lava flow
     - lava_pool_0..1.png (~44x26): 2-frame glowing isometric molten lava pool ringed by basalt

Also generates a 2x-zoomed labeled review sheet at art/out/terrain_features_review.png.
"""
import math
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_buildings import (
    ROOT, SPRITES, OUT, rgb, hhash,
    INK, SHAD, STONE_L, STONE_R, STONE_T,
    EARTH, GRASS_H, GLOW, WATER_D,
    IsoCanvas, selout_for,
)

# ==============================================================================
# EXTENDED TERRAIN, WATER, SNOW, HEATHER & VOLCANIC PALETTE (harmonized to Eden)
# ==============================================================================
# Sunlit highland granite (extends STONE_T / STONE_L / STONE_R from make_buildings.py)
GRANITE_HI = rgb("#d8d3c6")
GRANITE_L = [GRANITE_HI, STONE_T[0], STONE_L[0], STONE_L[1], STONE_L[2]]
GRANITE_R = [STONE_R[0], STONE_R[1], STONE_R[2], STONE_R[3], rgb("#3c3940")]
GRANITE_CRACK = rgb("#4c484e")

# Cool highland slate (harmonized with cottage.png teal-slate & well.png stone)
SLATE_HI = rgb("#c2cad1")
SLATE_L = [SLATE_HI, rgb("#a4aeb8"), rgb("#8793a0"), rgb("#6e7a88")]
SLATE_R = [rgb("#6d7886"), rgb("#576271"), rgb("#444e5d"), rgb("#343c4a")]
SLATE_CRACK = rgb("#323a48")

# Alpine limestone & deep alpine cliff shadow
LIME_HI = rgb("#e3dfd2")
LIME_L = [LIME_HI, rgb("#cec9bc"), rgb("#b5b0a3"), rgb("#9a958a")]
LIME_R = [rgb("#858482"), rgb("#6b6b70"), rgb("#54545d"), rgb("#40404a")]
LIME_CRACK = rgb("#3c3c48")

# Alpine snow (matched to src/view.js snow palette)
SNOW_HI = rgb("#f6f9fc")
SNOW_MID = rgb("#e0eaf4")
SNOW_SHAD = rgb("#bdd0e2")
SNOW_DEEP = rgb("#94acc6")

# Warm mossy highland grass & heather (matched to src/view.js gHi/gA/gB/gLo & GRASS_H)
MOSS_HI = rgb("#a6c95e")
MOSS_L = rgb("#82ad48")
MOSS_M = GRASS_H[0]     # #6e9444
MOSS_D = GRASS_H[1]     # #557836
MOSS_DEEP = GRASS_H[2]  # #3f5c2b

HEATHER_HI = rgb("#cc9ab8")
HEATHER_M = rgb("#a46f90")
HEATHER_D = rgb("#784c68")

# Wet dark river-cliff rock (behind waterfalls)
WET_L = [rgb("#7d868a"), rgb("#636d72"), rgb("#4d565c"), rgb("#3a4248")]
WET_R = [rgb("#5c656b"), rgb("#485158"), rgb("#384047"), rgb("#2a3138")]

# River turquoise & waterfall froth (matched to src/view.js deep/mid/shal/glint/foam)
WAT_DEEP = rgb("#336e84")
WAT_MID = rgb("#468ba0")
WAT_SHAL = rgb("#62aab4")
WAT_GLINT = rgb("#98d3d2")
WAT_FOAM = rgb("#d4eee9")
WAT_WHITE = rgb("#f5fcfd")

# Volcanic basalt, ash & molten magma (harmonized with GLOW in make_buildings.py)
BASALT_ASH = rgb("#7e777b")
BASALT_L = [rgb("#676066"), rgb("#534c53"), rgb("#423c44"), rgb("#322d36")]
BASALT_R = [rgb("#464048"), rgb("#36313a"), rgb("#29252e"), rgb("#1f1c24")]
BASALT_GLOW1 = rgb("#7c3324")
BASALT_GLOW2 = rgb("#aa4728")

LAVA_WHITE = rgb("#fff8c6")
LAVA_YEL = GLOW[0]       # #f8e89e
LAVA_GOLD = GLOW[1]      # #f0be54
LAVA_ORG = rgb("#f27c24")
LAVA_RED = rgb("#cc3e1e")
LAVA_DARK = rgb("#8c2218")


# ==============================================================================
# TERRAIN-AWARE SELECTIVE OUTLINE
# ==============================================================================
def terrain_selout(col):
    """Material-aware selective outline (selout) tuned for rock, snow, moss, water, and lava."""
    r, g, b, _ = col
    # Crisp snow -> cool alpine slate-blue outline
    if r > 188 and g > 200 and b > 210:
        return (86, 106, 130, 255)
    # Frothy turquoise water & white waterfall foam -> deep river-teal outline
    if (b >= r + 10 and g >= r + 4) or (r > 205 and g > 230 and b > 228):
        return (36, 72, 88, 255)
    # Molten orange-yellow lava -> rich dark crimson-ember outline
    if r > 185 and g > 75 and b < 120 and (r - b) > 75:
        return (110, 34, 24, 255)
    # Moss / highland grass -> deep woodland green
    if g > r + 10 and g > b + 8:
        return (38, 58, 34, 255)
    # Purple heather -> deep plum outline
    if r > g + 8 and b > g + 2:
        return (68, 42, 62, 255)
    # Dark volcanic basalt -> deep obsidian-plum
    if r < 92 and g < 88 and b < 98:
        return (26, 22, 30, 255)
    # Cool blue-slate rock -> deep slate-navy
    if b > r + 4:
        return (42, 48, 60, 255)
    # Granite / limestone / earth -> delegate to Eden master selout_for
    return selout_for(col)


def apply_terrain_outline(cv, skip_alpha_below=200):
    """Apply 1px material-aware selective outline to an IsoCanvas."""
    add = []
    for y in range(cv.h):
        for x in range(cv.w):
            if cv.col[y][x] is not None:
                continue
            nbr = None
            for nx, ny in ((x, y + 1), (x + 1, y), (x - 1, y), (x, y - 1)):
                if 0 <= nx < cv.w and 0 <= ny < cv.h:
                    c = cv.col[ny][nx]
                    if c is not None and c[3] >= skip_alpha_below:
                        nbr = c
                        break
            if nbr is not None:
                add.append((x, y, terrain_selout(nbr)))
    for x, y, c in add:
        cv.col[y][x] = c


# ==============================================================================
# FACETED GEOLOGICAL PRIMITIVES FOR ISOCANVAS
# ==============================================================================
# Eden sun vector in isometric (u, v, z) space:
# Front-left (+v / -u) faces are sunlit; front-right (+u / -v) faces are shaded; top (+z) is brightest.
SUN_U, SUN_V, SUN_Z = -0.66, 0.46, 0.59


def shade_rock_normal(nu, nv, nz, pal_l, pal_r, crack_col, z, u, v,
                      strata_step=5.4, strata_tilt_u=0.07, strata_tilt_v=-0.05,
                      top_hi=None, ridge_boost=0.0, strata_strength=1.0):
    """Hand-painted faceted rock shader with broad clean planes & organic broken strata (zero zebra striping)."""
    dot = nu * SUN_U + nv * SUN_V + nz * SUN_Z + ridge_boost

    # Organic broken geological bedding planes (only subtle shadow notches, never heavy black bars!)
    bed = z + u * strata_tilt_u + v * strata_tilt_v + 0.7 * math.sin((u - v) * 0.22)
    layer_f = (bed % strata_step) / strata_step
    layer_id = int(math.floor(bed / strata_step))
    seg_wave = math.sin((u + v) * 0.32 + layer_id * 2.1)

    if nz < 0.70 and strata_strength > 0.0:
        # Subtle broken strata notch (steps down 1 tone on sunlit face, 1-2 tones in shade)
        if layer_f < 0.11 * strata_strength and seg_wave > -0.15:
            if dot > 0.26:
                return pal_l[3] if len(pal_l) > 3 else pal_l[2]
            if dot > -0.05:
                return pal_r[1]
            return pal_r[3]
        # Crisp sunlit bevel catchlight right above a stratum shelf
        if layer_f > 0.87 and dot > 0.18 and seg_wave > -0.1:
            return pal_l[0] if dot > 0.42 else pal_l[1]

    # Subtle large-scale geological facet tonal variation (clean hand-painted clusters)
    facet_tone = 0.05 if ((layer_id + int((u - v) * 0.14)) % 3 == 0) else 0.0
    d = dot + facet_tone

    # Sunlit top shelf
    if nz > 0.68:
        if d > 0.55 and top_hi is not None:
            return top_hi
        if d > 0.34:
            return pal_l[0]
        return pal_l[1]

    # Smooth, bold pixel-art light-to-shadow ramp matching yar_rock_e & well.png
    if d > 0.46:
        return pal_l[0]
    if d > 0.26:
        return pal_l[1]
    if d > 0.08:
        return pal_l[2]
    if d > -0.08:
        return pal_r[0]
    if d > -0.26:
        return pal_r[1]
    if d > -0.44:
        return pal_r[2]
    return pal_r[3]


def draw_faceted_spire(cv, uc, vc, z0, h, ru, rv, lean_u=0.0, lean_v=0.0,
                       n_sides=5, rot=0.35, pal_l=GRANITE_L, pal_r=GRANITE_R,
                       crack_col=GRANITE_CRACK, strata_step=5.4, strata_tilt_u=0.07,
                       strata_tilt_v=-0.05, top_hi=None, taper_pow=0.84,
                       flat_top=0.0, strata_strength=1.0,
                       moss_fn=None, snow_fn=None, bias=0.0):
    """Render a crisp polyhedral faceted rock spire / crag block with analytical flat-plane normals."""
    angles = [rot + (i / n_sides) * math.tau for i in range(n_sides)]
    radii_mult = [0.88 + 0.24 * hhash(i, int(uc * 3 + vc * 5), int(h)) for i in range(n_sides)]

    def poly_radius(ang):
        a = (ang - rot) % math.tau
        seg = a / (math.tau / n_sides)
        i0 = int(seg) % n_sides
        i1 = (i0 + 1) % n_sides
        t = seg - int(seg)
        a0, a1 = angles[i0], angles[i1]
        r0, r1 = radii_mult[i0], radii_mult[i1]
        x0, y0 = math.cos(a0) * r0, math.sin(a0) * r0
        x1, y1 = math.cos(a1) * r1, math.sin(a1) * r1
        dx, dy = math.cos(ang), math.sin(ang)
        ex, ey = x1 - x0, y1 - y0
        denom = dx * ey - dy * ex
        if abs(denom) < 1e-6:
            return r0, i0, t, (x1 - x0), (y1 - y0)
        s = (x0 * ey - y0 * ex) / denom
        nx2, ny2 = ey, -ex
        nl = math.hypot(nx2, ny2) + 1e-6
        return max(0.25, s), i0, t, nx2 / nl, ny2 / nl

    steps_z = max(8, int(h * 2.6))
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = z0 + h * tz
        if flat_top > 0.0 and tz > 1.0 - flat_top:
            scale = max(0.0, (1.0 - tz) / flat_top) * ((1.0 - (1.0 - flat_top) * 0.90) ** taper_pow)
            is_top = True
        else:
            # Gentle rocky shoulder bulge mid-way for organic crag silhouette
            ledge_bump = 0.04 * math.sin(tz * math.pi * 3.0) if h > 14 else 0.0
            scale = max(0.05, (1.0 - tz * 0.91) ** taper_pow + ledge_bump)
            is_top = False

        cu = uc + lean_u * tz
        cv_ = vc + lean_v * tz

        if is_top:
            steps_r = max(4, int(max(ru, rv) * scale * 2.0))
            for ir in range(steps_r + 1):
                rf = ir / max(1, steps_r)
                na = max(10, int(max(ru, rv) * scale * rf * 10) + 8)
                for ia in range(na):
                    ang = (ia / na) * math.tau
                    pr, _, _, _, _ = poly_radius(ang)
                    u = cu + math.cos(ang) * ru * scale * pr * rf
                    v = cv_ + math.sin(ang) * rv * scale * pr * rf
                    col = shade_rock_normal(0.0, 0.0, 1.0, pal_l, pal_r, crack_col,
                                            z, u, v, strata_step, strata_tilt_u, strata_tilt_v,
                                            top_hi=top_hi, strata_strength=strata_strength)
                    if moss_fn is not None:
                        mc = moss_fn(u, v, z, tz, 0.0, 0.0, 1.0)
                        if mc is not None:
                            col = mc
                    if snow_fn is not None:
                        sc = snow_fn(u, v, z, tz, 0.0, 0.0, 1.0)
                        if sc is not None:
                            col = sc
                    cv.put_iso(u, v, z, col, bias + 0.05)
        else:
            na = max(28, int(max(ru, rv) * scale * 12) + 12)
            for ia in range(na):
                ang = (ia / na) * math.tau
                pr, seg_id, seg_t, nx2, ny2 = poly_radius(ang)
                u = cu + math.cos(ang) * ru * scale * pr
                v = cv_ + math.sin(ang) * rv * scale * pr
                slope_z = 0.40 + 0.24 * tz
                nlen = math.sqrt(nx2 * nx2 + ny2 * ny2 + slope_z * slope_z)
                nu, nv, nz = nx2 / nlen, ny2 / nlen, slope_z / nlen
                near_edge = (seg_t < 0.08 or seg_t > 0.92)
                dot_base = nu * SUN_U + nv * SUN_V + nz * SUN_Z
                ridge_boost = 0.20 if (near_edge and dot_base > -0.02) else 0.0
                col = shade_rock_normal(nu, nv, nz, pal_l, pal_r, crack_col,
                                        z, u, v, strata_step, strata_tilt_u, strata_tilt_v,
                                        top_hi=top_hi, ridge_boost=ridge_boost,
                                        strata_strength=strata_strength)
                if moss_fn is not None:
                    mc = moss_fn(u, v, z, tz, nu, nv, nz)
                    if mc is not None:
                        col = mc
                if snow_fn is not None:
                    sc = snow_fn(u, v, z, tz, nu, nv, nz)
                    if sc is not None:
                        col = sc
                cv.put_iso(u, v, z, col, bias)

    if flat_top <= 0.0:
        for dz in (0.0, 0.5):
            u = uc + lean_u
            v = vc + lean_v
            col = snow_fn(u, v, z0 + h, 1.0, -0.3, 0.3, 0.9) if snow_fn else None
            if col is None:
                col = top_hi if top_hi is not None else pal_l[0]
            cv.put_iso(u, v, z0 + h + dz, col, bias + 0.08)


def draw_rock_slab(cv, u0, u1, v0, v1, z0, z1, pal_l, pal_r, crack_col,
                   moss_top=False, strata_step=4.2, bias=0.0):
    """Draw a chunky stepped rock slab with stratified front-left/front-right faces & optional mossy top."""
    def sh_u(tu, tz, u, v, z):
        if tz > 0.84:
            return MOSS_L if (moss_top and (int(u * 1.1) % 3 != 0)) else pal_l[0]
        return shade_rock_normal(0.0, 0.92, 0.38, pal_l, pal_r, crack_col,
                                 z, u, v, strata_step=strata_step, strata_strength=0.9)

    def sh_v(tv, tz, u, v, z):
        if tz > 0.84:
            return MOSS_D if (moss_top and (int(v * 1.1) % 3 != 0)) else pal_r[0]
        return shade_rock_normal(0.92, 0.0, 0.38, pal_l, pal_r, crack_col,
                                 z, u, v, strata_step=strata_step, strata_strength=0.9)

    def sh_top(tu, tv, u, v, z):
        if moss_top:
            edge = min(tu, 1.0 - tu, tv, 1.0 - tv)
            h = hhash(int(u * 2), int(v * 2), 7)
            if edge < 0.14 and h > 0.52:
                return pal_l[0] if tv > 0.5 else pal_l[2]
            if tu < 0.45 and tv > 0.35:
                return MOSS_HI if h > 0.42 else MOSS_L
            return MOSS_L if h > 0.32 else MOSS_M
        return pal_l[0] if (tu < 0.55 and tv > 0.35) else pal_l[1]

    cv.quad_u(u0, u1, v1, z0, z1, sh_u, bias)
    cv.quad_v(u1, v0, v1, z0, z1, sh_v, bias)
    cv.quad_top(u0, u1, v0, v1, z1, sh_top, bias + 0.04)


def draw_pebble(cv, uc, vc, z0=0.0, rad=2.1, h=2.0, pal_l=GRANITE_L, pal_r=GRANITE_R, bias=0.15):
    """Crisp 2-4px faceted scree stone/pebble at rock base."""
    steps_z = max(3, int(h * 2.5))
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = z0 + h * tz
        r = rad * math.sqrt(max(0.0, 1.0 - tz * tz * 0.92))
        na = max(10, int(r * 10))
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * r
            v = vc + math.sin(ang) * r * 0.85
            lit = math.cos(ang) * SUN_U + math.sin(ang) * SUN_V + tz * 0.65
            c = pal_l[0] if lit > 0.45 else (pal_l[2] if lit > 0.08 else (pal_r[1] if lit > -0.25 else pal_r[3]))
            cv.put_iso(u, v, z, c, bias)


def draw_moss_tuft(cv, uc, vc, z0, rad=2.6, h=2.4, heather=False, bias=0.35):
    """Plump hand-painted moss cushion or highland heather tuft tucked in rock crevices."""
    steps_z = max(3, int(h * 2.4))
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = z0 + h * tz
        r = rad * math.sqrt(max(0.0, 1.0 - tz * tz * 0.9))
        na = max(10, int(r * 10))
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = uc + math.cos(ang) * r
            v = vc + math.sin(ang) * r
            lit = math.cos(ang) * SUN_U + math.sin(ang) * SUN_V + tz * 0.72
            if heather:
                if tz > 0.42 and ((int(u * 2 + v * 3) + iz) % 3 != 0):
                    c = HEATHER_HI if lit > 0.35 else (HEATHER_M if lit > -0.05 else HEATHER_D)
                else:
                    c = MOSS_M if lit > 0.1 else MOSS_DEEP
            else:
                c = MOSS_HI if lit > 0.50 else (MOSS_L if lit > 0.18 else (MOSS_M if lit > -0.15 else MOSS_D))
            cv.put_iso(u, v, z, c, bias)


# ==============================================================================
# 1. MOUNTAIN CRAGS & HIGHLAND ROCK OUTCROPS (3 sprites)
# ==============================================================================
def make_crag_a():
    """crag_a.png (~52x42): jagged stratified highland granite outcrop with mossy ledges & scree."""
    cv = IsoCanvas(66, 54, ox=33, oy=35)

    def moss_on_ledge(u, v, z, tz, nu, nv, nz):
        if nz > 0.62 and tz > 0.58 and u < 4.5:
            return MOSS_HI if (u < -1.0 and tz > 0.74) else MOSS_L
        if 8.5 < z < 11.0 and nv > 0.35 and u < 2.5:
            return MOSS_L if z > 9.6 else MOSS_M
        return None

    # Primary central-left jagged stratified highland granite crag
    draw_faceted_spire(
        cv, uc=-5.5, vc=-2.5, z0=0.0, h=23.0, ru=11.5, rv=9.5,
        lean_u=-1.8, lean_v=-0.4, n_sides=5, rot=0.45,
        pal_l=GRANITE_L, pal_r=GRANITE_R, crack_col=GRANITE_CRACK,
        strata_step=5.2, strata_tilt_u=0.09, strata_tilt_v=-0.05,
        top_hi=GRANITE_HI, taper_pow=0.80, flat_top=0.14,
        moss_fn=moss_on_ledge, bias=0.10,
    )

    # Broad stepped right granite buttress shoulder (widens silhouette to ~52px!)
    draw_faceted_spire(
        cv, uc=8.5, vc=-2.0, z0=0.0, h=17.0, ru=10.5, rv=8.5,
        lean_u=1.8, lean_v=0.2, n_sides=5, rot=0.15,
        pal_l=GRANITE_L, pal_r=GRANITE_R, crack_col=GRANITE_CRACK,
        strata_step=4.8, strata_tilt_u=0.07, strata_tilt_v=-0.04,
        top_hi=GRANITE_HI, taper_pow=0.84, flat_top=0.18,
        moss_fn=lambda u, v, z, tz, nu, nv, nz: (
            MOSS_L if (nz > 0.65 and tz > 0.70 and u < 11.0) else None
        ),
        bias=0.14,
    )

    # Front-left mossy granite terrace slab
    draw_rock_slab(
        cv, u0=-16.0, u1=-3.0, v0=1.0, v1=9.0, z0=0.0, z1=8.5,
        pal_l=GRANITE_L, pal_r=GRANITE_R, crack_col=GRANITE_CRACK,
        moss_top=True, strata_step=4.0, bias=0.22,
    )

    # Front-center jagged granite spur jutting forward
    draw_faceted_spire(
        cv, uc=2.5, vc=6.5, z0=0.0, h=11.0, ru=7.5, rv=6.0,
        lean_u=0.6, lean_v=0.8, n_sides=5, rot=0.8,
        pal_l=GRANITE_L, pal_r=GRANITE_R, crack_col=GRANITE_CRACK,
        strata_step=4.2, top_hi=GRANITE_HI, taper_pow=0.88, flat_top=0.12,
        bias=0.26,
    )

    # Lush highland moss cushions tucked on ledges & saddle
    draw_moss_tuft(cv, uc=-8.5, vc=5.2, z0=8.0, rad=3.4, h=2.1, bias=0.35)
    draw_moss_tuft(cv, uc=1.5, vc=1.2, z0=10.0, rad=2.9, h=1.9, bias=0.35)
    draw_moss_tuft(cv, uc=8.0, vc=-1.8, z0=14.6, rad=2.6, h=1.8, bias=0.36)

    # Scree pebbles scattered organically around the base
    draw_pebble(cv, uc=-17.5, vc=6.0, z0=0.0, rad=2.4, h=2.1, bias=0.32)
    draw_pebble(cv, uc=-10.0, vc=12.0, z0=0.0, rad=2.1, h=1.8, bias=0.34)
    draw_pebble(cv, uc=10.5, vc=9.5, z0=0.0, rad=2.4, h=2.1, bias=0.34)
    draw_pebble(cv, uc=16.5, vc=3.5, z0=0.0, rad=2.2, h=1.9, bias=0.32)
    draw_pebble(cv, uc=-2.0, vc=12.5, z0=0.0, rad=1.8, h=1.6, bias=0.36)

    apply_terrain_outline(cv)
    return cv.to_image(crop=True)


def make_crag_b():
    """crag_b.png (~56x46): twin tilted slate-grey mountain rock spires with heather/moss in crevices."""
    cv = IsoCanvas(72, 58, ox=36, oy=39)

    # Primary left tilted slate spire (dramatically angled upper-left, broad smooth slate planes)
    draw_faceted_spire(
        cv, uc=-7.5, vc=-1.0, z0=0.0, h=26.5, ru=11.0, rv=9.2,
        lean_u=-5.2, lean_v=-1.0, n_sides=5, rot=0.32,
        pal_l=SLATE_L, pal_r=SLATE_R, crack_col=SLATE_CRACK,
        strata_step=5.8, strata_tilt_u=-0.20, strata_tilt_v=0.12,
        top_hi=SLATE_HI, taper_pow=0.74, flat_top=0.0,
        strata_strength=0.75, bias=0.10,
    )

    # Twin companion right tilted slate spire (leaning clearly outward to right -> crisp V-cleft!)
    draw_faceted_spire(
        cv, uc=8.8, vc=-0.5, z0=0.0, h=22.0, ru=10.0, rv=8.5,
        lean_u=4.8, lean_v=-0.8, n_sides=5, rot=0.92,
        pal_l=SLATE_L, pal_r=SLATE_R, crack_col=SLATE_CRACK,
        strata_step=5.4, strata_tilt_u=0.22, strata_tilt_v=-0.10,
        top_hi=SLATE_HI, taper_pow=0.76, flat_top=0.0,
        strata_strength=0.75, bias=0.14,
    )

    # Low jagged slate fin buttresses on outer flanks
    draw_faceted_spire(
        cv, uc=-15.5, vc=4.5, z0=0.0, h=11.5, ru=6.8, rv=5.8,
        lean_u=-2.4, lean_v=0.5, n_sides=5, rot=0.55,
        pal_l=SLATE_L, pal_r=SLATE_R, crack_col=SLATE_CRACK,
        strata_step=4.8, strata_tilt_u=-0.18, strata_tilt_v=0.08,
        top_hi=SLATE_HI, taper_pow=0.80, flat_top=0.0,
        strata_strength=0.7, bias=0.22,
    )
    draw_faceted_spire(
        cv, uc=16.0, vc=3.0, z0=0.0, h=10.0, ru=6.2, rv=5.5,
        lean_u=2.2, lean_v=0.4, n_sides=5, rot=0.2,
        pal_l=SLATE_L, pal_r=SLATE_R, crack_col=SLATE_CRACK,
        strata_step=4.6, strata_tilt_u=0.18, strata_tilt_v=-0.08,
        top_hi=SLATE_HI, taper_pow=0.82, flat_top=0.0,
        strata_strength=0.7, bias=0.22,
    )

    # Central slate saddle connecting the twin spires
    draw_faceted_spire(
        cv, uc=0.8, vc=5.2, z0=0.0, h=9.5, ru=8.5, rv=6.0,
        lean_u=0.0, lean_v=0.4, n_sides=6, rot=0.2,
        pal_l=SLATE_L, pal_r=SLATE_R, crack_col=SLATE_CRACK,
        strata_step=4.6, top_hi=SLATE_HI, taper_pow=0.90, flat_top=0.22,
        strata_strength=0.7, bias=0.20,
    )

    # Purple highland heather & warm moss tucked in the central cleft and lower crevices
    draw_moss_tuft(cv, uc=0.6, vc=2.8, z0=8.8, rad=3.6, h=2.7, heather=True, bias=0.38)
    draw_moss_tuft(cv, uc=-8.0, vc=6.2, z0=6.2, rad=3.0, h=2.1, heather=False, bias=0.38)
    draw_moss_tuft(cv, uc=9.5, vc=5.2, z0=5.2, rad=2.9, h=2.4, heather=True, bias=0.38)
    draw_moss_tuft(cv, uc=-2.0, vc=8.4, z0=3.5, rad=2.4, h=1.8, heather=False, bias=0.40)

    # Slate scree fragments at base
    draw_pebble(cv, uc=-18.5, vc=7.5, z0=0.0, rad=2.2, h=1.8, pal_l=SLATE_L, pal_r=SLATE_R, bias=0.35)
    draw_pebble(cv, uc=17.5, vc=6.2, z0=0.0, rad=2.3, h=1.9, pal_l=SLATE_L, pal_r=SLATE_R, bias=0.35)
    draw_pebble(cv, uc=4.5, vc=11.0, z0=0.0, rad=2.0, h=1.6, pal_l=SLATE_L, pal_r=SLATE_R, bias=0.36)

    apply_terrain_outline(cv)
    return cv.to_image(crop=True)


def make_crag_peak():
    """crag_peak.png (~74x62): dramatic alpine mountain crag massif with sunlit limestone ridges & snow crevices."""
    cv = IsoCanvas(88, 76, ox=44, oy=51)

    def alpine_snow(u, v, z, tz, nu, nv, nz):
        """Jagged alpine snow dusting in peak crevices, high couloirs & ridge ribs (not a flat cap!)."""
        dot = nu * SUN_U + nv * SUN_V + nz * SUN_Z
        # Jagged snow fingers hugging high ridges & diagonal mountain gullies
        gully1 = math.sin(u * 0.36 - v * 0.28 + z * 0.12)
        gully2 = math.cos(u * 0.24 + v * 0.34 - z * 0.08)
        # Summit crest snow dusting (irregular jagged edge!)
        ridge_snow_z = 27.5 + 4.8 * gully1 - 2.4 * max(0.0, dot)
        if z > ridge_snow_z and (nz > 0.36 or tz > 0.78):
            if dot > 0.32 or tz > 0.88:
                return SNOW_HI
            if dot > 0.02:
                return SNOW_MID
            return SNOW_SHAD
        # Deep snow-packed alpine crevices/couloirs slicing down the upper cliff faces!
        if z > 15.0 and gully1 > 0.62 and gully2 > -0.15 and nz > 0.30:
            if dot > 0.20:
                return SNOW_HI if z > 22.0 else SNOW_MID
            return SNOW_SHAD if dot > -0.15 else SNOW_DEEP
        return None

    # Central towering alpine limestone peak massif
    draw_faceted_spire(
        cv, uc=-1.0, vc=-3.5, z0=0.0, h=39.5, ru=17.5, rv=15.0,
        lean_u=-2.4, lean_v=-1.0, n_sides=6, rot=0.30,
        pal_l=LIME_L, pal_r=LIME_R, crack_col=LIME_CRACK,
        strata_step=6.0, strata_tilt_u=0.09, strata_tilt_v=-0.06,
        top_hi=LIME_HI, taper_pow=0.74, flat_top=0.0,
        strata_strength=0.72, snow_fn=alpine_snow, bias=0.10,
    )

    # Sunlit left-flank alpine ridge horn (widens massif to ~74px!)
    draw_faceted_spire(
        cv, uc=-16.5, vc=2.5, z0=0.0, h=25.5, ru=13.5, rv=10.5,
        lean_u=-3.0, lean_v=0.4, n_sides=5, rot=0.52,
        pal_l=LIME_L, pal_r=LIME_R, crack_col=LIME_CRACK,
        strata_step=5.4, strata_tilt_u=-0.09, strata_tilt_v=0.06,
        top_hi=LIME_HI, taper_pow=0.78, flat_top=0.0,
        strata_strength=0.70, snow_fn=alpine_snow, bias=0.16,
    )

    # Deeply shadowed right-flank alpine cliff buttress
    draw_faceted_spire(
        cv, uc=15.5, vc=-1.5, z0=0.0, h=27.0, ru=13.0, rv=11.0,
        lean_u=3.2, lean_v=-0.6, n_sides=5, rot=0.10,
        pal_l=LIME_L, pal_r=LIME_R, crack_col=LIME_CRACK,
        strata_step=5.6, strata_tilt_u=0.11, strata_tilt_v=-0.05,
        top_hi=LIME_HI, taper_pow=0.78, flat_top=0.0,
        strata_strength=0.70, snow_fn=alpine_snow, bias=0.14,
    )

    # Front lower rocky limestone crag spur
    draw_faceted_spire(
        cv, uc=4.0, vc=10.5, z0=0.0, h=14.5, ru=11.5, rv=8.2,
        lean_u=0.8, lean_v=1.0, n_sides=5, rot=0.75,
        pal_l=LIME_L, pal_r=LIME_R, crack_col=LIME_CRACK,
        strata_step=4.8, top_hi=LIME_HI, taper_pow=0.84, flat_top=0.12,
        strata_strength=0.70,
        snow_fn=lambda u, v, z, tz, nu, nv, nz: (
            SNOW_MID if (z > 12.2 and nz > 0.62 and u < 5.0) else None
        ),
        bias=0.24,
    )

    # Left foreground limestone rock shoulder
    draw_faceted_spire(
        cv, uc=-10.5, vc=11.0, z0=0.0, h=12.0, ru=8.5, rv=6.8,
        lean_u=-0.8, lean_v=0.6, n_sides=5, rot=0.40,
        pal_l=LIME_L, pal_r=LIME_R, crack_col=LIME_CRACK,
        strata_step=4.6, top_hi=LIME_HI, taper_pow=0.86, flat_top=0.15,
        strata_strength=0.70, bias=0.26,
    )

    # Crisp snow ribbons tucked deep in the two main alpine saddle crevices
    for i in range(20):
        t = i / 19.0
        su = -8.0 + t * 13.0
        sv = 1.5 + math.sin(t * math.pi) * 3.0
        sz = 19.5 - abs(t - 0.42) * 6.5
        cv.put_iso(su, sv, sz, SNOW_HI if t < 0.55 else SNOW_MID, bias=0.38)
        cv.put_iso(su, sv + 0.8, sz - 0.9, SNOW_SHAD, bias=0.37)

    # Sparse alpine moss cushions & scree boulders at the foot of the massif
    draw_moss_tuft(cv, uc=-16.5, vc=9.5, z0=3.2, rad=2.7, h=1.8, bias=0.35)
    draw_moss_tuft(cv, uc=11.5, vc=10.5, z0=2.8, rad=2.5, h=1.6, bias=0.35)
    draw_pebble(cv, uc=-23.0, vc=8.0, z0=0.0, rad=2.6, h=2.3, pal_l=LIME_L, pal_r=LIME_R, bias=0.34)
    draw_pebble(cv, uc=-14.5, vc=16.0, z0=0.0, rad=2.3, h=1.9, pal_l=LIME_L, pal_r=LIME_R, bias=0.36)
    draw_pebble(cv, uc=16.5, vc=10.0, z0=0.0, rad=2.5, h=2.1, pal_l=LIME_L, pal_r=LIME_R, bias=0.36)
    draw_pebble(cv, uc=23.5, vc=3.5, z0=0.0, rad=2.2, h=1.9, pal_l=LIME_L, pal_r=LIME_R, bias=0.34)
    draw_pebble(cv, uc=1.0, vc=16.5, z0=0.0, rad=2.0, h=1.7, pal_l=LIME_L, pal_r=LIME_R, bias=0.38)

    apply_terrain_outline(cv)
    return cv.to_image(crop=True)


# ==============================================================================
# 2. ISOMETRIC CLIFF-STEP ROCK LEDGES (2 sprites, aligned to 2:1 isometric axes)
# ==============================================================================
def make_ledge(axis="x"):
    """ledge_x.png / ledge_y.png (~44x26): stratified mossy stone terrace lip aligned to 2:1 iso axes.

    axis == 'x': runs along isometric +X (+u, upper-left to lower-right, 2:1 slope), sunlit rock face.
    axis == 'y': runs along isometric +Y (+v, upper-right to lower-left, 2:1 slope), shadowed rock face.
    """
    cv = IsoCanvas(56, 38, ox=28, oy=21)

    span = 16.5     # ~33px iso run -> ~43-44px total width with depth + outline
    depth = 2.6     # crisp mossy terrace top lip
    cliff_h = 5.8   # vertical stratified rock face -> total height ~26px!

    steps_along = 80
    steps_depth = 16
    steps_z = 22

    pal_face = GRANITE_L if axis == "x" else GRANITE_R

    # 1) Layered vertical stratified cliff face
    for ia in range(steps_along + 1):
        ta = ia / steps_along
        along = -span + 2.0 * span * ta
        block = int(math.floor((along + span) / 5.4))
        jag = 0.50 * math.sin(along * 0.45 + (0.0 if axis == "x" else 1.1))
        end_taper = min(1.0, min(ta, 1.0 - ta) / 0.08)
        z_top = cliff_h * (0.86 + 0.14 * end_taper) + 0.30 * math.sin(along * 0.35)

        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z_top * tz
            step_out = 0.65 * (1.0 - tz) + (0.30 if tz < 0.45 else 0.0)
            out_pos = depth + jag + step_out

            # 2-3 organic cobbled/stratified rock courses (warm softer seams, never harsh black bars)
            course_pos = tz * 2.7
            course = int(course_pos)
            cf = course_pos - course
            seam_f = ((along + span + (course & 1) * 2.8) % 6.0) / 6.0

            # Overhanging grassy/mossy lip draping organically over top 1-2px of cliff face
            drape = 0.78 + 0.10 * math.sin(along * 0.85) + 0.05 * math.cos(along * 1.6)
            if tz > drape:
                if tz > drape + 0.09:
                    col = MOSS_L if axis == "x" else MOSS_M
                else:
                    col = MOSS_D if axis == "x" else MOSS_DEEP
            elif cf < 0.14 and tz > 0.10:
                # Soft stratified bedding crevice
                col = GRANITE_R[2] if axis == "x" else GRANITE_R[4]
            elif seam_f < 0.09 and tz < drape - 0.06:
                col = GRANITE_R[1] if axis == "x" else GRANITE_R[3]
            elif cf > 0.82 and tz < drape - 0.05:
                # Upper sunlit bevel of each stone stratum
                col = pal_face[0]
            elif tz < 0.16:
                col = EARTH[2] if axis == "x" else EARTH[3]
            else:
                tone = (block * 3 + course * 5) % 4
                col = pal_face[1] if tone == 0 else (pal_face[2] if tone < 3 else pal_face[3])

            # Small mossy strip tucked in the middle horizontal strata crack
            if 0.38 < tz < 0.54 and abs(math.sin(along * 0.25 + 0.6)) > 0.80:
                col = MOSS_M if axis == "x" else MOSS_DEEP

            if axis == "x":
                cv.put_iso(along, out_pos, z, col, bias=0.10)
            else:
                cv.put_iso(out_pos, along, z, col, bias=0.10)

    # 2) Grassy & mossy top terrace lip
    for ia in range(steps_along + 1):
        ta = ia / steps_along
        along = -span + 2.0 * span * ta
        jag = 0.50 * math.sin(along * 0.45 + (0.0 if axis == "x" else 1.1))
        end_taper = min(1.0, min(ta, 1.0 - ta) / 0.08)
        z_top = cliff_h * (0.86 + 0.14 * end_taper) + 0.30 * math.sin(along * 0.35)

        for idp in range(steps_depth + 1):
            td = idp / steps_depth
            back_wiggle = 0.45 * math.sin(along * 0.62)
            perp = (-depth + back_wiggle) + (2.0 * depth + jag - back_wiggle) * td
            z = z_top + 0.50 * math.sin(td * math.pi)
            h = hhash(int(along * 2.2), int(perp * 2.2), 13)

            if td > 0.78:
                col = MOSS_HI if (h > 0.35 and axis == "x") else MOSS_L
            elif td < 0.22:
                col = MOSS_M if h > 0.4 else MOSS_D
            else:
                if h > 0.88 and td > 0.45:
                    col = STONE_T[0] if axis == "x" else STONE_T[1]
                else:
                    col = MOSS_HI if (h > 0.55) else (MOSS_L if h > 0.22 else MOSS_M)

            if axis == "x":
                cv.put_iso(along, perp, z, col, bias=0.22)
            else:
                cv.put_iso(perp, along, z, col, bias=0.22)

    # 3) Tiny scree pebbles tucked along the foot of the cliff face
    for p_along, p_rad in ((-11.0, 1.4), (-1.5, 1.6), (9.5, 1.4)):
        if axis == "x":
            draw_pebble(cv, p_along, depth + 1.4, 0.0, rad=p_rad, h=1.3,
                        pal_l=GRANITE_L, pal_r=GRANITE_R, bias=0.30)
        else:
            draw_pebble(cv, depth + 1.4, p_along, 0.0, rad=p_rad, h=1.3,
                        pal_l=GRANITE_R, pal_r=GRANITE_R, bias=0.30)

    apply_terrain_outline(cv)
    return cv.to_image(crop=True)


# ==============================================================================
# 3. ANIMATED CASCADING WATERFALLS (3 frames x 2 orientations = 6 sprites)
# ==============================================================================
def make_waterfall_frames(axis="x"):
    """waterfall_{x,y}_{0,1,2}.png (~42x36): 3-frame animated cascading waterfall over wet rock lip.

    All 3 frames share the EXACT same locked bounding box for zero-jitter frame cycling!
    axis == 'x': rock lip runs along +X (+u), water plunges down front-left face (+v).
    axis == 'y': rock lip runs along +Y (+v), water plunges down front-right face (+u).
    """
    raw_frames = []
    span = 16.0    # wider rock shoulders & waterfall -> ~42x36!
    fall_h = 15.2
    w_half = 7.8   # generous cascading water curtain width

    for frame in range(3):
        cv = IsoCanvas(60, 52, ox=30, oy=29)
        phase = frame / 3.0  # 0.0, 0.333, 0.667

        # 1) Dark wet stratified cliff wall & mossy shoulders flanking the waterfall
        steps_a = 80
        steps_z = 42
        for ia in range(steps_a + 1):
            ta = ia / steps_a
            along = -span + 2.0 * span * ta
            in_chute = abs(along) < w_half - 0.6
            rock_depth = 1.6 if in_chute else (3.4 + 0.95 * math.cos((abs(along) - w_half) * 0.42))
            lip_z = (fall_h - 1.4) if in_chute else (fall_h + 1.1 * min(1.0, (abs(along) - w_half + 1.0) / 3.0))
            if ta < 0.08 or ta > 0.92:
                lip_z -= 2.2 * (1.0 - min(ta, 1.0 - ta) / 0.08)

            for iz in range(steps_z + 1):
                tz = iz / steps_z
                z = lip_z * tz
                perp = rock_depth + 0.85 * (1.0 - tz)
                pal = WET_L if axis == "x" else WET_R
                course = int(tz * 3.4)
                cf = (tz * 3.4) - course
                block = int((along + span + (course & 1) * 2.6) // 4.8)

                if not in_chute and tz > 0.83:
                    col = MOSS_L if (axis == "x" and tz > 0.90) else (MOSS_M if tz > 0.90 else MOSS_DEEP)
                elif cf < 0.13 and tz > 0.08:
                    col = pal[3]
                elif cf > 0.85 and not in_chute:
                    col = pal[0]
                else:
                    col = pal[1] if ((block + course) % 3 == 0) else (pal[2] if (block + course) % 3 == 1 else pal[3])

                if axis == "x":
                    cv.put_iso(along, perp, z, col, bias=0.05)
                else:
                    cv.put_iso(perp, along, z, col, bias=0.05)

            # Top cap of flanking mossy shoulders
            if not in_chute:
                for idp in range(12):
                    td = idp / 11.0
                    p = -2.8 + (rock_depth + 2.8) * td
                    h = hhash(int(along * 2), int(p * 2), 29)
                    col = MOSS_HI if (td > 0.55 and h > 0.45 and axis == "x") else (MOSS_L if td > 0.3 else MOSS_M)
                    if axis == "x":
                        cv.put_iso(along, p, lip_z + 0.4, col, bias=0.14)
                    else:
                        cv.put_iso(p, along, lip_z + 0.4, col, bias=0.14)

        # 2) Upper river water approaching & curling over the notched wet rock lip
        for ia in range(48):
            ta = ia / 47.0
            along = -w_half + 2.0 * w_half * ta
            for idp in range(18):
                td = idp / 17.0
                p = -3.4 + (3.4 + 2.3) * td
                lip_drop = max(0.0, (td - 0.68) / 0.32) ** 2 * 2.1
                z = (fall_h - 1.2) - lip_drop
                wave = (td * 2.0 - phase) % 1.0
                edge_foam = abs(along) > w_half - 1.2
                if td > 0.84:
                    crest_var = math.sin(along * 1.15 + frame * 2.1)
                    col = WAT_WHITE if crest_var > 0.05 else WAT_FOAM
                elif edge_foam or (wave > 0.76 and abs(math.sin(along * 0.9 + frame)) > 0.3):
                    col = WAT_GLINT if td < 0.65 else WAT_FOAM
                else:
                    col = WAT_MID if td < 0.45 else WAT_SHAL
                if axis == "x":
                    cv.put_iso(along, p, z, col, bias=0.28)
                else:
                    cv.put_iso(p, along, z, col, bias=0.28)

        # 3) Main cascading vertical waterfall curtain (vivid turquoise + animated white foam ribbons!)
        for ia in range(52):
            ta = ia / 51.0
            along = -(w_half - 0.2) + 2.0 * (w_half - 0.2) * ta
            edge_dist = 1.0 - abs(along) / w_half
            # 3 crisp falling foam ribbons spaced cleanly across the curtain width
            col_band = math.sin(along * 1.12 + 0.35)
            ribbon_id = int(math.floor((along + w_half) / 2.6))
            col_seed = (ribbon_id * 0.37) % 1.0

            for iz in range(44):
                tz = iz / 43.0  # 0 at plunge pool, 1 at top lip
                z = 1.2 + (fall_h - 2.8) * tz
                arc = 2.2 + 2.6 * math.sqrt(max(0.0, 1.0 - tz))
                # Clear downward scrolling phase: streaks travel downward by 1/3 cycle each frame!
                fall_coord = (1.0 - tz) * 2.2 - phase + col_seed
                streak = fall_coord % 1.0

                if tz > 0.88:
                    col = WAT_WHITE if (streak < 0.52 or col_band > 0.2) else WAT_FOAM
                elif tz < 0.14:
                    col = WAT_WHITE if ((int(along + frame) % 2 == 0) or streak < 0.5) else WAT_FOAM
                elif edge_dist < 0.16:
                    col = WAT_FOAM if streak < 0.52 else WAT_GLINT
                else:
                    # High-contrast falling foam streaks against rich Eden river turquoise!
                    is_white_streak = (col_band > 0.35 and 0.10 < streak < 0.42) or (col_band < -0.45 and 0.54 < streak < 0.82)
                    is_foam_streak = (col_band > 0.10 and 0.04 < streak < 0.52) or (col_band < -0.25 and 0.48 < streak < 0.88)
                    if is_white_streak:
                        col = WAT_WHITE if streak < 0.32 else WAT_FOAM
                    elif is_foam_streak:
                        col = WAT_GLINT if axis == "x" else WAT_SHAL
                    else:
                        # Rich turquoise water core (brighter on sunlit +X, deeper on shaded +Y)
                        if axis == "x":
                            col = WAT_SHAL if col_band > -0.20 else WAT_MID
                        else:
                            col = WAT_MID if col_band > -0.20 else WAT_DEEP

                if axis == "x":
                    cv.put_iso(along, arc, z, col, bias=0.45)
                else:
                    cv.put_iso(arc, along, z, col, bias=0.45)

        # 4) Bubbling white plunge-pool foam, concentric animated ripples & leaping spray!
        pool_c = 5.4
        for ir in range(22):
            tr = ir / 21.0
            rx = (w_half + 3.0) * tr
            ry = 3.8 * tr
            na = max(12, int(rx * 10) + 10)
            for ia in range(na):
                ang = (ia / na) * math.tau
                a_pos = math.cos(ang) * rx
                p_pos = pool_c + math.sin(ang) * ry
                rip = (tr * 1.8 - phase) % 1.0
                if tr < 0.44:
                    bubble = math.sin(a_pos * 1.3 + frame * 2.2) + math.cos(p_pos * 1.8 - frame * 1.9)
                    col = WAT_WHITE if bubble > -0.2 else WAT_FOAM
                elif rip > 0.66:
                    col = WAT_FOAM if tr < 0.78 else WAT_GLINT
                elif tr > 0.84:
                    col = WAT_MID if axis == "x" else WAT_DEEP
                else:
                    col = WAT_SHAL if (tr > 0.64) else WAT_GLINT
                if axis == "x":
                    cv.put_iso(a_pos, p_pos, 0.3, col, bias=0.36)
                else:
                    cv.put_iso(p_pos, a_pos, 0.3, col, bias=0.36)

        # 5) Billowing 3-frame animated plunge-pool spray puffs & dancing mist droplets!
        puff_specs = [
            (-5.8, 4.9, 2.3, 2.1),
            (-2.1, 5.6, 2.7, 2.5),
            (1.9, 5.7, 2.6, 2.4),
            (5.5, 5.0, 2.2, 2.0),
        ]
        for idx, (pa, pp, prad, ph) in enumerate(puff_specs):
            pulse = math.sin(((frame + idx * 0.9) / 3.0) * math.tau)
            r_now = prad * (0.86 + 0.24 * pulse)
            z_off = 0.7 + 0.80 * max(0.0, pulse)
            for iz in range(7):
                tz = iz / 6.0
                rr = r_now * math.sqrt(max(0.0, 1.0 - tz * tz * 0.92))
                for ia in range(14):
                    ang = (ia / 14.0) * math.tau
                    aa = pa + math.cos(ang) * rr
                    pp2 = pp + math.sin(ang) * rr * 0.85
                    zz = z_off + ph * tz
                    col = WAT_WHITE if tz > 0.45 else WAT_FOAM
                    if axis == "x":
                        cv.put_iso(aa, pp2, zz, col, bias=0.62)
                    else:
                        cv.put_iso(pp2, aa, zz, col, bias=0.62)

        # Leaping white spray droplets rising cleanly above plunge pool (shifting each frame)
        droplets = [
            (-6.8, 5.8, 3.8 + (frame % 3) * 1.1),
            (-3.2, 6.6, 4.8 + ((frame + 1) % 3) * 1.0),
            (0.6, 6.8, 4.2 + ((frame + 2) % 3) * 1.2),
            (4.0, 6.4, 4.6 + (frame % 3) * 1.1),
            (6.8, 5.6, 3.4 + ((frame + 1) % 3) * 1.0),
        ]
        for da, dp, dz in droplets:
            if axis == "x":
                cv.put_iso(da, dp, dz, WAT_WHITE, bias=0.75)
            else:
                cv.put_iso(dp, da, dz, WAT_WHITE, bias=0.75)

        # Wet river rocks framing the plunge-pool edges
        for ra, rp in ((-10.2, 5.4), (10.0, 5.2)):
            if axis == "x":
                draw_pebble(cv, ra, rp, 0.0, rad=2.1, h=2.0, pal_l=WET_L, pal_r=WET_R, bias=0.52)
            else:
                draw_pebble(cv, rp, ra, 0.0, rad=2.1, h=2.0, pal_l=WET_R, pal_r=WET_R, bias=0.52)

        apply_terrain_outline(cv)
        raw_frames.append(cv.to_image(crop=False))

    # Unified locked bounding box across all 3 frames -> ZERO animation jitter!
    boxes = [im.getbbox() for im in raw_frames if im.getbbox() is not None]
    x0 = min(b[0] for b in boxes)
    y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes)
    y1 = max(b[3] for b in boxes)
    return [im.crop((x0, y0, x1, y1)) for im in raw_frames]


# ==============================================================================
# 4. VOLCANIC & LAVA CONCEPT SPRITES (3 sprites)
# ==============================================================================
def make_volcano_vent():
    """volcano_vent.png (~74x62): dark jagged basalt volcanic cone with glowing magma caldera & front lava rivulet."""
    cv = IsoCanvas(86, 74, ox=43, oy=50)

    cone_h = 34.5
    base_r = 23.8
    top_r = 8.0

    def lava_channel_center(tz):
        return 0.96 + 0.22 * math.sin((1.0 - tz) * math.pi * 2.1)

    def lava_channel_halfw(tz):
        return 0.145 + 0.05 * (1.0 - tz)

    # 1) Sculpted jagged basalt volcanic cone with strong radial ridges & broken volcanic ledges
    steps_z = 92
    for iz in range(steps_z + 1):
        tz = iz / steps_z
        z = cone_h * tz
        r_prof = top_r + (base_r - top_r) * ((1.0 - tz) ** 1.38)
        na = max(48, int(r_prof * 11))
        for ia in range(na):
            ang = (ia / na) * math.tau
            # Sharp dramatic radial basalt ribs descending from the jagged caldera rim
            ridge_w = math.cos(ang * 7.0 + 0.35)
            ridge_sub = 0.45 * math.sin(ang * 13.0 - 0.8)
            ridge_amp = (1.7 + 2.4 * (1.0 - tz)) * (0.55 + 0.45 * math.sin(tz * math.pi))
            r = r_prof + ridge_amp * (0.68 * ridge_w + 0.32 * ridge_sub)

            ang_diff = math.atan2(math.sin(ang - lava_channel_center(tz)),
                                  math.cos(ang - lava_channel_center(tz)))
            notch = 3.8 * math.exp(-((ang_diff / 0.25) ** 2))
            rim_z = cone_h + 2.6 * math.cos(ang * 5.0 + 0.5) + 1.0 * math.sin(ang * 9.0) - notch
            if z > rim_z:
                continue

            u = math.cos(ang) * r
            v = math.sin(ang) * r

            # Faceted radial ridge normal so each basalt rib has a crisp sunlit left & shadowed right!
            dr_dang = -7.0 * 0.68 * math.sin(ang * 7.0 + 0.35) * 0.34
            nu = math.cos(ang) - math.sin(ang) * dr_dang
            nv = math.sin(ang) + math.cos(ang) * dr_dang
            nz = 0.56 + 0.24 * (1.0 - tz)
            nlen = math.sqrt(nu * nu + nv * nv + nz * nz)
            nu, nv, nz = nu / nlen, nv / nlen, nz / nlen
            dot = nu * SUN_U + nv * SUN_V + nz * SUN_Z

            in_lava = abs(ang_diff) < lava_channel_halfw(tz) and tz > 0.04
            near_lava = abs(ang_diff) < lava_channel_halfw(tz) + 0.14 and tz > 0.02
            ang_b = math.atan2(math.sin(ang - (0.50 + 0.12 * (0.42 - tz))),
                               math.cos(ang - (0.50 + 0.12 * (0.42 - tz))))
            in_branch = (0.06 < tz < 0.42) and abs(ang_b) < (0.055 * (1.0 - tz * 0.8))

            if in_lava:
                edge_f = abs(ang_diff) / max(0.01, lava_channel_halfw(tz))
                pulse = math.sin(tz * 18.0 + ang * 4.0)
                if edge_f < 0.34 and (tz > 0.34 or pulse > -0.2):
                    col = LAVA_WHITE if (tz > 0.58 and edge_f < 0.24) else LAVA_YEL
                elif edge_f < 0.68:
                    col = LAVA_GOLD if (tz > 0.46 or pulse > 0.1) else LAVA_ORG
                else:
                    col = LAVA_ORG if pulse > 0.0 else LAVA_RED
                cv.put_iso(u, v, z, col, bias=0.32)
                continue
            elif in_branch:
                col = LAVA_GOLD if tz > 0.22 else LAVA_ORG
                cv.put_iso(u, v, z, col, bias=0.28)
                continue

            # Organic broken volcanic rock ledges (accentuating radial ribs rather than uniform rings!)
            strata = ((z + ridge_w * 2.2) % 5.6) / 5.6
            broken_ledge = (strata < 0.11 and math.sin(ang * 5.0 + z * 0.4) > 0.05)
            near_rim = (rim_z - z) < 2.7

            if near_rim and (math.sin(ang) + math.cos(ang)) < 0.65:
                col = BASALT_GLOW2 if (rim_z - z) < 1.3 else BASALT_GLOW1
            elif near_lava:
                col = BASALT_GLOW2 if abs(ang_diff) < lava_channel_halfw(tz) + 0.06 else BASALT_GLOW1
            elif broken_ledge:
                col = BASALT_R[3] if dot < 0.1 else BASALT_L[3]
            elif dot > 0.34:
                col = BASALT_ASH if (ridge_w > 0.28) else BASALT_L[0]
            elif dot > 0.14:
                col = BASALT_L[1]
            elif dot > -0.04:
                col = BASALT_L[2]
            elif dot > -0.20:
                col = BASALT_R[0]
            elif dot > -0.36:
                col = BASALT_R[1]
            else:
                col = BASALT_R[2] if ridge_w > -0.3 else BASALT_R[3]

            cv.put_iso(u, v, z, col, bias=0.10)

    # 2) Glowing recessed magma caldera bowl at the summit!
    caldera_z = cone_h - 1.5
    steps_r = 22
    for ir in range(steps_r + 1):
        tr = ir / steps_r
        rr = (top_r - 0.5) * tr
        na = max(12, int(rr * 12) + 8)
        for ia in range(na):
            ang = (ia / na) * math.tau
            u = math.cos(ang) * rr
            v = math.sin(ang) * rr
            swirl = math.sin(u * 0.65 + v * 0.5) + math.cos(u * 0.4 - v * 0.7)
            if tr < 0.40 or (tr < 0.66 and swirl > 0.35):
                col = LAVA_WHITE if (tr < 0.26 and swirl > -0.1) else LAVA_YEL
            elif tr < 0.74:
                col = LAVA_GOLD if swirl > -0.3 else LAVA_ORG
            elif tr < 0.90:
                col = LAVA_ORG if swirl > 0.0 else LAVA_RED
            else:
                col = LAVA_DARK if (math.cos(ang) + math.sin(ang)) < 0.2 else BASALT_GLOW2
            cv.put_iso(u, v, caldera_z + (0.6 if tr > 0.85 else 0.0), col, bias=0.25)

    # 3) Glowing molten pool toe where the front lava rivulet reaches the volcano foot!
    toe_ang = lava_channel_center(0.04)
    toe_u = math.cos(toe_ang) * (base_r + 1.0)
    toe_v = math.sin(toe_ang) * (base_r + 1.0)
    for ir in range(10):
        tr = ir / 9.0
        for ia in range(20):
            ang = (ia / 20.0) * math.tau
            u = toe_u + math.cos(ang) * 4.0 * tr
            v = toe_v + math.sin(ang) * 3.2 * tr
            col = LAVA_YEL if tr < 0.35 else (LAVA_ORG if tr < 0.72 else LAVA_RED)
            cv.put_iso(u, v, 0.5, col, bias=0.38)

    # 4) Rugged dark basalt boulders at the base of the cone
    for bu, bv, brad, bh in (
        (-20.5, 8.5, 3.6, 4.0),
        (-12.5, 18.0, 3.0, 3.4),
        (19.0, 9.8, 3.6, 4.2),
        (22.2, -2.5, 3.0, 3.6),
        (4.5, 20.5, 2.7, 2.8),
    ):
        draw_faceted_spire(
            cv, uc=bu, vc=bv, z0=0.0, h=bh, ru=brad, rv=brad * 0.9,
            n_sides=5, rot=bu * 0.2,
            pal_l=BASALT_L, pal_r=BASALT_R, crack_col=BASALT_R[3],
            strata_step=3.5, top_hi=BASALT_ASH, taper_pow=0.85, flat_top=0.18,
            strata_strength=0.6, bias=0.30,
        )

    apply_terrain_outline(cv)

    # 5) Crisp glowing ember sparks rising above caldera (drawn AFTER outline so they stay luminous!)
    for eu, ev, ez, ec in (
        (-2.2, -0.5, cone_h + 3.4, LAVA_YEL),
        (2.4, -2.0, cone_h + 4.8, LAVA_ORG),
        (0.0, 1.5, cone_h + 5.8, LAVA_GOLD),
    ):
        cv.put_iso(eu, ev, ez, ec, bias=0.95)

    return cv.to_image(crop=True)


def make_lava_pool_frames():
    """lava_pool_0.png, lava_pool_1.png (~44x26): 2-frame glowing isometric molten lava pool ringed by dark basalt crust."""
    raw_frames = []
    rx_outer, ry_outer = 15.0, 13.6
    rx_inner, ry_inner = 11.2, 10.0

    for frame in range(2):
        cv = IsoCanvas(56, 38, ox=28, oy=20)
        shift = frame * 1.45

        # 1) Rugged raised outer ring of cooled dark basalt crust
        steps_a = 84
        for ia in range(steps_a):
            ang = (ia / steps_a) * math.tau
            wob = 1.0 + 0.08 * math.sin(ang * 5.0 + 0.4) + 0.05 * math.cos(ang * 9.0 - 0.6)
            ro_u, ro_v = rx_outer * wob, ry_outer * wob
            ri_u, ri_v = rx_inner * wob, ry_inner * wob

            for ir in range(14):
                tr = ir / 13.0
                u = math.cos(ang) * (ri_u + (ro_u - ri_u) * tr)
                v = math.sin(ang) * (ri_v + (ro_v - ri_v) * tr)
                z_rim = 2.6 * math.sin((1.0 - tr * 0.85) * math.pi * 0.68) + 0.55 * math.sin(ang * 7.0)
                lit = math.cos(ang) * SUN_U + math.sin(ang) * SUN_V

                if tr < 0.22:
                    col = BASALT_GLOW2 if ((int(ang * 4) + frame) % 2 == 0) else BASALT_GLOW1
                elif tr < 0.58:
                    col = BASALT_ASH if lit > 0.35 else (BASALT_L[0] if lit > 0.0 else BASALT_R[0])
                else:
                    col = BASALT_L[2] if lit > 0.1 else (BASALT_R[1] if lit > -0.25 else BASALT_R[3])

                cv.put_iso(u, v, max(0.0, z_rim), col, bias=0.18)
                if tr > 0.65 and z_rim > 0.8:
                    cv.put_iso(u, v, 0.2, BASALT_R[2] if lit > 0.0 else BASALT_R[3], bias=0.10)

        # 2) Glowing isometric molten lava basin with shifting magma cracks & floating slag crusts!
        for ir in range(28):
            tr = ir / 27.0
            na = max(14, int(tr * 72) + 10)
            for ia in range(na):
                ang = (ia / na) * math.tau
                wob = 1.0 + 0.08 * math.sin(ang * 5.0 + 0.4) + 0.05 * math.cos(ang * 9.0 - 0.6)
                u = math.cos(ang) * rx_inner * wob * tr
                v = math.sin(ang) * ry_inner * wob * tr

                c1 = math.sin(u * 0.42 + v * 0.28 + shift)
                c2 = math.cos(u * 0.30 - v * 0.46 - shift * 0.85)
                crack = abs(c1 + c2)

                d_isl1 = math.hypot(u + 3.6 - frame * 0.6, v - 1.4 + frame * 0.4)
                d_isl2 = math.hypot(u - 4.2 + frame * 0.5, v + 2.2 - frame * 0.3)

                if d_isl1 < 2.2 or d_isl2 < 1.8:
                    dmin = min(d_isl1 / 2.2, d_isl2 / 1.8)
                    col = BASALT_R[1] if dmin < 0.72 else LAVA_DARK
                elif tr > 0.84:
                    col = LAVA_RED if crack > 0.35 else LAVA_ORG
                elif crack < 0.20:
                    col = LAVA_WHITE if (tr < 0.58 and crack < 0.10) else LAVA_YEL
                elif crack < 0.45:
                    col = LAVA_GOLD
                elif crack < 0.92:
                    col = LAVA_ORG
                else:
                    col = LAVA_RED

                cv.put_iso(u, v, 0.6, col, bias=0.14)

        # 3) 2 bright bubbling magma hotspots that shift/pulse between frame 0 and frame 1
        hotspots = [(-1.8, -2.5), (3.0, -0.5)] if frame == 0 else [(1.2, -3.2), (-2.6, 2.2)]
        for hu, hv in hotspots:
            cv.put_iso(hu, hv, 1.0, LAVA_WHITE, bias=0.25)
            cv.put_iso(hu + 0.8, hv, 0.9, LAVA_YEL, bias=0.24)
            cv.put_iso(hu, hv + 0.8, 0.9, LAVA_YEL, bias=0.24)

        # 4) Small jagged basalt chunks along the front-left/right outer edge
        for bu, bv, br in ((-14.2, 4.4, 1.8), (14.0, -3.4, 1.8), (4.4, 12.6, 1.6)):
            draw_pebble(cv, bu, bv, 0.0, rad=br, h=1.8, pal_l=BASALT_L, pal_r=BASALT_R, bias=0.30)

        apply_terrain_outline(cv)
        raw_frames.append(cv.to_image(crop=False))

    # Lock unified bounding box across both frames -> ZERO animation jitter!
    boxes = [im.getbbox() for im in raw_frames if im.getbbox() is not None]
    x0 = min(b[0] for b in boxes)
    y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes)
    y1 = max(b[3] for b in boxes)
    return [im.crop((x0, y0, x1, y1)) for im in raw_frames]


# ==============================================================================
# 2X-ZOOMED LABELED REVIEW SHEET
# ==============================================================================
def make_review_sheet(generated):
    """Build 2x-zoomed labeled review sheet at art/out/terrain_features_review.png."""
    Z = 2
    W = 1140
    bg_grass = (104, 134, 82, 255)
    bg_bar = (43, 58, 45, 255)
    txt_col = (255, 248, 224, 255)
    sub_col = (224, 236, 206, 255)

    rows = [
        (
            "1. Mountain Crags & Highland Rock Outcrops (with Eden yar_rock_e & well reference)",
            ["crag_a", "crag_b", "crag_peak", "yar_rock_e", "well"],
            bg_grass,
        ),
        (
            "2. Isometric Cliff-Step Rock Ledges (+X sunlit upper-left->lower-right, +Y shadowed upper-right->lower-left)",
            ["ledge_x", "ledge_y"],
            bg_grass,
        ),
        (
            "3. Animated Cascading Waterfalls - 3 Frames x 2 Orientations (waterfall_x_0..2 & waterfall_y_0..2)",
            ["waterfall_x_0", "waterfall_x_1", "waterfall_x_2", "waterfall_y_0", "waterfall_y_1", "waterfall_y_2"],
            (72, 114, 126, 255),
        ),
        (
            "4. Volcanic & Lava Concept Sprites (volcano_vent, lava_pool_0, lava_pool_1 - shown on volcanic ash)",
            ["volcano_vent", "lava_pool_0", "lava_pool_1"],
            (74, 70, 68, 255),
        ),
    ]

    loaded = {}
    for _, keys, _ in rows:
        for k in keys:
            if k not in loaded:
                p = os.path.join(SPRITES, k + ".png")
                if os.path.exists(p):
                    loaded[k] = Image.open(p).convert("RGBA")

    total_h = 16
    for _, keys, _ in rows:
        max_h = max(loaded[k].height for k in keys if k in loaded) * Z
        total_h += 24 + 14 + max_h + 34
    total_h += 24 + 14 + 130 + 24

    sheet = Image.new("RGBA", (W, total_h), bg_grass)
    dr = ImageDraw.Draw(sheet)

    y = 10
    for title, keys, row_bg in rows:
        max_h = max(loaded[k].height for k in keys if k in loaded) * Z
        block_h = 24 + 14 + max_h + 30
        dr.rectangle([(0, y), (W, y + block_h)], fill=row_bg)
        dr.rectangle([(0, y), (W, y + 22)], fill=bg_bar)
        dr.text((12, y + 5), title, fill=txt_col)
        y += 32

        x = 22
        for k in keys:
            im = loaded.get(k)
            if im is None:
                continue
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            tag = f"{k} ({im.width}x{im.height})"
            dr.text((x, y + max_h + 5), tag, fill=txt_col if k in generated else sub_col)
            x += max(big.width + 32, 148)
        y += max_h + 34

    # Composition & isometric alignment sanity check strip
    dr.rectangle([(0, y), (W, y + 22)], fill=bg_bar)
    dr.text((12, y + 5), "5. Isometric Alignment & Composition Check (2x zoom): Tiled Ledges + Waterfall + Crag Peak + Volcano", fill=txt_col)
    y += 30

    lx = loaded["ledge_x"].resize((loaded["ledge_x"].width * Z, loaded["ledge_x"].height * Z), Image.NEAREST)
    ly = loaded["ledge_y"].resize((loaded["ledge_y"].width * Z, loaded["ledge_y"].height * Z), Image.NEAREST)
    wf = loaded["waterfall_x_1"].resize((loaded["waterfall_x_1"].width * Z, loaded["waterfall_x_1"].height * Z), Image.NEAREST)
    cp = loaded["crag_peak"].resize((loaded["crag_peak"].width * Z, loaded["crag_peak"].height * Z), Image.NEAREST)
    vv = loaded["volcano_vent"].resize((loaded["volcano_vent"].width * Z, loaded["volcano_vent"].height * Z), Image.NEAREST)

    sheet.alpha_composite(lx, (30, y + 18))
    sheet.alpha_composite(lx, (30 + 58, y + 18 + 29))
    dr.text((30, y + 106), "+X 2:1 terrace chain", fill=txt_col)

    sheet.alpha_composite(ly, (290, y + 18))
    sheet.alpha_composite(ly, (290 - 58, y + 18 + 29))
    dr.text((232, y + 106), "+Y 2:1 terrace chain", fill=txt_col)

    sheet.alpha_composite(lx, (460, y + 28))
    sheet.alpha_composite(ly, (460 - 60, y + 28))
    dr.text((405, y + 106), "+X / +Y sunlit+shaded ridge", fill=txt_col)

    sheet.alpha_composite(cp, (615, y + 112 - cp.height))
    sheet.alpha_composite(wf, (795, y + 108 - wf.height))
    sheet.alpha_composite(vv, (915, y + 112 - vv.height))

    dst = os.path.join(OUT, "terrain_features_review.png")
    sheet.save(dst)
    print(f"Saved review sheet: {dst} ({sheet.width}x{sheet.height})")


def main():
    os.makedirs(SPRITES, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)

    results = {}

    # 1. Mountain Crags & Highland Rock Outcrops
    for name, fn in (
        ("crag_a", make_crag_a),
        ("crag_b", make_crag_b),
        ("crag_peak", make_crag_peak),
    ):
        results[name] = fn()

    # 2. Isometric Cliff-Step Rock Ledges
    results["ledge_x"] = make_ledge("x")
    results["ledge_y"] = make_ledge("y")

    # 3. Animated Cascading Waterfalls (3 frames x 2 orientations)
    for axis in ("x", "y"):
        frames = make_waterfall_frames(axis)
        for idx, im in enumerate(frames):
            results[f"waterfall_{axis}_{idx}"] = im

    # 4. Volcanic & Lava Concept Sprites
    results["volcano_vent"] = make_volcano_vent()
    lava_frames = make_lava_pool_frames()
    for idx, im in enumerate(lava_frames):
        results[f"lava_pool_{idx}"] = im

    print(f"Generated {len(results)} terrain feature sprites in {SPRITES}:")
    for name, im in results.items():
        path = os.path.join(SPRITES, f"{name}.png")
        im.save(path)
        print(f"  {name + '.png':22s} -> {im.width:3d}x{im.height:<3d}")

    make_review_sheet(set(results.keys()))


if __name__ == "__main__":
    main()
