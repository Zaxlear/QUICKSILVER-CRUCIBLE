/**
 * 群落卷轴配额、地面武器与受诅咒秘匣/出口锻炉坐标规划器（src/world/BiomeLootPlanner.ts）。
 * 严格按 BIOME_DAG_CONFIGS 配额保证每关必刷足额卷轴与至少 1 把地面武器，无 Phaser 渲染依赖。
 */

import { TILE_SIZE_PX } from '../core/Constants';
import type { DeterministicRng } from '../core/DeterministicRng';
import { BIOME_DAG_CONFIGS } from '../data/runes.data';
import type { GeneratedBiomeDag } from './DagBiomeGenerator';

export interface LootPointAnchor {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface BiomeInitialLootPlan {
  readonly forgeAnchors: readonly LootPointAnchor[];
  readonly cursedChestAnchors: readonly LootPointAnchor[];
  readonly scrollAnchors: readonly LootPointAnchor[];
  readonly weaponAnchors: readonly LootPointAnchor[];
}

export function planBiomeInitialLoot(dag: GeneratedBiomeDag, lootRng: DeterministicRng): BiomeInitialLootPlan {
  const cfg = BIOME_DAG_CONFIGS[dag.biomeId];
  const scrollQuota = cfg.guaranteedMainScrolls + cfg.guaranteedDualScrolls;
  const forgeAnchors: LootPointAnchor[] = [];
  const cursedChestAnchors: LootPointAnchor[] = [];
  const priorityPedestals: LootPointAnchor[] = [];
  const combatPedestals: LootPointAnchor[] = [];

  for (const node of dag.nodes) {
    if (node.chunk.role === 'ENTRANCE' || node.chunk.role === 'SHOP' || node.chunk.role === 'ELITE') continue;
    const ped = node.chunk.rewardPedestalTilePos;
    if (node.chunk.role === 'EXIT') {
      const fx = (node.worldTileX + (ped ? ped.tileX - 5 : 18)) * TILE_SIZE_PX;
      const fy = (node.worldTileY + (ped ? ped.tileY + 1 : 26)) * TILE_SIZE_PX;
      forgeAnchors.push({ id: node.nodeId, x: fx, y: fy });
      continue;
    }
    if (!ped) continue;
    const px = (node.worldTileX + ped.tileX) * TILE_SIZE_PX + 8;
    const py = (node.worldTileY + ped.tileY + 1) * TILE_SIZE_PX;
    if (node.chunk.role === 'CURSED_VAULT') {
      cursedChestAnchors.push({ id: node.nodeId, x: px, y: py });
    } else if (node.chunk.role === 'COMBAT') {
      combatPedestals.push({ id: node.nodeId, x: px, y: py });
    } else {
      priorityPedestals.push({ id: node.nodeId, x: px, y: py });
    }
  }

  for (let i = combatPedestals.length - 1; i > 0; i--) {
    const j = lootRng.nextInt(0, i);
    const tmp = combatPedestals[i]!;
    combatPedestals[i] = combatPedestals[j]!;
    combatPedestals[j] = tmp;
  }

  const candidates = [...priorityPedestals, ...combatPedestals];
  const scrollAnchors: LootPointAnchor[] = [];
  const weaponAnchors: LootPointAnchor[] = [];

  for (const c of candidates) {
    if (scrollAnchors.length < scrollQuota) {
      scrollAnchors.push(c);
    } else if (weaponAnchors.length === 0) {
      weaponAnchors.push(c);
    }
  }

  for (let idx = 0; scrollAnchors.length < scrollQuota && candidates.length > 0; idx++) {
    const host = candidates[idx % candidates.length]!;
    scrollAnchors.push({ id: `${host.id}_extra_${idx}`, x: host.x + 28 * (idx + 1), y: host.y });
  }
  if (weaponAnchors.length === 0 && candidates.length > 0) {
    const host = candidates[candidates.length - 1]!;
    weaponAnchors.push({ id: `${host.id}_bonus`, x: host.x - 28, y: host.y });
  }

  return { forgeAnchors, cursedChestAnchors, scrollAnchors, weaponAnchors };
}
