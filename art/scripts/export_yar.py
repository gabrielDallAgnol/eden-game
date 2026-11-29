#!/usr/bin/env python3
"""Cut the cells Eden uses from Yar's CC-BY 3.0 outside tileset into assets/sprites (one still each).

    python3 art/scripts/export_yar.py

The colours are left as drawn; the game maps them onto its own ramps per season (src/sprites.js).
Uses only Python stdlib + Pillow (no numpy required).
"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "art", "third_party", "yar_iso_64x64_outside.png")
DST = os.path.join(ROOT, "assets", "sprites")

# key -> (col0, row0, col1, row1) in 64 px tiles on yar_iso_64x64_outside.png
BOXES = {
    # Existing Phase 0 exports
    "yar_bush_a": (8, 12, 9, 13),
    "yar_bush_b": (7, 12, 8, 13),
    "yar_bush_c": (0, 12, 1, 13),
    "yar_grass_a": (8, 11, 9, 12),
    "yar_grass_b": (0, 11, 1, 12),
    "yar_rock_a": (7, 6, 8, 7),
    "yar_rock_b": (8, 6, 9, 7),
    "yar_rock_c": (9, 6, 10, 7),
    # Phase 3: Conifer pines, extra deciduous trees (+ bare winter skeletons), fallen logs, bushes, boulders
    "yar_pine_a": (2, 12, 3, 14),
    "yar_pine_b": (3, 12, 4, 14),
    "yar_tall_a": (0, 13, 1, 16),
    "yar_tall_a_bare": (1, 13, 2, 16),
    "yar_tall_b": (2, 14, 3, 16),
    "yar_tall_b_bare": (3, 14, 4, 16),
    "yar_oak": (7, 13, 10, 16),
    "yar_oak_bare": (4, 13, 7, 16),
    "yar_log_a": (4, 12, 5, 13),
    "yar_log_b": (5, 12, 6, 13),
    "yar_bush_d": (1, 12, 2, 13),
    "yar_bush_e": (9, 12, 10, 13),
    "yar_rock_d": (0, 7, 1, 8),
    "yar_rock_e": (1, 5, 2, 6),
    "yar_rock_f": (0, 5, 1, 6),
}


def main():
    sheet = Image.open(SRC).convert("RGBA")
    man_path = os.path.join(DST, "manifest.json")
    man = json.load(open(man_path))
    for key, (c0, r0, c1, r1) in BOXES.items():
        sub = sheet.crop((c0 * 64, r0 * 64, c1 * 64, r1 * 64)).copy()
        px = sub.load()
        w, h = sub.size
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                # Only remove very bright detached grass blades on yar_rock_d; keep rock interiors 100% solid
                if a < 128 or (key == "yar_rock_d" and g > r + 18 and g > b + 20):
                    px[x, y] = (0, 0, 0, 0)
                else:
                    px[x, y] = (r, g, b, 255)
        if key in ("yar_rock_d", "yar_rock_e", "yar_rock_f"):
            # Keep only the main connected boulder body so no stray 1-2px grass specks float around it
            seen = [[False] * w for _ in range(h)]
            best = []
            for sy in range(h):
                for sx in range(w):
                    if not seen[sy][sx] and px[sx, sy][3] > 0:
                        comp, stack = [], [(sx, sy)]
                        seen[sy][sx] = True
                        while stack:
                            cx, cy = stack.pop()
                            comp.append((cx, cy))
                            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                                if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 0:
                                    seen[ny][nx] = True
                                    stack.append((nx, ny))
                        if len(comp) > len(best):
                            best = comp
            keep = set(best)
            for y in range(h):
                for x in range(w):
                    if (x, y) not in keep:
                        px[x, y] = (0, 0, 0, 0)
        bb = sub.getbbox()
        if bb:
            sub = sub.crop(bb)
        sub.save(os.path.join(DST, key + ".png"))
        man[key] = {"file": key + ".png", "frames": 1, "w": sub.width, "h": sub.height}
        print(f"  {key:18s} -> {sub.width}x{sub.height}")
    with open(man_path, "w") as f:
        json.dump(man, f, indent=1)
    print("Updated manifest.json with", len(man), "entries.")


if __name__ == "__main__":
    main()
