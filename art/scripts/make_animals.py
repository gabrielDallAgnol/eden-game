#!/usr/bin/env python3
"""Generate Phase 1 animal sprite sheets for Eden, matching Eden's isometric pixel-art style.

Creates:
  - doe_walk / doe_graze / doe_lie          (antlerless doe sculpted from deer_*.png)
  - bull_walk / bull_graze / bull_lie       (horned bull/ox sculpted from cow_*.png)
  - wolf_walk / wolf_graze / wolf_lie       (8f/6f/6f native pixel art, 48x38)
  - pup_walk / pup_graze / pup_lie          (8f/6f/6f native pixel art, 34x28)
  - rabbit_walk / rabbit_graze / rabbit_lie (8f/6f/6f native pixel art, 26x24)
  - kit_walk / kit_graze / kit_lie          (8f/6f/6f native pixel art, 18x17)
  - art/out/animals_review.png              (4x magnified comparison sheet next to deer/fawn/cow/calf)

Zero external API calls; uses only Python stdlib + Pillow.
"""
import json, math, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SPRITES = os.path.join(ROOT, "assets", "sprites")
OUT = os.path.join(ROOT, "art", "out")
os.makedirs(OUT, exist_ok=True)

OUTLINE = (0x22, 0x24, 0x29, 255)


def rgb(hexstr):
    h = hexstr.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


# ==============================================================================
# Pixel canvas helper for crisp native 1px pixel art
# ==============================================================================
class PixCanvas:
    """Native-resolution pixel canvas with region tagging for volumetric fur shading."""

    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.col = [[None] * w for _ in range(h)]
        self.tag = [[None] * w for _ in range(h)]

    def put(self, x, y, c, tag=None):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < self.w and 0 <= yi < self.h:
            self.col[yi][xi] = c
            if tag is not None:
                self.tag[yi][xi] = tag

    def ellipse(self, cx, cy, rx, ry, pal_fn, tag="body"):
        x0 = max(0, int(math.floor(cx - rx - 1)))
        x1 = min(self.w - 1, int(math.ceil(cx + rx + 1)))
        y0 = max(0, int(math.floor(cy - ry - 1)))
        y1 = min(self.h - 1, int(math.ceil(cy + ry + 1)))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                nx = (x - cx) / max(0.5, rx)
                ny = (y - cy) / max(0.5, ry)
                if nx * nx + ny * ny <= 1.0:
                    c = pal_fn(nx, ny, x, y) if callable(pal_fn) else pal_fn
                    if c is not None:
                        self.col[y][x] = c
                        self.tag[y][x] = tag

    def capsule(self, x0, y0, x1, y1, r0, r1, pal_fn, tag="body"):
        dx, dy = x1 - x0, y1 - y0
        l2 = dx * dx + dy * dy
        rmax = max(r0, r1) + 1
        bx0 = max(0, int(math.floor(min(x0, x1) - rmax)))
        bx1 = min(self.w - 1, int(math.ceil(max(x0, x1) + rmax)))
        by0 = max(0, int(math.floor(min(y0, y1) - rmax)))
        by1 = min(self.h - 1, int(math.ceil(max(y0, y1) + rmax)))
        ln = math.hypot(dx, dy) or 1.0
        px, py = -dy / ln, dx / ln
        if py > 0:
            px, py = -px, -py
        for y in range(by0, by1 + 1):
            for x in range(bx0, bx1 + 1):
                t = 0.0 if l2 < 1e-6 else max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / l2))
                qx, qy = x0 + dx * t, y0 + dy * t
                r = r0 + (r1 - r0) * t
                dist = math.hypot(x - qx, y - qy)
                if dist <= r:
                    side = ((x - qx) * px + (y - qy) * py) / max(0.5, r)
                    c = pal_fn(t, side, x, y) if callable(pal_fn) else pal_fn
                    if c is not None:
                        self.col[y][x] = c
                        self.tag[y][x] = tag

    def triangle(self, p0, p1, p2, c, tag="ear"):
        xs = [p0[0], p1[0], p2[0]]
        ys = [p0[1], p1[1], p2[1]]
        x0, x1 = max(0, int(math.floor(min(xs)))), min(self.w - 1, int(math.ceil(max(xs))))
        y0, y1 = max(0, int(math.floor(min(ys)))), min(self.h - 1, int(math.ceil(max(ys))))

        def area(a, b, p):
            return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

        tot = area(p0, p1, p2)
        if abs(tot) < 1e-6:
            return
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                w0 = area(p1, p2, (x, y)) / tot
                w1 = area(p2, p0, (x, y)) / tot
                w2 = area(p0, p1, (x, y)) / tot
                if w0 >= -0.05 and w1 >= -0.05 and w2 >= -0.05:
                    self.col[y][x] = c(w0, w1, w2, x, y) if callable(c) else c
                    self.tag[y][x] = tag

    def add_outline(self, out_col=OUTLINE):
        to_add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.col[y][x] is not None:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.col[ny][nx] is not None:
                        to_add.append((x, y))
                        break
        for x, y in to_add:
            self.col[y][x] = out_col
            self.tag[y][x] = "outline"

    def to_image(self):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        px = im.load()
        for y in range(self.h):
            for x in range(self.w):
                c = self.col[y][x]
                if c is not None:
                    px[x, y] = c
        return im


