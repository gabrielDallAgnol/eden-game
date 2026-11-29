#!/usr/bin/env python3
"""Generate Phase 2 Wood Age building sprites, construction phases, and new village structures for Eden.

True 2:1 isometric pixel-art renderer matching cottage.png, hut.png, well.png, tent.png:
  - Upper-left sunlight, crisp 1px dark outline (#261a16), zero anti-aliasing
  - Rich hand-pixelled textures: plank/log courses, wattle-and-daub, shaggy thatch,
    weathered wood shingles, mortared fieldstone, fired terracotta clay
  - Upgraded isometric sprites for all 10 code-drawn Wood Age buildings:
      granary, storehouse, kiln, workshop, pen, healerhouse, tallyhouse, dairy, hall, shrine
  - 2 new hut variants (hut_daub, hut_bark)
  - 5 new causal Wood Age village structures:
      midden, smoke_rack, pier, watch_fire, log_yard
  - Dedicated 3-phase isometric construction sprites for 6 building archetypes:
      build_{house,hut,tent,granary,round,pen}_{0,1,2}
  - Comparison & construction-progression review sheet: art/out/buildings_review.png

Zero external API calls; uses only Python stdlib + Pillow.
"""
import json, math, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SPRITES = os.path.join(ROOT, "assets", "sprites")
OUT = os.path.join(ROOT, "art", "out")
os.makedirs(OUT, exist_ok=True)


def rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def mix(c1, c2, t):
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
        255,
    )


def hhash(a, b, c=0):
    n = ((int(a) * 374761393) ^ (int(b) * 668265263) ^ (int(c) * 1442695041)) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65536.0


# Shared Eden Wood Age palette (extracted directly from cottage.png, hut.png, well.png, tent.png)
OUTLINE = rgb("#261a16")
CREASE = rgb("#3d271e")

WOOD_L = [rgb("#d2a670"), rgb("#ba8b56"), rgb("#9d6f42"), rgb("#7d5432")]   # sunlit SW face timber
WOOD_R = [rgb("#9c6f44"), rgb("#825836"), rgb("#684329"), rgb("#4f311f")]   # shaded SE face timber
WOOD_T = [rgb("#deb57e"), rgb("#c59760"), rgb("#a87b4a")]                   # top-facing planks/deck
POST_L = rgb("#885b38")
POST_R = rgb("#5e3c26")
POST_T = rgb("#b68652")
RAW_LOG = [rgb("#c99c68"), rgb("#a67848"), rgb("#7e5634"), rgb("#e2c292")]   # cut log / end grain

DAUB_L = [rgb("#ece2cc"), rgb("#ddd0b4"), rgb("#c9b998")]                   # sunlit cream plaster
DAUB_R = [rgb("#c6baa2"), rgb("#b0a28a"), rgb("#968872")]                   # shaded cream plaster

THATCH_L = [rgb("#ebce82"), rgb("#d7b364"), rgb("#be9549"), rgb("#9b7434")] # golden sunlit thatch
THATCH_R = [rgb("#bf984c"), rgb("#a47d3a"), rgb("#86632c"), rgb("#684a22")] # shaded thatch

SHINGLE_L = [rgb("#a67452"), rgb("#8f5f42"), rgb("#764b34"), rgb("#5d3827")]
SHINGLE_R = [rgb("#7d523a"), rgb("#68412f"), rgb("#533225"), rgb("#40251c")]

BARK_L = [rgb("#7d624c"), rgb("#684f3d"), rgb("#533e30"), rgb("#3e2e24")]
BARK_R = [rgb("#5c4637"), rgb("#4a372c"), rgb("#3a2a22"), rgb("#2c201a")]

STONE_L = [rgb("#c6c0b2"), rgb("#aaa496"), rgb("#8c867a"), rgb("#6d685e")]
STONE_R = [rgb("#9a9488"), rgb("#7e796e"), rgb("#635f56"), rgb("#4a4740")]
STONE_T = [rgb("#d4cfc2"), rgb("#b8b2a4"), rgb("#9a9486")]

CLAY_L = [rgb("#db8e5a"), rgb("#c47444"), rgb("#a45a34"), rgb("#7d4026")]
CLAY_R = [rgb("#b2653c"), rgb("#964e2e"), rgb("#763b24"), rgb("#592b1b")]

EARTH = [rgb("#9b7952"), rgb("#876744"), rgb("#715538"), rgb("#5b432c")]
GRASS_H = [rgb("#7ca84a"), rgb("#5e8a38"), rgb("#466c2b")]
DOOR_DARK = rgb("#211511")
DOOR_IN = rgb("#36221a")
GLOW = [rgb("#fff2a6"), rgb("#ffd15a"), rgb("#f0882e"), rgb("#c64824")]
WATER_D = [rgb("#5b8ea8"), rgb("#44748e"), rgb("#30586e")]
HIDE_L = [rgb("#d8b987"), rgb("#be9b68"), rgb("#9d7b4e")]
HIDE_R = [rgb("#a88658"), rgb("#8d6d46"), rgb("#705436")]


