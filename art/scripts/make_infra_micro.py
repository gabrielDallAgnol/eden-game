#!/usr/bin/env python3
"""
Phase 5 — Village Infrastructure, Hearth, Ground-Pile Items & Micro-Props (1:1 native pixel art).
Replaces the remaining legacy code-drawn sprites in src/art.js with cohesive, hand-tuned
1:1 pixel art harmonized to Eden's warm chestnut, cobbled-stone, and parchment master palette:
  - Timber river bridges (bridge_x, bridge_y, bridge_piles_x, bridge_piles_y) — exact 64x56 tiling
  - Palisade fences & village gates (fence_x, fence_y, gate_x, gate_y) — exact 38x36 tiling
  - Kitchen garden beds (garden_0..2) — exact 40x24 isometric beds
  - Campfire hearth ring, 2-frame fire, 2-frame tree flame, 3-state ash/embers, bones (9 sprites)
  - Carried & ground-pile resource items (item_log, item_stone, item_meat, item_fish, item_grain,
    item_sticks, item_basket) — 7 crisp shaded sprites with selective outlines
  - Woodland floor micro-props (prop_stump_fresh, mushrooms_a, mushrooms_b) — 3 sprites
"""
import json
import math
import os
import sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_buildings import (
    ROOT, SPRITES, OUT, rgb, hhash,
    INK, SEAM_L, SEAM_R, WOOD_L, WOOD_R, WOOD_T, POST_L, POST_R, POST_T, RAW_LOG,
    DAUB_L, DAUB_R, THATCH_L, THATCH_R, REED_L, REED_R,
    STONE_L, STONE_R, STONE_T, CLAY_L, CLAY_R,
    EARTH, GRASS_H, GLOW, WATER_D, HIDE_L, HIDE_R, DOOR_DARK,
    IsoCanvas,
)
from make_knacks import (
    CORD_L, CORD_M, CORD_D, BONE_L, BONE_M, FISH_L, FISH_D, MEAT_L, MEAT_D,
    BERRY_R, FLOWER_W, FLOWER_Y, FLOWER_P,
)

# Additional cohesive accents
WATER_FOAM = rgb("#d8eef2")
WATER_RIP = rgb("#9cc8d4")
MOSS_L = rgb("#7e9e4a")
MOSS_D = rgb("#526e32")
LOAM_L = rgb("#725036")
LOAM_M = rgb("#5a3e28")
LOAM_D = rgb("#422c1c")
LEAF_L = rgb("#74a242")
LEAF_M = rgb("#527e30")
LEAF_D = rgb("#385a24")
FIRE_W = rgb("#fff8cc")
FIRE_Y = rgb("#ffd854")
FIRE_O = rgb("#f08228")
FIRE_R = rgb("#c83e26")
CHAR_L = rgb("#564c48")
CHAR_M = rgb("#3a3230")
CHAR_D = rgb("#241e1e")
ASH_L = rgb("#9a928a")
ASH_M = rgb("#746d68")
ASH_D = rgb("#504a46")
MUSH_R = rgb("#c84434")
MUSH_RD = rgb("#962c22")
MUSH_Y = rgb("#e4a63a")
MUSH_YD = rgb("#b87822")


def selout_image(im, skip_bright_glow=False):
    """Add material-aware 1px selective outline (darkened neighbor tone, never pure black)."""
    w, h = im.size
    px = im.load()
    out = im.copy()
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 0:
                continue
            nbrs = []
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 180:
                    nbrs.append(px[nx, ny])
            if not nbrs:
                continue
            r = sum(c[0] for c in nbrs) // len(nbrs)
            g = sum(c[1] for c in nbrs) // len(nbrs)
            b = sum(c[2] for c in nbrs) // len(nbrs)
            if skip_bright_glow and (r > 210 and g > 140):
                continue
            or_ = max(32, min(88, int(r * 0.42)))
            og = max(24, min(72, int(g * 0.40)))
            ob = max(20, min(66, int(b * 0.42)))
            opx[x, y] = (or_, og, ob, 255)
    return out


class PixBuf:
    """Simple 2D pixel buffer with depth-like painter helpers for exact tile-aligned sprites."""
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.px = self.im.load()

    def put(self, x, y, col, alpha=255):
        ix, iy = int(round(x)), int(round(y))
        if 0 <= ix < self.w and 0 <= iy < self.h:
            if alpha >= 255:
                self.px[ix, iy] = (col[0], col[1], col[2], 255)
            else:
                bg = self.px[ix, iy]
                if bg[3] == 0:
                    self.px[ix, iy] = (col[0], col[1], col[2], alpha)
                else:
                    a = alpha / 255.0
                    self.px[ix, iy] = (
                        int(bg[0] * (1 - a) + col[0] * a),
                        int(bg[1] * (1 - a) + col[1] * a),
                        int(bg[2] * (1 - a) + col[2] * a),
                        min(255, bg[3] + alpha),
                    )

    def rect(self, x, y, w, h, col, alpha=255):
        for yy in range(int(round(y)), int(round(y)) + h):
            for xx in range(int(round(x)), int(round(x)) + w):
                self.put(xx, yy, col, alpha)

    def line(self, x0, y0, x1, y1, col, thick=1):
        steps = max(1, int(math.hypot(x1 - x0, y1 - y0) * 2.2))
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            c = col(t) if callable(col) else col
            if thick <= 1:
                self.put(x, y, c)
            else:
                self.put(x, y, c)
                self.put(x, y + 1, c)
                if thick >= 3:
                    self.put(x + 1, y, c)


