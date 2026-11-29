#!/usr/bin/env python3
"""Generate Phase 2 Wood Age building sprites, construction phases, and village structures for Eden.

Cohesive 1:1 native-pixel 2:1 isometric pixel art unified directly to Eden's existing buildings
(cottage.png, hut.png, lakehouse.png, tent.png, well.png):
  - Exact shared palette: warm chestnut/mahogany timber, plum-brown shadows (#39201e / #59394c),
    plump honey-apricot thatch (#e9c37a / #cf9b5b / #aa764a), muted parchment daub (#d9cbb0),
    well.png fieldstone (#b6b2a6 / #7e7a72), warm muted clay (#be7b56 / #8e4f36)
  - Smooth pixel-art color planes & deliberate ink lines (zero random per-pixel noise)
  - 1:1 native pixel resolution (zero fractional scaling / zero mixels)
  - Bold interior structural ink (#39201e) under eaves, on corner posts, door frames, and shingle rows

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


def hhash(a, b, c=0):
    n = ((int(a) * 374761393) ^ (int(b) * 668265263) ^ (int(c) * 1442695041)) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65536.0


# ==============================================================================
# UNIFIED EDEN MASTER PALETTE (sampled directly from hut.png, cottage.png, lakehouse.png, well.png)
# ==============================================================================
OUTLINE = rgb("#392222")    # fallback mahogany-plum outline
INK = rgb("#422524")        # soft mahogany-plum interior structural ink (matches hut.png & lakehouse.png)
SEAM_L = rgb("#643b30")     # soft warm plank groove on sunlit walls (never harsh black stripes!)
SEAM_R = rgb("#462825")     # plank groove on shaded walls
SHAD = rgb("#52323a")       # deep plum-tinted shadow (cottage.png shadow tone!)

# Timber / Logs (literal hut.png & lakehouse.png warm chestnut-mahogany)
WOOD_L = [rgb("#c09568"), rgb("#a97d55"), rgb("#8f6143"), rgb("#704736")]
WOOD_R = [rgb("#855540"), rgb("#6f4437"), rgb("#5b362f"), rgb("#452724")]
WOOD_T = [rgb("#cca476"), rgb("#b5895f"), rgb("#976b4b")]
POST_L = rgb("#8c5d41")
POST_R = rgb("#5e382f")
POST_T = rgb("#b2865c")
RAW_LOG = [rgb("#be9265"), rgb("#9f704c"), rgb("#7a4e3a"), rgb("#dfbe90")]

# Warm wooden plank door (matches hut.png & lakehouse.png — warm wood, never black voids!)
DOOR_WOOD_L = [rgb("#a67850"), rgb("#8c5e40"), rgb("#6e4532")]
DOOR_WOOD_R = [rgb("#784c3a"), rgb("#613a2f"), rgb("#4a2b25")]
DOOR_DARK = rgb("#2e1b1c")
WIN_PANE = rgb("#462c38")   # cottage.png deep plum window glass

# Wattle-and-daub plaster (muted warm oatmeal-parchment — always calmer than golden thatch!)
DAUB_L = [rgb("#cbbba0"), rgb("#baa88c"), rgb("#a49178")]
DAUB_R = [rgb("#9f8e79"), rgb("#8b7b69"), rgb("#756658")]

# Plump golden-apricot thatch (literal hexes from hut.png!)
THATCH_L = [rgb("#f0cc84"), rgb("#e4b96e"), rgb("#cf9b5b"), rgb("#b07846")]
THATCH_R = [rgb("#e2b76d"), rgb("#cf9b5b"), rgb("#b27b48"), rgb("#8d593a")]

# Wood Age old weathered thatch & reed thatch (matching sprites.js ROOF.oldthatch / ROOF.reed!)
OLDTHATCH_L = [rgb("#c9a66b"), rgb("#b38e58"), rgb("#977246"), rgb("#765636")]
OLDTHATCH_R = [rgb("#b18c56"), rgb("#977246"), rgb("#7c5b39"), rgb("#5d422c")]
REED_L = [rgb("#c7ba8b"), rgb("#b1a476"), rgb("#94875f"), rgb("#73684a")]
REED_R = [rgb("#afa275"), rgb("#958860"), rgb("#7a6f4e"), rgb("#5b523b")]

# Signature Eden teal-slate shingles (literal cottage.png & lakehouse.png roof palette!)
# Note: src/sprites.js automatically recolours these to slate/tile/thatch in ?look=new mode!
TEAL_L = [rgb("#6daea7"), rgb("#589697"), rgb("#467c85"), rgb("#365d6c")]
TEAL_R = [rgb("#568f92"), rgb("#457781"), rgb("#365e6d"), rgb("#294755")]
TEAL_LINE = rgb("#32495a")

# Warm cedar wood shingles (literal well.png roof palette!)
SHINGLE_L = [rgb("#b2845a"), rgb("#9a6c4a"), rgb("#80533b"), rgb("#633c2e")]
SHINGLE_R = [rgb("#865840"), rgb("#6f4636"), rgb("#59362c"), rgb("#442823")]

# Weathered bark-shingle (warm dark chestnut matching lakehouse beams & well roof)
BARK_L = [rgb("#87604c"), rgb("#724e3f"), rgb("#5d3e34"), rgb("#472e28")]
BARK_R = [rgb("#66463a"), rgb("#533830"), rgb("#422b26"), rgb("#33211f")]

# Fieldstone (literal cobbled hexes from well.png & lakehouse.png chimney!)
STONE_L = [rgb("#c5c0b4"), rgb("#a6a298"), rgb("#848078"), rgb("#615d5a")]
STONE_R = [rgb("#969289"), rgb("#7a7671"), rgb("#5f5b5a"), rgb("#464246")]
STONE_T = [rgb("#d0cbc0"), rgb("#b5b1a6"), rgb("#959189")]

# Fired terracotta brick/cob (muted warm clay harmonized with cottage.png chimney & hut.png)
CLAY_L = [rgb("#c07d57"), rgb("#a86746"), rgb("#8d5037"), rgb("#6d3b2c")]
CLAY_R = [rgb("#96573c"), rgb("#7d4532"), rgb("#633529"), rgb("#4a2621")]

# Earth, foliage, water, hides, warm firelight
EARTH = [rgb("#987856"), rgb("#836547"), rgb("#6d523a"), rgb("#563f2e")]
GRASS_H = [rgb("#6e9444"), rgb("#557836"), rgb("#3f5c2b")]
GLOW = [rgb("#f8e89e"), rgb("#f0be54"), rgb("#d97b32"), rgb("#a83e26")]
WATER_D = [rgb("#568299"), rgb("#426c82"), rgb("#325468")]
HIDE_L = [rgb("#c4a376"), rgb("#aa8059"), rgb("#8e6546")]
HIDE_R = [rgb("#966e4c"), rgb("#7d593e"), rgb("#634432")]


def selout_for(col):
    """Material-aware selective outline (selout) matching hut.png, lakehouse.png, well.png & cottage.png."""
    r, g, b, _ = col
    # Golden thatch -> rich warm amber-brown outline (just like hut.png!)
    if r > 170 and g > 115 and b < 145 and (r - b) > 55:
        return (104, 62, 42, 255)
    # Teal-slate shingle -> deep slate-teal outline (just like lakehouse.png!)
    if b > r + 4 and g >= r:
        return (40, 62, 74, 255)
    # Fieldstone grey -> deep warm slate-plum outline (just like well.png!)
    if abs(r - b) < 22 and abs(r - g) < 18 and r > 80:
        return (62, 58, 64, 255)
    # Green herbs/moss -> deep forest outline
    if g > r + 10 and g > b + 8:
        return (36, 56, 36, 255)
    # Timber / clay / earth -> warm dark mahogany-plum (hut.png / cottage.png)
    return (max(36, int(r * 0.42)), max(24, int(g * 0.36)), max(26, int(b * 0.44)), 255)


# ==============================================================================
# True 2:1 Isometric Z-Buffered Pixel-Art Engine
# ==============================================================================
class IsoCanvas:
    """2:1 isometric pixel-art canvas with crisp selective outlines and smooth hand-painted shading."""

    def __init__(self, w, h, ox=None, oy=None, pad=16):
        ox0 = w * 0.5 if ox is None else ox
        oy0 = h * 0.65 if oy is None else oy
        self.w = w + 2 * pad
        self.h = h + 2 * pad
        self.ox = ox0 + pad
        self.oy = oy0 + pad
        self.col = [[None] * self.w for _ in range(self.h)]
        self.dep = [[-1e9] * self.w for _ in range(self.h)]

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

    def box(self, u0, u1, v0, v1, z0, z1, sh_u, sh_v, sh_top=None, bias=0.0, corner_ink=True):
        if sh_u is not None:
            self.quad_u(u0, u1, v1, z0, z1, sh_u, bias)
        if sh_v is not None:
            self.quad_v(u1, v0, v1, z0, z1, sh_v, bias)
        if sh_top is not None:
            self.quad_top(u0, u1, v0, v1, z1, sh_top, bias + 0.05)
        # Soft dark corner seam (matches hut.png & lakehouse.png)
        if corner_ink and sh_u is not None and sh_v is not None:
            self.line_iso((u1, v1, z0), (u1, v1, z1), INK, thick=1, bias=bias + 0.15)

    def gable_wall_u(self, u0, u1, v, z0, z_eave, z_peak, shader, bias=0.0):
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

    def gable_roof_along_v(self, u0, u1, v0, v1, z_eave, z_peak, sh_left, sh_right, ridge_col=None, overhang=2.4, plump=False, trim_col=None, bias=0.45):
        """Pitched roof with ridge along v (matches hut.png!). plump=True renders hut.png's thick pillowy thatch cushion."""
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
                # Softly arched rounded thatch crown (matches hut.png!)
                prof = (slope_t ** 1.32) if plump else slope_t
                scallop = (math.sin(v * 0.85) * 0.85 if plump and slope_t > 0.85 else 0.0)
                z = z_peak - (z_peak - z_eave) * prof - scallop
                c = sh_left(slope_t, tv, u, v, z) if u <= um else sh_right(slope_t, tv, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias + (0.45 if slope_t < 0.08 else 0.0))
                if ridge_col and slope_t < 0.08:
                    self.put_iso(u, v, z + 0.7, ridge_col, bias + 0.65)
                # Thick rounded golden-brown thatch lip along front gable & eave (literal hut.png cushion!)
                if plump and (tv > 0.94 or slope_t > 0.94):
                    self.put_iso(u, v, z - 1.2, THATCH_L[2] if u <= um else THATCH_R[2], bias + 0.25)
                    self.put_iso(u, v, z - 2.3, THATCH_R[3], bias + 0.15)
        if not plump:
            # Crisp bargeboard & eave trim (matches lakehouse.png & cottage.png — material-tinted, never harsh black!)
            tc = trim_col if trim_col is not None else INK
            self.line_iso((ru1, rv0, z_eave - 0.8), (ru1, rv1, z_eave - 0.8), tc, thick=1, bias=bias + 0.6)
            self.line_iso((ru0, rv1, z_eave - 0.8), (um, rv1, z_peak - 0.5), tc, thick=1, bias=bias + 0.6)
            self.line_iso((ru1, rv1, z_eave - 0.8), (um, rv1, z_peak - 0.5), tc, thick=1, bias=bias + 0.6)

    def gable_roof_along_u(self, u0, u1, v0, v1, z_eave, z_peak, sh_front, sh_back, ridge_col=None, overhang=2.4, plump=False, trim_col=None, bias=0.45):
        """Pitched roof with ridge along u (matches cottage.png & lakehouse.png!)."""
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
                prof = (slope_t ** 1.32) if plump else slope_t
                scallop = (math.sin(u * 0.85) * 0.85 if plump and slope_t > 0.85 else 0.0)
                z = z_peak - (z_peak - z_eave) * prof - scallop
                c = sh_front(slope_t, tu, u, v, z) if v >= vm else sh_back(slope_t, tu, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias + (0.45 if slope_t < 0.08 else 0.0))
                if ridge_col and slope_t < 0.08:
                    self.put_iso(u, v, z + 0.7, ridge_col, bias + 0.65)
                if plump and (tu > 0.94 or slope_t > 0.94):
                    self.put_iso(u, v, z - 1.2, THATCH_L[2], bias + 0.25)
                    self.put_iso(u, v, z - 2.3, THATCH_R[3], bias + 0.15)
        if not plump:
            tc = trim_col if trim_col is not None else INK
            self.line_iso((ru0, rv1, z_eave - 0.8), (ru1, rv1, z_eave - 0.8), tc, thick=1, bias=bias + 0.6)
            self.line_iso((ru1, rv0, z_eave - 0.8), (ru1, vm, z_peak - 0.5), tc, thick=1, bias=bias + 0.6)
            self.line_iso((ru1, rv1, z_eave - 0.8), (ru1, vm, z_peak - 0.5), tc, thick=1, bias=bias + 0.6)

    def shed_roof(self, u0, u1, v0, v1, z_hi, z_lo, shader, overhang=2.2, plump=False, trim_col=None, bias=0.45):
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
                scallop = (math.sin(u * 0.9) * 0.7 if plump and tv > 0.88 else 0.0)
                z = z_hi + (z_lo - z_hi) * tv - scallop
                c = shader(tv, tu, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)
                if plump and (tv > 0.92 or tu > 0.94):
                    self.put_iso(u, v, z - 1.2, THATCH_R[2], bias + 0.2)
        if not plump:
            tc = trim_col if trim_col is not None else INK
            self.line_iso((ru0, rv1, z_lo - 0.8), (ru1, rv1, z_lo - 0.8), tc, thick=1, bias=bias + 0.55)
            self.line_iso((ru1, rv0, z_hi - 0.8), (ru1, rv1, z_lo - 0.8), tc, thick=1, bias=bias + 0.55)

    def post(self, u, v, z0, z1, r=1.3, bias=0.25):
        self.box(u - r, u + r, v - r, v + r, z0, z1,
                 lambda tu, tz, uu, vv, zz: POST_L if tu < 0.7 else POST_R,
                 lambda tv, tz, uu, vv, zz: POST_R if tv > 0.25 else SEAM_R,
                 lambda tu, tv, uu, vv, zz: POST_T, bias=bias, corner_ink=False)

    def chimney(self, uc, vc, z0, z1, r=3.0, bias=0.72):
        """Cobbled fieldstone chimney matching cottage.png & lakehouse.png!"""
        self.box(uc - r, uc + r, vc - r, vc + r, z0, z1,
                 stone_shader(STONE_L), stone_shader(STONE_R),
                 lambda tu, tv, u, v, z: DOOR_DARK if (0.25 < tu < 0.75 and 0.25 < tv < 0.75) else STONE_T[0],
                 bias=bias, corner_ink=True)
        # Crown rim
        self.box(uc - r - 0.7, uc + r + 0.7, vc - r - 0.7, vc + r + 0.7, z1 - 2.0, z1,
                 lambda tu, tz, u, v, z: STONE_L[0] if tz > 0.4 else STONE_L[2],
                 lambda tv, tz, u, v, z: STONE_R[0] if tz > 0.4 else STONE_R[2],
                 lambda tu, tv, u, v, z: DOOR_DARK if (0.28 < tu < 0.72 and 0.28 < tv < 0.72) else STONE_T[0],
                 bias=bias + 0.08, corner_ink=False)

    def cylinder(self, uc, vc, rad, z0, z1, shader, top_shader=None, bias=0.0):
        steps_z = max(3, int((z1 - z0) * 2.2))
        steps_a = max(24, int(rad * 12))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + (z1 - z0) * tz
            for ia in range(steps_a):
                ang = (ia / steps_a) * math.tau
                u = uc + math.cos(ang) * rad
                v = vc + math.sin(ang) * rad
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
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.42
                c = shader(lit, tz, ang, u, v, z)
                if c is not None:
                    self.put_iso(u, v, z, c, bias)

    def pot(self, uc, vc, z0, rad=2.8, h=5.8, bias=0.35):
        steps_z = max(4, int(h * 2.5))
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = z0 + h * tz
            r = rad * (0.65 + 0.4 * math.sin(tz * math.pi) - (0.25 if tz > 0.8 else 0.0))
            for ia in range(18):
                ang = (ia / 18.0) * math.tau
                u = uc + math.cos(ang) * r
                v = vc + math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                c = CLAY_L[0] if lit > 0.35 else (CLAY_L[1] if lit > -0.1 else (CLAY_R[0] if lit > -0.5 else CLAY_R[2]))
                if tz > 0.85:
                    c = INK
                self.put_iso(u, v, z, c, bias)

    def add_outline(self, out_col=None):
        """Material-aware selective outline (selout) matching hut.png, lakehouse.png, well.png & cottage.png."""
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.col[y][x] is not None:
                    continue
                nbr = None
                for nx, ny in ((x, y + 1), (x + 1, y), (x - 1, y), (x, y - 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.col[ny][nx] is not None:
                        nbr = self.col[ny][nx]
                        break
                if nbr is not None:
                    add.append((x, y, out_col if out_col is not None else selout_for(nbr)))
        for x, y, c in add:
            self.col[y][x] = c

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
# CLEAN HAND-PAINTED PIXEL-ART SHADERS (matching hut.png, cottage.png, lakehouse.png, well.png!)
# ==============================================================================
def _draw_wood_door(t, z, u, v, d0, d1, dz0, dz1, w_pal, shaded=False):
    """Warm vertical-plank wooden door with dark recessed jamb & handle dot (exact hut.png / lakehouse.png style!)."""
    d_pal = DOOR_WOOD_R if shaded else DOOR_WOOD_L
    if t < d0 + 0.04 or t > d1 - 0.04 or z > dz1 - 1.3:
        return INK
    if t < d0 + 0.085 or t > d1 - 0.085 or z > dz1 - 2.6:
        return w_pal[2]
    # Small door handle/latch dot
    if abs(t - (d0 + (d1 - d0) * 0.72)) < 0.035 and abs(z - (dz0 + (dz1 - dz0) * 0.48)) < 0.9:
        return INK
    # Warm vertical wooden planks
    slat = int((u + v) * 0.75) % 4
    if slat == 0:
        return SEAM_R if shaded else SEAM_L
    return d_pal[0] if slat == 1 else d_pal[1]


def _draw_mullion_window(t, z, w0, w1, wz0, wz1, w_pal):
    """Warm timber-framed mullioned window with cottage.png plum panes and wood sill."""
    if z < wz0 + 1.3:
        return w_pal[0] if t < (w0 + w1) * 0.5 else w_pal[1]   # sunlit wooden sill
    if t < w0 + 0.035 or t > w1 - 0.035 or z > wz1 - 1.2:
        return INK
    if abs(t - (w0 + w1) * 0.5) < 0.025 or abs(z - (wz0 + wz1) * 0.5) < 0.7:
        return w_pal[2]
    return WIN_PANE if z > (wz0 + wz1) * 0.45 else DOOR_DARK


def plank_wall(pal, z_stone=0.0, st_pal=STONE_L, post_edges=True, door=None, window=None, vertical=False, shaded=False):
    """Warm chestnut horizontal log/plank walls (or vertical gable boards) matching hut.png & lakehouse.png."""
    seam = SEAM_R if shaded else SEAM_L

    def sh(t, tz, u, v, z):
        # Heavy corner timber posts with soft warm ink edge
        if post_edges and (t < 0.10 or t > 0.90):
            if t < 0.025 or t > 0.975 or abs(t - 0.10) < 0.022 or abs(t - 0.90) < 0.022:
                return seam
            return pal[2] if t < 0.5 else pal[3]
        # Soft drop-shadow directly beneath the roof eaves (hut.png eaves shadow!)
        if tz > 0.86:
            return INK if tz > 0.94 else pal[3]
        if door:
            d0, d1, dz0, dz1 = door
            if d0 <= t <= d1 and dz0 <= z <= dz1:
                return _draw_wood_door(t, z, u, v, d0, d1, dz0, dz1, pal, shaded=shaded)
        if window:
            for (w0, w1, wz0, wz1) in window:
                if w0 <= t <= w1 and wz0 <= z <= wz1:
                    return _draw_mullion_window(t, z, w0, w1, wz0, wz1, pal)
        # Cobbled well.png-style fieldstone foundation footing
        if z < z_stone:
            row = int(z // 3)
            col = int((u + v + (row & 1) * 3) // 5)
            if int(z) % 3 == 0 or int(u + v + (row & 1) * 3) % 5 == 0:
                return st_pal[3]
            return st_pal[(col * 3 + row * 2) % 3]
        if vertical:
            # Vertical timber gable boarding (literal hut.png & lakehouse.png gable walls!)
            board = int(u + v) % 4
            if board == 0:
                return seam
            return pal[0] if (board == 1 and tz < 0.72) else (pal[1] if board == 2 else pal[2])
        # Smooth horizontal timber courses with soft warm seams (never harsh black stripes!)
        course = int(z) % 4
        band = int(z) // 4
        if course == 0:
            return seam
        if course == 3:
            return pal[0] if (band % 2 == 0) else pal[1]
        return pal[1] if course == 2 else pal[2]
    return sh


def daub_wall(d_pal, w_pal, z_stone=3.0, st_pal=STONE_L, door=None, window=None, shaded=False):
    """Muted warm oatmeal wattle-and-daub plaster with chestnut timber framing (calmer than golden thatch!)."""
    seam = SEAM_R if shaded else SEAM_L

    def sh(t, tz, u, v, z):
        if t < 0.10 or t > 0.90 or tz > 0.88 or (z_stone > 0 and abs(z - z_stone) < 1.3):
            if t < 0.025 or t > 0.975 or tz > 0.95:
                return seam
            return w_pal[2] if t < 0.5 else w_pal[3]
        if door:
            d0, d1, dz0, dz1 = door
            if d0 <= t <= d1 and dz0 <= z <= dz1:
                return _draw_wood_door(t, z, u, v, d0, d1, dz0, dz1, w_pal, shaded=shaded)
        if window:
            for (w0, w1, wz0, wz1) in window:
                if w0 <= t <= w1 and wz0 <= z <= wz1:
                    return _draw_mullion_window(t, z, w0, w1, wz0, wz1, w_pal)
        if z < z_stone:
            row = int(z // 3)
            col = int((u + v + (row & 1) * 3) // 5)
            if int(z) % 3 == 0 or int(u + v + (row & 1) * 3) % 5 == 0:
                return st_pal[3]
            return st_pal[(col * 3 + row) % 3]
        # Exposed chestnut half-timber stud
        if abs(t - 0.5) < 0.045 and not door:
            return w_pal[3] if abs(t - 0.5) > 0.025 else w_pal[2]
        if tz > 0.74:
            return d_pal[2]
        return d_pal[0] if (tz < 0.42 and t < 0.58) else d_pal[1]
    return sh


def thatch_roof(pal):
    """Literal hut.png plump tiered golden-apricot thatch: sunlit rounded crest + 3 horizontal straw tiers!"""
    def sh(slope_t, along_t, u, v, z):
        # Soft sunlit rounded crest along top
        if slope_t < 0.18:
            return pal[0]
        # 3 gentle horizontal stepped straw-bundle tiers down the roof slope (literal hut.png!)
        tier_pos = (slope_t - 0.14) * 3.4
        tier = int(tier_pos)
        tf = tier_pos - tier
        tuft = int((u + v) * 0.45 + tier * 1.7)
        # Organic scalloped shadow just under each straw tier edge
        if tf > 0.78 and (tuft % 3 != 0):
            return pal[3] if slope_t > 0.75 else pal[2]
        # Sunlit highlight on top edge of each straw bundle
        if tf < 0.22 and slope_t < 0.72:
            return pal[0] if (tuft % 2 == 0) else pal[1]
        # Warm broad golden thatch body with subtle straw clustering
        if slope_t > 0.84:
            return pal[3] if (tuft % 3 == 0) else pal[2]
        return pal[1] if ((tuft + tier) % 3 != 0) else pal[2]
    return sh


def shingle_roof(pal, line_col=None):
    """Crisp staggered shingle courses matching cottage.png, lakehouse.png & well.png (soft lighting gradient + tile breaks!)."""
    lc = line_col if line_col is not None else pal[3]

    def sh(slope_t, along_t, u, v, z):
        row = int(slope_t * 7.5)
        frac = (slope_t * 7.5) - row
        col_i = int(along_t * 8.5 + (row & 1) * 0.5)
        col_f = (along_t * 8.5 + (row & 1) * 0.5) - col_i
        # Horizontal shingle overlap shadow course
        if frac > 0.76:
            return lc
        # Subtle staggered vertical tile seam
        if col_f < 0.12 and frac > 0.25:
            return pal[3]
        # Gentle upper-left-to-lower-right sunlit variation per individual shingle (hand-painted look!)
        tile_var = (col_i * 7 + row * 11) % 5
        if slope_t < 0.28:
            return pal[0] if tile_var < 3 else pal[1]
        if slope_t > 0.74:
            return pal[2] if tile_var < 3 else pal[1]
        return pal[0] if tile_var == 0 else (pal[1] if tile_var < 4 else pal[2])
    return sh


def stone_shader(pal):
    """Cobbled fieldstone masonry matching well.png & lakehouse.png chimney."""
    def sh(t, tz, u, v, z):
        row = int(z // 3.0)
        col = int((u + v + (row & 1) * 2.5) // 5.0)
        if int(z) % 3 == 0 or int(u + v + (row & 1) * 2.5) % 5 == 0:
            return pal[3]
        idx = (col * 3 + row * 5) % 4
        return pal[0] if idx == 0 else (pal[1] if idx < 3 else pal[2])
    return sh


# ==============================================================================
# PART 1: 10 UPGRADED WOOD AGE BUILDINGS (1:1 native pixel resolution, SCALE = 1.0!)
# ==============================================================================
def make_granary():
    """Raised timber granary on staddle-stone posts, plump hut.png golden thatch roof, wooden ladder & grain sacks."""
    cv = IsoCanvas(84, 88, ox=42, oy=56)
    for pu, pv in ((-14, -12), (14, -12), (-14, 12), (14, 12)):
        cv.post(pu, pv, 0, 12, r=1.7, bias=0.1)
        cv.cylinder(pu, pv, 3.6, 11, 13.5,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.2 else (STONE_L[2] if lit > -0.3 else STONE_R[2]),
                    lambda rr, a, u, v, z: STONE_T[0] if rr < 0.7 else STONE_T[1], bias=0.2)
    cv.box(-16, 16, -14, 14, 13.5, 16,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WOOD_T[1], bias=0.15)
    cv.box(-15, 15, -13, 13, 16, 36,
           plank_wall(WOOD_L, door=(0.30, 0.70, 17, 32)),
           plank_wall(WOOD_R, window=[(0.34, 0.66, 26, 32)], shaded=True),
           None, bias=0.2)
    cv.gable_wall_u(-15, 15, 13, 36, 36, 54, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.2)
    cv.gable_roof_along_v(-15, 15, -13, 13, 34, 56,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=3.4, plump=True, bias=0.5)
    for lu in (-3.5, 3.5):
        cv.line_iso((lu, 21, 0), (lu, 13.5, 17), WOOD_L[2], thick=2, bias=0.9)
    for rz in range(3, 16, 3):
        t = rz / 17.0
        cv.line_iso((-3.2, 21 - 7.5 * t, rz), (3.2, 21 - 7.5 * t, rz), WOOD_L[0], thick=1, bias=1.0)
    for su, sv in ((-5.5, 6.5), (5.5, 7.5)):
        cv.dome(su, sv, 3.4, 0, 5.5, lambda lit, tz, a, u, v, z: HIDE_L[0] if lit > 0.2 else HIDE_L[2], bias=0.12)
    cv.add_outline()
    return cv.to_image()


def make_storehouse():
    """Broad timber storehouse on fieldstone footing, well.png warm cedar shingle roof, porch & terracotta amphorae."""
    cv = IsoCanvas(98, 86, ox=49, oy=55)
    cv.box(-20, 20, -14, 14, 0, 24,
           plank_wall(WOOD_L, z_stone=5.0, door=(0.24, 0.56, 1, 19)),
           plank_wall(WOOD_R, z_stone=5.0, st_pal=STONE_R, window=[(0.32, 0.68, 13, 19)], shaded=True),
           None, bias=0.1)
    cv.gable_wall_v(20, -14, 14, 24, 24, 40, plank_wall(WOOD_R, post_edges=False, vertical=True, shaded=True), bias=0.12)
    cv.gable_roof_along_u(-20, 20, -14, 14, 23, 42,
                          shingle_roof(SHINGLE_L, SEAM_R), shingle_roof(SHINGLE_R, INK),
                          ridge_col=WOOD_T[0], overhang=3.0, trim_col=SEAM_R, bias=0.5)
    cv.post(-11, 19.5, 0, 19, r=1.3, bias=0.8)
    cv.post(2, 19.5, 0, 19, r=1.3, bias=0.8)
    cv.line_iso((-11, 19.5, 19), (2, 19.5, 19), WOOD_L[2], thick=2, bias=0.85)
    cv.pot(9, 19, 0, rad=3.1, h=6.6, bias=0.9)
    cv.pot(15, 18, 0, rad=2.5, h=5.4, bias=0.95)
    cv.pot(12, 22, 0, rad=2.1, h=4.5, bias=1.0)
    cv.add_outline()
    return cv.to_image()


def make_kiln():
    """Brick-coursed terracotta beehive kiln on well.png cobbled stone plinth, glowing hearth mouth & cooling amphorae."""
    cv = IsoCanvas(72, 68, ox=36, oy=44)
    # Cobbled fieldstone plinth matching well.png!
    def plinth_sh(lit, tz, a, u, v, z):
        row = int(z // 2.5)
        col = int(a * 6.5 + (row & 1) * 0.5)
        if int(z) % 3 == 0 or (a * 6.5 + (row & 1) * 0.5) % 1.0 < 0.14:
            return STONE_R[3]
        if lit > 0.25:
            return STONE_L[col % 2]
        if lit > -0.2:
            return STONE_L[1 + (col % 2)]
        return STONE_R[1 + (col % 2)]
    cv.cylinder(0, 0, 16.5, 0, 5.2, plinth_sh,
                lambda rr, a, u, v, z: STONE_T[1] if rr > 0.72 else EARTH[1], bias=0.0)
    # Hand-laid brick-coursed clay dome (matches cottage.png brick/chimney craft!)
    def dome_sh(lit, tz, a, u, v, z):
        row = int(tz * 8.0)
        rf = (tz * 8.0) - row
        col = int(a * 6.0 + (row & 1) * 0.5)
        cf = (a * 6.0 + (row & 1) * 0.5) - col
        if tz > 0.86:
            return CLAY_R[3]
        if rf > 0.80 or (cf < 0.12 and tz < 0.78):
            return CLAY_R[2] if lit > 0.0 else CLAY_R[3]
        if lit > 0.32:
            return CLAY_L[0] if (col + row) % 2 == 0 else CLAY_L[1]
        if lit > -0.05:
            return CLAY_L[1] if (col + row) % 3 != 0 else CLAY_L[2]
        if lit > -0.45:
            return CLAY_R[0] if (col + row) % 2 == 0 else CLAY_R[1]
        return CLAY_R[2]
    cv.dome(0, 0, 14.0, 4.8, 22.5, dome_sh, bias=0.15)
    # Cobbled stone-rimmed flue chimney cap
    cv.cylinder(0, 0, 4.5, 24.5, 30.2,
                lambda lit, tz, a, u, v, z: STONE_L[1] if lit > 0.1 else STONE_R[2],
                lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else STONE_T[1], bias=0.4)
    cv.box(-6.0, 6.0, 8, 17.0, 2, 13.0,
           lambda tu, tz, u, v, z: (
               GLOW[0] if (0.34 < tu < 0.66 and tz < 0.38) else
               GLOW[2] if (0.24 < tu < 0.76 and tz < 0.58) else
               DOOR_DARK if (0.20 < tu < 0.80 and tz < 0.74) else
               CLAY_R[3] if (0.20 < tu < 0.80 and 0.74 <= tz < 0.86) else
               CLAY_L[1] if tu < 0.5 else CLAY_L[2]
           ),
           lambda tv, tz, u, v, z: CLAY_R[1] if tz < 0.8 else CLAY_R[0],
           lambda tu, tv, u, v, z: CLAY_L[0], bias=0.55)
    for k in range(3):
        cv.line_iso((-16, 8 + k * 2.2, 2), (-10, 12 + k * 2.2, 2), RAW_LOG[k % 2], thick=2, bias=0.6)
    cv.pot(13.5, 12.5, 0, rad=2.9, h=6.2, bias=0.7)
    cv.pot(18, 9.5, 0, rad=2.3, h=5.0, bias=0.75)
    cv.pot(14.5, 17, 0, rad=2.1, h=4.4, bias=0.8)
    cv.add_outline()
    return cv.to_image()


def make_workshop():
    """Open-sided timber wheelwright shed with sunlit interior workbench, well.png cedar shingle roof & spoked cartwheel."""
    cv = IsoCanvas(96, 84, ox=48, oy=54)
    cv.quad_top(-19, 19, -14, 15, 0,
                lambda tu, tv, u, v, z: EARTH[1] if (int(u + v) % 4 != 0) else EARTH[2], bias=-0.2)
    # Warm shaded interior timber back wall & side wall
    cv.quad_u(-18, 18, -13, 0, 26, plank_wall(WOOD_R, shaded=True), bias=0.0)
    cv.quad_v(18, -13, 13, 0, 22, plank_wall(WOOD_R, window=[(0.3, 0.7, 10, 17)], shaded=True), bias=0.1)
    for pu, pv, ph in ((-18, -13, 29), (18, -13, 29), (-18, 13, 22), (0, 13, 22), (18, 13, 22)):
        cv.post(pu, pv, 0, ph, r=1.5, bias=0.35)
    cv.line_iso((-18, 13, 21.5), (18, 13, 21.5), WOOD_L[1], thick=2, bias=0.4)
    cv.line_iso((-18, 13, 16), (-13.5, 13, 21.5), WOOD_L[2], thick=1, bias=0.4)
    cv.line_iso((18, 13, 16), (13.5, 13, 21.5), WOOD_L[2], thick=1, bias=0.4)
    cv.box(-14, 5, -3, 5, 6.5, 9.5,
           lambda tu, tz, u, v, z: WOOD_L[0], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: WOOD_T[0] if tu < 0.6 else WOOD_T[1], bias=0.22)
    for lu, lv in ((-13, -2), (4, -2), (-13, 4), (4, 4)):
        cv.post(lu, lv, 0, 7.0, r=1.0, bias=0.18)
    cv.shed_roof(-18, 18, -13, 13, 30.5, 22.0, shingle_roof(SHINGLE_L, SEAM_R), overhang=2.8, trim_col=SEAM_R, bias=0.65)
    # Crisp spoked wooden wheel leaning against front-right side
    wu, wv, wz = 20.5, 14.5, 7.8
    rad = 7.0
    for ia in range(44):
        ang = (ia / 44.0) * math.tau
        cv.put_iso(wu + math.cos(ang) * 1.4, wv + math.cos(ang) * rad * 0.78, wz + math.sin(ang) * rad, INK, bias=0.94)
        cv.put_iso(wu + math.cos(ang) * 1.2, wv + math.cos(ang) * (rad - 1.2) * 0.78, wz + math.sin(ang) * (rad - 1.2), WOOD_T[0], bias=0.98)
    for sp in range(4):
        ang = sp * math.pi * 0.25
        cv.line_iso((wu - math.cos(ang) * 1.0, wv - math.cos(ang) * rad * 0.68, wz - math.sin(ang) * rad * 0.85),
                    (wu + math.cos(ang) * 1.0, wv + math.cos(ang) * rad * 0.68, wz + math.sin(ang) * rad * 0.85), WOOD_T[1], thick=1, bias=0.96)
    cv.put_iso(wu, wv, wz, INK, bias=1.02)
    for k in range(3):
        cv.line_iso((-17, 16 + k * 2.2, 1.5), (-6, 16 + k * 2.2, 1.5), RAW_LOG[k % 2], thick=2, bias=0.85)
    cv.add_outline()
    return cv.to_image()


def make_pen():
    """Isometric split-rail livestock pen with plump hut.png thatched hay-shelter & dugout water trough."""
    cv = IsoCanvas(102, 72, ox=51, oy=38)
    U, V = 23, 19
    cv.quad_top(-U + 2, U - 2, -V + 2, V - 2, 0,
                lambda tu, tv, u, v, z: EARTH[1] if (abs(u) + abs(v) < 22) else EARTH[2], bias=-0.3)
    segs = [((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (-7, V)), ((7, V), (U, V))]
    for (u0, v0), (u1, v1) in segs:
        for rz in (5.2, 10.2):
            cv.line_iso((u0, v0, rz), (u1, v1, rz), WOOD_L[1] if v0 == V or u0 == -U else WOOD_R[1], thick=2, bias=0.25)
    posts = [(-U, -V), (0, -V), (U, -V), (U, 0), (U, V), (-U, 0), (-U, V), (-7, V), (7, V)]
    for pu, pv in posts:
        cv.post(pu, pv, 0, 14.5 if (pu in (-7, 7) and pv == V) else 13.0, r=1.3, bias=0.35)
    cv.post(-17, -15, 0, 18, r=1.2, bias=0.2)
    cv.post(-2, -15, 0, 18, r=1.2, bias=0.2)
    cv.post(-17, -4, 0, 14, r=1.2, bias=0.25)
    cv.post(-2, -4, 0, 14, r=1.2, bias=0.25)
    cv.dome(-9.5, -9.5, 6.0, 0, 8.0, lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0.2 else THATCH_L[2], bias=0.22)
    cv.shed_roof(-17, -2, -15, -4, 19.5, 14.5, thatch_roof(THATCH_L), overhang=2.2, plump=True, bias=0.45)
    cv.box(5, 16, -3, 2.5, 0, 5.0,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WATER_D[0] if (0.12 < tu < 0.88 and 0.22 < tv < 0.78) else WOOD_T[1], bias=0.3)
    cv.add_outline()
    return cv.to_image()


def make_healerhouse():
    """Warm oatmeal wattle-and-daub healer's cottage with plump hut.png golden thatch, drying herbs & fenced herb bed."""
    cv = IsoCanvas(96, 86, ox=44, oy=56)
    cv.box(-18, 10, -16, 8, 0, 22,
           daub_wall(DAUB_L, WOOD_L, z_stone=4.0, door=(0.28, 0.62, 1, 16)),
           daub_wall(DAUB_R, WOOD_R, z_stone=4.0, st_pal=STONE_R, window=[(0.30, 0.70, 10, 16)], shaded=True),
           None, bias=0.1)
    cv.gable_wall_u(-18, 10, 8, 22, 22, 38, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
    cv.gable_roof_along_v(-18, 10, -16, 8, 21, 40,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=3.0, plump=True, bias=0.5)
    for hu in (-13.5, 4.5):
        cv.line_iso((hu, 9.5, 20), (hu, 9.5, 13.5), GRASS_H[0], thick=2, bias=0.6)
        cv.put_iso(hu, 9.5, 14.0, rgb("#c284cc"), bias=0.65)
    # Neat fenced herb garden bed out front-right
    cv.quad_top(12, 25, -3, 11, 0.5,
                lambda tu, tv, u, v, z: EARTH[2] if ((int(u) % 3) == 0) else EARTH[1], bias=0.05)
    HERB_COLS = [rgb("#efe6c8"), rgb("#6e8ad0"), rgb("#e4be4c"), rgb("#cc749c")]
    for iu in range(13, 24, 3):
        for iv in range(-2, 10, 3):
            hc = HERB_COLS[(iu + iv) % len(HERB_COLS)]
            cv.put_iso(iu, iv, 1.5, GRASS_H[0], bias=0.2)
            cv.put_iso(iu, iv, 2.6, GRASS_H[1], bias=0.22)
            cv.put_iso(iu, iv, 3.8, hc, bias=0.25)
    for (u0, v0), (u1, v1) in (((11, 12), (26, 12)), ((26, -4), (26, 12)), ((11, -4), (26, -4))):
        cv.line_iso((u0, v0, 3.2), (u1, v1, 3.2), WOOD_L[2], thick=1, bias=0.35)
        cv.line_iso((u0, v0, 1.5), (u1, v1, 1.5), WOOD_L[3], thick=1, bias=0.35)
    for pu, pv in ((11, 12), (18, 12), (26, 12), (26, 4), (26, -4)):
        cv.post(pu, pv, 0, 5.2, r=0.9, bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_tallyhouse():
    """Timber scribe's lodge with cottage.png teal-slate shingle porch roof, notched tally-posts & token pot."""
    cv = IsoCanvas(90, 86, ox=44, oy=55)
    cv.box(-15, 13, -14, 10, 0, 23,
           plank_wall(WOOD_L, z_stone=4.0, door=(0.28, 0.64, 1, 17)),
           plank_wall(WOOD_R, z_stone=4.0, st_pal=STONE_R, window=[(0.30, 0.70, 11, 17)], shaded=True),
           None, bias=0.1)
    cv.gable_wall_v(13, -14, 10, 23, 23, 38, plank_wall(WOOD_R, post_edges=False, vertical=True, shaded=True), bias=0.12)
    cv.gable_roof_along_u(-15, 13, -14, 15, 22, 40,
                          shingle_roof(TEAL_L, TEAL_LINE), shingle_roof(TEAL_R, TEAL_LINE),
                          ridge_col=TEAL_L[1], overhang=2.6, trim_col=TEAL_LINE, bias=0.5)
    cv.post(-14, 15, 0, 21, r=1.2, bias=0.65)
    cv.post(12, 15, 0, 21, r=1.2, bias=0.65)
    cv.box(2, 11, 11, 15, 4.5, 6.8,
           lambda tu, tz, u, v, z: WOOD_L[1], lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: DAUB_L[0] if (0.2 < tu < 0.8 and 0.2 < tv < 0.8) else WOOD_T[1], bias=0.6)
    cv.post(17.5, 13, 0, 31, r=1.7, bias=0.8)
    for nz in range(6, 29, 3):
        cv.line_iso((15.8, 14.7, nz), (18.8, 14.7, nz), DAUB_L[0], thick=1, bias=0.95)
    cv.post(20.5, 8.5, 0, 21, r=1.4, bias=0.75)
    for nz in range(5, 19, 3):
        cv.line_iso((19.2, 9.9, nz), (21.8, 9.9, nz), DAUB_L[0], thick=1, bias=0.9)
    cv.pot(16.5, 17.5, 0, rad=2.3, h=4.8, bias=0.95)
    cv.add_outline()
    return cv.to_image()


def make_dairy():
    """Cool oatmeal-daub dairy cottage on cobbled stone plinth, plump hut.png golden thatch, churn, pail & cheese shelf."""
    cv = IsoCanvas(90, 84, ox=44, oy=54)
    cv.box(-15, 13, -13, 11, 0, 23,
           daub_wall(DAUB_L, WOOD_L, z_stone=6.0, door=(0.24, 0.56, 1, 17)),
           daub_wall(DAUB_R, WOOD_R, z_stone=6.0, st_pal=STONE_R, window=[(0.30, 0.68, 12, 17)], shaded=True),
           None, bias=0.1)
    cv.gable_wall_u(-15, 13, 11, 23, 23, 39, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
    cv.gable_roof_along_v(-15, 13, -13, 11, 22, 41,
                          thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                          ridge_col=THATCH_L[0], overhang=3.0, plump=True, bias=0.5)
    cv.cylinder(17, 10, 3.0, 0, 10.5,
                lambda lit, tz, a, u, v, z: INK if (int(tz * 8) in (2, 6)) else (WOOD_L[0] if lit > 0.2 else WOOD_R[1]),
                lambda rr, a, u, v, z: WOOD_T[1], bias=0.75)
    cv.line_iso((17, 10, 10.5), (17, 10, 16.5), WOOD_L[0], thick=1, bias=0.8)
    cv.cylinder(13, 15.5, 2.4, 0, 5.0,
                lambda lit, tz, a, u, v, z: WOOD_L[1] if lit > 0 else WOOD_R[1],
                lambda rr, a, u, v, z: rgb("#f0eadc") if rr < 0.78 else WOOD_T[2], bias=0.85)
    cv.box(15, 22, -5, 3, 5.5, 7.2,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: WOOD_T[1], bias=0.6)
    for pu, pv in ((16, -4), (21, -4), (16, 2), (21, 2)):
        cv.post(pu, pv, 0, 6.0, r=0.9, bias=0.55)
    for cu, cvv in ((18, -2), (19, 1.5)):
        cv.cylinder(cu, cvv, 2.2, 7.2, 9.6,
                    lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0 else THATCH_L[2],
                    lambda rr, a, u, v, z: THATCH_L[0], bias=0.7)
    cv.add_outline()
    return cv.to_image()


def make_hall():
    """Grand Wood Age Council Longhouse matching cottage.png & lakehouse.png: cobbled stone footing, chestnut logs, teal-slate shingle roof, stone chimney, timber porch & bell frame."""
    cv = IsoCanvas(128, 114, ox=64, oy=72)
    cv.box(-27, 25, -17, 17, 0, 29,
           plank_wall(WOOD_L, z_stone=6.0, door=(0.36, 0.64, 1, 22), window=[(0.12, 0.27, 12, 20), (0.73, 0.88, 12, 20)]),
           plank_wall(WOOD_R, z_stone=6.0, st_pal=STONE_R, window=[(0.26, 0.44, 12, 20), (0.56, 0.74, 12, 20)], shaded=True),
           None, bias=0.1)
    # Vertical timber gable boarding (matches lakehouse.png & hut.png!)
    cv.gable_wall_v(25, -17, 17, 29, 29, 52, plank_wall(WOOD_R, post_edges=False, vertical=True, shaded=True), bias=0.12)
    # Signature Eden teal-slate shingle roof (literal cottage.png / lakehouse.png palette!)
    cv.gable_roof_along_u(-27, 25, -17, 17, 27, 54,
                          shingle_roof(TEAL_L, TEAL_LINE), shingle_roof(TEAL_R, TEAL_LINE),
                          ridge_col=TEAL_L[1], overhang=3.8, trim_col=TEAL_LINE, bias=0.5)
    # Cobbled fieldstone chimney rising from the ridge (literal cottage.png & lakehouse.png chimney!)
    cv.chimney(10, -4, 46, 65, r=3.2, bias=0.75)
    # Carved wooden gable-end finials
    for fu in (-29.5, 27.5):
        cv.line_iso((fu, -2.6, 50), (fu, 3.0, 59), WOOD_L[0], thick=2, bias=0.9)
        cv.line_iso((fu, 2.6, 50), (fu, -3.0, 59), WOOD_L[1], thick=2, bias=0.9)
    # Raised porch deck & railings (literal cottage.png & lakehouse.png porch!)
    cv.quad_top(-12, 12, 17, 23, 1.8, lambda tu, tv, u, v, z: STONE_T[0] if tv < 0.7 else STONE_L[2], bias=0.4)
    cv.post(-11, 22, 1.8, 25.5, r=1.5, bias=0.75)
    cv.post(11, 22, 1.8, 25.5, r=1.5, bias=0.75)
    cv.line_iso((-11, 22, 24.5), (11, 22, 24.5), WOOD_L[0], thick=2, bias=0.8)
    # Low porch railings flanking the steps
    for su0, su1 in ((-11, -5), (5, 11)):
        cv.line_iso((su0, 22, 8.5), (su1, 22, 8.5), WOOD_L[1], thick=1, bias=0.78)
        cv.line_iso((su0, 22, 5.0), (su1, 22, 5.0), WOOD_L[2], thick=1, bias=0.78)
    # Assembly bell frame beside the hall
    cv.post(29, 13, 0, 29, r=1.5, bias=0.8)
    cv.post(29, 4, 0, 29, r=1.5, bias=0.75)
    cv.line_iso((29, 3, 28), (29, 14, 28), WOOD_L[1], thick=2, bias=0.85)
    cv.dome(29, 8.5, 3.2, 19, 6.2, lambda lit, tz, a, u, v, z: THATCH_L[0] if lit > 0.1 else THATCH_L[2], bias=0.82)
    cv.add_outline()
    return cv.to_image()


def make_shrine():
    """Sacred Wood Age rough-hewn megalithic stone circle (well.png stone craft) around carved totem & hearth."""
    cv = IsoCanvas(80, 74, ox=40, oy=45)
    cv.cylinder(0, 0, 19.5, 0, 1.2,
                lambda lit, tz, a, u, v, z: EARTH[2],
                lambda rr, a, u, v, z: STONE_T[1] if (rr > 0.82 and int(a * 6) % 2 == 0) else EARTH[1], bias=-0.2)
    stones = [
        (-13.5, -10.5, 17, 3.8, 0.3),
        (-3, -16, 22, 4.2, -0.2),
        (10.5, -12.5, 19, 4.0, 0.25),
        (16, 1, 15, 3.6, -0.3),
        (-16, 4.5, 14, 3.6, 0.2),
        (8.5, 13.5, 12, 3.4, -0.2),
    ]
    for si, (su, sv, sh, sr, lean) in enumerate(stones):
        steps_z = int(sh * 2.5)
        for iz in range(steps_z + 1):
            tz = iz / steps_z
            z = sh * tz
            rad = sr * (1.0 - 0.14 * tz) * (1.0 if tz < 0.78 else max(0.28, 1.0 - (tz - 0.78) * 3.0))
            for ia in range(22):
                ang = (ia / 22.0) * math.tau
                u = su + lean * tz * 2.0 + math.cos(ang) * rad
                v = sv + math.sin(ang) * rad
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414 + tz * 0.22
                # Faceted cobbled rock cracks & lichen matching well.png
                crack = (int(z) % 6 == 0 and int(ang * 3) == (si % 3))
                if tz < 0.22 and (si + int(ang * 2)) % 3 == 0:
                    c = GRASS_H[1]
                elif crack:
                    c = STONE_R[3]
                elif tz > 0.86 and lit > 0.0:
                    c = STONE_T[0]
                elif lit > 0.30:
                    c = STONE_L[0]
                elif lit > -0.05:
                    c = STONE_L[1]
                elif lit > -0.45:
                    c = STONE_R[1]
                else:
                    c = STONE_R[3]
                cv.put_iso(u, v, z, c, bias=0.1)
    cv.post(-1, -4, 0, 33, r=2.1, bias=0.45)
    cv.line_iso((-6.5, -4, 25.5), (4.5, -4, 25.5), WOOD_L[0], thick=2, bias=0.5)
    for bz in (13, 19.5, 27.5):
        cv.line_iso((-2.6, -1.9, bz), (0.8, -1.9, bz), DAUB_L[0], thick=1, bias=0.55)
    cv.cylinder(1, 5.5, 5.5, 0, 2.5,
                lambda lit, tz, a, u, v, z: STONE_L[1] if lit > 0 else STONE_R[2],
                lambda rr, a, u, v, z: GLOW[0] if rr < 0.35 else (GLOW[2] if rr < 0.65 else STONE_T[2]), bias=0.55)
    for fu, fv, fc in ((-5.5, 8.5, rgb("#e4be4c")), (-3, 10.5, rgb("#efe6c8")), (6.5, 9.5, rgb("#cc749c"))):
        cv.put_iso(fu, fv, 1.5, GRASS_H[0], bias=0.6)
        cv.put_iso(fu, fv, 2.6, fc, bias=0.65)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 2: NEW HUT VARIANTS (exact ~66x62 scale matching hut.png!)
# ==============================================================================
def make_hut_variant(style="daub"):
    cv = IsoCanvas(72, 68, ox=36, oy=45)
    if style == "daub":
        cv.box(-14, 14, -12, 12, 0, 17,
               daub_wall(DAUB_L, WOOD_L, z_stone=3.0, door=(0.30, 0.68, 1, 14)),
               daub_wall(DAUB_R, WOOD_R, z_stone=3.0, st_pal=STONE_R, window=[(0.35, 0.68, 8, 13)], shaded=True),
               None, bias=0.1)
        cv.gable_wall_u(-14, 14, 12, 17, 17, 32, daub_wall(DAUB_L, WOOD_L, z_stone=0), bias=0.12)
        cv.gable_roof_along_v(-14, 14, -12, 12, 16, 34,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=3.0, plump=True, bias=0.5)
    else:
        cv.box(-14, 14, -12, 12, 0, 17,
               plank_wall(WOOD_L, door=(0.30, 0.68, 1, 14)),
               plank_wall(WOOD_R, window=[(0.35, 0.68, 8, 13)], shaded=True),
               None, bias=0.1)
        cv.gable_wall_u(-14, 14, 12, 17, 17, 32, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.12)
        cv.gable_roof_along_v(-14, 14, -12, 12, 16, 34,
                              shingle_roof(SHINGLE_L, SEAM_R), shingle_roof(SHINGLE_R, INK),
                              ridge_col=WOOD_T[0], overhang=3.0, trim_col=SEAM_R, bias=0.5)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 3: 5 NEW CAUSAL WOOD AGE VILLAGE STRUCTURES
# ==============================================================================
def make_midden():
    cv = IsoCanvas(64, 46, ox=32, oy=24)
    cv.quad_top(-12, 12, -10, 10, 0,
                lambda tu, tv, u, v, z: EARTH[3] if (0.15 < tu < 0.85 and 0.15 < tv < 0.85) else EARTH[1], bias=-0.1)
    cv.dome(0, 0, 8.5, 0, 4.5,
            lambda lit, tz, a, u, v, z: (
                DAUB_L[0] if hhash(int(u * 2), int(v * 2), 51) < 0.07 else
                CLAY_R[0] if hhash(int(u * 2), int(v * 2), 53) < 0.10 else
                EARTH[2] if lit > 0 else EARTH[3]
            ), bias=0.1)
    for (u0, v0), (u1, v1) in (((-12, -10), (12, -10)), ((12, -10), (12, 10)), ((-12, -10), (-12, 10)), ((-12, 10), (12, 10))):
        cv.line_iso((u0, v0, 2.5), (u1, v1, 2.5), WOOD_L[2] if v0 == 10 else WOOD_R[2], thick=2, bias=0.3)
    for pu, pv in ((-12, -10), (12, -10), (12, 10), (-12, 10)):
        cv.post(pu, pv, 0, 5.5, r=1.0, bias=0.4)
    cv.add_outline()
    return cv.to_image()


def make_smoke_rack():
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
        col_top = rgb("#8ea4b0") if is_fish else rgb("#a8503c")
        col_bot = rgb("#647a88") if is_fish else rgb("#7c3428")
        cv.line_iso((hu, 0.5, 19), (hu, 0.5, 12.5), lambda t, u, v, z, ct=col_top, cb=col_bot: ct if t < 0.5 else cb, thick=2, bias=0.45)
    cv.add_outline()
    return cv.to_image()


def make_pier():
    cv = IsoCanvas(76, 58, ox=38, oy=31)
    for pu, pv in ((-15, -5.5), (0, -5.5), (15, -5.5), (-15, 5.5), (0, 5.5), (15, 5.5)):
        cv.post(pu, pv, -4.5, 7.5 if (pu == 15 and pv == 5.5) else 4.5, r=1.3, bias=0.1)
    cv.quad_top(-17, 17, -6.5, 6.5, 4.5,
                lambda tu, tv, u, v, z: SEAM_L if (int(u) % 4 == 0) else (WOOD_T[0] if (int(u) // 4) % 2 == 0 else WOOD_T[1]), bias=0.3)
    cv.quad_u(-17, 17, 6.5, 2.5, 4.5, lambda tu, tz, u, v, z: WOOD_L[2], bias=0.25)
    cv.quad_v(17, -6.5, 6.5, 2.5, 4.5, lambda tv, tz, u, v, z: WOOD_R[2], bias=0.25)
    cv.post(15, 5.5, 4.5, 14, r=1.5, bias=0.5)
    cv.cylinder(15, 5.5, 2.0, 7.0, 9.0, lambda lit, tz, a, u, v, z: THATCH_L[1], None, bias=0.55)
    cv.cylinder(6, -1, 2.8, 4.5, 9.2,
                lambda lit, tz, a, u, v, z: THATCH_L[1] if lit > 0 else THATCH_R[1],
                lambda rr, a, u, v, z: WATER_D[0] if rr < 0.65 else THATCH_L[2], bias=0.5)
    cv.add_outline()
    return cv.to_image()


def make_watch_fire():
    cv = IsoCanvas(56, 66, ox=28, oy=46)
    for lu, lv in ((-8, -8), (8, -8), (8, 8), (-8, 8)):
        cv.line_iso((lu, lv, 0), (lu * 0.45, lv * 0.45, 21), WOOD_L[1] if lv > 0 else WOOD_R[1], thick=2, bias=0.2)
    for (u0, v0), (u1, v1) in (((-6, 6), (6, 6)), ((6, -6), (6, 6)), ((-6, -6), (-6, 6))):
        cv.line_iso((u0, v0, 9), (u1, v1, 9), WOOD_L[2], thick=1, bias=0.3)
    cv.box(-6, 6, -6, 6, 20, 23.5,
           lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
           lambda tu, tv, u, v, z: STONE_T[1], bias=0.45)
    cv.line_iso((-4, -3, 24), (4, 3, 24), INK, thick=2, bias=0.55)
    cv.line_iso((-4, 3, 24), (4, -3, 24), INK, thick=2, bias=0.56)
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
# PART 4: MULTI-STAGE ISOMETRIC CONSTRUCTION PHASES (unified master palette!)
# ==============================================================================
def make_build_house(phase):
    cv = IsoCanvas(90, 86, ox=45, oy=56)
    U, V = 17, 14
    cv.quad_top(-U - 2, U + 2, -V - 2, V + 2, 0,
                lambda tu, tv, u, v, z: EARTH[2] if (tu < 0.08 or tu > 0.92 or tv < 0.08 or tv > 0.92) else EARTH[1], bias=-0.3)
    if phase == 0:
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 3.5), (u1, v1, 3.5), DAUB_L[1], thick=1, bias=0.35)
        cv.box(-U, U, -V, -V + 2.5, 0, 3.5, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.1, corner_ink=False)
        cv.box(U - 2.5, U, -V, V, 0, 3.5, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[1], bias=0.15, corner_ink=False)
        cv.box(-U, -U + 2.5, -V, V, 0, 3.5, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.12, corner_ink=False)
        cv.box(-U, -4, V - 2.5, V, 0, 3.5, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.2, corner_ink=False)
        cv.box(5, U, V - 2.5, V, 0, 3.5, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.2, corner_ink=False)
        for pu, pv in ((-U - 1, -V - 1), (U + 1, -V - 1), (U + 1, V + 1), (-U - 1, V + 1)):
            cv.post(pu, pv, 0, 6.8, r=1.1, bias=0.4)
    elif phase == 1:
        cv.box(-U, U, -V, V, 0, 4.2, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: EARTH[1], bias=0.0)
        for pu, pv in ((-U, -V), (0, -V), (U, -V), (-U, V), (-5, V), (5, V), (U, V), (-U, 0), (U, 0)):
            cv.post(pu, pv, 3.8, 23, r=1.3, bias=0.25)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 22.5), (u1, v1, 22.5), WOOD_L[1], thick=2, bias=0.35)
        cv.line_iso((-U, V, 16), (-U + 6, V, 22.5), WOOD_L[2], thick=1, bias=0.35)
        cv.line_iso((U, V, 16), (U - 6, V, 22.5), WOOD_L[2], thick=1, bias=0.35)
        for tu in (-U, -5, 5, U):
            cv.line_iso((tu, -V, 22.5), (tu, 0, 37.5), WOOD_R[1], thick=2, bias=0.45)
            cv.line_iso((tu, V, 22.5), (tu, 0, 37.5), WOOD_L[0], thick=2, bias=0.5)
        cv.line_iso((-U - 1, 0, 37.5), (U + 1, 0, 37.5), WOOD_L[0], thick=2, bias=0.55)
        cv.post(-13, V + 5, 0, 18, r=1.0, bias=0.7)
        cv.post(13, V + 5, 0, 18, r=1.0, bias=0.7)
        cv.line_iso((-14, V + 5, 11.5), (14, V + 5, 11.5), WOOD_T[0], thick=2, bias=0.75)
    else:
        cv.box(-U, U, -V, V, 0, 23,
               plank_wall(WOOD_L, z_stone=4.2, door=(0.32, 0.62, 1, 17)),
               plank_wall(WOOD_R, z_stone=4.2, st_pal=STONE_R, window=[(0.32, 0.68, 11, 17)], shaded=True),
               None, bias=0.1)
        cv.gable_wall_v(U, -V, V, 23, 23, 37, plank_wall(WOOD_R, post_edges=False, vertical=True, shaded=True), bias=0.12)
        for tu in (-U, -8, 0, 8, U):
            cv.line_iso((tu, -V - 1, 22), (tu, 0, 38), WOOD_R[1], thick=2, bias=0.45)
            cv.line_iso((tu, V + 1, 22), (tu, 0, 38), WOOD_L[1], thick=2, bias=0.5)
        cv.line_iso((-U - 1, 0, 38), (U + 1, 0, 38), WOOD_L[0], thick=2, bias=0.55)
        cv.gable_roof_along_u(-U, 2, -V, V, 22, 38.5,
                              shingle_roof(TEAL_L, TEAL_LINE), shingle_roof(TEAL_R, TEAL_LINE),
                              ridge_col=TEAL_L[1], overhang=2.2, trim_col=TEAL_LINE, bias=0.6)
        for lu in (6, 11):
            cv.line_iso((lu, V + 7, 0), (lu, V + 1, 23), WOOD_L[2], thick=1, bias=0.85)
        for rz in range(3, 22, 3):
            t = rz / 23.0
            cv.line_iso((6, V + 7 - 6 * t, rz), (11, V + 7 - 6 * t, rz), WOOD_L[0], thick=1, bias=0.9)
    cv.add_outline()
    return cv.to_image()


def make_build_hut(phase):
    cv = IsoCanvas(76, 72, ox=38, oy=48)
    U, V = 14, 12
    cv.quad_top(-U - 2, U + 2, -V - 2, V + 2, 0,
                lambda tu, tv, u, v, z: EARTH[2] if (tu < 0.1 or tu > 0.9 or tv < 0.1 or tv > 0.9) else EARTH[1], bias=-0.3)
    if phase == 0:
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 2.5), (u1, v1, 2.5), DAUB_L[1], thick=1, bias=0.2)
        for pu, pv in ((-U, -V), (U, -V), (U, V), (-U, V), (0, -V), (0, V)):
            cv.post(pu, pv, 0, 7.2, r=1.1, bias=0.3)
        cv.line_iso((-U, -V, 1.5), (U, -V, 1.5), RAW_LOG[1], thick=2, bias=0.25)
        cv.line_iso((U, -V, 1.5), (U, V, 1.5), RAW_LOG[2], thick=2, bias=0.25)
    elif phase == 1:
        for pu, pv in ((-U, -V), (0, -V), (U, -V), (-U, V), (-4, V), (4, V), (U, V)):
            cv.post(pu, pv, 0, 17, r=1.2, bias=0.25)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 16.5), (u1, v1, 16.5), WOOD_L[1], thick=2, bias=0.35)
        for tv in (-V, 0, V):
            cv.line_iso((-U, tv, 16.5), (0, tv, 32), WOOD_L[0], thick=2, bias=0.45)
            cv.line_iso((U, tv, 16.5), (0, tv, 32), WOOD_R[1], thick=2, bias=0.42)
        cv.line_iso((0, -V - 1, 32), (0, V + 1, 32), WOOD_L[0], thick=2, bias=0.5)
    else:
        cv.box(-U, U, -V, V, 0, 17,
               plank_wall(WOOD_L, door=(0.30, 0.68, 1, 14)),
               plank_wall(WOOD_R, shaded=True),
               None, bias=0.1)
        cv.gable_wall_u(-U, U, V, 17, 17, 31, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.12)
        for tv in (-V, -4, 4, V):
            cv.line_iso((-U - 1, tv, 16), (0, tv, 32.5), WOOD_L[1], thick=2, bias=0.45)
            cv.line_iso((U + 1, tv, 16), (0, tv, 32.5), WOOD_R[1], thick=2, bias=0.42)
        cv.gable_roof_along_v(-U, U, -V, 2, 16, 33,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=2.4, plump=True, bias=0.6)
        for lu in (5, 9.5):
            cv.line_iso((lu, V + 6, 0), (lu, V + 1, 18), WOOD_L[2], thick=1, bias=0.85)
        for rz in range(3, 17, 3):
            t = rz / 18.0
            cv.line_iso((5, V + 6 - 5 * t, rz), (9.5, V + 6 - 5 * t, rz), WOOD_L[0], thick=1, bias=0.9)
    cv.add_outline()
    return cv.to_image()


def make_build_tent(phase):
    cv = IsoCanvas(58, 62, ox=29, oy=44)
    cv.cylinder(0, 0, 13, 0, 0.8, lambda lit, tz, a, u, v, z: EARTH[2], lambda rr, a, u, v, z: EARTH[1], bias=-0.2)
    poles = [(-12, -5), (12, -5), (10, 8), (-10, 8), (0, -12)]
    if phase == 0:
        for pu, pv in poles:
            cv.post(pu, pv, 0, 4.5, r=0.8, bias=0.2)
        cv.line_iso((-6, 4, 2), (5, 2, 2), HIDE_L[0], thick=3, bias=0.3)
    elif phase == 1:
        for pu, pv in poles:
            cv.line_iso((pu, pv, 0), (-pu * 0.25, -pv * 0.25, 34), WOOD_L[1] if pv > 0 else WOOD_R[1], thick=1, bias=0.3)
        cv.cylinder(0, 0, 1.8, 26.5, 28.5, lambda lit, tz, a, u, v, z: DAUB_L[0], None, bias=0.45)
    else:
        for pu, pv in poles:
            cv.line_iso((pu, pv, 0), (-pu * 0.25, -pv * 0.25, 34), WOOD_L[1] if pv > 0 else WOOD_R[1], thick=1, bias=0.3)
        for iz in range(27):
            tz = iz / 27.0
            r = 11.5 * (1.0 - tz * 0.80)
            for ia in range(32):
                ang = (ia / 32.0) * math.tau
                if ang < 1.85 or ang > 5.2:
                    continue
                u, v = math.cos(ang) * r, math.sin(ang) * r
                lit = -(math.cos(ang) - math.sin(ang)) / 1.414
                seam = (iz % 9 == 0)
                c = INK if seam else (HIDE_L[0] if lit > 0.15 else (HIDE_L[1] if lit > -0.25 else HIDE_R[1]))
                cv.put_iso(u, v, iz, c, bias=0.42)
    cv.add_outline()
    return cv.to_image()


def make_build_granary(phase):
    cv = IsoCanvas(82, 88, ox=41, oy=56)
    cv.quad_top(-16, 16, -14, 14, 0, lambda tu, tv, u, v, z: EARTH[1], bias=-0.3)
    posts = ((-14, -12), (14, -12), (-14, 12), (14, 12))
    if phase == 0:
        for pu, pv in posts:
            cv.cylinder(pu, pv, 3.2, 0, 3.2,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
            cv.post(pu, pv, 2.5, 9.0, r=1.4, bias=0.25)
    elif phase == 1:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12, r=1.6, bias=0.1)
            cv.cylinder(pu, pv, 3.5, 11, 13.5,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
        cv.box(-16, 16, -14, 14, 13.5, 16,
               lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2],
               lambda tu, tv, u, v, z: INK if (int(u) % 4 == 0) else WOOD_T[0], bias=0.3)
        for pu, pv in posts:
            cv.post(pu, pv, 16, 31, r=1.2, bias=0.4)
    else:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12, r=1.6, bias=0.1)
            cv.cylinder(pu, pv, 3.5, 11, 13.5,
                        lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0 else STONE_R[1],
                        lambda rr, a, u, v, z: STONE_T[0], bias=0.2)
        cv.box(-15, 15, -13, 13, 15, 34,
               plank_wall(WOOD_L, door=(0.30, 0.70, 17, 31)),
               plank_wall(WOOD_R), None, bias=0.25)
        for tv in (-13, -4, 4, 13):
            cv.line_iso((-15, tv, 34), (0, tv, 52), WOOD_L[0], thick=2, bias=0.5)
            cv.line_iso((15, tv, 34), (0, tv, 52), WOOD_R[1], thick=2, bias=0.48)
        cv.line_iso((0, -14, 52), (0, 14, 52), WOOD_L[0], thick=2, bias=0.55)
        cv.gable_roof_along_v(-15, 15, -13, 1, 33.5, 53,
                              thatch_roof(THATCH_L), thatch_roof(THATCH_R),
                              ridge_col=THATCH_L[0], overhang=2.6, plump=True, bias=0.65)
        for lu in (-3.2, 3.2):
            cv.line_iso((lu, 20, 0), (lu, 13.5, 16.5), WOOD_L[2], thick=2, bias=0.8)
    cv.add_outline()
    return cv.to_image()


def make_build_round(phase):
    cv = IsoCanvas(66, 60, ox=33, oy=38)
    cv.cylinder(0, 0, 14, 0, 0.8, lambda lit, tz, a, u, v, z: EARTH[2], lambda rr, a, u, v, z: EARTH[1], bias=-0.2)
    if phase == 0:
        cv.cylinder(0, 0, 11.5, 0, 3.2,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.2 else STONE_R[1],
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.62 else STONE_T[0], bias=0.1)
        for ia in range(4):
            a = ia * math.pi * 0.5 + 0.4
            cv.post(math.cos(a) * 13, math.sin(a) * 13, 0, 5.5, r=0.8, bias=0.3)
    elif phase == 1:
        cv.cylinder(0, 0, 11.5, 0, 10.0,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.2 else STONE_R[2]),
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else STONE_T[0], bias=0.15)
    else:
        cv.cylinder(0, 0, 11.5, 0, 11.5,
                    lambda lit, tz, a, u, v, z: STONE_L[0] if lit > 0.25 else (STONE_L[1] if lit > -0.2 else STONE_R[2]),
                    lambda rr, a, u, v, z: DOOR_DARK if rr < 0.65 else STONE_T[0], bias=0.15)
        cv.post(-8, 0, 10.5, 26, r=1.3, bias=0.4)
        cv.post(8, 0, 10.5, 26, r=1.3, bias=0.4)
        cv.line_iso((-9, 0, 26), (9, 0, 26), WOOD_L[0], thick=2, bias=0.5)
        cv.line_iso((-8, -7, 21), (-8, 0, 26), WOOD_L[1], thick=1, bias=0.45)
        cv.line_iso((-8, 7, 21), (-8, 0, 26), WOOD_L[1], thick=1, bias=0.45)
        cv.line_iso((8, -7, 21), (8, 0, 26), WOOD_R[1], thick=1, bias=0.45)
        cv.line_iso((8, 7, 21), (8, 0, 26), WOOD_R[1], thick=1, bias=0.45)
    cv.add_outline()
    return cv.to_image()


def make_build_pen(phase):
    cv = IsoCanvas(100, 68, ox=50, oy=37)
    U, V = 22, 18
    cv.quad_top(-U, U, -V, V, 0, lambda tu, tv, u, v, z: EARTH[1], bias=-0.3)
    posts = [(-U, -V), (0, -V), (U, -V), (U, 0), (U, V), (-U, 0), (-U, V), (-7, V), (7, V)]
    if phase == 0:
        for pu, pv in ((-U, -V), (U, -V), (U, V), (-U, V)):
            cv.post(pu, pv, 0, 6.2, r=1.1, bias=0.2)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (U, V))):
            cv.line_iso((u0, v0, 3.2), (u1, v1, 3.2), DAUB_L[1], thick=1, bias=0.25)
    elif phase == 1:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12.5, r=1.3, bias=0.3)
        cv.line_iso((-U, -V, 6), (U, -V, 6), WOOD_R[1], thick=2, bias=0.25)
        cv.line_iso((-U, -V, 6), (-U, V, 6), WOOD_L[1], thick=2, bias=0.25)
    else:
        for pu, pv in posts:
            cv.post(pu, pv, 0, 12.5, r=1.3, bias=0.3)
        for (u0, v0), (u1, v1) in (((-U, -V), (U, -V)), ((U, -V), (U, V)), ((-U, -V), (-U, V)), ((-U, V), (-7, V)), ((7, V), (U, V))):
            cv.line_iso((u0, v0, 5.5), (u1, v1, 5.5), WOOD_L[1], thick=2, bias=0.25)
            if v0 != V:
                cv.line_iso((u0, v0, 10.0), (u1, v1, 10.0), WOOD_L[2], thick=2, bias=0.25)
        cv.box(5, 16, -3, 2.5, 0, 5.0, lambda tu, tz, u, v, z: WOOD_L[2], lambda tv, tz, u, v, z: WOOD_R[2], lambda tu, tv, u, v, z: WOOD_T[1], bias=0.35)
    cv.add_outline()
    return cv.to_image()


# ==============================================================================
# PART 5: GENUINELY DIFFERENT WOOD AGE DWELLING ARCHITECTURES (A.houseVar)
# ==============================================================================
def make_house_longhouse():
    """Wood Age timber longhouse: low chestnut log walls on fieldstone footing, sweeping plump reed-thatch roof, smoke-vent hood & side window."""
    cv = IsoCanvas(118, 96, ox=59, oy=62)
    cv.box(-24, 22, -13, 13, 0, 19,
           plank_wall(WOOD_L, z_stone=4.5, door=(0.35, 0.59, 1, 16), window=[(0.12, 0.25, 9, 15), (0.72, 0.85, 9, 15)]),
           plank_wall(WOOD_R, z_stone=4.5, st_pal=STONE_R, window=[(0.30, 0.70, 9, 15)], shaded=True),
           None, bias=0.1)
    cv.gable_wall_v(22, -13, 13, 19, 19, 41, plank_wall(WOOD_R, post_edges=False, vertical=True, shaded=True), bias=0.12)
    # Sweeping reed-thatch roof descending low over the log walls (distinct broad longhouse silhouette!)
    cv.gable_roof_along_u(-24, 22, -13, 13, 17, 44,
                          thatch_roof(REED_L), thatch_roof(REED_R),
                          ridge_col=REED_L[0], overhang=3.6, plump=True, bias=0.5)
    # Carved wooden ridge-hood smoke vent (classic Wood Age hearth smoke-hole!)
    cv.box(-4, 4, -3.5, 3.5, 42, 49,
           lambda tu, tz, u, v, z: DOOR_DARK if (0.25 < tu < 0.75 and tz > 0.35 and tz < 0.82) else WOOD_L[1],
           lambda tv, tz, u, v, z: WOOD_R[1],
           lambda tu, tv, u, v, z: REED_L[1], bias=0.72, corner_ink=True)
    # Crossed timber bargeboard finials at both gable peaks
    for fu in (-27, 25):
        cv.line_iso((fu, -2.5, 40), (fu, 2.5, 49), WOOD_L[0], thick=2, bias=0.85)
        cv.line_iso((fu, 2.5, 40), (fu, -2.5, 49), WOOD_L[1], thick=2, bias=0.85)
    # Low timber porch awning posts flanking the doorway + stacked firewood beside front corner
    cv.post(-7, 17.5, 0, 17, r=1.2, bias=0.7)
    cv.post(4, 17.5, 0, 17, r=1.2, bias=0.7)
    cv.line_iso((-7, 17.5, 16.5), (4, 17.5, 16.5), WOOD_L[1], thick=2, bias=0.75)
    for k in range(3):
        cv.line_iso((10, 15.5 + k * 1.8, 1.5), (18, 15.5 + k * 1.8, 1.5), RAW_LOG[k % 2], thick=2, bias=0.75)
    cv.add_outline()
    return cv.to_image()


def make_house_pithouse():
    """Sunken Wood Age pit house (dugout lodge): mossy turf-and-stone earthen berm, steep old-thatch roof to the berm, sunken stone entrance steps & clay flue."""
    cv = IsoCanvas(96, 80, ox=48, oy=52)
    # Low mossy earth-and-fieldstone outer berm banking the sunken dwelling!
    def berm_u(tu, tz, u, v, z):
        if tz > 0.65:
            return GRASS_H[0] if (int(u) % 3 != 0) else GRASS_H[1]
        if tz > 0.42:
            return EARTH[1] if (int(u) % 2 == 0) else EARTH[2]
        return stone_shader(STONE_L)(tu, tz, u, v, z)
    def berm_v(tv, tz, u, v, z):
        if tz > 0.65:
            return GRASS_H[1] if (int(v) % 3 != 0) else GRASS_H[2]
        if tz > 0.42:
            return EARTH[2]
        return stone_shader(STONE_R)(tv, tz, u, v, z)
    cv.box(-19, 19, -16, 16, 0, 10.5, berm_u, berm_v,
           lambda tu, tv, u, v, z: GRASS_H[0] if ((int(u + v) % 3) != 0) else GRASS_H[1], bias=0.05, corner_ink=False)
    # Recessed low timber-and-stone gable face & sunken entry
    cv.box(-16, 16, -13, 13, 6, 16,
           plank_wall(WOOD_L, door=(0.30, 0.68, 6, 15.5)),
           plank_wall(WOOD_R, window=[(0.30, 0.68, 9, 15)], shaded=True),
           None, bias=0.14)
    cv.gable_wall_u(-16, 16, 13, 16, 16, 36, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.15)
    # Heavy steep weathered old-thatch roof descending right down onto the turf berm!
    cv.gable_roof_along_v(-17, 17, -14, 14, 10.0, 38.5,
                          thatch_roof(OLDTHATCH_L), thatch_roof(OLDTHATCH_R),
                          ridge_col=OLDTHATCH_L[0], overhang=3.4, plump=True, bias=0.5)
    # Small fired-clay hearth smoke pot on the roof ridge
    cv.cylinder(0, -3, 3.0, 36, 42.5,
                lambda lit, tz, a, u, v, z: CLAY_L[1] if lit > 0 else CLAY_R[2],
                lambda rr, a, u, v, z: DOOR_DARK if rr < 0.6 else CLAY_L[0], bias=0.75)
    # Sunken stone entrance cheeks & descending stone step in front of doorway
    cv.box(-9.5, -6.5, 13, 20, 0, 8.0, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.65, corner_ink=False)
    cv.box(5.5, 8.5, 13, 20, 0, 8.0, stone_shader(STONE_L), stone_shader(STONE_R), lambda tu, tv, u, v, z: STONE_T[0], bias=0.65, corner_ink=False)
    cv.quad_top(-6.5, 5.5, 15, 20, 2.2, lambda tu, tv, u, v, z: STONE_T[1] if tv < 0.5 else STONE_L[2], bias=0.6)
    cv.quad_top(-6.5, 5.5, 13, 15.5, 4.5, lambda tu, tv, u, v, z: STONE_T[0], bias=0.62)
    cv.add_outline()
    return cv.to_image()


def make_house_aframe():
    """Steep Wood Age bark-and-timber A-frame lodge: tall dramatic pitched bark roof, heavy ridgepole, vertical plank gable, porch & bench."""
    cv = IsoCanvas(96, 92, ox=48, oy=58)
    cv.box(-17, 17, -14, 14, 0, 15,
           plank_wall(WOOD_L, z_stone=4.0, door=(0.30, 0.66, 1, 14.5)),
           plank_wall(WOOD_R, z_stone=4.0, st_pal=STONE_R, window=[(0.30, 0.68, 7, 13.5)], shaded=True),
           None, bias=0.1)
    # Tall steep vertical-plank gable triangle
    cv.gable_wall_u(-17, 17, 14, 15, 15, 46, plank_wall(WOOD_L, post_edges=False, vertical=True), bias=0.12)
    # Dramatic steep weathered bark-shingle A-frame roof descending low
    cv.gable_roof_along_v(-17, 17, -14, 14, 12, 48,
                          shingle_roof(BARK_L, INK), shingle_roof(BARK_R, INK),
                          ridge_col=WOOD_T[1], overhang=3.4, trim_col=SEAM_R, bias=0.5)
    # Projecting carved ridgepole beam & gable wind-brace
    cv.line_iso((0, -18, 48.5), (0, 19.5, 48.5), WOOD_L[0], thick=2, bias=0.75)
    cv.line_iso((-6, 15, 36), (6, 15, 36), WOOD_L[1], thick=2, bias=0.65)
    # Low timber porch roof over front door + hewn sitting log out front-right
    cv.post(-7, 19, 0, 15, r=1.2, bias=0.7)
    cv.post(5, 19, 0, 15, r=1.2, bias=0.7)
    cv.shed_roof(-7.5, 5.5, 14, 19.5, 18.5, 14.8, shingle_roof(SHINGLE_L, SEAM_R), overhang=1.2, trim_col=SEAM_R, bias=0.78)
    cv.line_iso((10, 17, 2.5), (18, 13, 2.5), RAW_LOG[0], thick=3, bias=0.75)
    cv.add_outline()
    return cv.to_image()


def make_review_sheet():
    Z = 2
    existing = ["tent", "hut", "hut_daub", "hut_bark", "cottage", "house_longhouse", "house_pithouse", "house_aframe", "lakehouse", "well"]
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

    W, H = 1920, 1920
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
            x += max(big.width + 18, 102)
        return y + max_h + 26

    y = 10
    y = draw_row("Wood Age Dwellings & New Variants (tent, huts, cottage, longhouse, pithouse, aframe, lakehouse, well)", existing, y)
    y = draw_row("Wood Age Buildings — Part 1 (granary, storehouse, kiln, workshop, pen)", wood_blds[:5], y)
    y = draw_row("Wood Age Buildings — Part 2 (healerhouse, tallyhouse, dairy, hall, shrine)", wood_blds[5:], y)
    y = draw_row("New Causal Wood Age Village Structures (midden, smoke_rack, pier, watch_fire, log_yard)", new_objs, y)

    dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
    dr.text((12, y + 5), "Multi-Stage Isometric Construction Phases (Phase 0 -> Phase 1 -> Phase 2 -> Completed)", fill=(255, 247, 220, 255))
    y += 28
    for idx, (label, keys) in enumerate(phases):
        col = idx % 2
        row = idx // 2
        bx = 16 + col * 860
        by = y + row * 190
        dr.text((bx, by), label, fill=(255, 247, 220, 255))
        imgs = [Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA") for k in keys]
        x = bx
        base = by + 172
        for im in imgs:
            sc = 1.5 if im.height > 85 else 1.7
            big = im.resize((int(im.width * sc), int(im.height * sc)), Image.NEAREST)
            sheet.alpha_composite(big, (x, base - big.height))
            x += big.width + 18

    sheet = sheet.crop((0, 0, W, min(H, y + 3 * 190 + 20)))
    dst = os.path.join(OUT, "buildings_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    manifest_path = os.path.join(SPRITES, "manifest.json")
    manifest = json.load(open(manifest_path))

    generators = {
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
        "hut_daub": lambda: make_hut_variant("daub"),
        "hut_bark": lambda: make_hut_variant("bark"),
        "house_longhouse": make_house_longhouse,
        "house_pithouse": make_house_pithouse,
        "house_aframe": make_house_aframe,
        "midden": make_midden,
        "smoke_rack": make_smoke_rack,
        "pier": make_pier,
        "watch_fire": make_watch_fire,
        "log_yard": make_log_yard,
    }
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
    make_review_sheet()


if __name__ == "__main__":
    main()