# ==============================================================================
# 1. DOE: Antlerless female deer sculpted cleanly from deer_*.png
# ==============================================================================
def make_doe_sheet(src_name, dst_name, frames):
    im = Image.open(os.path.join(SPRITES, src_name)).convert("RGBA")
    fw, fh = im.width // frames, im.height
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    COAT = (0x99, 0x69, 0x4f, 255)
    SHADE = (0x8c, 0x53, 0x3a, 255)

    for f in range(frames):
        cell = im.crop((f * fw, 0, (f + 1) * fw, fh))
        px = cell.load()

        if src_name == "deer_walk.png":
            top_y = min(y for y in range(fh) for x in range(fw) if px[x, y][3] > 0)
            cut_y = top_y + 9
            for y in range(0, cut_y):
                for x in range(fw):
                    px[x, y] = (0, 0, 0, 0)
            # Clean any leftover pale antler-pedicle specks on the crown (x >= 32, y == cut_y..cut_y+2)
            for y in range(cut_y, min(fh, cut_y + 3)):
                for x in range(32, fw):
                    if px[x, y][3] > 0 and px[x, y][:3] in ((0xdd, 0xbf, 0x85), (0x59, 0x68, 0x74), (0xcf, 0x9a, 0x6d)):
                        px[x, y] = COAT
        elif src_name == "deer_graze.png":
            if f <= 3:
                top_y = min(y for y in range(fh) for x in range(fw) if px[x, y][3] > 0)
                cut_y = top_y + 9
                for y in range(0, cut_y):
                    for x in range(fw):
                        px[x, y] = (0, 0, 0, 0)
                for y in range(cut_y, min(fh, cut_y + 3)):
                    for x in range(32, fw):
                        if px[x, y][3] > 0 and px[x, y][:3] in ((0xdd, 0xbf, 0x85), (0x59, 0x68, 0x74)):
                            px[x, y] = COAT
            elif f == 4:
                for y in range(0, 26):
                    for x in range(28, fw):
                        if y < 23 or (x >= 35 and y < 25):
                            px[x, y] = (0, 0, 0, 0)
            else:
                for y in range(18, 32):
                    for x in range(34, fw):
                        if y < 28 or (x >= 39 and y < 31):
                            px[x, y] = (0, 0, 0, 0)
        elif src_name == "deer_lie.png":
            cut_rows = [9, 11, 15, 20, 25, 28]
            cut_y = cut_rows[f]
            for y in range(0, cut_y):
                for x in range(fw):
                    px[x, y] = (0, 0, 0, 0)
            for y in range(cut_y, min(fh, cut_y + 3)):
                for x in range(28, fw):
                    if px[x, y][3] > 0 and px[x, y][:3] in ((0xdd, 0xbf, 0x85), (0x59, 0x68, 0x74), (0xbd, 0xb1, 0xa1)):
                        px[x, y] = SHADE if y == cut_y else COAT

        # Drop any disconnected stray specks (<= 8 px)
        vis = [[False] * fw for _ in range(fh)]
        for y in range(fh):
            for x in range(fw):
                if px[x, y][3] > 0 and not vis[y][x]:
                    comp = []
                    st = [(x, y)]
                    vis[y][x] = True
                    while st:
                        cx, cy = st.pop()
                        comp.append((cx, cy))
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < fw and 0 <= ny < fh and not vis[ny][nx] and px[nx, ny][3] > 0:
                                vis[ny][nx] = True
                                st.append((nx, ny))
                    if len(comp) <= 8:
                        for cx, cy in comp:
                            px[cx, cy] = (0, 0, 0, 0)

        # Recolor any remaining slate (#596874) antler-root pixels on the crown to coat brown
        for y in range(fh):
            for x in range(fw):
                if px[x, y][3] > 0 and px[x, y][:3] == (0x59, 0x68, 0x74):
                    px[x, y] = COAT

        # Ensure crisp 1px dark outline along any newly exposed top edge of the crown
        to_out = []
        for y in range(1, fh):
            for x in range(fw):
                if px[x, y][3] > 0 and px[x, y][:3] != (0x22, 0x24, 0x29):
                    if px[x, y - 1][3] == 0:
                        to_out.append((x, y - 1))
        for x, y in to_out:
            px[x, y] = OUTLINE

        out.paste(cell, (f * fw, 0))

    out.save(os.path.join(SPRITES, dst_name))
    return fw, fh


