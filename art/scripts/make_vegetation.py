#!/usr/bin/env python3
"""Generate Phase 3 1:1 native pixel-art vegetation sprites for Eden:
  - Riverbank reeds & cattails (reeds_a, reeds_b)
  - Floating shallow-water lilies (lily_a, lily_b)
  - Shaded woodland ferns (fern_a, fern_b)
  - 4-stage isometric wheat/barley grain sheaves (grain_0 .. grain_3)

Uses Eden's exact vegetation & chestnut palette with material-aware selective outlines (selout),
zero random noise, and $0 API spend (Python stdlib + Pillow only).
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


# Unified Eden vegetation palette (matches RAMP in src/sprites.js & tree_green.png)
LEAF = [rgb("#b6d66c"), rgb("#88ba4e"), rgb("#5d923d"), rgb("#3a6632")]
FERN = [rgb("#9dc45c"), rgb("#76a446"), rgb("#4f7e38"), rgb("#31572d")]
LILY = [rgb("#9ac260"), rgb("#6e9d48"), rgb("#497538"), rgb("#2e522c")]
CATTAIL = [rgb("#8c563a"), rgb("#6c3e2c"), rgb("#4c2820")]
LOTUS = [rgb("#fff9ec"), rgb("#f4dce0"), rgb("#e0aeb8"), rgb("#f2cc58")]

# Grain stages (tender spring shoots -> lush green -> ripening gold-green -> heavy golden wheat)
GRAIN_0 = [rgb("#b6d668"), rgb("#87b84c"), rgb("#5c8e3a")]
GRAIN_1 = [rgb("#a8cd60"), rgb("#7cac46"), rgb("#528036")]
GRAIN_2 = [rgb("#d8c85e"), rgb("#b8b44c"), rgb("#7d983e"), rgb("#567432")]
GRAIN_3 = [rgb("#f4d672"), rgb("#e2b44e"), rgb("#c28a38"), rgb("#96622b")]


def selout_veg(col):
    r, g, b, _ = col
    # Warm golden wheat -> warm dark umber outline
    if r > 175 and g > 125 and b < 130:
        return (94, 58, 34, 255)
    # Brown cattails -> mahogany outline
    if r > g + 15 and g > b and r < 165:
        return (56, 32, 26, 255)
    # Pale pink/cream lily blossom -> soft plum-rose outline
    if r > 200 and b > 155:
        return (110, 82, 92, 255)
    # Green foliage -> Eden's deep forest outline (#1f3a26)
    return (31, 58, 38, 255)


class PixCanvas:
    def __init__(self, w, h):
        self.w = w
        self.h = h
        self.px = [[None] * w for _ in range(h)]

    def put(self, x, y, c):
        xi, yi = int(round(x)), int(round(y))
        if 0 <= xi < self.w and 0 <= yi < self.h:
            self.px[yi][xi] = c

    def blade(self, x0, y0, dx, dy, curve, cols, thick=1):
        steps = max(4, int(math.hypot(dx, dy) * 2.2))
        for i in range(steps + 1):
            t = i / steps
            x = x0 + dx * t + curve * (t * t)
            y = y0 + dy * t
            c = cols[0] if t > 0.72 else (cols[1] if t > 0.35 else cols[2])
            self.put(x, y, c)
            if thick > 1 and t < 0.65:
                self.put(x + 1, y, cols[2] if t < 0.3 else cols[1])

    def add_selout(self):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    continue
                nbr = None
                for nx, ny in ((x, y + 1), (x + 1, y), (x - 1, y), (x, y - 1)):
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.px[ny][nx] is not None:
                        nbr = self.px[ny][nx]
                        break
                if nbr is not None:
                    add.append((x, y, selout_veg(nbr)))
        for x, y, c in add:
            self.px[y][x] = c

    def to_image(self):
        im = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        d = im.load()
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None:
                    d[x, y] = self.px[y][x]
        bb = im.getbbox()
        return im.crop(bb) if bb else im


def make_reeds(variant=0):
    """Lush riverbank sedge blades and velvety brown cattails (~22x24px)."""
    cv = PixCanvas(28, 30)
    by = 26
    # Background darker blades
    if variant == 0:
        blades = [
            (7, by, -3, -15, -2.5, [LEAF[1], LEAF[2], LEAF[3]]),
            (10, by, -1, -18, -1.5, [LEAF[0], LEAF[1], LEAF[2]]),
            (14, by, 1, -17, 1.5, [LEAF[1], LEAF[2], LEAF[3]]),
            (18, by, 4, -14, 2.5, [LEAF[0], LEAF[1], LEAF[2]]),
            (12, by, -4, -10, -2.0, [LEAF[1], LEAF[2], LEAF[3]]),
            (16, by, 3, -11, 2.0, [LEAF[0], LEAF[1], LEAF[2]]),
            (13, by, 0, -14, 0.5, [LEAF[0], LEAF[1], LEAF[2]]),
        ]
        cattails = [(9, by, -1.5, -20, -1.0), (15, by, 1.0, -22, 0.8), (19, by, 2.5, -16, 1.5)]
    else:
        blades = [
            (8, by, -4, -13, -2.2, [LEAF[0], LEAF[1], LEAF[2]]),
            (11, by, -2, -17, -1.2, [LEAF[1], LEAF[2], LEAF[3]]),
            (13, by, 1, -19, 1.0, [LEAF[0], LEAF[1], LEAF[2]]),
            (16, by, 3, -15, 2.2, [LEAF[1], LEAF[2], LEAF[3]]),
            (19, by, 5, -11, 2.5, [LEAF[0], LEAF[1], LEAF[2]]),
            (10, by, 2, -12, 1.2, [LEAF[1], LEAF[2], LEAF[3]]),
        ]
        cattails = [(10, by, -1.0, -18, -0.8), (16, by, 2.0, -20, 1.2)]

    for x0, y0, dx, dy, cur, cols in blades:
        cv.blade(x0, y0, dx, dy, cur, cols)

    # Cattail stalks & velvety cylindrical brown seed heads
    for x0, y0, dx, dy, cur in cattails:
        cv.blade(x0, y0, dx, dy, cur, [LEAF[1], LEAF[2], LEAF[3]])
        hx = x0 + dx * 0.78 + cur * 0.6
        hy = y0 + dy * 0.78
        for ky in range(-2, 3):
            cv.put(hx, hy + ky, CATTAIL[0] if ky < 0 else CATTAIL[1])
            cv.put(hx + 1, hy + ky, CATTAIL[1] if ky < 1 else CATTAIL[2])
        # Tiny pointed tip spike above cattail
        cv.put(hx, hy - 3, LEAF[1])

    # Ground root tuft tie-in
    for gx in range(8, 19):
        if gx % 2 == 0:
            cv.put(gx, by, LEAF[3])

    cv.add_selout()
    return cv.to_image()


def make_lily(variant=0):
    """Floating isometric water lily pads (with cream-pink blossom on variant 0)."""
    cv = PixCanvas(24, 16)
    pads = [(8, 8, 4.6, 2.5, 0.3), (15, 10, 4.0, 2.2, 2.5), (14, 6, 3.2, 1.8, -1.1)] if variant == 0 else [
        (9, 9, 5.0, 2.7, 0.4), (16, 7, 3.8, 2.0, 2.8)
    ]
    for cx, cy, rx, ry, notch_a in pads:
        for y in range(cv.h):
            for x in range(cv.w):
                dx = (x - cx) / rx
                dy = (y - cy) / ry
                d2 = dx * dx + dy * dy
                if d2 <= 1.0:
                    ang = math.atan2(dy, dx)
                    diff = abs((ang - notch_a + math.pi) % math.tau - math.pi)
                    if diff < 0.36 and d2 > 0.12:
                        continue
                    # Upper-left sunlit pad shading
                    lit = -dx * 0.6 - dy * 0.6
                    c = LILY[0] if lit > 0.32 else (LILY[1] if lit > -0.15 else LILY[2])
                    if d2 > 0.78 and lit < 0:
                        c = LILY[3]
                    cv.put(x, y, c)
    if variant == 0:
        # Crisp pale cream-pink waterlily blossom perched on the front-left pad
        bx, by = 8, 7
        cv.put(bx - 1, by, LOTUS[1])
        cv.put(bx + 1, by, LOTUS[1])
        cv.put(bx, by - 1, LOTUS[0])
        cv.put(bx - 1, by - 1, LOTUS[0])
        cv.put(bx + 1, by - 1, LOTUS[0])
        cv.put(bx, by, LOTUS[3])  # golden stamen center
    else:
        # Small closed cream lotus bud
        cv.put(15, 6, LOTUS[1])
        cv.put(15, 5, LOTUS[0])
    cv.add_selout()
    return cv.to_image()


def make_fern(variant=0):
    """Graceful arching woodland fern rosette (~22x15px)."""
    cv = PixCanvas(26, 20)
    cx, cy = 13, 15
    fronds = [
        (-8, -5, -1.5), (-6, -9, -1.0), (-2, -10, -0.5),
        (3, -10, 0.8), (7, -8, 1.5), (9, -4, 1.8),
        (-5, -2, -1.2), (5, -2, 1.2)
    ] if variant == 0 else [
        (-9, -4, -1.5), (-5, -8, -0.8), (0, -10, 0.2),
        (5, -8, 1.0), (8, -4, 1.6), (-3, -3, -0.8), (4, -3, 0.9)
    ]
    for dx, dy, droop in fronds:
        steps = 12
        for i in range(steps + 1):
            t = i / steps
            x = cx + dx * t
            y = cy + dy * t + droop * (t * t) * 1.4
            c = FERN[0] if (t > 0.65 and dy < -5) else (FERN[1] if t > 0.3 else FERN[2])
            cv.put(x, y, c)
            # Side leaflets along mid-frond
            if 0.28 < t < 0.85 and i % 2 == 0:
                cv.put(x, y - 1, FERN[0] if t > 0.55 else FERN[1])
                cv.put(x + (1 if dx < 0 else -1), y + 1, FERN[3])
    cv.put(cx, cy, FERN[3])
    cv.add_selout()
    return cv.to_image()


def make_grain(stage):
    """4-stage isometric wheat/barley crop stalks (sprouts -> green stalks -> ripening -> golden harvest)."""
    cv = PixCanvas(32, 28)
    # 2 airy staggered isometric furrow rows so individual stalks breathe against the soil!
    rows = [(-4, -2), (4, 2)]
    if stage == 0:
        for rx, ry in rows:
            for k in (-5, 0, 5):
                x0 = 15 + rx + k
                y0 = 22 + ry + (k // 2)
                cv.blade(x0, y0, -1, -4, -0.6, GRAIN_0)
                cv.blade(x0 + 2, y0, 1, -5, 0.7, GRAIN_0)
    elif stage == 1:
        for rx, ry in rows:
            for k in (-6, -1, 4):
                x0 = 15 + rx + k
                y0 = 23 + ry + k * 0.25
                cv.blade(x0, y0, 1.2, -9, 1.0, GRAIN_1)
                cv.blade(x0 + 2, y0 + 1, -0.8, -7, -0.8, GRAIN_1)
    elif stage == 2:
        # Distinct tall ripening stalks with sunlit ears and open air between stems
        stalks = [(-7, -2, 1.5, -12), (-2, -1, 2.5, -14), (3, 0, 1.8, -13), (8, 2, 2.6, -11),
                  (-4, 2, 1.2, -12), (1, 3, 2.4, -14), (6, 4, 2.0, -12)]
        for sx, sy, lean, dy in stalks:
            x0, y0 = 14 + sx, 23 + sy
            cv.blade(x0, y0, lean, dy, lean * 0.7, [GRAIN_2[1], GRAIN_2[2], GRAIN_2[3]])
            hx, hy = x0 + lean * 1.7, y0 + dy
            cv.put(hx, hy, GRAIN_2[0])
            cv.put(hx + 1, hy + 1, GRAIN_2[0])
            cv.put(hx, hy + 1, GRAIN_2[1])
    else:
        # Tall airy golden wheat stalks with heavy nodding wheat heads!
        stalks = [(-8, -2, 2.0, -13), (-3, -2, 2.8, -15), (2, -1, 2.2, -14), (7, 1, 3.0, -12),
                  (-5, 2, 1.8, -13), (0, 3, 2.8, -15), (5, 4, 2.4, -13)]
        for sx, sy, lean, dy in stalks:
            x0, y0 = 14 + sx, 23 + sy
            cv.blade(x0, y0, lean, dy, lean * 0.85, [GRAIN_3[1], GRAIN_3[2], GRAIN_3[3]])
            hx, hy = x0 + lean * 1.85, y0 + dy
            cv.put(hx - 1, hy, GRAIN_3[0])
            cv.put(hx, hy - 1, GRAIN_3[0])
            cv.put(hx + 1, hy, GRAIN_3[1])
            cv.put(hx + 2, hy + 1, GRAIN_3[2])
            cv.put(hx + 1, hy + 1, GRAIN_3[1])
    cv.add_selout()
    return cv.to_image()


def make_review_sheet():
    Z = 2
    rows = [
        ("New Yar CC-BY 3.0 Pines & Deciduous Trees (before seasonal ramp-mapping)",
         ["tree_green", "yar_pine_a", "yar_pine_b", "yar_tall_a", "yar_tall_b", "yar_oak"]),
        ("Bare Winter Skeletons & Fallen Woodland Logs",
         ["tree_bare_snow", "yar_tall_a_bare", "yar_tall_b_bare", "yar_oak_bare", "yar_log_a", "yar_log_b"]),
        ("Expanded Bushes & Rocks (existing + new Yar varieties)",
         ["yar_bush_b", "yar_bush_c", "yar_bush_d", "yar_bush_e", "yar_rock_a", "yar_rock_b", "yar_rock_c", "yar_rock_d", "yar_rock_e", "yar_rock_f"]),
        ("New 1:1 Pixel-Art Reeds, Water Lilies, Woodland Ferns & 4-Stage Grain Crops",
         ["reeds_a", "reeds_b", "lily_a", "lily_b", "fern_a", "fern_b", "grain_0", "grain_1", "grain_2", "grain_3"]),
    ]
    W, H = 1480, 1280
    sheet = Image.new("RGBA", (W, H), (96, 128, 76, 255))
    dr = ImageDraw.Draw(sheet)
    y = 10
    for title, keys in rows:
        dr.rectangle([(0, y), (W, y + 22)], fill=(43, 58, 45, 255))
        dr.text((12, y + 5), title, fill=(255, 247, 220, 255))
        y += 28
        imgs = [(k, Image.open(os.path.join(SPRITES, k + ".png")).convert("RGBA")) for k in keys]
        # Scale large Yar oaks/tall trees down to their in-game display proportion in the review sheet
        scaled = []
        for k, im in imgs:
            sc = 0.72 if "oak" in k else (0.78 if "tall_a" in k else (0.68 if k in ("yar_bush_d", "yar_bush_e", "yar_rock_d") else (0.58 if k in ("yar_rock_e", "yar_rock_f") else 1.0)))
            big = im.resize((max(1, int(im.width * sc * Z)), max(1, int(im.height * sc * Z))), Image.NEAREST)
            scaled.append((k, big))
        max_h = max(b.height for _, b in scaled)
        x = 16
        for k, big in scaled:
            sheet.alpha_composite(big, (x, y + max_h - big.height))
            dr.text((x, y + max_h + 3), k, fill=(255, 250, 235, 255))
            x += max(big.width + 20, 88)
        y += max_h + 26
    sheet = sheet.crop((0, 0, W, min(H, y + 12)))
    dst = os.path.join(OUT, "vegetation_review.png")
    sheet.save(dst)
    print("Saved review sheet:", dst, sheet.size)


def main():
    man_path = os.path.join(SPRITES, "manifest.json")
    man = json.load(open(man_path))
    gens = {
        "reeds_a": lambda: make_reeds(0),
        "reeds_b": lambda: make_reeds(1),
        "lily_a": lambda: make_lily(0),
        "lily_b": lambda: make_lily(1),
        "fern_a": lambda: make_fern(0),
        "fern_b": lambda: make_fern(1),
        "grain_0": lambda: make_grain(0),
        "grain_1": lambda: make_grain(1),
        "grain_2": lambda: make_grain(2),
        "grain_3": lambda: make_grain(3),
    }
    for key, fn in gens.items():
        im = fn()
        fn_out = key + ".png"
        im.save(os.path.join(SPRITES, fn_out))
        man[key] = {"file": fn_out, "frames": 1, "w": im.width, "h": im.height}
        print(f"  {key:14s} -> {im.width}x{im.height}")
    with open(man_path, "w") as f:
        json.dump(man, f, indent=1)
    print("Updated manifest.json with", len(man), "entries.")
    make_review_sheet()


if __name__ == "__main__":
    main()