# ==============================================================================
# 1. TIMBER RIVER BRIDGES (exact 64x56 geometry matching src/art.js bridgeSprite)
# ==============================================================================
def make_bridge(horiz=True, piles=False):
    pb = PixBuf(64, 56)
    top = (32.0, 8.0)
    ax = (32.0, 16.0) if horiz else (-32.0, 16.0)
    ay = (-32.0, 16.0) if horiz else (32.0, 16.0)

    def at(u, v, lift=0.0):
        return (top[0] + u * ax[0] + v * ay[0], top[1] + u * ax[1] + v * ay[1] - lift)

    D = 4.0

    # Back piles first (v=0.12), then front piles (v=0.88)
    for v_side in (0.12, 0.88):
        for u_pos in (0.18, 0.82):
            px0, py0 = at(u_pos, v_side, -D - 10)
            # Crisp turquoise-white water ripple ellipse around pile base
            for dx in range(-4, 5):
                col = WATER_FOAM if abs(dx) <= 2 else WATER_RIP
                pb.put(px0 + dx, py0, col, 215 if abs(dx) <= 3 else 145)
            pb.put(px0 - 2, py0 + 1, WATER_RIP, 140)
            pb.put(px0 + 2, py0 + 1, WATER_RIP, 140)
            # Vertical timber pile (4px wide rounded log, mossy near waterline)
            qx, qy = at(u_pos, v_side, D)
            pile_h = int(D + 10)
            for yy in range(pile_h):
                wet = yy >= pile_h - 3
                c0 = MOSS_D if wet else WOOD_L[2]
                c1 = MOSS_L if wet else POST_L
                c2 = MOSS_D if wet else POST_R
                c3 = SEAM_R if wet else WOOD_R[3]
                pb.put(qx - 1, qy + yy, c1)
                pb.put(qx, qy + yy, c0)
                pb.put(qx + 1, qy + yy, c2)
                pb.put(qx + 2, qy + yy, c3)

    if piles:
        # Half-built bridge: cross-beams & cord lashings waiting for planks
        for u_pos in (0.18, 0.82):
            p0 = at(u_pos, 0.08, D + 1)
            p1 = at(u_pos, 0.92, D + 1)
            pb.line(p0[0], p0[1] + 2, p1[0], p1[1] + 2, WOOD_R[2], thick=2)
            pb.line(p0[0], p0[1], p1[0], p1[1], WOOD_T[1], thick=2)
            pb.line(p0[0], p0[1] - 1, p1[0], p1[1] - 1, WOOD_T[0], thick=1)
            for v_lash in (0.13, 0.87):
                lx, ly = at(u_pos, v_lash, D + 1)
                pb.put(lx, ly, CORD_L)
                pb.put(lx + 1, ly + 1, CORD_D)
        # Single rough guide stringer laid along the middle
        s0, s1 = at(0.06, 0.50, D + 2), at(0.94, 0.50, D + 2)
        pb.line(s0[0], s0[1] + 1, s1[0], s1[1] + 1, WOOD_R[1], thick=1)
        pb.line(s0[0], s0[1], s1[0], s1[1], WOOD_L[0], thick=1)
        return selout_image(pb.im)

    # Back handrail first (behind deck)
    def draw_rail(v_rail):
        for u_p in (0.06, 0.50, 0.94):
            rx, ry = at(u_p, v_rail, D)
            for yy in range(7):
                pb.put(rx - 1, ry - 6 + yy, POST_L if yy < 5 else SEAM_L)
                pb.put(rx, ry - 6 + yy, POST_R if yy < 5 else SEAM_R)
                pb.put(rx + 1, ry - 6 + yy, WOOD_R[3])
            # Pale adze-cut post cap & hemp cord lashing at rail joint
            pb.put(rx - 1, ry - 7, WOOD_T[0])
            pb.put(rx, ry - 7, WOOD_T[1])
            pb.put(rx - 1, ry - 5, CORD_L)
            pb.put(rx, ry - 5, CORD_M)
            pb.put(rx + 1, ry - 5, CORD_D)
        # Main top handrail + mid-rail (fits cleanly inside y >= 1 at back corner)
        r0, r1 = at(0.0, v_rail, D + 5), at(1.0, v_rail, D + 5)
        pb.line(r0[0], r0[1] + 1, r1[0], r1[1] + 1, WOOD_R[1], thick=1)
        pb.line(r0[0], r0[1], r1[0], r1[1], WOOD_L[0], thick=1)
        pb.line(r0[0], r0[1] - 1, r1[0], r1[1] - 1, WOOD_T[0], thick=1)
        m0, m1 = at(0.0, v_rail, D + 2.5), at(1.0, v_rail, D + 2.5)
        pb.line(m0[0], m0[1] + 1, m1[0], m1[1] + 1, WOOD_R[2], thick=1)
        pb.line(m0[0], m0[1], m1[0], m1[1], WOOD_L[1], thick=1)

    draw_rail(0.10)

    # Deck under-thickness (shadowed timber skirt) + cross-laid weathered planks
    for iu in range(44):
        u = iu / 43.0
        plank_id = int(u * 10)
        seam = (u * 10 - plank_id) < 0.14
        # Shadowed apron along front/lower side of bridge deck
        ax0, ay0 = at(u, 0.92, D)
        for dy in range(1, 5):
            pb.put(ax0, ay0 + dy, WOOD_R[2] if dy >= 3 else WOOD_R[1])
        # Plank cross-surface
        for iv in range(36):
            v = 0.08 + (iv / 35.0) * 0.84
            px, py = at(u, v, D)
            if v < 0.14 or v > 0.86:
                # Heavy edge curb beam
                col = WOOD_L[0] if v < 0.14 else WOOD_R[0]
            elif seam:
                col = SEAM_L
            else:
                grain = (plank_id * 7 + int(v * 5)) % 4
                if plank_id % 3 == 0:
                    col = WOOD_T[0] if grain < 2 else WOOD_T[1]
                elif plank_id % 3 == 1:
                    col = WOOD_T[1] if grain < 2 else WOOD_L[0]
                else:
                    col = WOOD_L[0] if grain < 2 else WOOD_L[1]
            pb.put(px, py, col)

    # Front handrail (in front of deck)
    draw_rail(0.90)
    return selout_image(pb.im)