# ==============================================================================
# 2. BULL: Horned male cattle / aurochs sculpted cleanly from cow_*.png
# ==============================================================================
def make_bull_sheet(src_name, dst_name, frames):
    im = Image.open(os.path.join(SPRITES, src_name)).convert("RGBA")
    fw, fh = im.width // frames, im.height
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))

    HORN_HI = rgb("#efe5cc")
    HORN_MID = rgb("#c9ba9a")
    HORN_DARK = rgb("#6b5c4c")
    HORN_TIP = rgb("#322a26")
    OUT_COW = (0x12, 0x0e, 0x10, 255)

    for f in range(frames):
        cell = im.crop((f * fw, 0, (f + 1) * fw, fh))
        px = cell.load()

        # 1) Remove the pink hanging udder AND its hanging dark rim cleanly in walk and graze frames
        if src_name in ("cow_walk.png", "cow_graze.png"):
            # First identify all pink udder pixels in x=9..21, y=22..35
            pink_set = set()
            for y in range(22, 36):
                for x in range(9, 22):
                    r, g, b, a = px[x, y]
                    if a > 0 and r > 145 and b > 95 and r > g + 16:
                        pink_set.add((x, y))
            # Also capture dark-pinkish shadow pixels immediately touching the pink udder
            extra_udder = set()
            for x, y in list(pink_set):
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 9 <= nx < 22 and 22 <= ny < 36 and (nx, ny) not in pink_set:
                            r, g, b, a = px[nx, ny]
                            # Dark outline or dark underside of udder hanging below belly (y >= 26)
                            if a > 0 and (r + g + b < 110 or (r > g + 12 and b > 70 and y >= 25)):
                                extra_udder.add((nx, ny))
            for x, y in pink_set | extra_udder:
                px[x, y] = (0, 0, 0, 0)

            # Remove any small hanging dark loop/teat pixels left floating below the belly line in x=10..20, y=25..36
            for _ in range(4):
                drop = []
                for y in range(24, 37):
                    for x in range(10, 21):
                        r, g, b, a = px[x, y]
                        if a == 0:
                            continue
                        # Count non-dark body/leg neighbors
                        body_n = 0
                        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                            if 0 <= nx < fw and 0 <= ny < fh:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 0 and nr + ng + nb >= 110:
                                    body_n += 1
                        if r + g + b < 110 and body_n == 0:
                            drop.append((x, y))
                        # Also remove tiny 1-2px isolated pale teat specks inside the udder gap (y >= 28, x=11..19)
                        elif 11 <= x <= 19 and 28 <= y <= 35:
                            op_n = sum(1 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
                                       if 0 <= nx < fw and 0 <= ny < fh and px[nx, ny][3] > 0)
                            if op_n <= 2:
                                drop.append((x, y))
                if not drop:
                    break
                for x, y in drop:
                    px[x, y] = (0, 0, 0, 0)

            # Clean disconnected specks in the udder region (keep only the main cow connected component)
            vis = [[False] * fw for _ in range(fh)]
            comps = []
            for y in range(fh):
                for x in range(fw):
                    if px[x, y][3] > 0 and not vis[y][x]:
                        comp = []
                        st = [(x, y)]
                        vis[y][x] = True
                        while st:
                            cx, cy = st.pop()
                            comp.append((cx, cy))
                            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                                if 0 <= nx < fw and 0 <= ny < fh and not vis[ny][nx] and px[nx, ny][3] > 0:
                                    vis[ny][nx] = True
                                    st.append((nx, ny))
                        comps.append(comp)
            if comps:
                biggest = max(len(c) for c in comps)
                for comp in comps:
                    if len(comp) < biggest * 0.2:
                        for cx, cy in comp:
                            px[cx, cy] = (0, 0, 0, 0)

            # Re-seal belly/leg 1px dark outline cleanly where udder was removed
            seal = []
            for y in range(21, 36):
                for x in range(8, 23):
                    if px[x, y][3] == 0:
                        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                            if 0 <= nx < fw and 0 <= ny < fh:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 0 and nr + ng + nb >= 110:
                                    seal.append((x, y))
                                    break
            for x, y in seal:
                px[x, y] = OUT_COW

        # 2) Sculpt bold curved bull/aurochs horns on the head!
        head_white = [
            (x, y)
            for y in range(6, 36)
            for x in range(42, 54)
            if px[x, y][3] > 0 and px[x, y][0] > 210 and px[x, y][1] > 205 and px[x, y][2] > 205
        ]
        if head_white:
            hy = min(p[1] for p in head_white)
            hx = int(round(sum(p[0] for p in head_white if p[1] <= hy + 2) / max(1, sum(1 for p in head_white if p[1] <= hy + 2))))

            if src_name == "cow_graze.png":
                l_pts = [(hx - 4, hy - 1), (hx - 6, hy - 2), (hx - 7, hy - 4), (hx - 6, hy - 6), (hx - 4, hy - 7)]
                r_pts = [(hx + 2, hy - 2), (hx + 4, hy - 4), (hx + 5, hy - 6), (hx + 4, hy - 7)]
            else:
                l_pts = [(hx - 4, hy), (hx - 6, hy - 1), (hx - 8, hy - 3), (hx - 8, hy - 5), (hx - 6, hy - 7)]
                r_pts = [(hx + 2, hy - 1), (hx + 5, hy - 2), (hx + 6, hy - 4), (hx + 5, hy - 6)]

            horn_px = {}
            for pts, is_far in ((r_pts, True), (l_pts, False)):
                for i in range(len(pts) - 1):
                    x0, y0 = pts[i]
                    x1, y1 = pts[i + 1]
                    steps = max(4, int(math.hypot(x1 - x0, y1 - y0) * 3))
                    for s in range(steps + 1):
                        t = s / steps
                        t_all = (i + t) / (len(pts) - 1)
                        x = int(round(x0 + (x1 - x0) * t))
                        y = int(round(y0 + (y1 - y0) * t))
                        thick = 1 if t_all < 0.55 else 0
                        c = HORN_TIP if t_all > 0.8 else (HORN_DARK if is_far else (HORN_MID if t_all > 0.45 else HORN_HI))
                        for dy in range(-thick, 1):
                            for dx in range(0, thick + 1):
                                if 1 <= x + dx < fw - 1 and 1 <= y + dy < fh - 1:
                                    horn_px[(x + dx, y + dy)] = c

            for (x, y) in list(horn_px.keys()):
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < fw and 0 <= ny < fh and (nx, ny) not in horn_px and px[nx, ny][3] == 0:
                        px[nx, ny] = OUT_COW
            for (x, y), c in horn_px.items():
                px[x, y] = c

        out.paste(cell, (f * fw, 0))

    out.save(os.path.join(SPRITES, dst_name))
    return fw, fh


# ==============================================================================
# 3. WOLF & PUP: Sleek, hand-crafted pixel art (48x38 wolf, 34x28 pup)
# ==============================================================================
WOLF_PAL = {
    "hi": rgb("#afb5c0"),      # lit back/crown silver-grey
    "mid": rgb("#828896"),     # main timber grey fur
    "sh": rgb("#5d6270"),      # lower body / flank shadow
    "dark": rgb("#404452"),    # saddle stripe / tail tip / paw dark
    "far": rgb("#484658"),     # far-side legs (cool plum-slate shadow, matching deer!)
    "far_d": rgb("#312f3d"),   # far-side paws
    "ruff_hi": rgb("#ede9de"), # bright chest/cheek/belly ruff
    "ruff": rgb("#d4d0c4"),    # mid cream-silver ruff
    "ruff_sh": rgb("#aea99e"), # shaded ruff
    "ear_in": rgb("#c6a49a"),  # warm inner ear
    "eye": rgb("#ebb946"),     # amber wolf eye
    "nose": rgb("#222429"),
}


