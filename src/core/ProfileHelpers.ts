/**
 * 玩家持久档案纯逻辑辅助模块：默认档案构造、36 项成就进度求值与本地 JSON 导出/导入
 * （src/core/ProfileHelpers.ts，严格 <= 140 行）。
 */

import type { AchievementSpec, RunRecordEntry } from '../data/codex.data';
import {
  DEFAULT_COMFORT_SETTINGS, KEYBIND_PRESET_CLASSIC_JKL, type GameplayComfortSettings,
} from '../data/settings.data';
import { NarrativeStore } from './NarrativeSessionStore';

export interface PlayerProfileState {
  marks: number;
  unlockedAchievements: string[];
  equippedTitleZh: string;
  unlockedCloaks: string[];
  equippedCloakId: string;
  enemyKills: Record<string, number>;
  bossDefeats: Record<string, number>;
  weaponRuns: Record<string, number>;
  weaponClears: Record<string, number>;
  totalKills: number;
  totalCrits: number;
  totalParries: number;
  totalEchoes: number;
  totalReactions: number;
  bestCombo: number;
  curseLiftedCount: number;
  reachedBiomes: string[];
  runRecords: RunRecordEntry[];
  completedHints: string[];
  settings: GameplayComfortSettings;
}

export function createDefaultProfileState(): PlayerProfileState {
  return {
    marks: 0,
    unlockedAchievements: [],
    equippedTitleZh: '九号蒸馏体',
    unlockedCloaks: ['cloak_porcelain'],
    equippedCloakId: 'cloak_porcelain',
    enemyKills: {},
    bossDefeats: {},
    weaponRuns: {},
    weaponClears: {},
    totalKills: 0,
    totalCrits: 0,
    totalParries: 0,
    totalEchoes: 0,
    totalReactions: 0,
    bestCombo: 0,
    curseLiftedCount: 0,
    reachedBiomes: [],
    runRecords: [],
    completedHints: [],
    settings: { ...DEFAULT_COMFORT_SETTINGS, keybinds: { ...KEYBIND_PRESET_CLASSIC_JKL } },
  };
}

export function mergePartialProfileState(raw: Partial<PlayerProfileState>): PlayerProfileState {
  const base = createDefaultProfileState();
  return {
    ...base,
    ...raw,
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
      keybinds: { ...base.settings.keybinds, ...(raw.settings?.keybinds ?? {}) },
    },
  };
}

export function computeAchievementProgressValue(
  s: Readonly<PlayerProfileState>,
  spec: AchievementSpec
): number {
  const bestiaryCount =
    Object.keys(s.enemyKills).length +
    Object.keys(s.bossDefeats).filter((b) => !s.enemyKills[b]).length;
  switch (spec.id) {
    case 'ach_first_step': return s.reachedBiomes.length > 0 ? 1 : 0;
    case 'ach_first_blood': return Math.min(10, s.totalKills);
    case 'ach_reach_b2': return s.reachedBiomes.includes('biome_02_vitriol_sewers') ? 1 : 0;
    case 'ach_slay_sulfur':
      return NarrativeStore.hasDefeatedBoss('boss_01_furnace_warden') || (s.bossDefeats.boss_01_furnace_warden ?? 0) > 0 ? 1 : 0;
    case 'ach_reach_b3': return s.reachedBiomes.includes('biome_03_clockwork_ossuary') ? 1 : 0;
    case 'ach_reach_b4': return s.reachedBiomes.includes('biome_04_crucible_apex') ? 1 : 0;
    case 'ach_normal_clear': return NarrativeStore.normalEndingCleared ? 1 : 0;
    case 'ach_true_ending': return NarrativeStore.trueEndingCleared ? 1 : 0;
    case 'ach_heat_2': return NarrativeStore.maxCrucibleHeat >= 2 ? 1 : 0;
    case 'ach_veteran_50':
    case 'ach_slayer_250': return s.totalKills;
    case 'ach_forge_patron': return NarrativeStore.forgeUpgradeCount > 0 ? 1 : 0;
    case 'ach_first_echo':
    case 'ach_echo_master': return s.totalEchoes;
    case 'ach_first_parry':
    case 'ach_parry_20': return s.totalParries;
    case 'ach_crit_50': return s.totalCrits;
    case 'ach_combo_10':
    case 'ach_combo_25': return s.bestCombo;
    case 'ach_curse_breaker': return s.curseLiftedCount;
    case 'ach_first_reaction':
    case 'ach_reactions_25': return s.totalReactions;
    case 'ach_arsenal_6':
    case 'ach_arsenal_12': return NarrativeStore.unlockedWeapons.length;
    case 'ach_all_runes': return NarrativeStore.unlockedRunes.length;
    case 'ach_lore_first':
    case 'ach_lore_5':
    case 'ach_lore_all': return NarrativeStore.discoveredLoreIds.length;
    case 'ach_seal_1':
    case 'ach_seal_3': return NarrativeStore.collectedSeals.length;
    case 'ach_npc_bond': return NarrativeStore.seenNpcDialogueIds.length;
    case 'ach_bestiary_half':
    case 'ach_bestiary_all': return bestiaryCount;
    default: return s.unlockedAchievements.includes(spec.id) ? spec.target : 0;
  }
}

export function serializeProfileExportJson(state: Readonly<PlayerProfileState>): string {
  return JSON.stringify(
    {
      format: 'quicksilver_crucible_export_v2',
      exportedAtIso: new Date().toISOString(),
      profile: state,
      narrative: {
        unlockedWeapons: NarrativeStore.unlockedWeapons,
        unlockedSkills: NarrativeStore.unlockedSkills,
        unlockedMutations: NarrativeStore.unlockedMutations,
        unlockedRunes: NarrativeStore.unlockedRunes,
        discoveredLoreIds: NarrativeStore.discoveredLoreIds,
        collectedSeals: NarrativeStore.collectedSeals,
        maxCrucibleHeat: NarrativeStore.maxCrucibleHeat,
        normalEndingCleared: NarrativeStore.normalEndingCleared,
        trueEndingCleared: NarrativeStore.trueEndingCleared,
      },
    },
    null,
    2
  );
}

export function parseProfileImportJson(rawJson: string):
  | { readonly ok: true; readonly profile: Partial<PlayerProfileState> }
  | { readonly ok: false; readonly messageZh: string } {
  try {
    const parsed = JSON.parse(rawJson) as { format?: string; profile?: Partial<PlayerProfileState> };
    if (!parsed || parsed.format !== 'quicksilver_crucible_export_v2' || !parsed.profile) {
      return { ok: false, messageZh: '存档格式无效：请导入《水银坩埚》导出的 JSON 档案。' };
    }
    return { ok: true, profile: parsed.profile };
  } catch {
    return { ok: false, messageZh: 'JSON 解析失败：请检查档案内容是否完整。' };
  }
}