# ==============================================================================
# 2. PALISADE FENCES & TIMBER GATES (exact 38x36 alignment matching fenceSprite)
# ==============================================================================
def make_fence(along_x=True, gate=False):
    pb = PixBuf(38, 36)

    def base_xy(t):
        px = (3.0 + t * 30.0) if along_x else (33.0 - t * 30.0)
        py = 14.0 + t * 15.0
        return px, py

    if not gate:
        n = 7
        for k in range(n):
            t = (k + 0.5) / n
            px, py = base_xy(t)
            tall = 13 + (k % 2)
            # Subtle mossy earth footing at base
            pb.put(px - 1, py + 1, EARTH[2])
            pb.put(px, py + 1, EARTH[1])
            pb.put(px + 1, py + 1, MOSS_D if k % 2 == 0 else EARTH[2])
            # Rounded sharpened palisade log (4px wide shaft tapering to pale adze-cut point)
            for yy in range(tall):
                y = py - tall + yy
                if yy == 0:
                    pb.put(px, y, WOOD_T[0])
                elif yy == 1:
                    pb.put(px - 1, y, WOOD_T[0])
                    pb.put(px, y, WOOD_T[1])
                    pb.put(px + 1, y, WOOD_L[0])
                elif yy == 2:
                    pb.put(px - 1, y, WOOD_T[1])
                    pb.put(px, y, WOOD_L[0])
                    pb.put(px + 1, y, WOOD_R[0])
                else:
                    knot = (yy + k * 3) % 6 == 0
                    c_l = WOOD_L[1] if knot else (WOOD_L[0] if not along_x else WOOD_L[1])
                    c_m = WOOD_L[2] if knot else (WOOD_L[1] if not along_x else WOOD_R[0])
                    c_r = WOOD_R[2] if knot else WOOD_R[1]
                    pb.put(px - 1, y, c_l)
                    pb.put(px, y, c_m)
                    pb.put(px + 1, y, c_r)
        # Twin horizontal tie-rails lashed with golden hemp cord
        for h_off in (5, 9):
            p0, p1 = base_xy(0.02), base_xy(0.98)
            pb.line(p0[0], p0[1] - h_off + 1, p1[0], p1[1] - h_off + 1, SEAM_R, thick=1)
            pb.line(p0[0], p0[1] - h_off, p1[0], p1[1] - h_off, WOOD_L[0], thick=1)
            for k in (1, 3, 5):
                lx, ly = base_xy((k + 0.5) / n)
                pb.put(lx, ly - h_off, CORD_L)
                pb.put(lx + 1, ly - h_off + 1, CORD_D)
    else:
        # Village timber gateway: twin sturdy notched gateposts + overhead lashed lintel (unclipped within 38x36)
        posts = [base_xy(0.08), base_xy(0.92)]
        tall = 14
        for idx, (px, py) in enumerate(posts):
            # Cobble & earth post footing
            for dx in (-2, -1, 0, 1, 2):
                pb.put(px + dx, py + 1, STONE_R[1] if abs(dx) == 1 else EARTH[2])
            for yy in range(tall):
                y = py - tall + yy
                if yy == 0:
                    pb.put(px - 1, y, WOOD_T[0])
                    pb.put(px, y, WOOD_T[0])
                elif yy == 1:
                    pb.put(px - 2, y, WOOD_T[0])
                    pb.put(px - 1, y, WOOD_T[1])
                    pb.put(px, y, WOOD_L[0])
                    pb.put(px + 1, y, WOOD_R[0])
                else:
                    pb.put(px - 2, y, WOOD_L[0])
                    pb.put(px - 1, y, POST_L)
                    pb.put(px, y, POST_R)
                    pb.put(px + 1, y, WOOD_R[3])
            # Hemp cord lashing band under the lintel
            pb.put(px - 2, py - tall + 4, CORD_L)
            pb.put(px - 1, py - tall + 4, CORD_M)
            pb.put(px, py - tall + 4, CORD_D)
            pb.put(px + 1, py - tall + 4, CORD_D)
        # Overhead lashed timber cross-lintel bridging the two gateposts
        (x0, y0), (x1, y1) = posts[0], posts[1]
        pb.line(x0, y0 - tall + 4, x1, y1 - tall + 4, SEAM_R, thick=1)
        pb.line(x0, y0 - tall + 3, x1, y1 - tall + 3, WOOD_R[0], thick=1)
        pb.line(x0, y0 - tall + 2, x1, y1 - tall + 2, WOOD_L[0], thick=1)
        pb.line(x0, y0 - tall + 1, x1, y1 - tall + 1, WOOD_T[0], thick=1)
        # Diagonal knee-braces under the lintel
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        pb.line(x0, y0 - tall + 7, x0 + (mx - x0) * 0.35, y0 - tall + 4, WOOD_R[1], thick=1)
        pb.line(x1, y1 - tall + 7, x1 + (mx - x1) * 0.35, y1 - tall + 4, WOOD_R[1], thick=1)

    return selout_image(pb.im)