def wolf_body_col(nx, ny, P, back_dark=True):
    """Smooth cluster-shaded canine fur (no noisy checkerboard dither!)."""
    if back_dark and -0.45 < nx < 0.35 and ny < -0.52:
        return P["dark"] if ny < -0.74 else P["sh"]
    if ny < -0.22 and nx < 0.45:
        return P["hi"]
    if ny > 0.56 and -0.25 < nx < 0.55:
        return P["ruff"]
    if ny > 0.25:
        return P["sh"]
    return P["mid"]


def draw_wolf_frame(w, h, pose="walk", fi=0, pup=False):
    P = WOLF_PAL
    cv = PixCanvas(w, h)
    s = 0.70 if pup else 1.0
    ground = h - 2

    def sx(v): return v * s + (1.0 if pup else 0.0)
    def sy(v): return ground - (36 - v) * s

    bob = 0.0
    head_dx, head_dy, head_pitch = 0.0, 0.0, 0.0
    tail_lift = 0.0
    lying = 0.0

    if pose == "walk":
        ph = (fi / 8.0) * math.tau
        bob = -0.8 * abs(math.sin(ph))
        fl_a = math.sin(ph) * 0.46
        fr_a = math.sin(ph + math.pi) * 0.46
        hl_a = math.sin(ph + math.pi) * 0.44
        hr_a = math.sin(ph) * 0.44
        fl_lift = max(0.0, math.cos(ph)) * 2.5
        fr_lift = max(0.0, math.cos(ph + math.pi)) * 2.5
        hl_lift = max(0.0, math.cos(ph + math.pi)) * 2.2
        hr_lift = max(0.0, math.cos(ph)) * 2.2
        tail_lift = math.sin(ph) * 1.4
    elif pose == "graze":
        t = [0.0, 0.25, 0.58, 0.85, 1.0, 0.92][fi]
        head_dx = 3.5 * t + (0.5 if fi == 5 else 0.0)
        head_dy = 12.2 * t + (0.9 if fi == 4 else -0.4 if fi == 5 else 0.0)
        head_pitch = 0.58 * t
        bob = 0.7 * t
        fl_a, fr_a, hl_a, hr_a = 0.16 * t, -0.14 * t, -0.06, 0.10
        fl_lift = fr_lift = hl_lift = hr_lift = 0.0
        tail_lift = -1.2 * t + (0.5 if fi == 5 else 0.0)
    else:  # lie
        t = [0.0, 0.22, 0.48, 0.74, 0.94, 1.0][fi]
        lying = t
        bob = 9.5 * t
        head_dx = -0.8 * t
        head_dy = 8.4 * t
        fl_a = fr_a = hl_a = hr_a = 0.0
        fl_lift = fr_lift = hl_lift = hr_lift = 0.0
        tail_lift = 1.6 * t

    # Athletic canine landmarks: proud chest, tucked waist, rounded haunch
    hip_x, hip_y = 14.5, 21.8 + bob
    waist_x, waist_y = 21.5, 21.4 + bob
    sh_x, sh_y = 29.0, 19.6 + bob * 0.95
    chest_x, chest_y = 31.4, 21.0 + bob * 0.95
    if pup:
        hip_x, waist_x, sh_x, chest_x = 16.0, 22.0, 27.5, 29.6
        sh_y += 1.0
        chest_y += 0.8

    # --- 1) SLEEK CANINE LEGS (far legs first in cool plum-slate shadow) ---
    def draw_leg(ox, oy, ang, lift, far=False, front=True):
        c_main = P["far"] if far else P["mid"]
        c_hi = P["far"] if far else P["hi"]
        c_sh = P["far_d"] if far else P["sh"]
        c_paw = P["far_d"] if far else P["dark"]
        leg_len = 13.8 if front else 12.8
        if pup:
            leg_len *= 0.82
        bend = (0.24 if front else -0.34) + (lift * 0.07 * (1 if front else -1))
        mid_x = ox + math.sin(ang + bend * 0.45) * (leg_len * 0.50)
        mid_y = oy + math.cos(ang + bend * 0.45) * (leg_len * 0.50) - lift * 0.45
        foot_x = mid_x + math.sin(ang - bend * 0.45) * (leg_len * 0.50)
        foot_y = min(35.8, mid_y + math.cos(ang - bend * 0.45) * (leg_len * 0.50) - lift * 0.55)
        if lying > 0.65:
            if front:
                foot_x = ox + (5.2 if not far else 6.8) * lying
                foot_y = 35.0
                mid_x = ox + 2.2
                mid_y = 34.2
            else:
                foot_x = ox + 3.6 * lying
                foot_y = 35.1
                mid_x = ox - 1.0
                mid_y = 33.2

        def leg_fn(t, side, x, y):
            if t > 0.84:
                return c_paw
            if far:
                return c_sh if side < -0.15 else c_main
            return c_hi if side > 0.25 else (c_sh if side < -0.25 else c_main)

        # Sleeker tapered radii so there is clean negative space between legs (matches deer!)
        r_top = (2.1 if not front else 1.85) * (1.06 if pup else 1.0)
        r_mid = 1.20 * (1.08 if pup else 1.0)
        r_bot = 0.95 * (1.12 if pup else 1.0)
        cv.capsule(sx(ox), sy(oy), sx(mid_x), sy(mid_y), r_top * s, r_mid * s, leg_fn, "far_leg" if far else "leg")
        cv.capsule(sx(mid_x), sy(mid_y), sx(foot_x), sy(foot_y), r_mid * s, r_bot * s, leg_fn, "far_leg" if far else "leg")
        cv.capsule(sx(foot_x), sy(foot_y), sx(foot_x + 1.5), sy(foot_y), r_bot * s, 0.85 * s, c_paw, "paw")

    if lying < 0.7:
        draw_leg(hip_x + 2.4, hip_y + 1.6, hr_a, hr_lift, far=True, front=False)
        draw_leg(sh_x + 2.4, sh_y + 1.8, fr_a, fr_lift, far=True, front=True)
    else:
        draw_leg(sh_x + 2.2, sh_y + 2.2, 0, 0, far=True, front=True)

    # --- 2) LUSH BUSHY WOLF TAIL ---
    if lying < 0.75:
        t0x, t0y = hip_x - 3.6, hip_y - 0.5
        t1x, t1y = hip_x - 8.4, hip_y + 2.0 + tail_lift * 0.4
        t2x, t2y = hip_x - 12.6, hip_y + 4.4 + tail_lift
        if pup:
            t1x, t1y = hip_x - 6.4, hip_y + 0.4 + tail_lift * 0.5
            t2x, t2y = hip_x - 9.4, hip_y - 1.0 + tail_lift
        def tail_fn(t, side, x, y, tip=False):
            if tip and t > 0.45:
                return P["dark"]
            if side > 0.25:
                return P["hi"]
            if side < -0.25:
                return P["ruff"]
            return P["mid"]
        cv.capsule(sx(t0x), sy(t0y), sx(t1x), sy(t1y), 2.1 * s, 2.7 * s, lambda t, sd, x, y: tail_fn(t, sd, x, y, False), "tail")
        cv.capsule(sx(t1x), sy(t1y), sx(t2x), sy(t2y), 2.6 * s, 1.3 * s, lambda t, sd, x, y: tail_fn(t, sd, x, y, True), "tail")
    else:
        cv.capsule(sx(hip_x - 3.8), sy(hip_y + 1.4), sx(hip_x - 7.5), sy(33.8), 2.3 * s, 2.5 * s,
                   lambda t, sd, x, y: P["hi"] if sd > 0.2 else P["mid"], "tail")
        cv.capsule(sx(hip_x - 7.5), sy(33.8), sx(hip_x - 1.8), sy(35.0), 2.4 * s, 1.4 * s,
                   lambda t, sd, x, y: P["dark"] if t > 0.55 else P["ruff"], "tail")

    # --- 3) ATHLETIC TORSO (broad shoulder, tucked waist, rounded haunch) ---
    # Back half: hip to waist (tucked slender flank)
    cv.capsule(sx(hip_x), sy(hip_y + 0.2), sx(waist_x), sy(waist_y), 4.1 * s, 3.6 * s,
               lambda t, sd, x, y: wolf_body_col(t * 0.5 - 0.4, -sd, P, back_dark=True), "body")
    # Front half: waist to deep proud chest/shoulder
    cv.capsule(sx(waist_x), sy(waist_y), sx(sh_x), sy(sh_y + 0.4), 3.7 * s, 4.9 * s,
               lambda t, sd, x, y: wolf_body_col(t * 0.5, -sd, P, back_dark=True), "body")
    # Rounded muscular haunch
    cv.ellipse(sx(hip_x - 0.5), sy(hip_y + 0.5), 4.4 * s, 4.0 * s,
               lambda nx, ny, x, y: wolf_body_col(nx * 0.4 - 0.25, ny, P, back_dark=True), "body")
    # Fluffy bright chest ruff
    cv.ellipse(sx(chest_x), sy(chest_y + 1.0), 4.0 * s, 4.4 * s,
               lambda nx, ny, x, y: P["ruff_hi"] if (nx > 0.05 and ny < 0.2) else (P["ruff"] if ny < 0.65 else P["ruff_sh"]), "ruff")

    # --- 4) NEAR LEGS (overlapping torso bottom cleanly) ---
    draw_leg(hip_x - 1.2, hip_y + 1.6, hl_a, hl_lift, far=False, front=False)
    draw_leg(sh_x - 0.8, sh_y + 1.8, fl_a, fl_lift, far=False, front=True)

    # Subtle interior contour marks separating thigh & shoulder from belly
    if lying < 0.7:
        cv.put(sx(hip_x + 2.2), sy(hip_y + 2.8), P["sh"])
        cv.put(sx(sh_x - 2.8), sy(sh_y + 2.6), P["sh"])

    # --- 5) NECK & HEAD ---
    hx = (35.2 if not pup else 32.8) + head_dx
    hy = (13.6 if not pup else 16.0) + bob * 0.8 + head_dy
    # Curved arched neck (curves smoothly down during graze/feed!)
    neck_mid_x = (sh_x + 1.8 + hx - 1.2) * 0.5 + (1.2 if pose == "graze" else 0.0)
    neck_mid_y = (sh_y - 0.5 + hy + 1.2) * 0.5 - (1.8 if pose == "graze" else 0.5)
    cv.capsule(sx(sh_x + 1.4), sy(sh_y - 0.2), sx(neck_mid_x), sy(neck_mid_y), 4.2 * s, 3.6 * s,
               lambda t, sd, x, y: P["ruff_hi"] if sd < -0.25 else (P["hi"] if sd > 0.25 else P["mid"]), "neck")
    cv.capsule(sx(neck_mid_x), sy(neck_mid_y), sx(hx - 1.0), sy(hy + 1.2), 3.6 * s, 3.2 * s,
               lambda t, sd, x, y: P["ruff_hi"] if sd < -0.25 else (P["hi"] if sd > 0.25 else P["mid"]), "neck")

    # Sturdy triangular wolf ears (shorter & broader than fox ears!)
    ear_h = 5.4 if not pup else 6.0
    # Far ear
    er_base = (hx + 0.8, hy - 2.6)
    er_tip = (hx + 2.0 + head_pitch * 1.8, hy - 2.4 - ear_h + head_pitch * 1.8)
    cv.triangle((sx(er_base[0] - 1.5), sy(er_base[1])), (sx(er_base[0] + 1.6), sy(er_base[1] + 0.5)),
                (sx(er_tip[0]), sy(er_tip[1])), P["far"], "ear")

    # Cranium
    hrx = (4.2 if not pup else 4.8) * s
    hry = (3.8 if not pup else 4.3) * s
    cv.ellipse(sx(hx), sy(hy), hrx, hry,
               lambda nx, ny, x, y: P["hi"] if (ny < -0.22 and nx < 0.3) else (P["ruff"] if (ny > 0.35 and nx < 0.4) else P["mid"]), "head")

    # Cheek ruff
    cv.ellipse(sx(hx - 1.5), sy(hy + 1.5), 2.5 * s, 2.0 * s,
               lambda nx, ny, x, y: P["ruff_hi"] if nx < 0.2 else P["ruff"], "ruff")

    # Sleek tapered wolf muzzle
    sn_len = (6.4 if not pup else 4.4)
    sn_x = hx + math.cos(head_pitch) * sn_len
    sn_y = hy + 1.1 + math.sin(head_pitch) * sn_len
    cv.capsule(sx(hx + 1.5), sy(hy + 0.6), sx(sn_x), sy(sn_y), 2.4 * s, 1.25 * s,
               lambda t, sd, x, y: P["hi"] if sd > 0.25 else (P["ruff_hi"] if sd < -0.15 else P["mid"]), "muzzle")
    cv.put(sx(sn_x + 0.6), sy(sn_y - 0.3), P["nose"], "nose")
    cv.put(sx(sn_x + 0.6), sy(sn_y + 0.5), P["nose"], "nose")

    # Near ear (sturdy broad base, warm inner ear)
    el_base = (hx - 2.0, hy - 2.2)
    el_tip = (hx - 2.0 + head_pitch * 2.0, hy - 2.2 - (ear_h + 0.4) + head_pitch * 1.4)
    cv.triangle((sx(el_base[0] - 2.0), sy(el_base[1] + 0.6)), (sx(el_base[0] + 1.7), sy(el_base[1])),
                (sx(el_tip[0]), sy(el_tip[1])),
                lambda w0, w1, w2, x, y: P["ear_in"] if (w0 > 0.24 and w1 > 0.24 and w2 < 0.62) else (P["hi"] if w1 > 0.45 else P["sh"]), "ear")

    # Sharp expressive amber wolf eye
    ex, ey = int(round(sx(hx + 1.9))), int(round(sy(hy - 0.4 + head_pitch * 1.2)))
    if lying > 0.85:
        cv.put(ex, ey, OUTLINE, "eye")
        cv.put(ex + 1, ey, OUTLINE, "eye")
    else:
        cv.put(ex, ey, P["eye"], "eye")
        cv.put(ex + 1, ey, OUTLINE, "eye")
        cv.put(ex, ey - 1, P["dark"] if not pup else P["sh"], "brow")

    cv.add_outline(OUTLINE)
    return cv.to_image()


