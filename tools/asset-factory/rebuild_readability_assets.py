#!/usr/bin/env python3
"""
Commercial-Grade Visual Readability Asset Rebuilder for QUICKSILVER CRUCIBLE:
  1. High-contrast sculpted 47+9 Autotile Tilesets for all 4 Biomes (fixed slots 47/48/49-51/52-53/54-55)
  2. Horizontally seamless, non-obstructing 5-Layer Atmospheric Parallax Plates (L0..L4) for all 4 Biomes
     - Strict Dead Cells figure-ground value separation (dark muted backgrounds, zero fake ledges, zero L4 bars)
  3. Crisp borderless universal-icon touch_hud_sheet.png + hollow astrolabe joystick ring

Every generated PNG passes strictly through:
  quantize_palette.py (locked 48-color palette + binary alpha {0, 255})
  -> normal_map_sobel.py (tangent-space OpenGL *_n.png normal maps)
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import numpy as np
from PIL import Image

from generate_sprite import (
    BIT_E, BIT_N, BIT_NE, BIT_NW, BIT_S, BIT_SE, BIT_SW, BIT_W,
    C, add_1px_outline, canonical_47_masks, draw_thick_segment, put_px,
)
from quantize_palette import make_horizontal_seamless, quantize_rgba_array
from normal_map_sobel import generate_normal_map

ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/686e69c4-3969-4879-a663-28ff4e0daca9"
)
BACKDROP_SOURCES = {
    1: (ARTIFACT_DIR / "bg_biome01_slag_retorts_1798441745413.jpg", (18, 22, 34), 0.56),
    2: (ARTIFACT_DIR / "bg_biome02_vitriol_aqueducts_1798441757556.jpg", (11, 28, 28), 0.56),
    3: (ARTIFACT_DIR / "bg_biome03_clockwork_ossuary_1798441764784.jpg", (18, 20, 40), 0.56),
    4: (ARTIFACT_DIR / "bg_biome04_astral_athanor_1798441761767.jpg", (24, 14, 38), 0.58),
}

# Extra palette entries from src/data/palette.data.ts (100% locked 48-color set)
ACID_0 = (11, 31, 29, 255)      # #0B1F1D
ACID_1 = (18, 51, 47, 255)      # #12332F
ACID_2 = (27, 77, 70, 255)      # #1B4D46
ACID_3 = (38, 107, 96, 255)     # #266B60
ACID_4 = (50, 143, 125, 255)    # #328F7D
ACID_5 = (34, 197, 94, 255)     # #22C55E
ACID_6 = (60, 230, 130, 255)    # #3CE682
ACID_7 = (163, 230, 53, 255)    # #A3E635
AETHER_0 = (59, 7, 100, 255)    # #3B0764
AETHER_1 = (109, 40, 217, 255)  # #6D28D9
AETHER_2 = (168, 85, 247, 255)  # #A855F7


def fill_rect(arr: np.ndarray, x0: int, y0: int, w: int, h: int, col: tuple[int, int, int, int]) -> None:
    hh, ww, _ = arr.shape
    xa, ya = max(0, x0), max(0, y0)
    xb, yb = min(ww, x0 + w), min(hh, y0 + h)
    if xa < xb and ya < yb:
        arr[ya:yb, xa:xb] = col


def fill_disc(arr: np.ndarray, cx: float, cy: float, r: float, col: tuple[int, int, int, int]) -> None:
    ri = int(math.ceil(r))
    r2 = r * r
    for dy in range(-ri, ri + 1):
        for dx in range(-ri, ri + 1):
            if dx * dx + dy * dy <= r2:
                put_px(arr, int(round(cx + dx)), int(round(cy + dy)), col)


def fill_ring(arr: np.ndarray, cx: float, cy: float, r_in: float, r_out: float, col: tuple[int, int, int, int]) -> None:
    ri = int(math.ceil(r_out))
    ri2, ro2 = r_in * r_in, r_out * r_out
    for dy in range(-ri, ri + 1):
        for dx in range(-ri, ri + 1):
            d2 = dx * dx + dy * dy
            if ri2 <= d2 <= ro2:
                put_px(arr, int(round(cx + dx)), int(round(cy + dy)), col)


def save_quantized_pair(arr: np.ndarray, out_png: Path, keep_opaque_bg: bool = False, strength: float = 2.4, wrap_x: bool = False) -> None:
    quant = quantize_rgba_array(arr.astype(np.float32), dither_strength=0.0, keep_opaque_bg=keep_opaque_bg)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(quant, mode="RGBA").save(out_png)
    normal_png = out_png.with_name(f"{out_png.stem}_n.png")
    generate_normal_map(out_png, normal_png, strength=strength, wrap_x=wrap_x)


# ==============================================================================
# 1. HIGH-CONTRAST SCULPTED 47+9 TILESETS FOR ALL 4 BIOMES
# ==============================================================================
TILE_THEMES = {
    "biome_01_slag_retort": {
        "key": "biome01_slag_tileset",
        "mortar": C["OUTLINE"],
        "core_dark": C["SLATE_1"],
        "core_mid": C["SLATE_2"],
        "brick_mid": C["SLATE_4"],
        "brick_hi": C["SLATE_5"],
        "top_rim": C["PORC_4"],        # Crisp high-contrast walkable horizon!
        "top_plate": C["BRASS_5"],
        "top_shadow": C["BRASS_2"],
        "side_edge": C["BRASS_4"],
        "side_inner": C["SLATE_3"],
        "rivet": C["GOLD"],
        "grate_glow": C["EMBER_4"],
        "grate_hot": C["GOLD"],
        "plat_top": C["GOLD"],
        "plat_mid": C["BRASS_5"],
        "plat_dark": C["BRASS_2"],
    },
    "biome_02_vitriol_sewers": {
        "key": "biome02_vitriol_tileset",
        "mortar": C["OUTLINE"],
        "core_dark": ACID_0,
        "core_mid": ACID_1,
        "brick_mid": ACID_2,
        "brick_hi": ACID_3,
        "top_rim": ACID_6,
        "top_plate": ACID_4,
        "top_shadow": ACID_1,
        "side_edge": ACID_4,
        "side_inner": ACID_2,
        "rivet": ACID_7,
        "grate_glow": ACID_5,
        "grate_hot": ACID_7,
        "plat_top": ACID_7,
        "plat_mid": ACID_4,
        "plat_dark": C["BRASS_2"],
    },
    "biome_03_clockwork_ossuary": {
        "key": "biome03_ossuary_tileset",
        "mortar": C["OUTLINE"],
        "core_dark": C["SLATE_1"],
        "core_mid": C["SLATE_2"],
        "brick_mid": C["SLATE_4"],
        "brick_hi": C["BRASS_4"],
        "top_rim": C["GOLD"],
        "top_plate": C["BRASS_5"],
        "top_shadow": C["BRASS_1"],
        "side_edge": C["BRASS_5"],
        "side_inner": C["SLATE_3"],
        "rivet": C["PORC_4"],
        "grate_glow": C["CYAN"],
        "grate_hot": C["PORC_5"],
        "plat_top": C["PORC_4"],
        "plat_mid": C["GOLD"],
        "plat_dark": C["BRASS_2"],
    },
    "biome_04_crucible_apex": {
        "key": "biome04_apex_tileset",
        "mortar": C["OUTLINE"],
        "core_dark": C["SLATE_0"],
        "core_mid": AETHER_0,
        "brick_mid": C["SLATE_3"],
        "brick_hi": C["PORC_2"],
        "top_rim": C["PORC_5"],
        "top_plate": C["GOLD"],
        "top_shadow": C["CRIM_3"],
        "side_edge": C["PORC_3"],
        "side_inner": C["SLATE_2"],
        "rivet": C["GOLD"],
        "grate_glow": C["CRIM_6"],
        "grate_hot": C["PORC_5"],
        "plat_top": C["PORC_5"],
        "plat_mid": C["PORC_2"],
        "plat_dark": C["BRASS_3"],
    },
}


def render_ashlar_base(th: dict, is_exposed_top: bool, is_interior_alt: bool = False) -> np.ndarray:
    """Renders organic hand-dressed dark stone masonry with crisp mortar & subtle bevel lighting."""
    cell = np.zeros((16, 16, 4), dtype=np.uint8)
    # 3 asymmetric stone courses (5px, 5px, 6px) feel far more handcrafted than uniform 4px bricks
    courses = [(0, 5, 0), (5, 10, 5), (10, 16, 2)]
    for c_idx, (y0, y1, offset) in enumerate(courses):
        for y in range(y0, y1):
            is_bottom_seam = (y == y1 - 1)
            for x in range(16):
                bx = (x + offset) % 10
                if is_bottom_seam or bx == 9:
                    cell[y, x] = th["mortar"]
                elif y == y0 and bx < 8:
                    cell[y, x] = th["brick_hi"] if (is_exposed_top or (c_idx + x // 10) % 2 == 0) else th["brick_mid"]
                elif y == y0 + 1:
                    cell[y, x] = th["brick_mid"] if (c_idx + (x + offset) // 10) % 2 == 0 else th["core_mid"]
                elif y == y1 - 2:
                    cell[y, x] = th["core_dark"]
                else:
                    cell[y, x] = th["core_mid"] if ((x * 3 + y * 5) % 7 != 0) else th["core_dark"]

    if is_interior_alt:
        # Subtle carved architectural medallion / weathered inset — STRICTLY interior (no outer borders!)
        fill_rect(cell, 4, 4, 8, 8, th["core_dark"])
        fill_rect(cell, 5, 5, 6, 6, th["core_mid"])
        put_px(cell, 5, 5, th["brick_hi"])
        put_px(cell, 10, 5, th["brick_mid"])
        put_px(cell, 7, 7, th["side_edge"])
        put_px(cell, 8, 8, th["side_edge"])
    return cell


def render_autotile_cell(biome_id: str, mask: int, alt_inlay: bool = False) -> np.ndarray:
    th = TILE_THEMES[biome_id]
    has_n = (mask & BIT_N) != 0
    has_e = (mask & BIT_E) != 0
    has_s = (mask & BIT_S) != 0
    has_w = (mask & BIT_W) != 0

    cell = render_ashlar_base(th, is_exposed_top=(not has_n), is_interior_alt=alt_inlay)

    # Exposed North (walkable surface): Unmistakable high-contrast 4px sculpted cap!
    if not has_n:
        for x in range(16):
            cell[0, x] = C["OUTLINE"]
            cell[1, x] = th["top_rim"] if (x % 5 != 4) else th["top_plate"]
            cell[2, x] = th["top_plate"]
            cell[3, x] = th["top_shadow"]
            cell[4, x] = th["mortar"] if x % 2 == 0 else th["core_dark"]
            if x in (2, 8, 14):
                cell[2, x] = th["rivet"]

    # Exposed South (ceiling underside): Dark recessed cornice
    if not has_s:
        for x in range(16):
            cell[15, x] = C["OUTLINE"]
            cell[14, x] = th["top_shadow"]
            cell[13, x] = th["side_inner"]
            if x in (3, 12):
                cell[14, x] = th["side_edge"]

    # Exposed West (left vertical edge): Bold metallic/stone trim + dark interior bevel
    if not has_w:
        for y in range(16):
            cell[y, 0] = C["OUTLINE"]
            if 0 < y < 15:
                cell[y, 1] = th["side_edge"] if (has_n or y > 3) else th["top_rim"]
                cell[y, 2] = th["side_inner"] if y > 3 else cell[y, 2]
            if y in (5, 11) and (has_n or y > 3):
                cell[y, 1] = th["rivet"]

    # Exposed East (right vertical edge)
    if not has_e:
        for y in range(16):
            cell[y, 15] = C["OUTLINE"]
            if 0 < y < 15:
                cell[y, 14] = th["side_edge"] if (has_n or y > 3) else th["top_rim"]
                cell[y, 13] = th["side_inner"] if y > 3 else cell[y, 13]
            if y in (5, 11) and (has_n or y > 3):
                cell[y, 14] = th["rivet"]

    # Inner concave corner rivets
    if has_n and has_w and not (mask & BIT_NW):
        fill_rect(cell, 0, 0, 3, 3, th["top_shadow"])
        put_px(cell, 1, 1, th["rivet"])
    if has_n and has_e and not (mask & BIT_NE):
        fill_rect(cell, 13, 0, 3, 3, th["top_shadow"])
        put_px(cell, 14, 1, th["rivet"])
    if has_s and has_w and not (mask & BIT_SW):
        fill_rect(cell, 0, 13, 3, 3, th["top_shadow"])
        put_px(cell, 1, 14, th["side_edge"])
    if has_s and has_e and not (mask & BIT_SE):
        fill_rect(cell, 13, 13, 3, 3, th["top_shadow"])
        put_px(cell, 14, 14, th["side_edge"])

    return cell


def render_special_cell(biome_id: str, slot_idx: int) -> np.ndarray:
    th = TILE_THEMES[biome_id]
    if slot_idx == 47:
        # FIXED: True 0xFF interior masonry accent — zero border edges!
        return render_autotile_cell(biome_id, 0xFF, alt_inlay=True)

    if slot_idx == 48:
        # Tasteful inlaid floor vent preserving the continuous top walkable lip!
        cell = render_autotile_cell(biome_id, BIT_E | BIT_W | BIT_S)
        fill_rect(cell, 2, 6, 12, 8, C["OUTLINE"])
        for x in range(3, 13, 3):
            fill_rect(cell, x, 7, 2, 6, th["grate_glow"])
            put_px(cell, x, 8, th["grate_hot"])
        return cell

    if slot_idx in (49, 50, 51):
        # UPGRADED 10px sculpted one-way catwalk grate (instantly distinct from solid walls & background!)
        cell = np.zeros((16, 16, 4), dtype=np.uint8)
        x0 = 1 if slot_idx == 49 else 0
        x1 = 15 if slot_idx == 51 else 16
        for x in range(x0, x1):
            cell[0, x] = C["OUTLINE"]
            cell[1, x] = th["plat_top"] if (x % 3 != 2) else C["PORC_5"]
            cell[2, x] = th["plat_mid"]
            cell[3, x] = th["plat_dark"]
            cell[4, x] = C["OUTLINE"]
        # Open diagonal truss brackets below y=5..9 so it reads clearly as "pass-through catwalk"
        for x in range(x0, x1):
            cell[9, x] = C["OUTLINE"] if (x % 4 != 3) else (0, 0, 0, 0)
            cell[8, x] = th["plat_dark"] if (x % 4 in (0, 1, 2)) else (0, 0, 0, 0)
        for bx in range(x0 + 1, x1 - 1, 4):
            put_px(cell, bx, 5, th["plat_mid"])
            put_px(cell, bx + 1, 6, th["plat_dark"])
            put_px(cell, bx + 2, 7, th["plat_mid"])
            put_px(cell, bx + 2, 5, th["plat_dark"])
            put_px(cell, bx, 7, th["plat_dark"])
        if slot_idx == 49:
            fill_rect(cell, 0, 0, 2, 10, C["OUTLINE"])
            fill_rect(cell, 1, 1, 1, 8, th["plat_mid"])
        if slot_idx == 51:
            fill_rect(cell, 14, 0, 2, 10, C["OUTLINE"])
            fill_rect(cell, 14, 1, 1, 8, th["plat_mid"])
        return cell

    if slot_idx in (52, 53):
        # FIXED: True continuous vertical climbable wall (BIT_N | BIT_S set -> NO horizontal top bar!)
        # 52 = left exposed face (climber clings on left), 53 = right exposed face
        mask = BIT_N | BIT_S | (BIT_E if slot_idx == 52 else BIT_W)
        cell = render_autotile_cell(biome_id, mask)
        rail_x = 1 if slot_idx == 52 else 14
        grip_x = 2 if slot_idx == 52 else 13
        for y in range(0, 16):
            cell[y, rail_x] = C["CYAN"] if (y % 4 in (0, 1)) else C["PORC_5"]
            cell[y, grip_x] = C["GOLD"] if (y % 4 == 1) else th["core_dark"]
        return cell

    # 54, 55: Breakable calcined floor with bold glowing orange/gold fissure cracks
    cell = render_autotile_cell(biome_id, BIT_E | BIT_W)
    cracks = [(2, 4), (3, 5), (4, 6), (5, 6), (6, 7), (7, 8), (8, 7), (9, 9), (10, 10), (11, 9), (12, 11), (13, 12)]
    for cx, cy in cracks:
        tx = cx if slot_idx == 54 else (15 - cx)
        put_px(cell, tx, cy, C["EMBER_4"])
        put_px(cell, tx, min(14, cy + 1), C["GOLD"])
        if cy > 4:
            put_px(cell, tx, cy - 1, C["OUTLINE"])
    return cell


def rebuild_all_tilesets(tilemaps_dir: Path) -> None:
    cols, rows = 8, 7
    masks = canonical_47_masks()
    special_names = {
        47: "solid_alt_masonry",
        48: "furnace_molten_grate",
        49: "oneway_grate_left",
        50: "oneway_grate_mid",
        51: "oneway_grate_right",
        52: "climb_wall_left",
        53: "climb_wall_right",
        54: "breakable_slag_left",
        55: "breakable_slag_right",
    }

    for biome_id, th in TILE_THEMES.items():
        sheet = np.zeros((rows * 16, cols * 16, 4), dtype=np.uint8)
        entries = []
        for idx, mask in enumerate(masks):
            r, c = divmod(idx, cols)
            sheet[r * 16 : (r + 1) * 16, c * 16 : (c + 1) * 16] = render_autotile_cell(biome_id, mask)
            entries.append({"index": idx, "kind": "autotile47", "bitmask": mask, "x": c * 16, "y": r * 16})
        for idx in range(47, 56):
            r, c = divmod(idx, cols)
            sheet[r * 16 : (r + 1) * 16, c * 16 : (c + 1) * 16] = render_special_cell(biome_id, idx)
            entries.append({"index": idx, "kind": special_names[idx], "x": c * 16, "y": r * 16})

        key = th["key"]
        save_quantized_pair(sheet, tilemaps_dir / f"{key}.png", keep_opaque_bg=False, strength=2.6, wrap_x=False)
        (tilemaps_dir / f"{key}.json").write_text(
            json.dumps({
                "biomeId": biome_id,
                "tileSize": 16,
                "columns": cols,
                "rows": rows,
                "image": f"{key}.png",
                "normalMap": f"{key}_n.png",
                "tiles": entries,
            }, indent=2) + "\n",
            encoding="utf-8",
        )


# ==============================================================================
# 2. SEAMLESS ATMOSPHERIC 5-LAYER PARALLAX (ZERO FAKE LEDGES, ZERO L4 BLOCKING!)
# ==============================================================================
def draw_gothic_arch(
    arr: np.ndarray,
    cx: int,
    spring_y: int,
    half_w: int,
    arch_h: int,
    thick: int,
    col_body: tuple[int, int, int, int],
    col_rim: tuple[int, int, int, int],
    col_shadow: tuple[int, int, int, int] | None = None,
) -> None:
    """Draws a true curved Gothic pointed lancet arch with beveled pilasters & stone voussoirs."""
    h, w, _ = arr.shape
    sh = col_shadow if col_shadow is not None else C["OUTLINE"]
    # Vertical pilasters below spring line with stone banding & inner highlight rim
    for side in (-1, 1):
        px = cx + side * half_w
        x_start = px - thick // 2
        for dx_local in range(thick):
            gx = (x_start + dx_local) % w
            for y in range(spring_y, h):
                is_joint = (y - spring_y) % 18 == 0
                if is_joint:
                    arr[y, gx] = sh
                elif (side == -1 and dx_local == thick - 1) or (side == 1 and dx_local == 0):
                    arr[y, gx] = col_rim
                elif (side == -1 and dx_local == 0) or (side == 1 and dx_local == thick - 1):
                    arr[y, gx] = sh
                else:
                    arr[y, gx] = col_body
        # Sculpted spring-line capital collar
        for cx_local in range(-thick // 2 - 2, thick // 2 + 3):
            gx = (px + cx_local) % w
            for dy_local in range(-2, 3):
                gy = spring_y + dy_local
                if 0 <= gy < h:
                    arr[gy, gx] = col_rim if dy_local == -2 else (sh if dy_local == 2 else col_body)

    # True curved Gothic lancet ogive curve: dx = half_w * cos(ang)^1.15, dy = arch_h * sin(ang)^0.88
    steps = 96
    for i in range(steps + 1):
        t = i / steps
        ang = t * math.pi * 0.5
        dx = half_w * (math.cos(ang) ** 1.15)
        dy = arch_h * (math.sin(ang) ** 0.88)
        y = int(round(spring_y - dy))
        is_voussoir = (i % 10 == 0)
        for side in (-1, 1):
            x = int(round(cx + side * dx)) % w
            rad = thick * 0.5
            r_int = int(math.ceil(rad))
            for oy in range(-r_int, r_int + 1):
                gy = y + oy
                if not (0 <= gy < h):
                    continue
                for ox in range(-r_int, r_int + 1):
                    d = math.hypot(ox, oy)
                    if d <= rad:
                        gx = (x + ox) % w
                        if is_voussoir and d < rad - 1.0:
                            arr[gy, gx] = sh
                        elif oy > rad - 1.6:
                            arr[gy, gx] = col_rim
                        elif oy < -rad + 1.4:
                            arr[gy, gx] = sh
                        else:
                            arr[gy, gx] = col_body


def load_receded_l0_backdrop(biome_idx: int) -> np.ndarray | None:
    """Ingests generated AAA backdrop, applies atmospheric recession & horizontal seamless wrap."""
    src_path, shadow_rgb, brightness = BACKDROP_SOURCES[biome_idx]
    if not src_path.exists():
        return None
    raw = Image.open(src_path).convert("RGB")
    # Center-crop to 16:9 if needed, then downsample cleanly to 640x360
    rw, rh = raw.size
    target_ar = 640.0 / 360.0
    cur_ar = rw / float(rh)
    if cur_ar > target_ar + 0.01:
        new_w = int(round(rh * target_ar))
        x0 = (rw - new_w) // 2
        raw = raw.crop((x0, 0, x0 + new_w, rh))
    elif cur_ar < target_ar - 0.01:
        new_h = int(round(rw / target_ar))
        y0 = (rh - new_h) // 2
        raw = raw.crop((0, y0, rw, y0 + new_h))
    resized = raw.resize((640, 360), Image.Resampling.LANCZOS)
    rgb = np.array(resized, dtype=np.float32)

    # Dead Cells figure-ground atmospheric recession:
    # 1. Compress highlight peaks and push color toward deep biome atmosphere so gameplay silhouettes pop!
    shadow = np.array(shadow_rgb, dtype=np.float32)[None, None, :]
    rgb = rgb * brightness + shadow * (1.0 - brightness) * 0.72
    # 2. Gentle vertical atmospheric gradient: deepen top ceiling (y<55) and lower floor zone (y>260)
    y_coords = np.linspace(0.0, 1.0, 360, dtype=np.float32)[:, None, None]
    bottom_atten = np.where(y_coords > 0.68, 1.0 - (y_coords - 0.68) * 0.75, 1.0)
    top_atten = np.where(y_coords < 0.16, 0.78 + (y_coords / 0.16) * 0.22, 1.0)
    rgb = np.clip(rgb * bottom_atten * top_atten, 0.0, 255.0)

    rgba = np.zeros((360, 640, 4), dtype=np.float32)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = 255.0
    # Cross-fade horizontal seam cleanly for infinite TileSprite scrolling
    rgba = make_horizontal_seamless(rgba, blend_px=56)
    return rgba


def synth_clean_parallax(biome_idx: int, layer_idx: int) -> np.ndarray:
    """
    Strictly separates figure and ground:
      L0 (100% opaque): Value-receded atmospheric world painting (48-color quantized & seamless)
      L1: Airy mid-far architectural silhouettes (~16% coverage, recessed tones, zero fake ledges)
      L2: Wide-spaced curved Gothic vault piers & slender vertical conduits (~18% coverage, Light2D)
      L3: Delicate upper vaulted cornice & short chains STRICTLY in top 15% of frame (Light2D)
      L4: Peripheral-only ambient corner dust/ember motes (<2% coverage, ZERO vertical bars!)
    """
    w, h = 640, 360
    arr = np.zeros((h, w, 4), dtype=np.uint8)

    if biome_idx == 1:  # Slag Retorts
        bg0, bg1, bg2, bg3 = C["OUTLINE"], C["SLATE_0"], C["SLATE_1"], C["SLATE_2"]
        sil_dark, sil_mid, sil_hi = C["SLATE_0"], C["SLATE_1"], C["SLATE_2"]
        accent, warm = C["EMBER_1"], C["BRASS_2"]
    elif biome_idx == 2:  # Vitriol Aqueducts
        bg0, bg1, bg2, bg3 = C["OUTLINE"], ACID_0, ACID_1, ACID_1
        sil_dark, sil_mid, sil_hi = ACID_0, ACID_1, ACID_2
        accent, warm = ACID_3, ACID_4
    elif biome_idx == 3:  # Clockwork Ossuary
        bg0, bg1, bg2, bg3 = C["OUTLINE"], C["SLATE_0"], C["SLATE_1"], C["SLATE_2"]
        sil_dark, sil_mid, sil_hi = C["SLATE_0"], C["SLATE_1"], C["SLATE_3"]
        accent, warm = C["BRASS_2"], C["CYAN"]
    else:  # Astral Athanor
        bg0, bg1, bg2, bg3 = C["OUTLINE"], C["SLATE_0"], AETHER_0, C["CRIM_0"]
        sil_dark, sil_mid, sil_hi = C["SLATE_0"], AETHER_0, C["SLATE_2"]
        accent, warm = C["CRIM_3"], C["BRASS_3"]

    if layer_idx == 0:
        receded = load_receded_l0_backdrop(biome_idx)
        if receded is not None:
            return receded
        # Fallback procedural L0 if artifact images are absent
        for y in range(h):
            arr[y, :] = bg0 if y < 100 else (bg1 if y < 200 else (bg2 if y < 290 else bg3))
        return arr

    if layer_idx == 1:
        # L1: Subtle airy distant silhouettes (~14-18% coverage) so L0 painting breathes!
        if biome_idx == 1:
            for cx, top_y, cw in [(84, 72, 22), (264, 108, 18), (448, 66, 26)]:
                fill_rect(arr, cx - cw // 2, top_y, cw, h - top_y, sil_mid)
                fill_rect(arr, cx - cw // 2 - 3, top_y, cw + 6, 4, sil_hi)
                fill_rect(arr, cx - 1, top_y + 10, 2, h - top_y - 10, sil_dark)
                fill_rect(arr, cx - 2, top_y + 38, 4, 12, accent)
        elif biome_idx == 2:
            for wx in (110, 320, 530):
                fill_rect(arr, wx - 12, 98, 24, h - 98, sil_mid)
                fill_rect(arr, wx - 15, 98, 30, 6, sil_hi)
                fill_rect(arr, wx - 2, 126, 4, h - 126, ACID_2)
                for y in range(132, h - 16, 16):
                    fill_rect(arr, wx - 1, y, 2, 5, ACID_4)
        elif biome_idx == 3:
            for gx, gy, gr in [(140, 160, 48), (460, 140, 54)]:
                fill_ring(arr, gx, gy, gr * 0.74, gr, sil_mid)
                fill_ring(arr, gx, gy, gr * 0.82, gr * 0.89, sil_hi)
                fill_disc(arr, gx, gy, gr * 0.14, sil_hi)
                for deg in range(0, 360, 60):
                    rad = math.radians(deg)
                    draw_thick_segment(arr, gx, gy, gx + gr * 0.76 * math.cos(rad), gy + gr * 0.76 * math.sin(rad), 1.6, sil_mid)
        else:
            fill_ring(arr, 320, 148, 86, 91, sil_hi)
            fill_ring(arr, 320, 148, 64, 67, C["BRASS_2"])
            for sx, sy, sw in [(96, 108, 14), (544, 100, 16)]:
                fill_rect(arr, sx - sw // 2, sy, sw, h - sy, sil_mid)
                fill_rect(arr, sx - sw // 2 + 2, sy, 2, h - sy, sil_hi)
        return arr

    if layer_idx == 2:
        # L2 (Light2D): Clean, wide-spaced curved Gothic lancet arches + slender vertical conduits (~16% coverage)
        for ax in (160, 480):
            draw_gothic_arch(arr, ax, 128, 134, 72, 9, sil_mid, sil_hi, sil_dark)
        # Slender riveted conduits tucked neatly alongside pier axes (x=26, 346)
        for px in (26, 346):
            fill_rect(arr, px - 4, 42, 8, h - 42, sil_dark)
            fill_rect(arr, px - 2, 42, 2, h - 42, warm)
            for py in range(74, h - 24, 54):
                fill_rect(arr, px - 6, py, 12, 4, sil_hi)
        return arr

    if layer_idx == 3:
        # L3 (Light2D): Delicate upper vaulted cornice & short hanging lanterns STRICTLY in top 14% (y = 0..50)
        fill_rect(arr, 0, 0, w, 10, sil_dark)
        fill_rect(arr, 0, 10, w, 2, sil_hi)
        for rx in range(0, w, 80):
            fill_rect(arr, rx, 0, 6, 15, sil_mid)
            put_px(arr, rx + 2, 12, warm)
        for cx, length in [(120, 28), (320, 22), (520, 30)]:
            for cy in range(12, 12 + length, 4):
                fill_rect(arr, cx - 1, cy, 2, 3, sil_hi)
            fill_disc(arr, cx, 12 + length + 3, 2.6, warm)
        return arr

    # L4 (Foreground depth 130): ZERO vertical bars, ZERO center occlusion!
    # Strictly delicate peripheral ambient dust/ember motes in top/bottom 16px edges (<1.5% area)
    for k in range(22):
        bx = (k * 29 + 11) % w
        by = (5 + (k * 7) % 12) if (k % 2 == 0) else (h - 16 + (k * 5) % 10)
        col = warm if k % 3 == 0 else sil_hi
        fill_disc(arr, bx, by, 1.5 if k % 4 == 0 else 1.0, col)
    return arr


def rebuild_all_parallax(tilemaps_dir: Path) -> None:
    prefixes = {1: "biome01_parallax_L", 2: "biome02_parallax_L", 3: "biome03_parallax_L", 4: "biome04_parallax_L"}
    for b_idx, prefix in prefixes.items():
        for l_idx in range(5):
            arr = synth_clean_parallax(b_idx, l_idx)
            out_png = tilemaps_dir / f"{prefix}{l_idx}.png"
            dither = 0.48 if l_idx == 0 else 0.0
            quant = quantize_rgba_array(arr.astype(np.float32), dither_strength=dither, keep_opaque_bg=(l_idx == 0))
            out_png.parent.mkdir(parents=True, exist_ok=True)
            Image.fromarray(quant, mode="RGBA").save(out_png)
            normal_png = out_png.with_name(f"{out_png.stem}_n.png")
            generate_normal_map(out_png, normal_png, strength=(1.5 if l_idx == 0 else 1.8), wrap_x=True)


# ==============================================================================
# 3. CRISP BORDERLESS UNIVERSAL TOUCH HUD SHEET (256x96) + HOLLOW JOYSTICK
# ==============================================================================
def render_clean_touch_icon(slot: int) -> np.ndarray:
    """Renders 32x32 borderless high-contrast universal icons (no ugly baked-in octagon frame)."""
    body = np.zeros((32, 32, 4), dtype=np.uint8)

    if slot == 0:
        # Primary Attack: Bold crossed gleaming blade + crimson arc
        draw_thick_segment(body, 7, 25, 12, 20, 2.0, C["BRASS_4"], C["GOLD"])
        draw_thick_segment(body, 10, 17, 15, 22, 1.5, C["GOLD"], C["PORC_5"])
        draw_thick_segment(body, 13, 19, 25, 7, 2.4, C["PORC_3"], C["PORC_5"])
        for a in range(-45, 35, 8):
            rad = math.radians(a)
            put_px(body, int(round(14 + 12 * math.cos(rad))), int(round(16 + 12 * math.sin(rad))), C["CRIM_6"])
    elif slot == 1:
        # Secondary / Parry: Sculpted heater shield with bright golden parry glint
        for y in range(6, 26):
            hw = 9 if y < 16 else max(1, int(round(9 * (1.0 - (y - 15) / 11.0))))
            for x in range(16 - hw, 16 + hw):
                is_rim = (y in (6, 7) or x in (16 - hw, 15 + hw) or y >= 24)
                body[y, x] = C["GOLD"] if is_rim else (C["SLATE_5"] if x < 16 else C["SLATE_4"])
        draw_thick_segment(body, 16, 10, 16, 21, 1.3, C["CYAN"], C["PORC_5"])
        draw_thick_segment(body, 12, 14, 20, 14, 1.3, C["CYAN"], C["PORC_5"])
    elif slot == 2:
        # Dodge / Dash: Crisp universal aerodynamic double chevron + forward motion streaks
        draw_thick_segment(body, 13, 8, 22, 16, 2.4, C["CYAN"], C["PORC_5"])
        draw_thick_segment(body, 22, 16, 13, 24, 2.4, C["CYAN"], C["PORC_5"])
        draw_thick_segment(body, 7, 10, 14, 16, 2.0, C["PORC_3"], C["PORC_5"])
        draw_thick_segment(body, 14, 16, 7, 22, 2.0, C["PORC_3"], C["PORC_5"])
        draw_thick_segment(body, 5, 16, 10, 16, 1.2, C["CYAN"], C["PORC_4"])
    elif slot == 3:
        # Jump: Bold universal upward leap arrow + double-jump chevron
        draw_thick_segment(body, 16, 6, 7, 16, 2.4, C["PORC_4"], C["PORC_5"])
        draw_thick_segment(body, 16, 6, 25, 16, 2.4, C["PORC_4"], C["PORC_5"])
        draw_thick_segment(body, 16, 9, 16, 25, 2.2, C["PORC_3"], C["PORC_5"])
        draw_thick_segment(body, 10, 22, 16, 17, 1.5, C["CYAN"], C["PORC_4"])
        draw_thick_segment(body, 22, 22, 16, 17, 1.5, C["CYAN"], C["PORC_4"])
    elif slot == 4:
        # Skill 1 fallback: Radiant alchemy flask
        draw_thick_segment(body, 16, 6, 16, 11, 2.0, C["GOLD"], C["PORC_5"])
        fill_disc(body, 16, 19, 7.5, ACID_5)
        fill_disc(body, 14, 17, 3.0, ACID_7)
    elif slot == 5:
        # Skill 2 fallback: Golden clockwork gear
        fill_ring(body, 16, 16, 4.0, 8.5, C["GOLD"])
        for deg in range(0, 360, 45):
            rad = math.radians(deg)
            fill_disc(body, 16 + 10 * math.cos(rad), 16 + 10 * math.sin(rad), 2.2, C["BRASS_5"])
    elif slot == 6:
        # Heal Flask: Sculpted crimson life phial with unmistakable white + cross!
        fill_rect(body, 13, 5, 6, 3, C["GOLD"])
        fill_rect(body, 14, 8, 4, 3, C["PORC_3"])
        fill_disc(body, 16, 19, 8.2, C["CRIM_6"])
        fill_disc(body, 16, 19, 6.5, C["CRIM_7"])
        # High-contrast white health cross centered on flask
        fill_rect(body, 15, 15, 2, 8, C["PORC_5"])
        fill_rect(body, 12, 18, 8, 2, C["PORC_5"])
    else:
        # Interact: Radiant golden four-point alchemy star + hand/beacon ring
        draw_thick_segment(body, 16, 5, 16, 27, 1.8, C["GOLD"], C["PORC_5"])
        draw_thick_segment(body, 5, 16, 27, 16, 1.8, C["GOLD"], C["PORC_5"])
        fill_disc(body, 16, 16, 4.5, C["PORC_5"])
        fill_ring(body, 16, 16, 8.5, 10.2, C["GOLD"])

    return add_1px_outline(body, C["OUTLINE"])


def rebuild_touch_hud_sheet(atlases_dir: Path) -> None:
    sheet = np.zeros((96, 256, 4), dtype=np.uint8)
    for slot in range(8):
        sheet[0:32, slot * 32 : (slot + 1) * 32] = render_clean_touch_icon(slot)

    # Row 1..2 Left (64x64): HOLLOW translucent-feel Astrolabe ring (transparent interior!)
    ring = np.zeros((64, 64, 4), dtype=np.uint8)
    for y in range(64):
        for x in range(64):
            dx, dy = x - 31.5, y - 31.5
            r = math.hypot(dx, dy)
            if 26.5 <= r <= 30.2:
                if r >= 29.4 or r <= 27.2:
                    ring[y, x] = C["OUTLINE"]
                else:
                    ang = int(round(math.degrees(math.atan2(dy, dx)))) % 90
                    ring[y, x] = C["GOLD"] if ang in (0, 1, 89) else C["PORC_2"]
            elif 17.5 <= r <= 18.6 and ((x + y) % 4 == 0):
                ring[y, x] = C["SLATE_5"]
    # Cardinal directional chevrons
    for px, py in [(31, 4), (32, 4), (31, 59), (32, 59), (4, 31), (4, 32), (59, 31), (59, 32)]:
        put_px(ring, px, py, C["GOLD"])
    sheet[32:96, 0:64] = ring

    # Row 1..2 Next (64x64): Sleek luminous mercury thumb orb
    knob = np.zeros((64, 64, 4), dtype=np.uint8)
    for y in range(64):
        for x in range(64):
            dx, dy = x - 31.5, y - 31.5
            r = math.hypot(dx, dy)
            if r <= 12.2:
                if r >= 11.0:
                    knob[y, x] = C["OUTLINE"]
                elif r >= 9.0:
                    knob[y, x] = C["GOLD"] if dy < 0 else C["BRASS_4"]
                elif math.hypot(dx + 2.8, dy + 2.8) <= 3.6:
                    knob[y, x] = C["PORC_5"]
                elif r <= 6.8:
                    knob[y, x] = C["CYAN"]
                else:
                    knob[y, x] = C["PORC_3"]
    sheet[32:96, 64:128] = knob

    save_quantized_pair(sheet, atlases_dir / "touch_hud_sheet.png", keep_opaque_bg=False, strength=2.2, wrap_x=False)


def main() -> None:
    root = Path(__file__).resolve().parents[2]
    tilemaps_dir = root / "public/assets/tilemaps"
    atlases_dir = root / "public/assets/atlases"
    rebuild_all_tilesets(tilemaps_dir)
    rebuild_all_parallax(tilemaps_dir)
    rebuild_touch_hud_sheet(atlases_dir)
    print("✅ Rebuilt all 4 high-contrast tilesets, 20 clean seamless parallax layers & crisp touch HUD sheet (+ *_n.png)!")


if __name__ == "__main__":
    main()