# ==============================================================================
# 3. KITCHEN GARDEN BEDS (3 stages, exact 40x24 matching gardenSprite)
# ==============================================================================
def make_garden(stage):
    pb = PixBuf(40, 24)
    cx, cy = 20.0, 12.0
    rx, ry = 17.5, 8.8
    # Low woven wattle border & dark rich furrowed soil inside
    for y in range(24):
        for x in range(40):
            dx = (x - cx) / rx
            dy = (y - cy) / ry
            d = abs(dx) + abs(dy)
            if d > 1.04:
                continue
            if d > 0.86:
                # Woven wattle twig edging (sunlit on upper-left, shaded lower-right)
                weave = (x + y) % 3 == 0
                if dx + dy < 0:
                    col = WOOD_L[0] if weave else WOOD_T[1]
                else:
                    col = WOOD_R[1] if weave else WOOD_R[2]
                pb.put(x, y, col)
                if dy > 0 and d > 0.92:
                    pb.put(x, y + 1, SEAM_R)
            else:
                # Hoed diagonal soil furrows matching isometric axes
                furrow = int((x * 0.5 + y) % 4)
                col = LOAM_D if furrow == 0 else (LOAM_L if furrow == 2 else LOAM_M)
                pb.put(x, y, col)

    # Plant rows based on stage (0=sprouts, 1=herbs & early buds, 2=lush blooms + clay watering jug)
    bloom_cols = [BERRY_R, FLOWER_Y, FLOWER_W, FLOWER_P, rgb("#e88c34")]
    for k in range(18):
        fx = ((k * 7 + stage * 3) % 13) / 12.0 - 0.5
        fy = ((k * 11 + stage * 5) % 9) / 8.0 - 0.5
        if abs(fx) + abs(fy) > 0.72:
            continue
        px = int(cx + fx * rx * 1.4)
        py = int(cy + fy * ry * 1.4)
        if stage == 0:
            if k % 2 == 0:
                pb.put(px, py - 1, LEAF_L)
                pb.put(px + 1, py, LEAF_M)
        elif stage == 1:
            pb.put(px - 1, py, LEAF_D)
            pb.put(px, py, LEAF_M)
            pb.put(px + 1, py, LEAF_L)
            pb.put(px, py - 1, LEAF_L)
            if k % 3 == 0:
                pb.put(px, py - 2, FLOWER_Y if k % 2 == 0 else FLOWER_W)
        else:
            # Stage 2: lush leafy herbs + vibrant cottage blossoms
            pb.put(px - 1, py, LEAF_D)
            pb.put(px, py, LEAF_M)
            pb.put(px + 1, py, LEAF_L)
            pb.put(px, py - 1, LEAF_L)
            c = bloom_cols[k % len(bloom_cols)]
            pb.put(px, py - 2, c)
            pb.put(px + 1, py - 2, c)
            if k % 2 == 0:
                pb.put(px - 1, py - 2, FLOWER_W if c == BERRY_R else c)

    if stage == 2:
        # Tiny terracotta watering jug tucked on the right garden rim
        jx, jy = 31, 12
        for dy in range(-3, 2):
            for dx in range(-2, 3):
                if dy == -3 and abs(dx) > 1:
                    continue
                pb.put(jx + dx, jy + dy, CLAY_L[0] if dx < 0 else CLAY_R[0])
        pb.put(jx, jy - 3, DOOR_DARK)

    return selout_image(pb.im)