# ==============================================================================
# True 2:1 Isometric Z-Buffered Pixel-Art Engine
# ==============================================================================
class IsoCanvas:
    """2:1 isometric pixel-art renderer with depth buffer & material shaders.

    Coordinates (u, v, z):
      - u increases down-right (front-left wall runs along u, facing SW / sunlit)
      - v increases down-left  (front-right wall runs along v, facing SE / shaded)
      - z increases straight UP (1 unit = 1 pixel vertically)
      - Screen projection:
          sx = ox + u - v
          sy = oy + 0.5 * (u + v) - z
      - Depth key: u + v + z * 0.001 (higher u+v is closer to viewer)
    """

    def __init__(self, w, h, ox=None, oy=None):
        self.w = w
        self.h = h
        self.ox = w * 0.5 if ox is None else ox
        self.oy = h * 0.65 if oy is None else oy
        self.col = [[None] * w for _ in range(h)]
        self.dep = [[-1e9] * w for _ in range(h)]

    def proj(self, u, v, z):
        return self.ox + u - v, self.oy + 0.5 * (u + v) - z

    def put_px(self, x, y, c, d=0.0):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < self.w and 0 <= yi < self.h and d >= self.dep[yi][xi]:
            self.col[yi][xi] = c
            self.dep[yi][xi] = d

    def put_iso(self, u, v, z, c, bias=0.0):
        sx, sy = self.proj(u, v, z)
        self.put_px(sx, sy, c, u + v + z * 0.002 + bias)

    def line_iso(self, p0, p1, c, thick=1, bias=0.0):
        u0, v0, z0 = p0
        u1, v1, z1 = p1
        steps = max(2, int(max(abs(u1 - u0), abs(v1 - v0), abs(z1 - z0)) * 2.5))
        for i in range(steps + 1):
            t = i / steps
            u = u0 + (u1 - u0) * t
            v = v0 + (v1 - v0) * t
            z = z0 + (z1 - z0) * t
            col = c(t, u, v, z) if callable(c) else c
            sx, sy = self.proj(u, v, z)
            d = u + v + z * 0.002 + bias
            if thick <= 1:
                self.put_px(sx, sy, col, d)
            else:
                for dy in range(thick):
                    for dx in range(thick):
                        self.put_px(sx + dx - thick // 2, sy + dy - thick // 2, col, d)

    def quad_u(self, u0, u1, v, z0, z1, shader, bias=0.0):
        """Front-left / SW-facing vertical wall (constant v, spanning u0..u1, z0..z1)."""
        steps_u = max(2, int(abs(u1 - u0) * 2))
        steps_z = max(2, int(abs(z1 - z0) * 2))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + (z1 - z0) * tz
            for iu in range(steps_u + 1):
                tu = iu / steps_u
                u = u0 + (u1 - u0) * tu
                c = shader(tu, tz, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def quad_v(self, u, v0, v1, z0, z1, shader, bias=0.0):
        """Front-right / SE-facing vertical wall (constant u, spanning v0..v1, z0..z1)."""
        steps_v = max(2, int(abs(v1 - v0) * 2))
        steps_z = max(2, int(abs(z1 - z0) * 2))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + (z1 - z0) * tz
            for iv in range(steps_v + 1):
                tv = iv / steps_v
                v = v0 + (v1 - v0) * tv
                c = shader(tv, tz, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def quad_top(self, u0, u1, v0, v1, z, shader, bias=0.0):
        """Horizontal top surface at height z spanning u0..u1, v0..v1."""
        steps_u = max(2, int(abs(u1 - u0) * 2))
        steps_v = max(2, int(abs(v1 - v0) * 2))
        for iv in range(steps_v + 1):
            tv = iv / steps_v
            v = v0 + (v1 - v0) * tv
            for iu in range(steps_u + 1):
                tu = iu / steps_u
                u = u0 + (u1 - u0) * tu
                c = shader(tu, tv, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def box(self, u0, u1, v0, v1, z0, z1, sh_u, sh_v, sh_top=None, bias=0.0):
        """Draw visible faces of an axis-aligned isometric box (SW wall v=v1, SE wall u=u1, top z=z1)."""
        if sh_u is not None:
            self.quad_u(u0, u1, v1, z0, z1, sh_u, bias)
        if sh_v is not None:
            self.quad_v(u1, v0, v1, z0, z1, sh_v, bias)
        if sh_top is not None:
            self.quad_top(u0, u1, v0, v1, z1, sh_top, bias + 0.05)

    def gable_wall_u(self, u0, u1, v, z0, z_eave, z_peak, shader, bias=0.0):
        """SW wall with a triangular gable peak centered at (u0+u1)/2."""
        um = (u0 + u1) * 0.5
        half = max(1.0, (u1 - u0) * 0.5)
        steps_u = max(2, int((u1 - u0) * 2))
        for iu in range(steps_u + 1):
            tu = iu / steps_u
            u = u0 + (u1 - u0) * tu
            top_z = z_eave + (z_peak - z_eave) * max(0.0, 1.0 - abs(u - um) / half)
            steps_z = max(2, int((top_z - z0) * 2))
            for iz in range(steps_z + 1):
                z = z0 + (top_z - z0) * (iz / steps_z)
                tz = (z - z0) / max(1.0, z_peak - z0)
                c = shader(tu, tz, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def gable_wall_v(self, u, v0, v1, z0, z_eave, z_peak, shader, bias=0.0):
        """SE wall with a triangular gable peak centered at (v0+v1)/2."""
        vm = (v0 + v1) * 0.5
        half = max(1.0, (v1 - v0) * 0.5)
        steps_v = max(2, int((v1 - v0) * 2))
        for iv in range(steps_v + 1):
            tv = iv / steps_v
            v = v0 + (v1 - v0) * tv
            top_z = z_eave + (z_peak - z_eave) * max(0.0, 1.0 - abs(v - vm) / half)
            steps_z = max(2, int((top_z - z0) * 2))
            for iz in range(steps_z + 1):
                z = z0 + (top_z - z0) * (iz / steps_z)
                tz = (z - z0) / max(1.0, z_peak - z0)
                c = shader(tv, tz, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def gable_roof_along_v(self, u0, u1, v0, v1, z_eave, z_peak, sh_left, sh_right, ridge_col=None, overhang=2.0, shaggy=False, bias=0.4):
        """Pitched roof whose ridge runs along v (gable ends at v0 & v1, slopes drop toward u0 and u1).
        Matches hut.png (gable door on SW face v=v1, visible sunlit slope on u=u0..um, shaded slope on u=um..u1)."""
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
                slope_t = abs(u - um) / half  # 0 at ridge, 1 at eave
                drop = (hhash(int(v * 2), int(u * 2)) * 1.4 if shaggy and slope_t > 0.85 else 0.0)
                z = z_peak - (z_peak - z_eave) * slope_t - drop
                if u <= um:
                    c = sh_left(slope_t, tv, u, v, z)
                else:
                    c = sh_right(slope_t, tv, u, v, z)
                if c is not None:
                    # Extra depth bias for front eave so roof cleanly overhangs walls
                    self.put_iso(u, v, z, c, bias + (0.6 if slope_t < 0.08 else 0.0))
                if ridge_col and slope_t < 0.07:
                    self.put_iso(u, v, z + 1.0, ridge_col, bias + 0.8)

    def gable_roof_along_u(self, u0, u1, v0, v1, z_eave, z_peak, sh_front, sh_back, ridge_col=None, overhang=2.0, shaggy=False, bias=0.4):
        """Pitched roof whose ridge runs along u (matches cottage.png: broad sunlit roof face facing SW/v=v1, gable on SE/u=u1)."""
        vm = (v0 + v1) * 0.5
        ru0, ru1 = u0 - overhang, u1 + overhang
        rv0, rv1 = v0 - overhang, v1 + overhang
        half = max(1.0, (rv1 - rv0) * 0.5)
        steps_u = max(4, int((ru1 - ru0) * 2.5))
        steps_v = max(4, int((rv1 - rv0) * 2.5))
        for iu in range(steps_u + 1):
            tu = iu / steps_u
            u = ru0 + (ru1 - ru0) * tu
            for iv in range(steps_v + 1):
                tv = iv / steps_v
                v = rv0 + (rv1 - rv0) * tv
                slope_t = abs(v - vm) / half
                drop = (hhash(int(u * 2), int(v * 2)) * 1.4 if shaggy and slope_t > 0.85 else 0.0)
                z = z_peak - (z_peak - z_eave) * slope_t - drop
                if v >= vm:
                    c = sh_front(slope_t, tu, u, v, z)
                else:
                    c = sh_back(slope_t, tu, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias + (0.6 if slope_t < 0.08 else 0.0))
                if ridge_col and slope_t < 0.07:
                    self.put_iso(u, v, z + 1.0, ridge_col, bias + 0.8)

    def shed_roof(self, u0, u1, v0, v1, z_hi, z_lo, shader, overhang=2.0, bias=0.4):
        """Single-pitch lean-to roof sloping from v0 (high) down to v1 (low)."""
        ru0, ru1 = u0 - overhang, u1 + overhang
        rv0, rv1 = v0 - overhang, v1 + overhang
        steps_u = max(4, int((ru1 - ru0) * 2.5))
        steps_v = max(4, int((rv1 - rv0) * 2.5))
        for iu in range(steps_u + 1):
            tu = iu / steps_u
            u = ru0 + (ru1 - ru0) * tu
            for iv in range(steps_v + 1):
                tv = iv / steps_v
                v = rv0 + (rv1 - rv0) * tv
                z = z_hi + (z_lo - z_hi) * tv
                c = shader(tv, tu, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def post(self, u, v, z0, z1, r=1.2, bias=0.25):
        """Vertical timber post with lit left edge and shaded right edge."""
        self.box(u - r, u + r, v - r, v + r, z0, z1,
                 lambda tu, tz, uu, vv, zz: POST_L if tu < 0.7 else POST_R,
                 lambda tv, tz, uu, vv, zz: POST_R if tv > 0.3 else CREASE,
                 lambda tu, tv, uu, vv, zz: POST_T, bias=bias)

    def cylinder(self, uc, vc, rad, z0, z1, shader, top_shader=None, bias=0.0):
        """Vertical cylinder (stone well, clay kiln base, barrel, cauldron)."""
        steps_z = max(3, int((z1 - z0) * 2.2))
        steps_a = max(24, int(rad * 12))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + (z1 - z0) * tz
            for ia in range(steps_a):
                ang = (ia / steps_a) * math.tau
                u = uc + math.cos(ang) * rad
                v = vc + math.sin(ang) * rad
                # screen x direction is (cos - sin): negative is sunlit left, positive is shaded right
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                c = shader(lit, tz, ang, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)
        if top_shader is not None:
            steps_r = max(4, int(rad * 2.2))
            for ir in range(steps_r + 1):
                rr = (ir / steps_r) * rad
                na = max(8, int(rr * 10))
                for ia in range(na):
                    ang = (ia / na) * math.tau
                    u = uc + math.cos(ang) * rr
                    v = vc + math.sin(ang) * rr
                    c = top_shader(rr / max(0.5, rad), ang, u, v, z1)
                    if c is not None:
                        self.put_iso(u, v, z1, c, bias + 0.1)

    def dome(self, uc, vc, rad, z0, h, shader, bias=0.0):
        """Isometric beehive / clay kiln dome."""
        steps_z = max(8, int(h * 2.5))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + h * tz
            r = rad * math.sqrt(max(0.0, 1.0 - (tz ** 1.75)))
            na = max(12, int(r * 12) + 8)
            for ia in range(na):
                ang = (ia / na) * math.tau
                u = uc + math.cos(ang) * r
                v = vc + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.45
                c = shader(lit, tz, ang, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def pot(self, uc, vc, z0, rad=2.6, h=5.5, bias=0.35):
        """Tiny terracotta pot sitting on the ground."""
        steps_z = max(4, int(h * 2.5))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + h * tz
            # amphora belly profile
            r = rad * (0.65 + 0.4 * math.sin(tz * math.pi) - (0.25 if tz > 0.8 else 0.0))
            for ia in range(18):
                ang = (ia / 18.0) * math.tau
                u = uc + math.cos(ang) * r
                v = vc + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                c = CLAY_L[0] if lit > 0.35 else (CLAY_L[1] if lit > -0.1 else (CLAY_R[0] if lit > -0.5 else CLAY_R[2]))
                if tz > 0.85:
                    c = CLAY_R[1]
                self.put_iso(u, v, z, c, bias)

    def add_outline(self, out_col=OUTLINE):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.col[y][x] is not None:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.col[ny][nx] is not None:
                        add.append((x, y))
                        break
        for x, y in add:
            self.col[y][x] = out_col

    def to_image(self, crop=True):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        px = im.load()
        for y in range(self.h):
            for x in range(self.w):
                if self.col[y][x] is not None:
                    px[x, y] = self.col[y][x]
        if crop:
            bb = im.getbbox()
            if bb:
                im = im.crop(bb)
        return im


# ==============================================================================
# Reusable Pixel-Art Surface Shaders
# ==============================================================================
def plank_wall(pal, z_stone=0.0, st_pal=STONE_L, post_edges=True, door=None, window=None, lit_win=False):
    """Horizontal log/plank wall with optional fieldstone footing, corner posts, doorway & window."""
    def sh(t, tz, u, v, z):
        # Corner timber posts & top wall-plate
        if post_edges and (t < 0.09 or t > 0.91):
            return pal[3] if (t > 0.94 or t < 0.03) else pal[2]
        if tz > 0.91:
            return CREASE
        # Recessed doorway: (t0, t1, z0, z1)
        if door:
            d0, d1, dz0, dz1 = door
            if d0 <= t <= d1 and dz0 <= z <= dz1:
                if t < d0 + 0.04 or t > d1 - 0.04 or z > dz1 - 1.5:
                    return pal[3]
                if ((int(u + v) % 3) == 0) and z < dz1 - 1.5:
                    return DOOR_IN
                return DOOR_DARK
        # Shuttered / mullioned window: (t0, t1, z0, z1)
        if window:
            for (w0, w1, wz0, wz1) in window:
                if w0 <= t <= w1 and wz0 <= z <= wz1:
                    if t < w0 + 0.035 or t > w1 - 0.035 or z < wz0 + 1.2 or z > wz1 - 1.2:
                        return pal[3]
                    if abs(t - (w0 + w1) * 0.5) < 0.025 or abs(z - (wz0 + wz1) * 0.5) < 0.7:
                        return pal[3]
                    return GLOW[1] if lit_win else DOOR_DARK
        # Fieldstone footing course at bottom
        if z < z_stone:
            bx = int((u + v) * 0.45)
            bz = int(z * 0.4)
            if (int(z) % 3 == 0 and hhash(bx, bz, 3) < 0.7) or ((int(u + v + (bz & 1) * 2) % 5) == 0):
                return st_pal[3]
            h = hhash(bx, bz, 7)
            return st_pal[0] if h < 0.35 else (st_pal[1] if h < 0.75 else st_pal[2])
        # Horizontal plank courses with subtle wood grain & seam groove
        course = int(z) % 4
        if course == 0:
            return CREASE if hhash(int(u + v), int(z), 1) < 0.7 else pal[3]
        if course == 3:
            return pal[0] if hhash(int(u + v), int(z), 2) < 0.65 else pal[1]
        return pal[1] if hhash(int((u + v) * 0.5), int(z // 4), 4) < 0.6 else pal[2]
    return sh


def daub_wall(d_pal, w_pal, z_stone=2.5, st_pal=STONE_L, door=None, window=None, lit_win=False):
    """Wattle-and-daub cream plaster walls with exposed timber frame & diagonal braces."""
    def sh(t, tz, u, v, z):
        # Exposed timber frame: corner posts, sill beam, top beam, mid-post
        if t < 0.09 or t > 0.91 or tz > 0.90 or abs(z - z_stone) < 1.1:
            return w_pal[2] if t < 0.5 else w_pal[3]
        if door:
            d0, d1, dz0, dz1 = door
            if d0 <= t <= d1 and dz0 <= z <= dz1:
                if t < d0 + 0.04 or t > d1 - 0.04 or z > dz1 - 1.5:
                    return w_pal[3]
                return DOOR_IN if (int(u + v) % 3 == 0) else DOOR_DARK
        if window:
            for (w0, w1, wz0, wz1) in window:
                if w0 <= t <= w1 and wz0 <= z <= wz1:
                    if t < w0 + 0.035 or t > w1 - 0.035 or z < wz0 + 1.2 or z > wz1 - 1.2:
                        return w_pal[3]
                    return GLOW[1] if lit_win else DOOR_DARK
        if z < z_stone:
            bx, bz = int((u + v) * 0.45), int(z * 0.45)
            return st_pal[3] if (int(z) % 3 == 0) else st_pal[0 if hhash(bx, bz, 5) < 0.5 else 1]
        # Half-timber mid vertical stud & subtle brace
        if abs(t - 0.5) < 0.04 and not door:
            return w_pal[2]
        # Warm textured daub plaster
        n = hhash(int(u + v) >> 1, int(z) >> 1, 9)
        if tz > 0.78:
            return d_pal[2]  # shadow under eaves
        return d_pal[0] if n < 0.45 else (d_pal[1] if n < 0.85 else d_pal[2])
    return sh


def thatch_roof(pal):
    """Layered golden straw thatch with bundled courses and vertical reed streaks."""
    def sh(slope_t, along_t, u, v, z):
        # Layered horizontal courses down the slope
        course = int(slope_t * 18) % 3
        streak = hhash(int((u - v) * 0.9), int(slope_t * 9), 11)
        if course == 2 and streak < 0.65:
            return pal[2] if slope_t < 0.7 else pal[3]
        if slope_t > 0.88:
            return pal[3] if streak < 0.5 else pal[2]
        if slope_t < 0.14:
            return pal[0]
        return pal[0] if streak < 0.42 else (pal[1] if streak < 0.82 else pal[2])
    return sh


def shingle_roof(pal):
    """Staggered weathered wood shingle courses with crisp horizontal shadow seams."""
    def sh(slope_t, along_t, u, v, z):
        row = int(slope_t * 14)
        frac = (slope_t * 14) - row
        col_i = int(along_t * 10 + (row & 1) * 0.5)
        if frac > 0.82:
            return CREASE if row > 2 else pal[3]
        h = hhash(col_i, row, 17)
        if h < 0.25:
            return pal[0]
        if h < 0.65:
            return pal[1]
        return pal[2]
    return sh


def stone_shader(pal):
    def sh(t, tz, u, v, z):
        bx = int((u + v) * 0.35)
        bz = int(z * 0.35)
        if int(z) % 4 == 0 or ((int(u + v + (bz & 1) * 3) % 6) == 0):
            return pal[3]
        h = hhash(bx, bz, 23)
        return pal[0] if h < 0.35 else (pal[1] if h < 0.72 else pal[2])
    return sh


# ==============================================================================
# PART 1: 10 UPGRADED WOOD AGE BUILDINGS (true 2:1 isometric pixel art!)
# ==============================================================================
def make_granary():
    """Raised timber granary on 4 staddle-stone posts, golden thatch roof, wooden ladder & grain sacks."""
    cv = IsoCanvas(80, 88, ox=40, oy=56)
    # 4 corner posts + mushroom staddle stones (against mice!)
    for pu, pv in ((-13, -11), (13, -11), (-13, 11), (13, 11)):
        cv.post(pu, pv, 0, 11, r=1.5, bias=0.1)
        # Flat mushroom staddle-stone cap atop each post
        cv.cylinder(pu, pv, 3.2, 10, 12.5,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.2 else (STONE_L[2] if lit > -0.3 else STONE_R[2]),
                    lambda rr, a, u, v, z: STONE_T[0] if rr < 0.7 else STONE_T[1], bias=0.2)
    # Cross-beams under the raised floor
    cv.box(-15, 15, -13, 13, 12.5, 15,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WOOD_T[1], bias=0.15)
    # Raised timber grain bin (door on sunlit SW face)
    cv.box(-14, 14, -12, 12, 15, 34,
           plank_wall(WOOD_L, door=(0.32, 0.68, 16, 30)),
           plank_wall(WOOD_R, window=[(0.35, 0.65, 25, 30)]),
           None, bias=0.2)
    # Gable triangles on SW/NE ends
    cv.gable_wall_u(-14, 14, 12, 34, 34, 51, plank_wall(WOOD_L, post_edges=False), bias=0.2)
    # Steep golden thatch gable roof (ridge along v, matching hut.png!)
    cv.gable_roof_along_v(-14, 14, -12, 12, 33, 53,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=3.2, shaggy=True, bias=0.5)
    # Wooden ladder leaning up to the raised doorway on the sunlit SW side
    for lu in (-3.2, 3.2):
        cv.line_iso((lu, 19.5, 0), (lu, 12.5, 16), WOOD_L[2], thick=2, bias=0.9)
    for rz in range(3, 15, 3):
        t = rz / 16.0
        cv.line_iso((-3.0, 19.5 - 7.0 * t, rz), (3.0, 19.5 - 7.0 * t, rz), WOOD_L[0], thick=1, bias=1.0)
    # Two plump tied grain sacks tucked under the raised floor
    for su, sv in ((-5, 6), (5, 7)):
        cv.dome(su, sv, 3.2, 0, 5.2, lambda lit, tz, a, u, v, z: HIDE_L[0] if lit > 0.2 else HIDE_L[2], bias=0.12)
    cv.add_outline()
    return cv.to_image()


def make_storehouse():
    """Broad timber storehouse on fieldstone base, cedar shingle roof, open doors, amphorae & crates."""
    cv = IsoCanvas(92, 82, ox=46, oy=52)
    # Broad rectangular storehouse body (longer along u)
    cv.box(-18, 18, -13, 13, 0, 22,
           plank_wall(WOOD_L, z_stone=4.5, door=(0.24, 0.56, 1, 17)),
           plank_wall(WOOD_R, z_stone=4.5, st_pal=STONE_R, window=[(0.32, 0.68, 12, 17)]),
           None, bias=0.1)
    # Gable triangle on SE wall (ridge along u, matching cottage.png!)
    cv.gable_wall_v(18, -13, 13, 22, 22, 36, plank_wall(WOOD_R, post_edges=False), bias=0.12)
    # Shingled pitched roof (broad sunlit slope facing SW)
    cv.gable_roof_along_u(-18, 18, -13, 13, 21, 38,
                          shingle_roof(SHINGLE_L), shingle_roof(SHINGLE_R),
                          ridge_col=WOOD_T[1], overhang=2.8, bias=0.5)
    # Front timber lean-to overhang posts by the doorway
    cv.post(-10, 18, 0, 17, r=1.1, bias=0.8)
    cv.post(2, 18, 0, 17, r=1.1, bias=0.8)
    cv.line_iso((-10, 18, 17), (2, 18, 17), WOOD_L[2], thick=2, bias=0.85)
    # Terracotta storage pots & baskets clustered by the front-right door
    cv.pot(8, 17.5, 0, rad=2.8, h=6.2, bias=0.9)
    cv.pot(13.5, 16.5, 0, rad=2.3, h=5.0, bias=0.95)
    cv.pot(10.5, 20.5, 0, rad=2.0, h=4.2, bias=1.0)
    cv.add_outline()
    return cv.to_image()


def make_kiln():
    """Isometric terracotta beehive pottery kiln on stone plinth, glowing fire mouth, chimney & cooling pots."""
    cv = IsoCanvas(76, 74, ox=38, oy=48)
    # Packed earth & stone apron base
    cv.cylinder(0, 0, 16.5, 0, 4.0,
                lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.2 else STONE_R[1]),
                lambda rr, a, u, v, z: STONE_T[1] if rr > 0.7 else EARTH[1], bias=0.0)
    # Clay beehive dome with hand-plastered terracotta mottling & soot near top vent
    def dome_sh(lit, tz, a, u, v, z):
        n = hhash(int(u * 0.9), int(z * 0.9), 27)
        band = int(tz * 9) % 3 == 0 and n < 0.65
        if tz > 0.84 and n < 0.75:
            return CLAY_R[3]  # dark firing soot near chimney
        if lit > 0.32:
            return CLAY_L[1] if (band or n > 0.72) else CLAY_L[0]
        if lit > -0.05:
            return CLAY_L[2] if (band or n > 0.75) else CLAY_L[1]
        if lit > -0.45:
            return CLAY_R[1] if (band or n > 0.72) else CLAY_R[0]
        return CLAY_R[3] if (band or n > 0.65) else CLAY_R[2]
    cv.dome(0, 0, 13.5, 3.5, 22.0, dome_sh, bias=0.15)
    # Flue / chimney top collar with dark soot mouth
    cv.cylinder(0, 0, 4.2, 23.5, 29.0,
                lambda lit, tz, a, u, v, z: CLAY_R[2] if lit > 0 else CREASE,
                lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else CLAY_R[3], bias=0.4)
    # Protruding arched stoking tunnel on sunlit SW face (v > 0) with warm glowing embers & soot above arch!
    cv.box(-5.5, 5.5, 8, 16.5, 2, 12.5,
           lambda tu, tz, u, v, z: (
               GLOW[0] if (0.34 < tu < 0.66 and tz < 0.40) else
               GLOW[2] if (0.24 < tu < 0.76 and tz < 0.58) else
               DOOR_DARK if (0.20 < tu < 0.80 and tz < 0.74) else
               CLAY_R[3] if (0.22 < tu < 0.78 and 0.74 <= tz < 0.86) else
               CLAY_L[1] if tu < 0.5 else CLAY_L[2]
           ),
           lambda tv, tz, u, v, z: CLAY_R[1] if tz < 0.8 else CLAY_R[0],
           lambda tu, tv, u, v, z: CLAY_L[0], bias=0.55)
    # Stacked firewood logs on left + freshly fired pots cooling on right
    for k in range(3):
        cv.line_iso((-16, 8 + k * 2.2, 2), (-10, 12 + k * 2.2, 2), RAW_LOG[k % 2], thick=2, bias=0.6)
    cv.pot(13, 12, 0, rad=2.8, h=6.0, bias=0.7)
    cv.pot(17.5, 9, 0, rad=2.2, h=4.8, bias=0.75)
    cv.pot(14, 16.5, 0, rad=2.0, h=4.2, bias=0.8)
    cv.add_outline()
    return cv.to_image()


def make_workshop():
    """Open-sided timber wheelwright & woodworker shed with workbench, crisp spoked cartwheel, and stacked logs."""
    cv = IsoCanvas(94, 82, ox=46, oy=52)
    cv.quad_top(-18, 18, -13, 14, 0,
                lambda tu, tv, u, v, z: EARTH[1] if hhash(int(u), int(v), 3) < 0.6 else EARTH[2], bias=-0.2)
    cv.quad_u(-17, 17, -12, 0, 24, plank_wall(WOOD_L), bias=0.0)
    cv.quad_v(17, -12, 12, 0, 21, plank_wall(WOOD_R, window=[(0.3, 0.7, 10, 16)]), bias=0.1)
    for pu, pv, ph in ((-17, -12, 25), (17, -12, 25), (-17, 12, 19), (0, 12, 19), (17, 12, 19)):
        cv.post(pu, pv, 0, ph, r=1.4, bias=0.35)
    cv.line_iso((-17, 12, 18), (17, 12, 18), WOOD_L[1], thick=2, bias=0.4)
    cv.line_iso((-17, 12, 13), (-13, 12, 18), WOOD_L[2], thick=1, bias=0.4)
    cv.line_iso((17, 12, 13), (13, 12, 18), WOOD_L[2], thick=1, bias=0.4)
    # Carpenter's workbench inside the open shed
    cv.box(-12, 6, -4, 4, 6, 8.5,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tu < 0.6 else WOOD_T[1], bias=0.2)
    for lu, lv in ((-11, -3), (5, -3), (-11, 3), (5, 3)):
        cv.post(lu, lv, 0, 6.5, r=0.9, bias=0.18)
    cv.shed_roof(-17, 17, -12, 12, 27, 18.5, shingle_roof(SHINGLE_L), overhang=2.8, bias=0.65)
    # Crisp high-contrast spoked wooden cartwheel leaning cleanly against the front-right side!
    wu, wv, wz = 19.5, 13.5, 7.2
    rad = 6.5
    for ia in range(44):
        ang = (ia / 44.0) * math.tau
        cv.put_iso(wu + math.cos(ang) * 1.4, wv + math.cos(ang) * rad * 0.78, wz + math.sin(ang) * rad, CREASE, bias=0.94)
        cv.put_iso(wu + math.cos(ang) * 1.2, wv + math.cos(ang) * (rad - 1.1) * 0.78, wz + math.sin(ang) * (rad - 1.1), WOOD_T[0], bias=0.98)
    for sp in range(4):
        ang = sp * math.pi * 0.25
        cv.line_iso((wu - math.cos(ang) * 1.0, wv - math.cos(ang) * rad * 0.68, wz - math.sin(ang) * rad * 0.85),
                    (wu + math.cos(ang) * 1.0, wv + math.cos(ang) * rad * 0.68, wz + math.sin(ang) * rad * 0.85), WOOD_T[1], thick=1, bias=0.96)
    cv.put_iso(wu, wv, wz, CREASE, bias=1.02)
    # Stacked timber planks out left
    for k in range(3):
        cv.line_iso((-16, 15 + k * 2, 1.5), (-6, 15 + k * 2, 1.5), RAW_LOG[k % 2], thick=2, bias=0.85)
    cv.add_outline()
    return cv.to_image()


def make_pen():
    """Isometric split-rail livestock pen with corner posts, open gate, hay-shelter rack & water trough."""
    cv = IsoCanvas(96, 68, ox=48, oy=36)
    U, V = 21, 18
    cv.quad_top(-U + 2, U - 2, -V + 2, V - 2, 0,
                lambda tu, tv, u, v, z: THATCH_L[2] if hhash(int(u), int(v), 5) < 0.16 else (EARTH[1] if hhash(int(u), int(v), 6) < 0.55 else EARTH[2]), bias=-0.3)
    segs = [
        ((-U, -V), (U, -V)),
        ((U, -V), (U, V)),
        ((-U, -V), (-U, V)),
        ((-U, V), (-6, V)),
        ((7, V), (U, V)),
    ]
    for (u0, v0), (u1, v1) in segs:
        for rz in (5.0, 9.5):
            cv.line_iso((u0, v0, rz), (u1, v1, rz), WOOD_L[1] if v0 == V or u0 == -U else WOOD_R[1], thick=2, bias=0.25)
    posts = [(-U, -V), (0, -V), (U, -V), (U, 0), (U, V), (-U, 0), (-U, V), (-6, V), (7, V)]
    for pu, pv in posts:
        cv.post(pu, pv, 0, 13.5 if (pu in (-6, 7) and pv == V) else 12.0, r=1.2, bias=0.35)
    cv.post(-16, -14, 0, 17, r=1.1, bias=0.2)
    cv.post(-2, -14, 0, 17, r=1.1, bias=0.2)
    cv.post(-16, -4, 0, 13, r=1.1, bias=0.25)
    cv.post(-2, -4, 0, 13, r=1.1, bias=0.25)
    cv.dome(-9, -9, 5.5, 0, 7.5, lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0.2 else THATCH_L[2], bias=0.22)
    cv.shed_roof(-16, -2, -14, -4, 18, 13.5, thatch_roof(THATCH_L), overhang=1.8, bias=0.45)
    cv.box(5, 15, -3, 2, 0, 4.5,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WATER_D[0] if (0.12 < tu < 0.88 and 0.22 < tv < 0.78) else WOOD_T[1], bias=0.3)
    cv.add_outline()
    return cv.to_image()


def make_healerhouse():
    """Cozy wattle-and-daub healer's cottage with thatched roof, drying herb bundles & fenced herb garden."""
    cv = IsoCanvas(92, 82, ox=42, oy=52)
    cv.box(-17, 9, -15, 7, 0, 20,
           daub_wall(DAUB_L, WOOD_L, z_stone=3.5, door=(0.28, 0.60, 1, 15)),
           daub_wall(DAUB_R, WOOD_R, z_stone=3.5, st_pal=STONE_R, window=[(0.30, 0.70, 9, 15)], lit_win=False),
           None, bias=0.1)
    cv.gable_wall_u(-17, 9, 7, 20, 20, 35, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
    cv.gable_roof_along_v(-17, 9, -15, 7, 19, 37,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=2.8, shaggy=True, bias=0.5)
    for hu in (-13, 4):
        cv.line_iso((hu, 8.5, 19), (hu, 8.5, 13), GRASS_H[0], thick=2, bias=0.6)
        cv.put_iso(hu, 8.5, 13.5, rgb("#b874d8"), bias=0.65)
    cv.quad_top(11, 23, -3, 10, 0.5,
                lambda tu, tv, u, v, z: EARTH[2] if ((int(u) % 3) == 0) else EARTH[1], bias=0.05)
    HERB_COLS = [rgb("#f2eedc"), rgb("#7896e0"), rgb("#e8c84a"), rgb("#d878a8")]
    for iu in range(12, 23, 2):
        for iv in range(-2, 10, 2):
            hc = HERB_COLS[(iu + iv) % len(HERB_COLS)]
            cv.put_iso(iu, iv, 1.5, GRASS_H[0], bias=0.2)
            cv.put_iso(iu, iv, 2.5, GRASS_H[1], bias=0.22)
            if hhash(iu, iv, 31) < 0.65:
                cv.put_iso(iu, iv, 3.6, hc, bias=0.25)
    for (u0, v0), (u1, v1) in (((10, 11), (24, 11)), ((24, -4), (24, 11)), ((10, -4), (24, -4))):
        cv.line_iso((u0, v0, 3.0), (u1, v1, 3.0), WOOD_L[2], thick=1, bias=0.35)
        cv.line_iso((u0, v0, 1.5), (u1, v1, 1.5), WOOD_L[3], thick=1, bias=0.35)
    for pu, pv in ((10, 11), (17, 11), (24, 11), (24, 3), (24, -4)):
        cv.post(pu, pv, 0, 5.0, r=0.8, bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_tallyhouse():
    """Timber scribe's lodge with shingled porch, notched wooden tally-posts, and token table."""
    cv = IsoCanvas(86, 82, ox=42, oy=52)
    cv.box(-14, 12, -13, 9, 0, 21,
           plank_wall(WOOD_L, z_stone=3.5, door=(0.28, 0.64, 1, 16)),
           plank_wall(WOOD_R, z_stone=3.5, st_pal=STONE_R, window=[(0.30, 0.70, 10, 16)]),
           None, bias=0.1)
    cv.gable_wall_v(12, -13, 9, 21, 21, 35, plank_wall(WOOD_R, post_edges=False), bias=0.12)
    cv.gable_roof_along_u(-14, 12, -13, 14, 20, 37,
                          shingle_roof(SHINGLE_L), shingle_roof(SHINGLE_R),
                          ridge_col=WOOD_T[1], overhang=2.4, bias=0.5)
    cv.post(-13, 14, 0, 19, r=1.1, bias=0.65)
    cv.post(11, 14, 0, 19, r=1.1, bias=0.65)
    cv.box(2, 10, 10, 14, 4, 6.2,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: DAUB_L[0] if (0.2 < tu < 0.8 and 0.2 < tv < 0.8) else WOOD_T[1], bias=0.6)
    cv.post(16, 12, 0, 29, r=1.6, bias=0.8)
    for nz in range(6, 27, 3):
        cv.line_iso((14.4, 13.6, nz), (17.2, 13.6, nz), DAUB_L[0], thick=1, bias=0.95)
    cv.post(19, 8, 0, 20, r=1.3, bias=0.75)
    for nz in range(5, 18, 3):
        cv.line_iso((17.8, 9.3, nz), (20.2, 9.3, nz), DAUB_L[0], thick=1, bias=0.9)
    cv.pot(15, 16, 0, rad=2.1, h=4.4, bias=0.95)
    cv.add_outline()
    return cv.to_image()


def make_dairy():
    """Cool whitewashed dairy cottage on thick stone plinth, steep thatch, butter churn, milk pails & cheese rack."""
    cv = IsoCanvas(86, 80, ox=42, oy=52)
    cv.box(-14, 12, -12, 10, 0, 21,
           daub_wall(DAUB_L, WOOD_L, z_stone=5.5, door=(0.24, 0.56, 1, 16)),
           daub_wall(DAUB_R, WOOD_R, z_stone=5.5, st_pal=STONE_R, window=[(0.30, 0.68, 11, 16)]),
           None, bias=0.1)
    cv.gable_wall_u(-14, 12, 10, 21, 21, 36, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
    cv.gable_roof_along_v(-14, 12, -12, 10, 20, 38,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=2.8, shaggy=True, bias=0.5)
    cv.cylinder(16, 9, 2.8, 0, 9.5,
                lambda lit, tz, a, u, v, z: WOOD_L[3] if (int(tz * 8) in (2, 6)) else (WOOD_L[0] if lit > 0.2 else WOOD_R[1]),
                lambda rr, a, u, v, z: WOOD_T[1], bias=0.75)
    cv.line_iso((16, 9, 9.5), (16, 9, 15.5), WOOD_L[0], thick=1, bias=0.8)
    cv.cylinder(12, 14.5, 2.2, 0, 4.5,
                lambda lit, tz, a, u, v, z: WOOD_L[1] if lit > 0 else WOOD_R[1],
                lambda rr, a, u, v, z: rgb("#faf8f0") if rr < 0.78 else WOOD_T[2], bias=0.85)
    cv.box(14, 21, -5, 3, 5, 6.5,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WOOD_T[1], bias=0.6)
    for pu, pv in ((15, -4), (20, -4), (15, 2), (20, 2)):
        cv.post(pu, pv, 0, 5.5, r=0.8, bias=0.55)
    for cu, cvv in ((17, -2), (18, 1)):
        cv.cylinder(cu, cvv, 2.0, 6.5, 8.8,
                    lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0 else THATCH_L[2],
                    lambda rr, a, u, v, z: THATCH_L[0], bias=0.7)
    cv.add_outline()
    return cv.to_image()


def make_hall():
    """Grand Wood Age Council Longhouse: stone footing, timber arcade, soaring shingled roof with crossed finials, bell frame."""
    cv = IsoCanvas(116, 98, ox=58, oy=62)
    cv.box(-24, 22, -15, 15, 0, 26,
           plank_wall(WOOD_L, z_stone=5.5, door=(0.36, 0.64, 1, 20), window=[(0.12, 0.27, 11, 18), (0.73, 0.88, 11, 18)]),
           plank_wall(WOOD_R, z_stone=5.5, st_pal=STONE_R, window=[(0.26, 0.44, 11, 18), (0.56, 0.74, 11, 18)]),
           None, bias=0.1)
    cv.gable_wall_v(22, -15, 15, 26, 26, 46, daub_wall(DAUB_R, WOOD_R, z_stone=0), bias=0.12)
    cv.gable_roof_along_u(-24, 22, -15, 15, 24, 48,
                          shingle_roof(SHINGLE_L), shingle_roof(SHINGLE_R),
                          ridge_col=THATCH_L[1], overhang=3.4, bias=0.5)
    for fu in (-26.5, 24.5):
        cv.line_iso((fu, -2.5, 45), (fu, 3.0, 54), WOOD_L[0], thick=2, bias=0.9)
        cv.line_iso((fu, 2.5, 45), (fu, -3.0, 54), WOOD_L[1], thick=2, bias=0.9)
    cv.quad_top(-9, 9, 15, 20, 1.5, lambda tu, tv, u, v, z: STONE_T[0] if tv < 0.7 else STONE_L[2], bias=0.4)
    cv.post(-9, 19.5, 1.5, 23, r=1.5, bias=0.75)
    cv.post(9, 19.5, 1.5, 23, r=1.5, bias=0.75)
    cv.line_iso((-9, 19.5, 22), (9, 19.5, 22), WOOD_L[0], thick=2, bias=0.8)
    cv.post(26, 12, 0, 26, r=1.4, bias=0.8)
    cv.post(26, 4, 0, 26, r=1.4, bias=0.75)
    cv.line_iso((26, 3, 25), (26, 13, 25), WOOD_L[1], thick=2, bias=0.85)
    cv.dome(26, 8, 2.8, 17, 5.5, lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0.1 else THATCH_L[2], bias=0.82)
    cv.add_outline()
    return cv.to_image()


def make_shrine():
    """Sacred Wood Age rough-hewn megalithic stone circle around a carved ancestor totem & glowing offering hearth."""
    cv = IsoCanvas(80, 74, ox=40, oy=44)
    cv.cylinder(0, 0, 18.5, 0, 1.2,
                lambda lit, tz, a, u, v, z: EARTH[2],
                lambda rr, a, u, v, z: STONE_T[1] if (rr > 0.82 and int(a * 6) % 2 == 0) else EARTH[1], bias=-0.2)
    # 6 rough-hewn tapered standing megaliths (natural angled tops, not flat cylinders!)
    stones = [
        (-13, -10, 16, 3.6, 0.3),
        (-3, -15, 21, 4.0, -0.2),
        (10, -12, 18, 3.8, 0.25),
        (15, 1, 14, 3.4, -0.3),
        (-15, 4, 13, 3.4, 0.2),
        (8, 13, 11, 3.2, -0.2),
    ]
    for si, (su, sv, sh, sr, lean) in enumerate(stones):
        steps_z = int(sh * 2.5)
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = sh * tz
            # Organic taper toward a rough hewn peak at the top
            rad = sr * (1.0 - 0.15 * tz) * (1.0 if tz < 0.78 else max(0.25, 1.0 - (tz - 0.78) * 3.2))
            for ia in range(22):
                ang = (ia / 22.0) * math.tau
                wob = 0.85 + 0.3 * hhash(si * 7 + int(ang * 3), int(tz * 5), 43)
                u = su + lean * tz * 2.0 + math.cos(ang) * rad * wob
                v = sv + math.sin(ang) * rad * wob
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.25
                if tz < 0.24 and hhash(int(u), int(v), 41) < 0.42:
                    c = GRASS_H[1]
                elif tz > 0.85 and lit > 0.0:
                    c = STONE_T[0]
                elif lit > 0.32:
                    c = STONE_L[0]
                elif lit > -0.05:
                    c = STONE_L[1]
                elif lit > -0.45:
                    c = STONE_R[1]
                else:
                    c = STONE_R[3]
                cv.put_iso(u, v, z, c, bias=0.1)
    # Carved wooden ancestor totem pole at the center-back
    cv.post(-1, -4, 0, 31, r=2.0, bias=0.45)
    cv.line_iso((-6, -4, 24), (4, -4, 24), WOOD_L[0], thick=2, bias=0.5)
    for bz in (12, 18, 26):
        cv.line_iso((-2.5, -2.0, bz), (0.8, -2.0, bz), DAUB_L[0], thick=1, bias=0.55)
    cv.cylinder(1, 5, 5.2, 0, 2.5,
                lambda lit, tz, a, u, v, z: STONE_L[1] if lit > 0 else STONE_R[2],
                lambda rr, a, u, v, z: GLOW[0] if rr < 0.35 else (GLOW[2] if rr < 0.65 else STONE_T[2]), bias=0.55)
    for fu, fv, fc in ((-5, 8, rgb("#e8c84a")), (-3, 10, rgb("#f2eedc")), (6, 9, rgb("#d878a8"))):
        cv.put_iso(fu, fv, 1.5, GRASS_H[0], bias=0.6)
        cv.put_iso(fu, fv, 2.5, fc, bias=0.65)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 2: NEW HUT VARIANTS (wattle-and-daub hut & cedar-bark hut)
# ==============================================================================
def make_hut_variant(style="daub"):
    """True 2:1 isometric hut variants (matching hut.png ~66x62 scale!) for Wood Age variety."""
    cv = IsoCanvas(72, 68, ox=36, oy=44)
    if style == "daub":
        cv.box(-13, 13, -11, 11, 0, 16,
               daub_wall(DAUB_L, WOOD_L, z_stone=2.5, door=(0.30, 0.68, 1, 13)),
               daub_wall(DAUB_R, WOOD_R, z_stone=2.5, st_pal=STONE_R, window=[(0.35, 0.68, 7, 12)]),
               None, bias=0.1)
        cv.gable_wall_u(-13, 13, 11, 16, 16, 30, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
        cv.gable_roof_along_v(-13, 13, -11, 11, 15, 32,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=2.8, shaggy=True, bias=0.5)
    else:
        cv.box(-13, 13, -11, 11, 0, 16,
               plank_wall(WOOD_L, door=(0.30, 0.68, 1, 13)),
               plank_wall(WOOD_R, window=[(0.35, 0.68, 7, 12)]),
               None, bias=0.1)
        cv.gable_wall_u(-13, 13, 11, 16, 16, 30, plank_wall(WOOD_L, post_edges=False), bias=0.12)
        cv.gable_roof_along_v(-13, 13, -11, 11, 15, 32,
                              shingle_roof(BARK_L), shingle_roof(BARK_R),
                              ridge_col=WOOD_T[2], overhang=2.8, bias=0.5)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 3: 5 NEW CAUSAL WOOD AGE VILLAGE STRUCTURES
# ==============================================================================
def make_midden():
    """Wood Age midden pit: sunken timber-curbed compost & refuse pit at the village edge."""
    cv = IsoCanvas(64, 46, ox=32, oy=24)
    cv.quad_top(-12, 12, -10, 10, 0,
                lambda tu, tv, u, v, z: EARTH[3] if (0.15 < tu < 0.85 and 0.15 < tv < 0.85) else EARTH[1], bias=-0.1)
    cv.dome(0, 0, 8.5, 0, 4.5,
            lambda lit, tz, a, u, v, z: (
                rgb("#e8e2d0") if hhash(int(u * 2), int(v * 2), 51) < 0.08 else
                CLAY_R[1] if hhash(int(u * 2), int(v * 2), 53) < 0.12 else
                EARTH[2] if lit > 0 else EARTH[3]
            ), bias=0.1)
    for (u0, v0), (u1, v1) in (((-12, -10), (12, -10)), ((12, -10), (12, 10)), ((-12, -10), (-12, 10)), ((-12, 10), (12, 10))):
        cv.line_iso((u0, v0, 2.5), (u1, v1, 2.5), WOOD_L[2] if v0 == 10 else WOOD_R[2], thick=2, bias=0.3)
    for pu, pv in ((-12, -10), (12, -10), (12, 10), (-12, 10)):
        cv.post(pu, pv, 0, 5.5, r=1.0, bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_smoke_rack():
    """Timber A-frame meat & fish smoking rack over a smoldering wood fire."""
    cv = IsoCanvas(60, 58, ox=30, oy=38)
    cv.cylinder(0, 0, 5.5, 0, 1.5,
                lambda lit, tz, a, u, v, z: STONE_R[1],
                lambda rr, a, u, v, z: GLOW[1] if rr < 0.4 else (GLOW[3] if rr < 0.7 else EARTH[3]), bias=0.0)
    for au in (-10, 10):
        cv.line_iso((au, -7, 0), (au, 0, 22), WOOD_L[1], thick=2, bias=0.2)
        cv.line_iso((au, 7, 0), (au, 0, 22), WOOD_R[1], thick=2, bias=0.25)
    cv.line_iso((-12, 0, 20), (12, 0, 20), WOOD_L[0], thick=2, bias=0.35)
    cv.line_iso((-10, 3, 14), (10, 3, 14), WOOD_L[2], thick=1, bias=0.35)
    for k, hu in enumerate((-6, -2, 2, 6)):
        is_fish = (k % 2 == 0)
        col_top = rgb("#9eb6c4") if is_fish else rgb("#b8543e")
        col_bot = rgb("#728c9c") if is_fish else rgb("#8a3628")
        cv.line_iso((hu, 0.5, 19), (hu, 0.5, 12.5), lambda t, u, v, z, ct=col_top, cb=col_bot: ct if t < 0.5 else cb, thick=2, bias=0.45)
    cv.add_outline()
    return cv.to_image()


def make_pier():
    """Wood Age fishing pier: timber pilings, weathered plank jetty, mooring post & wicker fish basket."""
    cv = IsoCanvas(72, 56, ox=36, oy=30)
    for pu, pv in ((-14, -5), (0, -5), (14, -5), (-14, 5), (0, 5), (14, 5)):
        cv.post(pu, pv, -4, 7 if (pu == 14 and pv == 5) else 4, r=1.2, bias=0.1)
    cv.quad_top(-16, 16, -6, 6, 4.0,
                lambda tu, tv, u, v, z: CREASE if (int(u) % 4 == 0) else (WOOD_T[0] if hhash(int(u) // 4, 1) < 0.45 else WOOD_T[1]), bias=0.3)
    cv.quad_u(-16, 16, 6, 2.2, 4.0, lambda tu, tz, u, v, z: WOOD_L[2], bias=0.25)
    cv.quad_v(16, -6, 6, 2.2, 4.0, lambda tv, tz, u, v, z: WOOD_R[2], bias=0.25)
    cv.post(14, 5, 4, 13, r=1.4, bias=0.5)
    cv.cylinder(14, 5, 1.9, 6.5, 8.5, lambda lit, tz, a, u, v, z: THATCH_L[1], None, bias=0.55)
    cv.cylinder(6, -1, 2.6, 4, 8.5,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[1],
                lambda rr, a, u, v, z: rgb("#6f9db8") if rr < 0.65 else THATCH_L[2], bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_watch_fire():
    """Raised timber watch-beacon / wolf-ward brazier on lashed tripod legs with licking pixel flame."""
    cv = IsoCanvas(56, 66, ox=28, oy=46)
    for lu, lv in ((-8, -8), (8, -8), (8, 8), (-8, 8)):
        cv.line_iso((lu, lv, 0), (lu * 0.45, lv * 0.45, 21), WOOD_L[1] if lv > 0 else WOOD_R[1], thick=2, bias=0.2)
    for (u0, v0), (u1, v1) in (((-6, 6), (6, 6)), ((6, -6), (6, 6)), ((-6, -6), (-6, 6))):
        cv.line_iso((u0, v0, 9), (u1, v1, 9), WOOD_L[2], thick=1, bias=0.3)
    cv.box(-6, 6, -6, 6, 20, 23.5,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: STONE_T[1], bias=0.45)
    # Crossed charred logs in the brazier
    cv.line_iso((-4, -3, 24), (4, 3, 24), CREASE, thick=2, bias=0.55)
    cv.line_iso((-4, 3, 24), (4, -3, 24), CREASE, thick=2, bias=0.56)
    # Dynamic pointed tongues of pixel fire (matching Eden's campfire!)
    for tu, tv, zh, r0 in ((0, 0, 12, 3.0), (-2.2, 1.0, 8, 2.0), (2.2, -0.8, 9, 2.0)):
        for iz in range(int(zh * 2) + 1):
            tz = iz / (zh * 2)
            rad = r0 * (1.0 - tz)
            sway = math.sin(tz * 4.5 + tu) * 0.9
            for ia in range(12):
                a = (ia / 12.0) * math.tau
                c = GLOW[3] if tz > 0.78 else (GLOW[2] if tz > 0.48 else (GLOW[1] if tz > 0.18 else GLOW[0]))
                cv.put_iso(tu + sway + math.cos(a) * rad, tv + math.sin(a) * rad, 24 + zh * tz, c, bias=0.65 + tz * 0.1)
    cv.add_outline()
    return cv.to_image()


def make_log_yard():
    """Woodcutter's timber trestle / hewing yard with debarked log & neatly stacked split timber."""
    cv = IsoCanvas(68, 50, ox=34, oy=30)
    for tu in (-9, 7):
        cv.line_iso((tu, -6, 0), (tu, -1, 9), WOOD_L[2], thick=2, bias=0.2)
        cv.line_iso((tu, 4, 0), (tu, -1, 9), WOOD_R[2], thick=2, bias=0.25)
    cv.line_iso((-14, -1, 9.5), (12, -1, 9.5), lambda t, u, v, z: RAW_LOG[3] if t > 0.92 else RAW_LOG[0], thick=4, bias=0.4)
    for row in range(2):
        for k in range(3 - row):
            cv.line_iso((-10, 7 + k * 3.0 + row * 1.5, 1.5 + row * 2.5),
                        (6, 7 + k * 3.0 + row * 1.5, 1.5 + row * 2.5),
                        lambda t, u, v, z, r=row: RAW_LOG[3] if t > 0.9 else RAW_LOG[r], thick=2, bias=0.5 + row * 0.1)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 4: MULTI-STAGE ISOMETRIC CONSTRUCTION PHASES (6 archetypes x 3 phases!)
# ==============================================================================
def make_build_house(phase):
    """Rectangular stone-footed timber building construction."""
    cv = IsoCanvas(86, 82, ox=43, oy=54)
    U, V = 16, 13
    cv.quad_top(-U - 2, U + 2, -V - 2, V + 2, 0,
                lambda tu, tv, u, v, z: EARTH[2] if (tu < 0.08 or tu > 0.92 or tv < 0.08 or tv > 0.92) else EARTH[1], bias=-0.3)
    if phase == 0:
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 3.5), (u1, v1, 3.5), DAUB_L[1], thick=1, bias=0.35)
        cv.box(-U, U, -V, -V + 2.5, 0, 3.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.1)
        cv.box(U - 2.5, U, -V, V, 0, 3.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[1], bias=0.15)
        cv.box(-U, -U + 2.5, -V, V, 0, 3.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.12)
        cv.box(-U, -4, V - 2.5, V, 0, 3.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.2)
        cv.box(5, U, V - 2.5, V, 0, 3.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.2)
        for pu, pv in ((-U - 1, -V - 1), (U + 1, -V - 1), (U + 1, V + 1), (-U - 1, V + 1)):
            cv.post(pu, pv, 0, 6.5, r=1.0, bias=0.4)
    elif phase == 1:
        cv.box(-U, U, -V, V, 0, 4.0, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: EARTH[1], bias=0.0)
        for pu, pv in ((-U, -V), (0, -V), (U, -V), (-U, V), (-5, V), (5, V), (U, V), (-U, 0), (U, 0)):
            cv.post(pu, pv, 3.5, 22, r=1.2, bias=0.25)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 21.5), (u1, v1, 21.5), WOOD_L[1], thick=2, bias=0.35)
        cv.line_iso((-U, V, 15), (-U + 6, V, 21.5), WOOD_L[2], thick=1, bias=0.35)
        cv.line_iso((U, V, 15), (U - 6, V, 21.5), WOOD_L[2], thick=1, bias=0.35)
        for tu in (-U, -5, 5, U):
            cv.line_iso((tu, -V, 21.5), (tu, 0, 35.5), WOOD_R[1], thick=2, bias=0.45)
            cv.line_iso((tu, V, 21.5), (tu, 0, 35.5), WOOD_L[0], thick=2, bias=0.5)
        cv.line_iso((-U - 1, 0, 35.5), (U + 1, 0, 35.5), WOOD_L[0], thick=2, bias=0.55)
        cv.post(-12, V + 5, 0, 17, r=0.9, bias=0.7)
        cv.post(12, V + 5, 0, 17, r=0.9, bias=0.7)
        cv.line_iso((-13, V + 5, 11), (13, V + 5, 11), WOOD_T[0], thick=2, bias=0.75)
    else:
        cv.box(-U, U, -V, V, 0, 22,
               plank_wall(WOOD_L, z_stone=4.0, door=(0.32, 0.62, 1, 16)),
               plank_wall(WOOD_R, z_stone=4.0, st_pal=STONE_R, window=[(0.32, 0.68, 10, 16)]),
               None, bias=0.1)
        cv.gable_wall_v(U, -V, V, 22, 22, 35, plank_wall(WOOD_R, post_edges=False), bias=0.12)
        for tu in (-U, -8, 0, 8, U):
            cv.line_iso((tu, -V - 1, 21), (tu, 0, 36), WOOD_R[1], thick=2, bias=0.45)
            cv.line_iso((tu, V + 1, 21), (tu, 0, 36), WOOD_L[1], thick=2, bias=0.5)
        cv.line_iso((-U - 1, 0, 36), (U + 1, 0, 36), WOOD_L[0], thick=2, bias=0.55)
        cv.gable_roof_along_u(-U, 2, -V, V, 21, 36.5,
                              shingle_roof(SHINGLE_L), shingle_roof(SHINGLE_R),
                              ridge_col=WOOD_T[1], overhang=2.0, bias=0.6)
        for lu in (6, 11):
            cv.line_iso((lu, V + 7, 0), (lu, V + 1, 22), WOOD_L[2], thick=1, bias=0.85)
        for rz in range(3, 21, 3):
            t = rz / 22.0
            cv.line_iso((6, V + 7 - 6 * t, rz), (11, V + 7 - 6 * t, rz), WOOD_L[0], thick=1, bias=0.9)
    cv.add_outline()
    return cv.to_image()


def make_build_hut(phase):
    """Timber-and-thatch hut construction phases."""
    cv = IsoCanvas(74, 70, ox=37, oy=46)
    U, V = 13, 11
    cv.quad_top(-U - 2, U + 2, -V - 2, V + 2, 0,
                lambda tu, tv, u, v, z: EARTH[2] if (tu < 0.1 or tu > 0.9 or tv < 0.1 or tv > 0.9) else EARTH[1], bias=-0.3)
    if phase == 0:
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 2.5), (u1, v1, 2.5), DAUB_L[1], thick=1, bias=0.2)
        for pu, pv in ((-U, -V), (U, -V), (U, V), (-U, V), (0, -V), (0, V)):
            cv.post(pu, pv, 0, 7.0, r=1.0, bias=0.3)
        cv.line_iso((-U, -V, 1.5), (U, -V, 1.5), RAW_LOG[1], thick=2, bias=0.25)
        cv.line_iso((U, -V, 1.5), (U, V, 1.5), RAW_LOG[2], thick=2, bias=0.25)
    elif phase == 1:
        for pu, pv in ((-U, -V), (0, -V), (U, -V), (-U, V), (-4, V), (4, V), (U, V)):
            cv.post(pu, pv, 0, 16, r=1.1, bias=0.25)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 15.5), (u1, v1, 15.5), WOOD_L[1], thick=2, bias=0.35)
        for tv in (-V, 0, V):
            cv.line_iso((-U, tv, 15.5), (0, tv, 30), WOOD_L[0], thick=2, bias=0.45)
            cv.line_iso((U, tv, 15.5), (0, tv, 30), WOOD_R[1], thick=2, bias=0.42)
        cv.line_iso((0, -V - 1, 30), (0, V + 1, 30), WOOD_L[0], thick=2, bias=0.5)
    else:
        cv.box(-U, U, -V, V, 0, 16,
               plank_wall(WOOD_L, door=(0.30, 0.68, 1, 13)),
               plank_wall(WOOD_R),
               None, bias=0.1)
        cv.gable_wall_u(-U, U, V, 16, 16, 29, plank_wall(WOOD_L, post_edges=False), bias=0.12)
        for tv in (-V, -4, 4, V):
            cv.line_iso((-U - 1, tv, 15), (0, tv, 30.5), WOOD_L[1], thick=2, bias=0.45)
            cv.line_iso((U + 1, tv, 15), (0, tv, 30.5), WOOD_R[1], thick=2, bias=0.42)
        cv.gable_roof_along_v(-U, U, -V, 2, 15, 31,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=2.2, shaggy=True, bias=0.6)
        for lu in (5, 9):
            cv.line_iso((lu, V + 6, 0), (lu, V + 1, 17), WOOD_L[2], thick=1, bias=0.85)
        for rz in range(3, 16, 3):
            t = rz / 17.0
            cv.line_iso((5, V + 6 - 5 * t, rz), (9, V + 6 - 5 * t, rz), WOOD_L[0], thick=1, bias=0.9)
    cv.add_outline()
    return cv.to_image()


def make_build_tent(phase):
    """Hide tent construction phases: cleared ring + pegs -> open lashed bare pole skeleton -> half-draped hides."""
    cv = IsoCanvas(58, 62, ox=29, oy=44)
    cv.cylinder(0, 0, 13, 0, 0.8, lambda lit, tz, a, u, v, z: EARTH[2], lambda rr, a, u, v, z: EARTH[1], bias=-0.2)
    poles = [(-12, -5), (12, -5), (10, 8), (-10, 8), (0, -12)]
    if phase == 0:
        for pu, pv in poles:
            cv.post(pu, pv, 0, 4.5, r=0.8, bias=0.2)
        cv.line_iso((-6, 4, 2), (5, 2, 2), HIDE_L[0], thick=3, bias=0.3)
    elif phase == 1:
        # Open airy bare teepee pole skeleton (spaced thin poles with visible sky between them!)
        for pu, pv in poles:
            cv.line_iso((pu, pv, 0), (-pu * 0.25, -pv * 0.25, 34), WOOD_L[1] if pv > 0 else WOOD_R[1], thick=1, bias=0.3)
        cv.cylinder(0, 0, 1.8, 26.5, 28.5, lambda lit, tz, a, u, v, z: DAUB_L[0], None, bias=0.45)
    else:
        # Poles with bright stitched hide panels draped across the left/back side (right half clearly open!)
        for pu, pv in poles:
            cv.line_iso((pu, pv, 0), (-pu * 0.25, -pv * 0.25, 34), WOOD_L[1] if pv > 0 else WOOD_R[1], thick=1, bias=0.3)
        for iz in range(27):
            tz = iz / 27.0
            r = 11.5 * (1.0 - tz * 0.80)
            for ia in range(32):
                ang = (ia / 32.0) * math.tau
                # Cover back-left (~110..290 deg), leave front-right wide open so poles show!
                if ang < 1.85 or ang > 5.2:
                    continue
                u, v = math.cos(ang) * r, math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                seam = (iz % 9 == 0)
                c = WOOD_L[3] if seam else (HIDE_L[0] if lit > 0.15 else (HIDE_L[1] if lit > -0.25 else HIDE_R[1]))
                cv.put_iso(u, v, iz, c, bias=0.42)
    cv.add_outline()
    return cv.to_image()


def make_build_granary(phase):
    """Raised granary construction phases: staddle footings -> raised platform -> framed bin + half thatch + ladder."""
    cv = IsoCanvas(80, 82, ox=40, oy=54)
    cv.quad_top(-16, 16, -14, 14, 0, lambda tu, tv, u, v, z: EARTH[1], bias=-0.3)
    posts = ((-13, -11), (13, -11), (-13, 11), (13, 11))
    if phase == 0:
        for pu, pv in posts:
            cv.cylinder(pu, pv, 3.0, 0, 3.0,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
            cv.post(pu, pv, 2.5, 8.5, r=1.3, bias=0.25)
    elif phase == 1:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 11, r=1.5, bias=0.1)
            cv.cylinder(pu, pv, 3.2, 10, 12.5,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
        cv.box(-15, 15, -13, 13, 12.5, 15,
               lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
               lambda tu, tv, u, v, z: CREASE if (int(u) % 4 == 0) else WOOD_T[0], bias=0.3)
        for pu, pv in posts:
            cv.post(pu, pv, 15, 29, r=1.1, bias=0.4)
    else:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 11, r=1.5, bias=0.1)
            cv.cylinder(pu, pv, 3.2, 10, 12.5,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
        cv.box(-14, 14, -12, 12, 14, 32,
               plank_wall(WOOD_L, door=(0.32, 0.68, 16, 29)),
               plank_wall(WOOD_R), None, bias=0.25)
        for tv in (-12, -4, 4, 12):
            cv.line_iso((-14, tv, 32), (0, tv, 49), WOOD_L[0], thick=2, bias=0.5)
            cv.line_iso((14, tv, 32), (0, tv, 49), WOOD_R[1], thick=2, bias=0.48)
        cv.line_iso((0, -13, 49), (0, 13, 49), WOOD_L[0], thick=2, bias=0.55)
        # Half-laid golden thatch roof over back half of the granary rafters!
        cv.gable_roof_along_v(-14, 14, -12, 1, 31.5, 49.5,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=2.4, shaggy=True, bias=0.65)
        for lu in (-3, 3):
            cv.line_iso((lu, 19, 0), (lu, 12.5, 15.5), WOOD_L[2], thick=2, bias=0.8)
    cv.add_outline()
    return cv.to_image()


def make_build_round(phase):
    """Circular stone/clay structure construction (well, kiln, shrine): circular dig/stones -> stone ring -> upper frame."""
    cv = IsoCanvas(66, 60, ox=33, oy=38)
    cv.cylinder(0, 0, 14, 0, 0.8, lambda lit, tz, a, u, v, z: EARTH[2], lambda rr, a, u, v, z: EARTH[1], bias=-0.2)
    if phase == 0:
        # Staked circular outline + first course of foundation stones
        cv.cylinder(0, 0, 11.5, 0, 3.0,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.2 else STONE_R[1],
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.62 else STONE_T[0], bias=0.1)
        for ia in range(4):
            a = ia * math.pi * 0.5 + 0.4
            cv.post(math.cos(a) * 13, math.sin(a) * 13, 0, 5.5, r=0.8, bias=0.3)
    elif phase == 1:
        # Half-height mortared stone ring
        cv.cylinder(0, 0, 11.5, 0, 9.5,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.2 else STONE_R[2]),
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else STONE_T[0], bias=0.15)
    else:
        # Stone base + two upright timber posts & roof ridge frame waiting for shingles/dome
        cv.cylinder(0, 0, 11.5, 0, 11.0,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.2 else STONE_R[2]),
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else STONE_T[0], bias=0.15)
        cv.post(-8, 0, 10, 26, r=1.3, bias=0.4)
        cv.post(8, 0, 10, 26, r=1.3, bias=0.4)
        cv.line_iso((-9, 0, 26), (9, 0, 26), WOOD_L[0], thick=2, bias=0.5)
        cv.line_iso((-8, -7, 21), (-8, 0, 26), WOOD_L[1], thick=1, bias=0.45)
        cv.line_iso((-8, 7, 21), (-8, 0, 26), WOOD_L[1], thick=1, bias=0.45)
        cv.line_iso((8, -7, 21), (8, 0, 26), WOOD_R[1], thick=1, bias=0.45)
        cv.line_iso((8, 7, 21), (8, 0, 26), WOOD_R[1], thick=1, bias=0.45)
    cv.add_outline()
    return cv.to_image()


def make_build_pen(phase):
    """Livestock pen construction phases: corner stakes & cord -> perimeter posts -> rails half-lashed."""
    cv = IsoCanvas(90, 62, ox=45, oy=34)
    U, V = 20, 17
    cv.quad_top(-U, U, -V, V, 0, lambda tu, tv, u, v, z: EARTH[1], bias=-0.3)
    posts = [(-U, -V), (0, -V), (U, -V), (U, 0), (U, V), (-U, 0), (-U, V), (-6, V), (7, V)]
    if phase == 0:
        for pu, pv in ((-U, -V), (U, -V), (U, V), (-U, V)):
            cv.post(pu, pv, 0, 6.0, r=1.0, bias=0.2)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 3.0), (u1, v1, 3.0), DAUB_L[1], thick=1, bias=0.25)
    elif phase == 1:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12.0, r=1.2, bias=0.3)
        cv.line_iso((-U, -V, 6), (U, -V, 6), WOOD_R[1], thick=2, bias=0.25)
        cv.line_iso((-U, -V, 6), (-U, V, 6), WOOD_L[1], thick=2, bias=0.25)
    else:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12.0, r=1.2, bias=0.3)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (-6, V)), ((7, V), (U, V))):
            cv.line_iso((u0, v0, 5.5), (u1, v1, 5.5), WOOD_L[1], thick=2, bias=0.25)
            if v0 != V:
                cv.line_iso((u0, v0, 9.5), (u1, v1, 9.5), WOOD_L[2], thick=2, bias=0.25)
        cv.box(5, 15, -3, 2, 0, 4.5, lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2], lambda tu, tv, u, v, z: WOOD_T[1], bias=0.35)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# Review Sheet Builder
# ==============================================================================
def make_review_sheet(saved_keys):
    Z = 2
    existing = ["tent", "hut", "hut_daub", "hut_bark", "cottage", "well"]
    wood_blds = ["granary", "storehouse", "kiln", "workshop", "pen", "healerhouse", "tallyhouse", "dairy", "hall", "shrine"]
    new_objs = ["midden", "smoke_rack", "pier", "watch_fire", "log_yard"]
    phases = [
        ("house phases", ["build_house_0", "build_house_1", "build_house_2", "cottage"]),
        ("hut phases", ["build_hut_0", "build_hut_1", "build_hut_2", "hut"]),
        ("tent phases", ["build_tent_0", "build_tent_1", "build_tent_2", "tent"]),
        ("granary phases", ["build_granary_0", "build_granary_1", "build_granary_2", "granary"]),
        ("round phases", ["build_round_0", "build_round_1", "build_round_2", "kiln"]),
        ("pen phases", ["build_pen_0", "build_pen_1", "build_pen_2", "pen"]),
    ]

    W, H = 1600, 1780
    sheet = Image.new("RGBA", (W, H), (104, 134, 82, 255))
    dr = ImageDraw.Draw(sheet)

    def draw_row(title, keys, y):
        dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
        dr.text((12, y + 5), title, fill=(255, 247, 220, 255))
        y += 28
        imgs = [(k, Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA")) for k in keys]
        max_h = max(im.height for _, im in imgs) * Z
        x = 16
        for k, im in imgs:
            big = im.resize((im.width * Z, im.height * Z), Image.NEAREST)
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            dr.text((x, y + max_h + 3), k, fill=(255, 250, 235, 255))
            x += max(big.width + 20, 120)
        return y + max_h + 26

    y = 10
    y = draw_row("Dwellings & Variants (existing tent/hut/cottage/well + new hut_daub, hut_bark)", existing, y)
    y = draw_row("Wood Age Buildings — Part 1 (granary, storehouse, kiln, workshop, pen)", wood_blds[:5], y)
    y = draw_row("Wood Age Buildings — Part 2 (healerhouse, tallyhouse, dairy, hall, shrine)", wood_blds[5:], y)
    y = draw_row("New Causal Wood Age Village Structures (midden, smoke_rack, pier, watch_fire, log_yard)", new_objs, y)

    dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
    dr.text((12, y + 5), "Multi-Stage Isometric Construction Phases (Phase 0 -> Phase 1 -> Phase 2 -> Completed)", fill=(255, 247, 220, 255))
    y += 28
    # Draw 2 columns of 3 phase progressions
    for idx, (label, keys) in enumerate(phases):
        col = idx % 2
        row = idx // 2
        bx = 16 + col * 790
        by = y + row * 185
        dr.text((bx, by), label, fill=(255, 247, 220, 255))
        imgs = [Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA") for k in keys]
        x = bx
        base = by + 168
        for im in imgs:
            sc = 1.6 if im.height > 85 else 1.8
            big = im.resize((int(im.width * sc), int(im.height * sc)), Image.NEAREST)
            sheet.alpha_composite(big, (x, base - big.height))
            x += big.width + 18

    sheet = sheet.crop((0, 0, W, min(H, y + 3 * 185 + 20)))
    dst = os.path.join(OUT, "buildings_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    manifest_path = os.path.join(SPRITES, "manifest.json")
    manifest = json.load(open(manifest_path))

    generators = {
        # 10 upgraded Wood Age buildings
        "granary": make_granary,
        "storehouse": make_storehouse,
        "kiln": make_kiln,
        "workshop": make_workshop,
        "pen": make_pen,
        "healerhouse": make_healerhouse,
        "tallyhouse": make_tallyhouse,
        "dairy": make_dairy,
        "hall": make_hall,
        "shrine": make_shrine,
        # 2 new hut variants
        "hut_daub": lambda: make_hut_variant("daub"),
        "hut_bark": lambda: make_hut_variant("bark"),
        # 5 new causal Wood Age structures
        "midden": make_midden,
        "smoke_rack": make_smoke_rack,
        "pier": make_pier,
        "watch_fire": make_watch_fire,
        "log_yard": make_log_yard,
    }
    # 6 construction phase archetypes x 3 phases
    for ph in (0, 1, 2):
        generators[f"build_house_{ph}"] = lambda p=ph: make_build_house(p)
        generators[f"build_hut_{ph}"] = lambda p=ph: make_build_hut(p)
        generators[f"build_tent_{ph}"] = lambda p=ph: make_build_tent(p)
        generators[f"build_granary_{ph}"] = lambda p=ph: make_build_granary(p)
        generators[f"build_round_{ph}"] = lambda p=ph: make_build_round(p)
        generators[f"build_pen_{ph}"] = lambda p=ph: make_build_pen(p)

    for key, fn in generators.items():
        im = fn()
        fn_out = key + ".png"
        im.save(os.path.join(SPRITES, fn_out))
        manifest[key] = {"file": fn_out, "frames": 1, "w": im.width, "h": im.height}
        print(f"  {key:16s} -> {im.width}x{im.height}")

    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=1)
    print("Updated manifest.json with", len(manifest), "entries.")
    make_review_sheet(list(generators.keys()))


if __name__ == "__main__":
    main()