# ==============================================================================
# 4. RABBIT & KIT: Crisp adorable pixel art (26x24 rabbit, 18x17 kit)
# ==============================================================================
RABBIT_PAL = {
    "hi": rgb("#d4b186"),      # warm sunlit sandy-brown fur
    "mid": rgb("#a88158"),     # rich cottontail agouti brown
    "sh": rgb("#7c5c3e"),      # shaded underside / haunch
    "far": rgb("#5b4437"),     # far legs shadow
    "belly": rgb("#ebe0c8"),   # cream belly & cheek
    "tail": rgb("#f6f2e8"),    # fluffy bright white cotton tail
    "tail_sh": rgb("#d4cab8"), # tail underside
    "ear_in": rgb("#dca098"),  # soft pink inner ear
    "nose": rgb("#c07872"),    # cute pink-brown nose
    "eye": rgb("#1e1818"),
    "eye_hi": rgb("#f2eadc"),
}


def draw_rabbit_frame(w, h, pose="walk", fi=0, kit=False):
    P = RABBIT_PAL
    cv = PixCanvas(w, h)
    s = 0.68 if kit else 1.0
    ground = h - 2

    def sx(v): return v * s + (0.6 if kit else 0.0)
    def sy(v): return ground - (22 - v) * s

    body_dy = stretch = ear_back = head_down = loaf = hind_ext = front_ext = 0.0

    if pose == "walk":
        body_dy   = [0.0,  0.6, -1.3, -2.8, -2.2, -0.6,  0.4,  0.0][fi]
        stretch   = [0.0, -0.6,  1.4,  2.5,  1.6,  0.5, -0.5,  0.0][fi]
        ear_back  = [0.0,  0.3,  0.9,  1.6,  1.2,  0.5,  0.1, -0.1][fi]
        hind_ext  = [0.0, -0.6,  2.2,  3.4,  1.0, -0.5, -0.8,  0.0][fi]
        front_ext = [0.0, -0.3,  1.4,  2.4,  1.9,  0.8, -0.2,  0.0][fi]
    elif pose == "graze":
        t = [0.0, 0.3, 0.65, 0.9, 1.0, 0.92][fi]
        head_down = t
        ear_back = -0.2 * t + (0.25 if fi == 5 else 0.0)
        body_dy = 0.6 * t
    else:  # lie / bunny loaf
        t = [0.0, 0.25, 0.55, 0.82, 0.96, 1.0][fi]
        loaf = t
        body_dy = 1.6 * t
        ear_back = 2.6 * t

    rump_x = 9.5 - stretch * 0.55
    rump_y = 16.5 + body_dy
    chest_x = 14.5 + stretch * 0.55
    chest_y = 15.8 + body_dy + head_down * 1.4

    # 1) Fluffy cotton tail
    tx = rump_x - 4.4
    ty = rump_y + 0.6 + loaf * 0.4
    cv.ellipse(sx(tx), sy(ty), 2.3 * s, 2.2 * s,
               lambda nx, ny, x, y: P["tail"] if ny < 0.35 else P["tail_sh"], "tail")

    # 2) Far paw
    if loaf < 0.7:
        cv.capsule(sx(chest_x + 1.5), sy(chest_y + 2.5), sx(chest_x + 2.5 + front_ext), sy(min(21.6, chest_y + 5.2 - max(0, -body_dy) * 0.4)),
                   1.35 * s, 1.05 * s, P["far"], "far_leg")

    # 3) Clean cluster-shaded plump body & hind haunch (no speckled noise!)
    def rcol(nx, ny, x, y):
        if ny > 0.48 and nx > -0.2:
            return P["belly"]
        if ny < -0.25 and nx < 0.4:
            return P["hi"]
        if ny > 0.24:
            return P["sh"]
        return P["mid"]

    cv.capsule(sx(rump_x), sy(rump_y), sx(chest_x), sy(chest_y - 0.5), (4.6 + loaf * 0.6) * s, (3.8 + loaf * 0.4) * s,
               lambda t, sd, x, y: rcol(t - 0.5, -sd, x, y), "body")
    cv.ellipse(sx(rump_x + 0.4), sy(rump_y + 0.8), 4.4 * s, 3.8 * s, rcol, "haunch")

    # 4) Hind foot & near front paw
    if loaf < 0.75:
        hfx = rump_x + 0.8 - hind_ext
        hfy = min(21.7, rump_y + 4.4 + (hind_ext * 0.22 if hind_ext > 0 else 0))
        cv.capsule(sx(rump_x - 0.5), sy(rump_y + 3.0), sx(hfx + 2.4), sy(hfy), 1.55 * s, 1.15 * s,
                   lambda t, sd, x, y: P["hi"] if sd > 0.2 else P["sh"], "leg")
        ffx = chest_x + 1.0 + front_ext
        ffy = min(21.7, chest_y + 5.2 - max(0, -body_dy) * 0.35)
        cv.capsule(sx(chest_x), sy(chest_y + 2.2), sx(ffx), sy(ffy), 1.4 * s, 1.1 * s,
                   lambda t, sd, x, y: P["hi"] if sd > 0.1 else P["mid"], "leg")
    else:
        cv.ellipse(sx(12.8), sy(20.6), 6.2 * s, 1.8 * s, P["sh"], "loaf")

    # 5) Head & expressive long ears
    hx = 17.5 + stretch * 0.65 + head_down * 2.2 - loaf * 0.8
    hy = 12.2 + body_dy + head_down * 4.4 + loaf * 1.4
    if kit:
        hx -= 0.4
        hy += 0.6

    e_len = 6.6 if not kit else 5.0
    ef_bx, ef_by = hx - 0.2, hy - 2.4
    ef_tx = ef_bx - 1.6 - ear_back * 1.6 + head_down * 1.0
    ef_ty = ef_by - e_len + ear_back * 1.5
    cv.capsule(sx(ef_bx), sy(ef_by), sx(ef_tx), sy(ef_ty), 1.35 * s, 0.95 * s,
               lambda t, sd, x, y: P["far"] if sd < 0 else P["sh"], "ear")

    cv.ellipse(sx(hx), sy(hy), (3.8 if not kit else 4.2) * s, (3.4 if not kit else 3.7) * s,
               lambda nx, ny, x, y: P["hi"] if (ny < -0.25 and nx < 0.3) else (P["belly"] if (ny > 0.35 and nx > -0.1) else P["mid"]), "head")
    nxp = hx + 3.4
    nyp = hy + 0.6 + head_down * 0.8
    cv.ellipse(sx(hx + 2.4), sy(hy + 0.6 + head_down * 0.5), 1.8 * s, 1.6 * s,
               lambda nx, ny, x, y: P["belly"] if ny > 0.1 else P["hi"], "muzzle")
    cv.put(sx(nxp), sy(nyp + (0.4 if pose == "graze" and fi == 5 else 0)), P["nose"], "nose")

    en_bx, en_by = hx - 1.8, hy - 2.0
    en_tx = en_bx - 2.4 - ear_back * 1.8 + head_down * 0.8
    en_ty = en_by - (e_len + 0.3) + ear_back * 1.8
    cv.capsule(sx(en_bx), sy(en_by), sx(en_tx), sy(en_ty), 1.55 * s, 1.05 * s,
               lambda t, sd, x, y: P["ear_in"] if (sd < 0.05 and 0.15 < t < 0.82) else (P["hi"] if sd > 0.25 else P["mid"]), "ear")

    # Gentle dark eye with soft cream corner glint (matches fawn_walk.png!)
    ex, ey = int(round(sx(hx + 1.3))), int(round(sy(hy - 0.3 + head_down * 0.4)))
    if loaf > 0.85:
        cv.put(ex, ey, P["eye"], "eye")
        cv.put(ex + 1, ey, P["eye"], "eye")
    else:
        cv.put(ex, ey, P["eye"], "eye")
        cv.put(ex - 1, ey, P["eye_hi"], "eye")

    cv.add_outline(OUTLINE)
    return cv.to_image()