# ==============================================================================
# 4. HEARTH RING, 2-FRAME CAMPFIRE, TREE FLAME, ASH/EMBERS & BONES (1:1 native!)
# ==============================================================================
def make_hearth_ring():
    """Cobbled stone fire ring matching well.png stonework around dark earth & kindling."""
    pb = PixBuf(28, 18)
    cx, cy = 14.0, 9.5
    # Charred inner earth oval
    for y in range(18):
        for x in range(28):
            nx = (x - cx) / 9.2
            ny = (y - cy) / 4.8
            if nx * nx + ny * ny <= 1.0:
                pb.put(x, y, CHAR_M if (x + y) % 3 == 0 else EARTH[3])
    # 10 individual rounded cobble stones around the perimeter (back first, front last)
    stones = []
    for k in range(10):
        ang = (k / 10.0) * math.tau + 0.25
        sx = cx + math.cos(ang) * 9.6
        sy = cy + math.sin(ang) * 5.0
        stones.append((sy, sx, k))
    stones.sort()
    for sy, sx, k in stones:
        rad_x = 2.6 if k % 2 == 0 else 2.2
        rad_y = 2.0
        for dy in range(-2, 3):
            for dx in range(-3, 4):
                if (dx / rad_x) ** 2 + (dy / rad_y) ** 2 <= 1.0:
                    lit = -(dx * 0.45 + dy * 0.65)
                    col = STONE_T[0] if lit > 0.35 else (STONE_L[1] if lit > -0.15 else STONE_R[1])
                    pb.put(sx + dx, sy + dy, col)
    return selout_image(pb.im)


def make_fire(frame=0):
    """Crisp 1:1 18x18 animated campfire over crossed split logs & glowing coals."""
    pb = PixBuf(18, 18)
    # Crossed dark split firewood logs at base
    pb.line(3, 16, 14, 13, WOOD_R[1], thick=2)
    pb.line(4, 15, 13, 13, WOOD_L[1], thick=1)
    pb.line(4, 13, 15, 16, WOOD_R[2], thick=2)
    pb.line(5, 13, 14, 15, WOOD_L[0], thick=1)
    # Glowing coal bed between logs
    for cx, cy in ((7, 15), (8, 16), (9, 15), (10, 16), (11, 15), (9, 16)):
        pb.put(cx, cy, FIRE_R if (cx + frame) % 2 == 0 else FIRE_O)

    # Full, warm central flame body + side lick tongues (balanced across both frames)
    def flame_lobe(cx0, base_y, height, max_w, tip_lean):
        for y in range(max(1, int(base_y - height)), int(base_y) + 1):
            th = (base_y - y) / max(1.0, height)
            hw = math.sin(math.pow(th, 0.72) * math.pi) * max_w
            cx = cx0 + tip_lean * (th ** 1.6)
            for x in range(1, 17):
                dx = abs(x - cx)
                if dx > hw:
                    continue
                r = dx / max(0.4, hw)
                if th < 0.42 and r < 0.45:
                    col = FIRE_W
                elif th < 0.70 and r < 0.72:
                    col = FIRE_Y
                elif th < 0.90 and r < 0.88:
                    col = FIRE_O
                else:
                    col = FIRE_R
                pb.put(x, y, col)

    if frame == 0:
        flame_lobe(6.2, 14.5, 8.2, 2.9, -1.6)
        flame_lobe(12.2, 14.5, 7.6, 2.7, 1.8)
        flame_lobe(9.0, 15.0, 12.6, 4.6, -1.1)
        pb.put(8, 1, FIRE_Y); pb.put(14, 6, FIRE_O); pb.put(4, 5, FIRE_Y)
    else:
        flame_lobe(5.8, 14.5, 7.8, 2.8, -1.8)
        flame_lobe(11.8, 14.5, 8.8, 2.9, 1.5)
        flame_lobe(9.0, 15.0, 12.6, 4.6, 1.2)
        pb.put(10, 1, FIRE_Y); pb.put(4, 6, FIRE_O); pb.put(13, 4, FIRE_Y)
    return pb.im


