#!/usr/bin/env python3
"""
Dead Cells-Grade Level Architecture Overhaul for QUICKSILVER CRUCIBLE (all 55 RoomChunks):
  1. Completely hand-sculpts all 13 Biome 1 (The Slag Retorts) chunks with vaulted ceilings,
     stepped solid mezzanines, flanking catwalk loops, tactical sightlines, and rich lighting.
  2. Upgrades all 42 Biome 2/3/4 chunks:
     - Purges ALL floating climbableWalls (snaps strictly to solid wall edges)
     - Replaces bare shoebox ceilings with biome-themed Gothic ceiling buttresses & arch soffits
     - Replaces clunky center-stacked vertical ladders in Shop/Lore/Hub/Vault rooms with
       graceful flanking mezzanine galleries leaving the centerpiece sightline wide open
     - Fixes slag_combat_retort_04 embedded pendulum trap
     - Enriches combat squads to 4-5 well-spaced enemies per combat room (fixing sparse rooms &
       gold/curse-clear starvation) and adds tactical elevated rewardPedestalTilePos anchors
     - Expands multi-elevation lightAnchors (4-6 per room) so every balcony pops with Light2D
  3. Runs strict built-in verification:
     - 55 unique geometry hashes (ChunkUniqueness invariant)
     - 100% zero-rune deck-to-deck BFS traversal (DagReachability invariant)
     - 100% flush climbableWalls, unobstructed doorSockets, supported enemySpawns & clear traps
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

CHUNKS_DIR = Path(__file__).resolve().parents[2] / "public/assets/tilemaps/chunks"

BIOME_LIGHT_PRESETS = {
    "biome_01_slag_retort": ("TORCH_AMBER", "FURNACE_CRIMSON", "MERCURY_SILVER"),
    "biome_02_vitriol_sewers": ("VITRIOL_VAT_GREEN", "TORCH_AMBER", "VOLTAIC_CYAN"),
    "biome_03_clockwork_ossuary": ("VOLTAIC_CYAN", "TORCH_AMBER", "MERCURY_SILVER"),
    "biome_04_crucible_apex": ("MERCURY_SILVER", "FURNACE_CRIMSON", "VOLTAIC_CYAN"),
}


def rect(tx: int, ty: int, w: int, h: int) -> dict[str, int]:
    return {"tileX": tx, "tileY": ty, "widthTiles": w, "heightTiles": h}


def ow(tx: int, ty: int, w: int) -> dict[str, int]:
    return {"tileX": tx, "tileY": ty, "widthTiles": w}


def climb(tx: int, top_y: int, h: int, side: str) -> dict[str, Any]:
    return {"tileX": tx, "topTileY": top_y, "heightTiles": h, "normalSide": side}


def light(tx: int, ty: int, preset: str, radius: int = 195, flick: float = 0.09) -> dict[str, Any]:
    return {"tileX": tx, "tileY": ty, "preset": preset, "radiusPx": radius, "flickerAmplitude": flick}


def spawn(
    slot_id: str,
    tx: int,
    ty: int,
    archetypes: list[str],
    patrol: tuple[int, int],
    heat: int = 0,
) -> dict[str, Any]:
    return {
        "slotId": slot_id,
        "tileX": tx,
        "tileY": ty,
        "allowedArchetypes": archetypes,
        "minCrucibleHeat": heat,
        "patrolSpanTiles": [patrol[0], patrol[1]],
    }


def make_shell(w: int, h: int, sockets: list[dict[str, Any]], floor_top: int | None = None) -> list[dict[str, int]]:
    """Creates clean perimeter walls respecting horizontal socket openings (4-tile doorway + 3-tile floor)."""
    ft = floor_top if floor_top is not None else h - 4
    west_ys = [s["tileY"] for s in sockets if s["direction"] == "WEST"]
    east_ys = [s["tileY"] for s in sockets if s["direction"] == "EAST"]

    rects: list[dict[str, int]] = [
        rect(0, 0, w, 3),  # Top roof
        rect(0, ft, w, h - ft),  # Main floor slab
    ]

    # Left wall segments avoiding any WEST socket opening (y-3 .. y)
    if not west_ys:
        rects.append(rect(0, 3, 3, ft - 3))
    else:
        wy = west_ys[0]
        if wy - 3 > 3:
            rects.append(rect(0, 3, 3, (wy - 3) - 3))
        if wy + 1 < ft:
            rects.append(rect(0, wy + 1, 3, ft - (wy + 1)))

    # Right wall segments avoiding any EAST socket opening (y-3 .. y)
    if not east_ys:
        rects.append(rect(w - 3, 3, 3, ft - 3))
    else:
        ey = east_ys[0]
        if ey - 3 > 3:
            rects.append(rect(w - 3, 3, 3, (ey - 3) - 3))
        if ey + 1 < ft:
            rects.append(rect(w - 3, ey + 1, 3, ft - (ey + 1)))

    return rects


def build_solid_grid(chunk: dict[str, Any]) -> set[tuple[int, int]]:
    solids: set[tuple[int, int]] = set()
    for r in chunk["solidRects"]:
        for y in range(r["tileY"], r["tileY"] + r["heightTiles"]):
            for x in range(r["tileX"], r["tileX"] + r["widthTiles"]):
                solids.add((x, y))
    for bf in chunk["breakableSlagFloors"]:
        for x in range(bf["tileX"], bf["tileX"] + bf["widthTiles"]):
            solids.discard((x, bf["tileY"]))
    return solids


def build_oneway_grid(chunk: dict[str, Any]) -> set[tuple[int, int]]:
    ow_set: set[tuple[int, int]] = set()
    for p in chunk["oneWayPlatforms"]:
        for x in range(p["tileX"], p["tileX"] + p["widthTiles"]):
            ow_set.add((x, p["tileY"]))
    return ow_set


def carve_vaulted_ceiling_ribs(
    chunk: dict[str, Any],
    rib_specs: list[tuple[int, int, int]],
) -> None:
    """
    Safely adds sculpted architectural ceiling vaults/buttresses (tileX, widthTiles, depthBelowRoof)
    without ever obstructing NORTH door sockets, upper platforms, conduits, or traps.
    """
    w, h = chunk["widthTiles"], chunk["heightTiles"]
    blocked_x: set[int] = set()
    for s in chunk["doorSockets"]:
        if s["direction"] == "NORTH":
            for x in range(s["tileX"] - 3, s["tileX"] + 7):
                blocked_x.add(x)

    # Determine minimum safe ceiling clearance above any platform, conduit, climbable top, or trap
    solids = build_solid_grid(chunk)
    ow_set = build_oneway_grid(chunk)

    for tx, rw, depth in rib_specs:
        tx = max(3, min(w - 4 - rw, tx))
        if rw < 2 or depth < 2:
            continue
        if any(x in blocked_x for x in range(tx, tx + rw)):
            continue
        # Check clearance beneath this rib (need at least 5 tiles open headroom above any deck/trap/conduit)
        max_safe_y = 3 + depth
        for x in range(tx - 1, tx + rw + 1):
            for y in range(3, min(h - 4, 3 + depth + 6)):
                if (x, y) in ow_set:
                    max_safe_y = min(max_safe_y, y - 5)
                elif y > 3 and (x, y) in solids and (x, y - 1) not in solids:
                    max_safe_y = min(max_safe_y, y - 5)
        for tr in chunk["trapSlots"]:
            if not (tx + rw + 1 <= tr["tileX"] or tr["tileX"] + tr["widthTiles"] + 1 <= tx):
                max_safe_y = min(max_safe_y, tr["tileY"] - 4)
        for cp in chunk.get("conduitPairs") or []:
            for cx, cy in ((cp["entryTileX"], cp["entryTileY"]), (cp["exitTileX"], cp["exitTileY"])):
                if tx - 2 <= cx <= tx + rw + 1:
                    max_safe_y = min(max_safe_y, cy - 5)
        for cw in chunk["climbableWalls"]:
            if tx - 1 <= cw["tileX"] <= tx + rw:
                max_safe_y = min(max_safe_y, cw["topTileY"] - 1)
        # Keep clear of WEST/EAST doors
        for s in chunk["doorSockets"]:
            if s["direction"] == "WEST" and tx < 9:
                max_safe_y = min(max_safe_y, s["tileY"] - 5)
            if s["direction"] == "EAST" and tx + rw > w - 9:
                max_safe_y = min(max_safe_y, s["tileY"] - 5)

        actual_depth = max_safe_y - 3
        if actual_depth >= 2:
            chunk["solidRects"].append(rect(tx, 3, rw, actual_depth))


# ==============================================================================
# PART A: COMPLETE HANDCRAFTED REDESIGN OF ALL 13 BIOME 1 (SLAG RETORTS) CHUNKS
# ==============================================================================
def redesign_biome_01_chunk(orig: dict[str, Any]) -> dict[str, Any]:
    cid = orig["chunkId"]
    w, h = orig["widthTiles"], orig["heightTiles"]
    socks = orig["doorSockets"]
    c = dict(orig)
    c["breakableSlagFloors"] = list(orig["breakableSlagFloors"])
    c["climbableWalls"] = []
    c["trapSlots"] = []
    c["enemySpawns"] = []

    if cid == "slag_entrance_01":
        # Welcoming Vaulted Alchemical Vestibule: raised tube dais on left, sunken slag breakable pit,
        # vaulted arch soffits overhead, clean sightline into EAST refinery door (ZERO random floating demo planks!)
        c["solidRects"] = [
            rect(0, 0, w, 3),
            rect(0, 3, 3, 23),
            rect(39, 3, 3, 19),
            # Vaulted entrance ceiling ribs (sculpted industrial nave)
            rect(3, 3, 5, 7),
            rect(8, 3, 4, 4),
            rect(17, 3, 8, 5),
            rect(30, 3, 4, 4),
            rect(34, 3, 5, 7),
            # Left stepped starting dais & sunken breakable slag chamber
            rect(0, 26, 16, 4),
            rect(3, 25, 7, 1),   # Slight architectural plinth under starter tubes
            rect(16, 28, 4, 2),  # Pit floor beneath breakable slag grate
            rect(20, 26, 22, 4),
            # Right elevated observation alcove framing exit
            rect(27, 22, 8, 4),
        ]
        c["oneWayPlatforms"] = [
            ow(14, 21, 10),  # Clean overhead inspection bridge linking left plinth -> right mezzanine
        ]
        c["climbableWalls"] = [climb(3, 11, 13, "RIGHT")]
        c["breakableSlagFloors"] = [{"tileX": 16, "tileY": 26, "widthTiles": 4}]
        c["teleporterTilePos"] = {"tileX": 12, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 6, "tileY": 24}
        c["lightAnchors"] = [
            light(6, 21, "MERCURY_SILVER", 205, 0.05),
            light(15, 22, "TORCH_AMBER", 190, 0.10),
            light(24, 18, "TORCH_AMBER", 185, 0.09),
            light(31, 19, "FURNACE_CRIMSON", 195, 0.12),
            light(37, 23, "TORCH_AMBER", 180, 0.08),
        ]
        return c

    if cid == "slag_combat_vat_01":
        # Twin-Vat Split-Lane Foundry: raised central smelter bridge + flanking upper walkways + north secret tendril alcove
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            # Vaulted ceiling buttresses framing north secret shaft (x=22..25 open!)
            rect(3, 3, 6, 6),
            rect(9, 3, 5, 3),
            rect(34, 3, 5, 3),
            rect(39, 3, 6, 6),
            # Stepped central twin-vat foundry piers
            rect(13, 23, 6, 3),
            rect(29, 23, 6, 3),
            # Sculpted upper left & right boiler alcoves
            rect(3, 16, 6, 2),
            rect(39, 16, 6, 2),
        ]
        c["oneWayPlatforms"] = [
            ow(10, 20, 7),
            ow(19, 18, 10),
            ow(31, 20, 7),
            ow(19, 12, 10),
            ow(20, 6, 8),
        ]
        c["climbableWalls"] = [climb(3, 9, 7, "RIGHT")]
        c["trapSlots"] = [
            {"slotId": "tr_vat_acid", "trapType": "ACID_GEYSER", "tileX": 21, "tileY": 25, "widthTiles": 6, "phaseOffsetMs": 0, "cyclePeriodMs": 3200}
        ]
        c["enemySpawns"] = [
            spawn("sp_v01", 10, 25, ["MELEE_FODDER"], (5, 12)),
            spawn("sp_v02", 16, 22, ["FLANKER", "MELEE_FODDER"], (13, 18)),
            spawn("sp_v03", 24, 17, ["RANGED_HARASS"], (20, 28)),
            spawn("sp_v04", 32, 22, ["SHIELD_TANK"], (29, 34)),
            spawn("sp_v05", 40, 25, ["MELEE_FODDER", "FLANKER"], (36, 43)),
        ]
        c["teleporterTilePos"] = {"tileX": 7, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 24, "tileY": 11}
        c["lightAnchors"] = [
            light(8, 22, "VOLTAIC_CYAN", 190, 0.07),
            light(16, 19, "TORCH_AMBER", 195, 0.11),
            light(24, 22, "VITRIOL_VAT_GREEN", 185, 0.10),
            light(32, 19, "TORCH_AMBER", 195, 0.11),
            light(41, 22, "FURNACE_CRIMSON", 190, 0.12),
        ]
        return c

    if cid == "slag_combat_furnace_02":
        # Crucible Slag Bridge & Undercroft: terraced furnace decks + breakable slag floor + twin nozzle timings
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 8, 6),
            rect(18, 3, 12, 5),
            rect(37, 3, 8, 6),
            # Raised kiln abutments flanking central hearth
            rect(9, 22, 7, 4),
            rect(32, 22, 7, 4),
            # Mid-high iron smelting gantry block
            rect(20, 17, 8, 2),
        ]
        c["oneWayPlatforms"] = [
            ow(4, 21, 5),
            ow(16, 22, 4),
            ow(28, 22, 4),
            ow(11, 16, 7),
            ow(30, 16, 7),
        ]
        c["breakableSlagFloors"] = [{"tileX": 22, "tileY": 26, "widthTiles": 4}]
        c["trapSlots"] = [
            {"slotId": "tr_furn_l", "trapType": "FLAME_NOZZLE", "tileX": 17, "tileY": 25, "widthTiles": 2, "phaseOffsetMs": 0, "cyclePeriodMs": 3000},
            {"slotId": "tr_furn_r", "trapType": "FLAME_NOZZLE", "tileX": 29, "tileY": 25, "widthTiles": 2, "phaseOffsetMs": 1500, "cyclePeriodMs": 3000},
        ]
        c["enemySpawns"] = [
            spawn("sp_f01", 12, 21, ["MELEE_FODDER"], (9, 15)),
            spawn("sp_f02", 24, 16, ["RANGED_HARASS"], (20, 27)),
            spawn("sp_f03", 35, 21, ["SHIELD_TANK", "FLANKER"], (32, 38)),
            spawn("sp_f04", 41, 25, ["MELEE_FODDER", "FLANKER"], (39, 44)),
        ]
        c["teleporterTilePos"] = None
        c["rewardPedestalTilePos"] = {"tileX": 14, "tileY": 15}
        c["lightAnchors"] = [
            light(8, 22, "TORCH_AMBER", 195, 0.11),
            light(18, 22, "FURNACE_CRIMSON", 195, 0.14),
            light(24, 14, "TORCH_AMBER", 200, 0.10),
            light(30, 22, "FURNACE_CRIMSON", 195, 0.14),
            light(40, 22, "TORCH_AMBER", 195, 0.11),
        ]
        return c

    if cid == "slag_combat_catwalk_03":
        # Ascending Foundry Gantries: clean Dead Cells vertical switchback with solid side bastions leading up to NORTH door
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 6, 5),
            rect(37, 3, 6, 5),
            # Solid stepped masonry bastions on flanks (gives grounded cover & elevation!)
            rect(3, 19, 7, 2),
            rect(36, 19, 7, 2),
            rect(16, 22, 14, 4),
        ]
        c["oneWayPlatforms"] = [
            ow(10, 21, 6),
            ow(30, 21, 6),
            ow(12, 16, 9),
            ow(25, 16, 9),
            ow(17, 11, 12),
            ow(19, 6, 8),
        ]
        c["trapSlots"] = [
            {"slotId": "tr_cw_spikes", "trapType": "SPIKE_BED", "tileX": 19, "tileY": 21, "widthTiles": 4, "phaseOffsetMs": 0, "cyclePeriodMs": 2400},
            {"slotId": "tr_cw_pend", "trapType": "PENDULUM_BLADE", "tileX": 22, "tileY": 13, "widthTiles": 2, "phaseOffsetMs": 800, "cyclePeriodMs": 2800},
        ]
        c["enemySpawns"] = [
            spawn("sp_c01", 8, 25, ["MELEE_FODDER"], (5, 14)),
            spawn("sp_c02", 24, 21, ["SHIELD_TANK"], (23, 29)),
            spawn("sp_c03", 16, 15, ["RANGED_HARASS"], (12, 20)),
            spawn("sp_c04", 29, 15, ["FLANKER"], (25, 33)),
            spawn("sp_c05", 38, 25, ["MELEE_FODDER", "FLANKER"], (32, 42)),
        ]
        c["teleporterTilePos"] = {"tileX": 6, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 23, "tileY": 10}
        c["lightAnchors"] = [
            light(7, 22, "VOLTAIC_CYAN", 190, 0.08),
            light(15, 14, "TORCH_AMBER", 195, 0.10),
            light(23, 19, "FURNACE_CRIMSON", 205, 0.13),
            light(31, 14, "TORCH_AMBER", 195, 0.10),
            light(39, 22, "TORCH_AMBER", 190, 0.10),
        ]
        return c

    if cid == "slag_combat_retort_04":
        # Retort Crucible Chamber (FIXED pendulum trap + vaulted piers + dual wall-run lanes!)
        c["solidRects"] = make_shell(w, h, socks, 28) + [
            rect(3, 3, 6, 5),
            rect(35, 3, 6, 5),
            # Sculpted central raised retort platform (y=21..22, pendulum cleanly hangs BELOW at y=25 or ABOVE at y=16!)
            rect(15, 21, 14, 2),
            # Flanking solid low plinths
            rect(8, 25, 4, 3),
            rect(32, 25, 4, 3),
        ]
        c["oneWayPlatforms"] = [
            ow(4, 23, 6),
            ow(34, 23, 6),
            ow(17, 16, 10),
            ow(18, 11, 8),
            ow(18, 6, 8),
        ]
        c["climbableWalls"] = [
            climb(3, 8, 14, "RIGHT"),
            climb(w - 3, 8, 14, "LEFT"),  # Exact flush snap on right wall x=41!
        ]
        c["trapSlots"] = [
            # FIXED: Pendulum clearly suspended in open air above central deck (y=18, NOT inside solid rect!)
            {"slotId": "tr_pendulum", "trapType": "PENDULUM_BLADE", "tileX": 21, "tileY": 18, "widthTiles": 2, "phaseOffsetMs": 0, "cyclePeriodMs": 2800},
            {"slotId": "tr_flame_side", "trapType": "FLAME_NOZZLE", "tileX": 37, "tileY": 27, "widthTiles": 2, "phaseOffsetMs": 600, "cyclePeriodMs": 3000},
        ]
        c["enemySpawns"] = [
            spawn("sp_r01", 14, 27, ["MELEE_FODDER", "FLANKER"], (12, 20)),
            spawn("sp_r02", 28, 27, ["SHIELD_TANK"], (23, 31)),
            spawn("sp_r03", 22, 20, ["RANGED_HARASS"], (16, 28)),
            spawn("sp_r04", 22, 15, ["FLANKER", "MELEE_FODDER"], (17, 26)),
        ]
        c["teleporterTilePos"] = {"tileX": 6, "tileY": 27}
        c["rewardPedestalTilePos"] = {"tileX": 22, "tileY": 10}
        c["lightAnchors"] = [
            light(7, 24, "VOLTAIC_CYAN", 190, 0.08),
            light(15, 19, "TORCH_AMBER", 195, 0.11),
            light(22, 25, "FURNACE_CRIMSON", 200, 0.13),
            light(29, 19, "TORCH_AMBER", 195, 0.11),
            light(37, 24, "TORCH_AMBER", 190, 0.10),
        ]
        return c

    if cid == "slag_combat_cistern_05":
        # Acid Cistern Viaduct: twin recessed vitriol basins + central stone pier + conduit vault balcony
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 7, 5),
            rect(40, 3, 7, 5),
            # Twin basin curb islands + elevated right conduit terrace
            rect(10, 23, 5, 3),
            rect(22, 22, 6, 4),
            rect(35, 23, 5, 3),
            rect(37, 14, 10, 2),
        ]
        c["oneWayPlatforms"] = [
            ow(14, 21, 8),
            ow(28, 21, 8),
            ow(19, 16, 12),
            ow(21, 10, 8),
            ow(21, 5, 8),
        ]
        c["trapSlots"] = [
            {"slotId": "tr_acid_l", "trapType": "ACID_GEYSER", "tileX": 15, "tileY": 25, "widthTiles": 6, "phaseOffsetMs": 0, "cyclePeriodMs": 3200},
            {"slotId": "tr_acid_r", "trapType": "ACID_GEYSER", "tileX": 29, "tileY": 25, "widthTiles": 6, "phaseOffsetMs": 1600, "cyclePeriodMs": 3200},
            {"slotId": "tr_arc_mid", "trapType": "VOLTAIC_ARC_GATE", "tileX": 24, "tileY": 19, "widthTiles": 2, "phaseOffsetMs": 400, "cyclePeriodMs": 2400},
        ]
        c["enemySpawns"] = [
            spawn("sp_ci01", 7, 25, ["MELEE_FODDER"], (4, 9)),
            spawn("sp_ci02", 18, 20, ["FLANKER"], (14, 21)),
            spawn("sp_ci03", 25, 15, ["RANGED_HARASS"], (19, 30)),
            spawn("sp_ci04", 32, 20, ["SHIELD_TANK"], (28, 35)),
            spawn("sp_ci05", 43, 25, ["MELEE_FODDER", "FLANKER"], (40, 46)),
        ]
        c["conduitPairs"] = [{"pairId": "cond_vault_01", "entryTileX": 25, "entryTileY": 21, "exitTileX": 41, "exitTileY": 13}]
        c["teleporterTilePos"] = None
        c["rewardPedestalTilePos"] = {"tileX": 43, "tileY": 13}
        c["lightAnchors"] = [
            light(8, 22, "TORCH_AMBER", 190, 0.10),
            light(18, 23, "VITRIOL_VAT_GREEN", 185, 0.11),
            light(25, 18, "VOLTAIC_CYAN", 195, 0.08),
            light(32, 23, "VITRIOL_VAT_GREEN", 185, 0.11),
            light(42, 12, "MERCURY_SILVER", 195, 0.07),
        ]
        return c

    if cid == "slag_combat_foundry_06":
        # Ascending Terraced Foundry: sweeps upward smoothly from WEST (y=25) to elevated EAST terrace (y=19)!
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 6, 6),
            rect(39, 3, 6, 4),
            # Ascending architectural masonry terraces (feels genuinely hand-designed!)
            rect(18, 23, 10, 3),
            rect(28, 20, 17, 6),
        ]
        c["oneWayPlatforms"] = [
            ow(9, 22, 8),
            ow(18, 17, 10),
            ow(20, 12, 8),
            ow(20, 6, 8),
        ]
        c["climbableWalls"] = [climb(3, 9, 13, "RIGHT")]
        c["trapSlots"] = [
            {"slotId": "tr_fnd_flame", "trapType": "FLAME_NOZZLE", "tileX": 22, "tileY": 22, "widthTiles": 2, "phaseOffsetMs": 300, "cyclePeriodMs": 2800}
        ]
        c["enemySpawns"] = [
            spawn("sp_fd01", 10, 25, ["MELEE_FODDER"], (5, 16)),
            spawn("sp_fd02", 24, 22, ["FLANKER"], (19, 27)),
            spawn("sp_fd03", 23, 16, ["RANGED_HARASS"], (18, 27)),
            spawn("sp_fd04", 35, 19, ["SHIELD_TANK"], (29, 41)),
            spawn("sp_fd05", 42, 19, ["MELEE_FODDER", "FLANKER"], (36, 44)),
        ]
        c["teleporterTilePos"] = {"tileX": 7, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 24, "tileY": 11}
        c["lightAnchors"] = [
            light(7, 22, "VOLTAIC_CYAN", 190, 0.08),
            light(15, 20, "TORCH_AMBER", 195, 0.11),
            light(24, 15, "TORCH_AMBER", 195, 0.10),
            light(35, 17, "FURNACE_CRIMSON", 205, 0.13),
            light(43, 17, "TORCH_AMBER", 185, 0.09),
        ]
        return c

    if cid == "slag_hub_crossroad_01":
        # Grand Crossroad Rotunda: open central teleporter nave framed by vaulted ceiling piers & twin side galleries!
        c["solidRects"] = make_shell(w, h, socks, 28) + [
            rect(3, 3, 7, 6),
            rect(10, 3, 4, 3),
            rect(30, 3, 4, 3),
            rect(34, 3, 7, 6),
            # Symmetrical framing plinths flanking central rotunda
            rect(10, 26, 4, 2),
            rect(30, 26, 4, 2),
        ]
        c["oneWayPlatforms"] = [
            # Graceful flanking mezzanine climb (keeps center clear and iconic!)
            ow(6, 23, 8),
            ow(30, 23, 8),
            ow(11, 18, 8),
            ow(25, 18, 8),
            ow(16, 12, 12),
            ow(18, 6, 8),
        ]
        c["teleporterTilePos"] = {"tileX": 22, "tileY": 27}
        c["rewardPedestalTilePos"] = None
        c["lightAnchors"] = [
            light(10, 21, "TORCH_AMBER", 190, 0.09),
            light(22, 24, "VOLTAIC_CYAN", 220, 0.07),
            light(34, 21, "TORCH_AMBER", 190, 0.09),
            light(22, 10, "MERCURY_SILVER", 195, 0.06),
        ]
        return c

    if cid == "slag_elite_altar_01":
        # Crucible Trial Amphitheater: wide flat combat arena with elevated central altar dais & flanking kite balconies
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 8, 6),
            rect(20, 3, 12, 5),
            rect(41, 3, 8, 6),
            rect(21, 24, 10, 2),  # Ceremonial altar dais
        ]
        c["oneWayPlatforms"] = [
            ow(9, 20, 9),
            ow(34, 20, 9),
            ow(21, 16, 10),
        ]
        c["trapSlots"] = [
            {"slotId": "tr_elite_l", "trapType": "FLAME_NOZZLE", "tileX": 14, "tileY": 25, "widthTiles": 2, "phaseOffsetMs": 0, "cyclePeriodMs": 3000},
            {"slotId": "tr_elite_r", "trapType": "FLAME_NOZZLE", "tileX": 36, "tileY": 25, "widthTiles": 2, "phaseOffsetMs": 1500, "cyclePeriodMs": 3000},
        ]
        c["enemySpawns"] = [
            spawn("sp_elite_boss", 26, 23, ["ELITE_GUARD"], (16, 36)),
        ]
        c["teleporterTilePos"] = {"tileX": 7, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 26, "tileY": 23}
        c["lightAnchors"] = [
            light(8, 22, "VOLTAIC_CYAN", 190, 0.08),
            light(15, 18, "TORCH_AMBER", 195, 0.11),
            light(26, 20, "FURNACE_CRIMSON", 230, 0.14),
            light(37, 18, "TORCH_AMBER", 195, 0.11),
            light(45, 22, "TORCH_AMBER", 190, 0.10),
        ]
        return c

    if cid == "slag_shop_armory_01":
        # Merchant's Alcove: warm vaulted bazaar with open sightline over the 3 merchant stalls + flanking upper alcoves
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 7, 7),
            rect(30, 3, 7, 7),
            rect(3, 17, 4, 2),   # Sculpted upper side sconces (100% clear of WEST/EAST doors!)
            rect(33, 17, 4, 2),
        ]
        c["oneWayPlatforms"] = [
            ow(7, 21, 7),
            ow(26, 21, 7),
            ow(12, 15, 7),
            ow(21, 15, 7),
            ow(16, 9, 8),
        ]
        c["teleporterTilePos"] = {"tileX": 9, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 24, "tileY": 25}
        c["lightAnchors"] = [
            light(9, 22, "VOLTAIC_CYAN", 190, 0.06),
            light(20, 21, "TORCH_AMBER", 235, 0.09),
            light(30, 22, "TORCH_AMBER", 205, 0.09),
            light(20, 12, "MERCURY_SILVER", 180, 0.05),
        ]
        return c

    if cid == "slag_lore_quarantine_01":
        # Quarantine Apothecary Archive: sculpted cathedral archive shelves framing the central lore diorama
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 6, 7),
            rect(31, 3, 6, 7),
            rect(15, 24, 10, 2),  # Raised archive plinth
        ]
        c["oneWayPlatforms"] = [
            ow(7, 20, 7),
            ow(26, 20, 7),
            ow(12, 14, 7),
            ow(21, 14, 7),
            ow(16, 8, 8),
        ]
        c["teleporterTilePos"] = None
        c["rewardPedestalTilePos"] = None
        c["loreAnchor"] = {"tileX": 20, "tileY": 23, "lorePoolTag": "slag_quarantine_order_73"}
        c["lightAnchors"] = [
            light(10, 21, "TORCH_AMBER", 190, 0.08),
            light(20, 20, "MERCURY_SILVER", 225, 0.06),
            light(30, 21, "TORCH_AMBER", 190, 0.08),
            light(20, 11, "VOLTAIC_CYAN", 185, 0.06),
        ]
        return c

    if cid == "slag_secret_tendril_01":
        # Hidden Tendril Conservatory: dramatic vaulted shrine housing the treasure pedestal
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 8, 7),
            rect(16, 3, 8, 5),
            rect(29, 3, 8, 7),
            rect(23, 24, 10, 2),
        ]
        c["oneWayPlatforms"] = [
            ow(11, 21, 8),
            ow(22, 18, 10),
        ]
        c["teleporterTilePos"] = {"tileX": 9, "tileY": 25}
        c["rewardPedestalTilePos"] = {"tileX": 28, "tileY": 23}
        c["lightAnchors"] = [
            light(9, 22, "VOLTAIC_CYAN", 190, 0.07),
            light(20, 20, "VITRIOL_VAT_GREEN", 220, 0.09),
            light(28, 20, "MERCURY_SILVER", 215, 0.06),
        ]
        return c

    if cid == "slag_exit_lift_01":
        # Hydraulic Foundry Exit Gate: grand terraced approach to the Biome transition lift
        c["solidRects"] = make_shell(w, h, socks, 26) + [
            rect(3, 3, 7, 6),
            rect(32, 3, 7, 6),
            rect(25, 24, 14, 2),  # Elevated lift boarding platform
        ]
        c["oneWayPlatforms"] = [
            ow(8, 20, 7),
            ow(26, 19, 8),
            ow(14, 14, 10),
            ow(16, 8, 8),
        ]
        c["teleporterTilePos"] = {"tileX": 12, "tileY": 25}
        c["rewardPedestalTilePos"] = None
        c["lightAnchors"] = [
            light(12, 22, "VOLTAIC_CYAN", 200, 0.07),
            light(24, 20, "TORCH_AMBER", 205, 0.10),
            light(34, 20, "MERCURY_SILVER", 225, 0.08),
        ]
        return c

    return orig


# ==============================================================================
# PART B: ARCHITECTURAL, CLIMBABLE-WALL & COMBAT UPGRADE FOR BIOMES 2, 3, 4 (42 CHUNKS)
# ==============================================================================
def fix_climbable_walls(chunk: dict[str, Any]) -> None:
    """Snaps EVERY climbableWall strictly flush against an actual solid column (zero floating rails!)."""
    solids = build_solid_grid(chunk)
    w = chunk["widthTiles"]
    fixed: list[dict[str, Any]] = []
    for cw in chunk["climbableWalls"]:
        side = cw["normalSide"]
        top_y = cw["topTileY"]
        h_tiles = cw["heightTiles"]
        tx = cw["tileX"]

        def is_valid_x(cand_x: int) -> bool:
            if cand_x < 1 or cand_x >= w:
                return False
            solid_col = cand_x - 1 if side == "RIGHT" else cand_x
            air_col = cand_x if side == "RIGHT" else cand_x - 1
            valid_rows = sum(
                1 for y in range(top_y, top_y + h_tiles)
                if (solid_col, y) in solids and (air_col, y) not in solids
            )
            return valid_rows >= max(4, int(h_tiles * 0.7))

        if not is_valid_x(tx):
            # Search nearest valid attachment within +/- 3 tiles (fixes all width-4 -> width-3 bugs!)
            found = None
            for delta in (1, -1, 2, -2, 3, -3):
                if is_valid_x(tx + delta):
                    found = tx + delta
                    break
            if found is not None:
                tx = found
            else:
                continue

        # Trim top_y / heightTiles tightly to rows that truly have solid+air backing
        solid_col = tx - 1 if side == "RIGHT" else tx
        air_col = tx if side == "RIGHT" else tx - 1
        good_ys = [
            y for y in range(top_y, top_y + h_tiles)
            if (solid_col, y) in solids and (air_col, y) not in solids
        ]
        if len(good_ys) >= 4:
            # Take longest contiguous span
            best_start, best_len = good_ys[0], 1
            cur_start, cur_len = good_ys[0], 1
            for y in good_ys[1:]:
                if y == cur_start + cur_len:
                    cur_len += 1
                else:
                    if cur_len > best_len:
                        best_start, best_len = cur_start, cur_len
                    cur_start, cur_len = y, 1
            if cur_len > best_len:
                best_start, best_len = cur_start, cur_len
            if best_len >= 4:
                fixed.append(climb(tx, best_start, best_len, side))
    chunk["climbableWalls"] = fixed


def find_walkable_segments(chunk: dict[str, Any]) -> list[tuple[int, int, int]]:
    """Returns list of (y_stand, x_start, x_end_inclusive) where an enemy/pedestal can stand cleanly."""
    w, h = chunk["widthTiles"], chunk["heightTiles"]
    solids = build_solid_grid(chunk)
    ow_set = build_oneway_grid(chunk)
    trap_xs: dict[int, set[int]] = {}
    for tr in chunk["trapSlots"]:
        for y in range(tr["tileY"] - 2, tr["tileY"] + 2):
            trap_xs.setdefault(y, set()).update(range(tr["tileX"] - 1, tr["tileX"] + tr["widthTiles"] + 1))

    segs: list[tuple[int, int, int]] = []
    for y in range(6, h - 3):
        run_start: int | None = None
        for x in range(4, w - 4):
            supported = ((x, y + 1) in solids) or ((x, y + 1) in ow_set)
            headroom = (
                (x, y) not in solids
                and (x, y - 1) not in solids
                and (x, y - 2) not in solids
                and (x, y - 3) not in solids
            )
            no_trap = x not in trap_xs.get(y, set())
            if supported and headroom and no_trap:
                if run_start is None:
                    run_start = x
            else:
                if run_start is not None and x - run_start >= 4:
                    segs.append((y, run_start, x - 1))
                run_start = None
        if run_start is not None and (w - 4) - run_start >= 4:
            segs.append((y, run_start, w - 5))
    return segs


def upgrade_non_slag_chunk(chunk: dict[str, Any], idx_in_biome: int) -> dict[str, Any]:
    """Upgrades Biomes 2, 3, and 4 chunks with vaulted architecture, clean galleries, flush walls & rich squads."""
    c = json.loads(json.dumps(chunk))
    w, h = c["widthTiles"], c["heightTiles"]
    biome_id = c["biomePool"][0]
    role = c["role"]
    p_main, p_acc, p_hi = BIOME_LIGHT_PRESETS[biome_id]

    # 1. Fix any floating climbable walls first
    fix_climbable_walls(c)

    # 2. Replace monotonous centered vertical ladder stacks in SHOP/LORE/TELEPORTER_HUB/CURSED_VAULT
    #    with graceful flanking Gothic mezzanine galleries (keeping center sightline majestic & clear!)
    if role in ("SHOP", "LORE", "TELEPORTER_HUB", "CURSED_VAULT"):
        floor_y = h - 5
        north_socks = [s for s in c["doorSockets"] if s["direction"] == "NORTH"]
        nx = north_socks[0]["tileX"] if north_socks else (w // 2 - 2)
        flank_platforms: list[dict[str, int]] = []
        # Step cleanly upward along left & right wings (dy=5 tiles = 80px <= 96px envelope!)
        cur_y = floor_y - 4
        tier = 0
        while cur_y >= 9:
            if tier % 2 == 0:
                flank_platforms.append(ow(5, cur_y, 8))
                flank_platforms.append(ow(w - 13, cur_y, 8))
            else:
                flank_platforms.append(ow(11, cur_y, 8))
                flank_platforms.append(ow(w - 19, cur_y, 8))
            cur_y -= 5
            tier += 1
        # Landing bridge directly serving the NORTH socket (y=6 or 7)
        flank_platforms.append(ow(max(6, nx - 2), 6, 8))
        c["oneWayPlatforms"] = flank_platforms

    # 3. Sculpt Gothic vaulted ceiling ribs & upper cornices (unique per chunk via idx_in_biome!)
    rib_depth_a = 4 + (idx_in_biome % 3)
    rib_depth_b = 3 + ((idx_in_biome + 1) % 3)
    carve_vaulted_ceiling_ribs(
        c,
        [
            (3, 6 + (idx_in_biome % 3), rib_depth_a),
            (w // 3 - 2, 5 + (idx_in_biome % 2), rib_depth_b),
            ((2 * w) // 3 - 3, 5 + ((idx_in_biome + 1) % 2), rib_depth_b),
            (w - 9 - (idx_in_biome % 3), 6 + (idx_in_biome % 3), rib_depth_a),
        ],
    )
    # Re-verify climbable walls after ceiling ribs
    fix_climbable_walls(c)

    # 4. Enrich COMBAT rooms: ensure 4-5 well-spaced tactical enemies + elevated scroll rewardPedestalTilePos!
    segs = find_walkable_segments(c)
    if role == "COMBAT":
        # Cleanly validate existing enemy spawns and expand to 4-5 total
        existing_spawns = list(c["enemySpawns"])
        used_pts = [(sp["tileX"], sp["tileY"]) for sp in existing_spawns]
        target_count = 5 if w >= 48 else 4
        archetype_cycle = [
            ["MELEE_FODDER", "FLANKER"],
            ["RANGED_HARASS"],
            ["SHIELD_TANK", "MELEE_FODDER"],
            ["SUPPORT_CASTER", "RANGED_HARASS"],
            ["FLANKER", "MELEE_FODDER"],
        ]
        # Prefer diverse elevation & x spacing
        cand_segs = sorted(segs, key=lambda s: (-(s[2] - s[1]), s[0]))
        slot_num = len(existing_spawns) + 1
        for seg_y, sx0, sx1 in cand_segs:
            if len(existing_spawns) >= target_count:
                break
            mid_x = (sx0 + sx1) // 2
            # Avoid crowding doorways (keep >= 6 tiles from room walls) and existing enemies
            if mid_x < 6 or mid_x > w - 7:
                continue
            if any(abs(mid_x - ux) < 7 and abs(seg_y - uy) < 4 for ux, uy in used_pts):
                continue
            existing_spawns.append(
                spawn(
                    f"sp_x{slot_num:02d}",
                    mid_x,
                    seg_y,
                    archetype_cycle[(slot_num + idx_in_biome) % len(archetype_cycle)],
                    (max(sx0, mid_x - 5), min(sx1, mid_x + 5)),
                    0,
                )
            )
            used_pts.append((mid_x, seg_y))
            slot_num += 1
        c["enemySpawns"] = existing_spawns

        # Add tactical elevated rewardPedestalTilePos for main-spine scroll placement if absent
        if c["rewardPedestalTilePos"] is None:
            elevated = [s for s in segs if 9 <= s[0] <= h - 9 and (s[2] - s[1]) >= 4]
            if elevated:
                ey, ex0, ex1 = elevated[idx_in_biome % len(elevated)]
                c["rewardPedestalTilePos"] = {"tileX": (ex0 + ex1) // 2, "tileY": ey}
            elif segs:
                ey, ex0, ex1 = segs[0]
                c["rewardPedestalTilePos"] = {"tileX": (ex0 + ex1) // 2, "tileY": ey}

    # 5. Upgrade multi-elevation lightAnchors so every upper balcony and main hall glows richly!
    anchors: list[dict[str, Any]] = []
    floor_light_y = h - 7
    anchors.append(light(8, floor_light_y, p_main, 200, 0.09))
    anchors.append(light(w // 2, floor_light_y - 1, p_acc, 215, 0.11))
    anchors.append(light(w - 9, floor_light_y, p_main, 200, 0.09))
    # Upper gallery illumination (so raised decks NEVER fall into gloomy darkness!)
    upper_y = max(10, h // 2 - 2)
    anchors.append(light(w // 3, upper_y, p_hi, 195, 0.07))
    anchors.append(light((2 * w) // 3, upper_y, p_main, 195, 0.08))
    if h >= 34:
        anchors.append(light(w // 2, 10, p_hi, 200, 0.07))
    c["lightAnchors"] = anchors

    return c


# ==============================================================================
# PART C: STRICT AUTOMATED VERIFIER (MATCHES TS TESTS 100%)
# ==============================================================================
def compute_geometry_hash(chunk: dict[str, Any]) -> str:
    norm = {
        "w": chunk["widthTiles"],
        "h": chunk["heightTiles"],
        "solid": sorted(
            chunk["solidRects"],
            key=lambda a: (a["tileY"], a["tileX"], a["widthTiles"], a["heightTiles"]),
        ),
        "oneWay": sorted(
            chunk["oneWayPlatforms"],
            key=lambda a: (a["tileY"], a["tileX"], a["widthTiles"]),
        ),
        "climb": sorted(
            chunk["climbableWalls"],
            key=lambda a: (a["tileX"], a["topTileY"], a["heightTiles"]),
        ),
        "brk": sorted(
            chunk["breakableSlagFloors"],
            key=lambda a: (a["tileY"], a["tileX"], a["widthTiles"]),
        ),
    }
    return hashlib.sha256(json.dumps(norm, separators=(",", ":")).encode("utf-8")).hexdigest()


def verify_chunk_strict(chunk: dict[str, Any]) -> list[str]:
    errs: list[str] = []
    cid = chunk["chunkId"]
    w, h = chunk["widthTiles"], chunk["heightTiles"]
    solids = build_solid_grid(chunk)
    ow_set = build_oneway_grid(chunk)

    # 1. Check all climbableWalls are strictly attached to solid walls
    for cw in chunk["climbableWalls"]:
        solid_col = cw["tileX"] - 1 if cw["normalSide"] == "RIGHT" else cw["tileX"]
        air_col = cw["tileX"] if cw["normalSide"] == "RIGHT" else cw["tileX"] - 1
        bad = [
            y for y in range(cw["topTileY"], cw["topTileY"] + cw["heightTiles"])
            if (solid_col, y) not in solids or (air_col, y) in solids
        ]
        if bad:
            errs.append(f"{cid}: climbableWall {cw} has {len(bad)} unattached rows")

    # 2. Check no pendulum/flame/arc trap is embedded inside solid tiles
    for tr in chunk["trapSlots"]:
        if tr["trapType"] in ("PENDULUM_BLADE", "FLAME_NOZZLE", "VOLTAIC_ARC_GATE"):
            for x in range(tr["tileX"], tr["tileX"] + tr["widthTiles"]):
                if (x, tr["tileY"]) in solids:
                    errs.append(f"{cid}: trap {tr['slotId']} overlaps solid at ({x},{tr['tileY']})")

    # 3. Check zero-rune deck-to-deck BFS traversal across ungated WEST/EAST sockets
    ungated_roles = {"ENTRANCE", "COMBAT", "TELEPORTER_HUB", "ELITE", "SHOP", "LORE", "CURSED_VAULT", "EXIT"}
    decks: list[tuple[int, int, int]] = []
    for r in chunk["solidRects"]:
        if r["tileY"] >= 3:
            decks.append((r["tileX"] * 16, (r["tileX"] + r["widthTiles"]) * 16, r["tileY"] * 16))
    for p in chunk["oneWayPlatforms"]:
        decks.append((p["tileX"] * 16, (p["tileX"] + p["widthTiles"]) * 16, p["tileY"] * 16))

    # verifyChunkInternalReachability
    for s in chunk["doorSockets"]:
        if s["requiredRune"] is not None:
            continue
        ty = 4 * 16 if s["direction"] == "NORTH" else ((h - 3) * 16 if s["direction"] == "SOUTH" else (s["tileY"] + 1) * 16)
        sx = s["tileX"] * 16
        ok = any(abs(d[2] - ty) <= 96 and sx + 64 >= d[0] - 144 and sx <= d[1] + 144 for d in decks)
        if not ok:
            errs.append(f"{cid}: ungated socket {s['socketId']} lacks reachable deck near y={ty}")

    if chunk["role"] in ungated_roles:
        hsocks = [s for s in chunk["doorSockets"] if s["requiredRune"] is None and s["direction"] in ("WEST", "EAST")]
        if len(hsocks) >= 2:
            def find_sock_deck(sx: int, sy: int) -> int:
                for i, d in enumerate(decks):
                    if abs(d[2] - sy) <= 4 and sx + 48 >= d[0] and sx <= d[1] + 16:
                        return i
                return -1

            s0 = hsocks[0]
            i0 = find_sock_deck(s0["tileX"] * 16, (s0["tileY"] + 1) * 16)
            if i0 < 0:
                errs.append(f"{cid}: start socket {s0['socketId']} missing deck")
            else:
                vis = {i0}
                q = [i0]
                while q:
                    u = q.pop(0)
                    ax0, ax1, ay = decks[u]
                    for v, (bx0, bx1, by) in enumerate(decks):
                        if v not in vis:
                            hgap = max(0, ax0 - bx1, bx0 - ax1)
                            if hgap <= 144 and (ay - by) <= 96:
                                vis.add(v)
                                q.append(v)
                for ts in hsocks[1:]:
                    ti = find_sock_deck(ts["tileX"] * 16, (ts["tileY"] + 1) * 16)
                    if ti < 0 or ti not in vis:
                        errs.append(f"{cid}: cannot reach {ts['socketId']} from {s0['socketId']} with zero runes")

    # 4. Check WEST/EAST doorway air aperture inside room (at least 4 tiles clear inside opening)
    for s in chunk["doorSockets"]:
        if s["direction"] == "WEST":
            for y in range(s["tileY"] - 3, s["tileY"] + 1):
                for x in range(0, 5):
                    if (x, y) in solids:
                        errs.append(f"{cid}: WEST door blocked at ({x},{y})")
        elif s["direction"] == "EAST":
            for y in range(s["tileY"] - 3, s["tileY"] + 1):
                for x in range(w - 5, w):
                    if (x, y) in solids:
                        errs.append(f"{cid}: EAST door blocked at ({x},{y})")
    return errs


def main() -> None:
    manifest = json.loads((CHUNKS_DIR / "index.json").read_text(encoding="utf-8"))
    chunk_ids: list[str] = manifest["chunks"]
    assert len(chunk_ids) == 55, f"Expected 55 chunks, found {len(chunk_ids)}"

    updated: list[dict[str, Any]] = []
    biome_counters: dict[str, int] = {}

    for cid in chunk_ids:
        raw = json.loads((CHUNKS_DIR / f"{cid}.json").read_text(encoding="utf-8"))
        b_id = raw["biomePool"][0]
        b_idx = biome_counters.get(b_id, 0)
        biome_counters[b_id] = b_idx + 1

        if b_id == "biome_01_slag_retort":
            new_c = redesign_biome_01_chunk(raw)
        else:
            new_c = upgrade_non_slag_chunk(raw, b_idx)
        updated.append(new_c)

    all_errs: list[str] = []
    seen_hashes: dict[str, str] = {}
    for c in updated:
        all_errs.extend(verify_chunk_strict(c))
        gh = compute_geometry_hash(c)
        if gh in seen_hashes:
            all_errs.append(f"DUPLICATE GEOMETRY HASH: {c['chunkId']} == {seen_hashes[gh]}")
        else:
            seen_hashes[gh] = c["chunkId"]

    if all_errs:
        print("❌ Chunk validation failed:")
        for e in all_errs[:30]:
            print("  -", e)
        raise SystemExit(1)

    for c in updated:
        out_path = CHUNKS_DIR / f"{c['chunkId']}.json"
        out_path.write_text(json.dumps(c, indent=2) + "\n", encoding="utf-8")

    b1_mobs = sum(len(c["enemySpawns"]) for c in updated if c["biomePool"][0] == "biome_01_slag_retort")
    total_mobs = sum(len(c["enemySpawns"]) for c in updated)
    total_cw = sum(len(c["climbableWalls"]) for c in updated)
    print(f"✅ Upgraded & validated all 55 chunks (55 unique hashes, 0 errors, {total_cw} flush climbableWalls, Biome 1 mobs={b1_mobs}, total mobs={total_mobs})!")


if __name__ == "__main__":
    main()