def build_strip(fn, w, h, frames, draw_fn):
    strip = Image.new("RGBA", (w * frames, h), (0, 0, 0, 0))
    for f in range(frames):
        strip.paste(draw_fn(f), (f * w, 0))
    strip.save(os.path.join(SPRITES, fn))
    return w, h


def make_review_sheet():
    rows = [
        ("deer (existing)", [("deer_walk.png", 8), ("deer_graze.png", 6), ("deer_lie.png", 6)]),
        ("doe (new)",       [("doe_walk.png", 8),  ("doe_graze.png", 6),  ("doe_lie.png", 6)]),
        ("fawn (existing)", [("fawn_walk.png", 8), ("fawn_graze.png", 6), ("fawn_lie.png", 6)]),
        ("cow (existing)",  [("cow_walk.png", 8),  ("cow_graze.png", 6),  ("cow_lie.png", 6)]),
        ("bull (new)",      [("bull_walk.png", 8), ("bull_graze.png", 6), ("bull_lie.png", 6)]),
        ("calf (existing)", [("calf_walk.png", 8), ("calf_graze.png", 6), ("calf_lie.png", 6)]),
        ("wolf (new)",      [("wolf_walk.png", 8), ("wolf_graze.png", 6), ("wolf_lie.png", 6)]),
        ("pup (new)",       [("pup_walk.png", 8),  ("pup_graze.png", 6),  ("pup_lie.png", 6)]),
        ("rabbit (new)",    [("rabbit_walk.png", 8), ("rabbit_graze.png", 6), ("rabbit_lie.png", 6)]),
        ("kit (new)",       [("kit_walk.png", 8),  ("kit_graze.png", 6),  ("kit_lie.png", 6)]),
    ]
    Z = 4
    pad = 12
    pick = [(0, 0), (0, 2), (0, 4), (0, 6), (1, 4), (1, 5), (2, 5)]
    row_h = []
    loaded = []
    for label, sheets in rows:
        imgs = [Image.open(os.path.join(SPRITES, fn)).convert("RGBA") for fn, _ in sheets]
        nfs = [nf for _, nf in sheets]
        frames = []
        for si, fi in pick:
            im = imgs[si]
            fw = im.width // nfs[si]
            frames.append(im.crop((fi * fw, 0, (fi + 1) * fw, im.height)))
        loaded.append((label, frames))
        row_h.append(max(fr.height for fr in frames) * Z + 22)

    cell_w = 60 * Z
    W = 180 + len(pick) * (cell_w + 8) + pad
    H = sum(row_h) + pad * 2 + 24
    sheet = Image.new("RGBA", (W, H), (104, 134, 82, 255))
    dr = ImageDraw.Draw(sheet)

    col_titles = ["walk f0", "walk f2", "walk f4", "walk f6", "graze/feed f4", "graze/feed f5", "lie f5"]
    for ci, t in enumerate(col_titles):
        dr.text((180 + ci * (cell_w + 8) + 4, 8), t, fill=(255, 250, 235, 255))

    y = 28
    for (label, frames), rh in zip(loaded, row_h):
        dr.line([(0, y - 4), (W, y - 4)], fill=(75, 102, 58, 255), width=1)
        dr.text((10, y + rh // 2 - 8), label, fill=(255, 250, 235, 255))
        for ci, fr in enumerate(frames):
            big = fr.resize((fr.width * Z, fr.height * Z), Image.NEAREST)
            x = 180 + ci * (cell_w + 8)
            by = y + (rh - 14) - big.height
            sheet.alpha_composite(big, (x, by))
        y += rh

    dst = os.path.join(OUT, "animals_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    manifest_path = os.path.join(SPRITES, "manifest.json")
    manifest = json.load(open(manifest_path))

    for k, nf in (("walk", 8), ("graze", 6), ("lie", 6)):
        w, h = make_doe_sheet(f"deer_{k}.png", f"doe_{k}.png", nf)
        manifest[f"doe_{k}"] = {"file": f"doe_{k}.png", "frames": nf, "w": w, "h": h}

    for k, nf in (("walk", 8), ("graze", 6), ("lie", 6)):
        w, h = make_bull_sheet(f"cow_{k}.png", f"bull_{k}.png", nf)
        manifest[f"bull_{k}"] = {"file": f"bull_{k}.png", "frames": nf, "w": w, "h": h}

    for k, nf in (("walk", 8), ("graze", 6), ("lie", 6)):
        w, h = build_strip(f"wolf_{k}.png", 48, 38, nf, lambda fi, p=k: draw_wolf_frame(48, 38, p, fi, pup=False))
        manifest[f"wolf_{k}"] = {"file": f"wolf_{k}.png", "frames": nf, "w": w, "h": h}
        w, h = build_strip(f"pup_{k}.png", 34, 28, nf, lambda fi, p=k: draw_wolf_frame(34, 28, p, fi, pup=True))
        manifest[f"pup_{k}"] = {"file": f"pup_{k}.png", "frames": nf, "w": w, "h": h}

    for k, nf in (("walk", 8), ("graze", 6), ("lie", 6)):
        w, h = build_strip(f"rabbit_{k}.png", 26, 24, nf, lambda fi, p=k: draw_rabbit_frame(26, 24, p, fi, kit=False))
        manifest[f"rabbit_{k}"] = {"file": f"rabbit_{k}.png", "frames": nf, "w": w, "h": h}
        w, h = build_strip(f"kit_{k}.png", 18, 17, nf, lambda fi, p=k: draw_rabbit_frame(18, 17, p, fi, kit=True))
        manifest[f"kit_{k}"] = {"file": f"kit_{k}.png", "frames": nf, "w": w, "h": h}

    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=1)
    print("Updated manifest.json with", len(manifest), "entries.")
    make_review_sheet()


if __name__ == "__main__":
    main()