def make_flame(frame=0):
    """Crisp 1:1 16x16 animated flame for burning trees/brush."""
    pb = PixBuf(16, 16)
    def lobe(cx0, base_y, height, max_w, lean):
        for y in range(max(1, int(base_y - height)), int(base_y) + 1):
            th = (base_y - y) / max(1.0, height)
            hw = math.sin(math.pow(th, 0.72) * math.pi) * max_w
            cx = cx0 + lean * (th ** 1.5)
            for x in range(1, 15):
                dx = abs(x - cx)
                if dx > hw:
                    continue
                r = dx / max(0.4, hw)
                col = FIRE_W if (th < 0.38 and r < 0.45) else (FIRE_Y if (th < 0.68 and r < 0.72) else (FIRE_O if r < 0.88 else FIRE_R))
                pb.put(x, y, col)

    if frame == 0:
        lobe(5.5, 14.0, 7.5, 2.4, -1.4)
        lobe(10.5, 14.0, 7.0, 2.3, 1.5)
        lobe(8.0, 14.5, 12.0, 4.2, -0.9)
        pb.put(7, 1, FIRE_Y); pb.put(12, 5, FIRE_O)
    else:
        lobe(5.2, 14.0, 7.0, 2.3, -1.5)
        lobe(10.5, 14.0, 8.0, 2.5, 1.3)
        lobe(8.0, 14.5, 12.0, 4.2, 1.0)
        pb.put(9, 1, FIRE_Y); pb.put(3, 5, FIRE_O)
    return pb.im


def make_ash(state=0):
    """20x11 ash pile with charred crossed sticks: 0=cold ash, 1&2=pulsing warm embers."""
    pb = PixBuf(20, 11)
    cx, cy = 10.0, 6.2
    for y in range(11):
        for x in range(20):
            nx = (x - cx) / 7.8
            ny = (y - cy) / 3.4
            if nx * nx + ny * ny <= 1.0:
                d = nx * nx + ny * ny
                col = ASH_L if d < 0.35 else (ASH_M if (x + y) % 2 == 0 else ASH_D)
                pb.put(x, y, col)
    # Two charred half-burnt sticks resting across the ash
    pb.line(4, 7, 13, 4, CHAR_D, thick=1)
    pb.line(4, 6, 12, 4, CHAR_L, thick=1)
    pb.line(7, 4, 16, 7, CHAR_M, thick=1)
    if state > 0:
        embers = [(8, 6), (11, 5), (10, 7), (13, 6)] if state == 1 else [(9, 5), (12, 6), (7, 6), (10, 6)]
        for i, (ex, ey) in enumerate(embers):
            pb.put(ex, ey, FIRE_Y if (i == 0 and state == 1) or (i == 1 and state == 2) else (FIRE_O if i < 2 else FIRE_R))
    return pb.im


def make_bones():
    """Weathered pale ribcage, tiny animal skull & leg bone on the grass (22x13)."""
    pb = PixBuf(22, 13)
    # Curved spine & 3 pale ribs
    pb.line(5, 7, 13, 8, BONE_M, thick=1)
    for rx in (7, 9, 11):
        pb.put(rx, 5, BONE_L)
        pb.put(rx - 1, 6, BONE_L)
        pb.put(rx, 8, BONE_M)
        pb.put(rx + 1, 9, BONE_L)
    # Small animal skull on right
    for dy in range(-1, 2):
        for dx in range(-1, 3):
            pb.put(16 + dx, 6 + dy, BONE_L if dy <= 0 else BONE_M)
    pb.put(16, 6, CHAR_M)  # eye socket
    pb.put(18, 7, BONE_L)  # snout
    # Scattered femur bone in front
    pb.line(4, 10, 10, 10, BONE_L, thick=1)
    pb.put(3, 9, BONE_L); pb.put(3, 11, BONE_M)
    pb.put(11, 9, BONE_L); pb.put(11, 11, BONE_M)
    return selout_image(pb.im)


# ==============================================================================
# 5. CRISP 1:1 CARRIED & GROUND-PILE RESOURCE ITEMS (7 sprites)
# ==============================================================================
def make_item_log():
    pb = PixBuf(14, 7)
    for x in range(2, 11):
        pb.put(x, 2, WOOD_L[0])
        pb.put(x, 3, WOOD_L[1] if x % 3 != 0 else WOOD_L[2])
        pb.put(x, 4, WOOD_R[1])
    # Pale cut log end-grain on right
    pb.put(11, 2, WOOD_T[0]); pb.put(11, 3, WOOD_T[1]); pb.put(11, 4, WOOD_L[0])
    pb.put(12, 3, WOOD_T[0])
    return selout_image(pb.im)


def make_item_stone():
    pb = PixBuf(10, 8)
    for y in range(2, 6):
        for x in range(2, 8):
            if (x == 2 and y == 2) or (x == 7 and y == 2) or (x == 2 and y == 5):
                continue
            col = STONE_T[0] if (y == 2 or (x < 5 and y == 3)) else (STONE_L[1] if y < 5 else STONE_R[1])
            pb.put(x, y, col)
    return selout_image(pb.im)


def make_item_meat():
    pb = PixBuf(11, 8)
    for y in range(2, 6):
        for x in range(2, 8):
            if (x == 2 and y == 2) or (x == 7 and y == 5):
                continue
            col = MEAT_L if (y < 4 or x < 5) else MEAT_D
            pb.put(x, y, col)
    # Pale marbling & protruding marrow bone
    pb.put(4, 3, BONE_L)
    pb.put(8, 3, BONE_L); pb.put(9, 2, BONE_L); pb.put(9, 4, BONE_M)
    return selout_image(pb.im)


def make_item_fish():
    pb = PixBuf(12, 7)
    for x in range(2, 9):
        pb.put(x, 3, FISH_L if x < 7 else FISH_D)
        if 3 <= x <= 7:
            pb.put(x, 2, FISH_L)
            pb.put(x, 4, FISH_D)
    pb.put(3, 3, CHAR_D)  # eye
    # Forked tail
    pb.put(9, 2, FISH_L); pb.put(10, 2, FISH_D)
    pb.put(9, 4, FISH_D); pb.put(10, 4, FISH_D)
    return selout_image(pb.im)


def make_item_grain():
    pb = PixBuf(10, 9)
    # Golden wheat ears fanning at top, tied waist, splayed stalks below
    for x in (3, 5, 7):
        pb.put(x, 1, THATCH_L[0]); pb.put(x, 2, THATCH_L[0])
    for x in range(3, 8):
        pb.put(x, 3, THATCH_L[1] if x % 2 == 0 else THATCH_L[0])
    for x in range(4, 7):
        pb.put(x, 4, CORD_D)  # tie band
    for x in range(3, 8):
        pb.put(x, 5, THATCH_R[0] if x < 6 else THATCH_R[1])
        pb.put(x, 6, THATCH_R[1])
    return selout_image(pb.im)


def make_item_sticks():
    pb = PixBuf(12, 8)
    pb.line(2, 5, 9, 2, WOOD_L[0], thick=1)
    pb.line(2, 3, 10, 5, WOOD_R[0], thick=1)
    pb.line(3, 6, 10, 3, WOOD_L[1], thick=1)
    pb.put(6, 3, CORD_L); pb.put(6, 4, CORD_M); pb.put(6, 5, CORD_D)
    return selout_image(pb.im)


def make_item_basket():
    pb = PixBuf(12, 9)
    # Mini woven basket brimming with berries/roots
    for x in range(3, 9):
        pb.put(x, 3, BERRY_R if x % 2 == 0 else FLOWER_Y)
    pb.put(5, 2, LEAF_L); pb.put(6, 2, BERRY_R)
    for y in range(4, 7):
        for x in range(2 + (y == 6), 10 - (y == 6)):
            pb.put(x, y, THATCH_L[1] if (x + y) % 2 == 0 else THATCH_R[1])
    return selout_image(pb.im)


# ==============================================================================
# 6. WOODLAND MICRO-PROPS: FRESHLY FELLED STUMP & WOODLAND MUSHROOMS
# ==============================================================================
def make_prop_stump_fresh():
    """Freshly felled tree stump with pale concentric ring top, splayed roots & wood chips."""
    cv = IsoCanvas(28, 22, ox=14, oy=15)
    # Splayed root buttresses
    for ang in (0.4, 2.0, 3.6, 5.1):
        cv.line_iso((math.cos(ang) * 2.5, math.sin(ang) * 2.5, 2.8),
                    (math.cos(ang) * 6.5, math.sin(ang) * 6.5, 0.2), WOOD_R[1], thick=2, bias=0.1)
    # Cylindrical bark trunk + pale fresh heartwood top with concentric rings
    cv.cylinder(0, 0, 4.4, 0, 5.2,
                lambda lit, tz, a, u, v, z: WOOD_L[1] if lit > 0.15 else (WOOD_R[0] if lit > -0.25 else WOOD_R[2]),
                lambda rr, a, u, v, z: (
                    WOOD_R[0] if rr > 0.84 else (WOOD_T[1] if 0.44 < rr < 0.60 else CORD_L)
                ), bias=0.2)
    # Scattered pale wood chips around the stump
    for cu, cv2 in ((6.2, 3.0), (-5.8, 4.2), (3.5, 6.2)):
        cv.put_iso(cu, cv2, 0.5, WOOD_T[0], bias=0.35)
        cv.put_iso(cu + 1, cv2, 0.5, WOOD_T[1], bias=0.35)
    cv.add_outline()
    return cv.to_image()


def make_mushrooms(kind=0):
    """Damp woodland mushroom cluster: 0=red-capped fly agaric trio, 1=golden chanterelle cluster."""
    pb = PixBuf(18, 14)
    if kind == 0:
        caps = [(5, 9, 2, MUSH_R, MUSH_RD), (10, 7, 3, MUSH_R, MUSH_RD), (13, 10, 2, MUSH_R, MUSH_RD)]
    else:
        caps = [(5, 9, 2, MUSH_Y, MUSH_YD), (9, 7, 3, MUSH_Y, MUSH_YD), (13, 9, 2, MUSH_Y, MUSH_YD)]
    # Soft mossy tuft base
    for x in range(4, 15):
        pb.put(x, 11, MOSS_D if x % 2 == 0 else MOSS_L)
    for mx, my, rad, c_hi, c_lo in caps:
        # Pale stem
        for sy in range(my, 12):
            pb.put(mx, sy, BONE_L)
            if rad >= 3:
                pb.put(mx + 1, sy, BONE_M)
        # Rounded cap
        for dy in range(-rad + 1, 1):
            for dx in range(-rad, rad + 1):
                if (dx / (rad + 0.3)) ** 2 + (dy / max(1.0, rad - 0.3)) ** 2 <= 1.0:
                    pb.put(mx + dx, my + dy, c_hi if (dx <= 0 and dy < 0) else c_lo)
        if kind == 0:
            pb.put(mx - 1, my - 1, FLOWER_W)
            if rad >= 3:
                pb.put(mx + 1, my - 1, FLOWER_W)
    return selout_image(pb.im)


def make_review_sheet():
    Z = 2
    rows = [
        ("Timber Bridges & Construction Piles (bridge_x, bridge_y, bridge_piles_x, bridge_piles_y)",
         ["bridge_x", "bridge_y", "bridge_piles_x", "bridge_piles_y"]),
        ("Palisade Fences, Gates & Kitchen Gardens (fence_x/y, gate_x/y, garden_0..2)",
         ["fence_x", "fence_y", "gate_x", "gate_y", "garden_0", "garden_1", "garden_2"]),
        ("Hearth, 2-Frame Fire, Tree Flame, Ash/Embers & Bones",
         ["hearth_ring", "fire_0", "fire_1", "flame_0", "flame_1", "ash_0", "ash_1", "ash_2", "bones"]),
        ("Carried/Pile Items & Woodland Floor Micro-Props",
         ["item_log", "item_stone", "item_meat", "item_fish", "item_grain", "item_sticks", "item_basket",
          "prop_stump_fresh", "mushrooms_a", "mushrooms_b"]),
    ]
    W, H = 1040, 640
    sheet = Image.new("RGBA", (W, H), (96, 128, 76, 255))
    dr = ImageDraw.Draw(sheet)
    y = 10
    for title, keys in rows:
        dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
        dr.text((12, y + 5), title, fill=(255, 247, 220, 255))
        y += 28
        imgs = [(k, Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA")) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 18
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            dr.text((x, y + max_h + 3), k.replace("prop_", ""), fill=(255, 250, 235, 255))
            x += max(big.width + 20, 82)
        y += max_h + 26
    sheet = sheet.crop((0, 0, W, min(H, y + 10)))
    dst = os.path.join(OUT, "infra_micro_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    man_path = os.path.join(SPRITES, "manifest.json")
    man = json.load(open(man_path))
    gens = {
        "bridge_x": lambda: make_bridge(True, False),
        "bridge_y": lambda: make_bridge(False, False),
        "bridge_piles_x": lambda: make_bridge(True, True),
        "bridge_piles_y": lambda: make_bridge(False, True),
        "fence_x": lambda: make_fence(True, False),
        "fence_y": lambda: make_fence(False, False),
        "gate_x": lambda: make_fence(True, True),
        "gate_y": lambda: make_fence(False, True),
        "garden_0": lambda: make_garden(0),
        "garden_1": lambda: make_garden(1),
        "garden_2": lambda: make_garden(2),
        "hearth_ring": make_hearth_ring,
        "fire_0": lambda: make_fire(0),
        "fire_1": lambda: make_fire(1),
        "flame_0": lambda: make_flame(0),
        "flame_1": lambda: make_flame(1),
        "ash_0": lambda: make_ash(0),
        "ash_1": lambda: make_ash(1),
        "ash_2": lambda: make_ash(2),
        "bones": make_bones,
        "item_log": make_item_log,
        "item_stone": make_item_stone,
        "item_meat": make_item_meat,
        "item_fish": make_item_fish,
        "item_grain": make_item_grain,
        "item_sticks": make_item_sticks,
        "item_basket": make_item_basket,
        "prop_stump_fresh": make_prop_stump_fresh,
        "mushrooms_a": lambda: make_mushrooms(0),
        "mushrooms_b": lambda: make_mushrooms(1),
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
