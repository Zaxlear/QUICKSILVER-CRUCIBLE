/**
 * 武器与主动技能面板缩放 DPS 计算、20 词条确定性互斥抽签与跨槽化学联动对比投影纯函数
 * （src/entities/player/WeaponCompareProjection.ts）。
 */

import {
  computeAffixDamageMultiplier,
  computeGearTierMultiplier,
  computeStatDamageMultiplier,
} from '../../combat/DamageCalculator';
import { FIXED_SIM_HZ } from '../../core/Constants';
import type { DeterministicRng } from '../../core/DeterministicRng';
import {
  AFFIX_BY_ID,
  AFFIX_CATALOG,
  type AffixDefinition,
  type AffixId,
  type SynergySemanticTag,
} from '../../data/affixes.data';
import type { SkillCompareSlotView } from '../../data/economy.data';
import { SKILL_CATALOG, type RolledSkillInstance, type SkillArchetype } from '../../data/skills.data';
import {
  ALL_STAT_COLORS,
  FORGE_GRADE_BONUS,
  WEAPON_CATALOG,
  type ForgeGrade,
  type QualityTier,
  type RolledWeaponInstance,
  type StatColor,
  type WeaponCategory,
  type WeaponCompareSlotView,
} from '../../data/weapons.data';
import { resolveHighestStatColor } from './ForgeGradeRoller';

export function isAffixEligibleForWeapon(affix: AffixDefinition, cat: WeaponCategory): boolean {
  const isMelee =
    cat === 'MELEE_LIGHT' || cat === 'MELEE_THRUST' || cat === 'MELEE_TWINBLADES' ||
    cat === 'MELEE_HEAVY' || cat === 'MELEE_HALBERD';
  switch (affix.slotFilter) {
    case 'ALL_GEAR':
    case 'ALL_WEAPONS': return true;
    case 'HEAVY_OR_CROSSBOW': return cat === 'MELEE_HEAVY' || cat === 'MELEE_HALBERD' || cat === 'RANGED_CROSSBOW';
    case 'MELEE_OR_RANGED_BOW': return isMelee || cat === 'RANGED_BOW' || cat === 'RANGED_CROSSBOW';
    case 'MELEE_OR_THROWN': return isMelee || cat === 'THROWN_FLASK';
    case 'DEPLOY_OR_THROWN': return false;
    case 'MELEE_OR_SHIELD': return isMelee || cat === 'SHIELD';
    case 'SKILL_OR_SHIELD': return cat === 'SHIELD';
    case 'RANGED_BOW_OR_CROSSBOW': return cat === 'RANGED_BOW' || cat === 'RANGED_CROSSBOW';
    case 'SHIELD_ONLY': return cat === 'SHIELD';
    case 'MELEE_ONLY': return isMelee;
    case 'HEAVY_ONLY': return cat === 'MELEE_HEAVY' || cat === 'MELEE_HALBERD';
  }
}

export function isAffixEligibleForSkill(affix: AffixDefinition, arch: SkillArchetype): boolean {
  const isDeployOrThrown = arch === 'THROWN_CATALYST' || arch === 'FLOOR_TRAP' || arch === 'DEPLOY_TURRET';
  return (
    affix.slotFilter === 'ALL_GEAR' ||
    affix.slotFilter === 'SKILL_OR_SHIELD' ||
    (affix.slotFilter === 'DEPLOY_OR_THROWN' && isDeployOrThrown)
  );
}

export function rollDeterministicAffixIds(
  lootRng: DeterministicRng,
  eligiblePool: readonly AffixDefinition[],
  forgeGrade: ForgeGrade,
  level: QualityTier = 'II'
): readonly string[] {
  const slotBudget = FORGE_GRADE_BONUS[forgeGrade].affixSlots;
  if (eligiblePool.length === 0 || slotBudget <= 0) return [];
  const allowLegendary =
    (level === 'III' || level === 'IV' || level === 'V' || level === 'VI') &&
    (forgeGrade === 'DOUBLE_PLUS' || forgeGrade === 'S');
  const chosen: string[] = [];
  const usedMutex = new Set<string>();

  if (forgeGrade === 'S') {
    const rares = eligiblePool.filter((a) => a.rarity === 'RARE');
    if (rares.length > 0) {
      const pickedRare = lootRng.pick(rares);
      chosen.push(pickedRare.id);
      usedMutex.add(pickedRare.mutexGroup);
    }
  }

  const shuffled = [...eligiblePool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = lootRng.nextInt(0, i);
    const tmp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = tmp;
  }

  for (let i = 0; i < shuffled.length && chosen.length < slotBudget; i++) {
    const cand = shuffled[i]!;
    if (usedMutex.has(cand.mutexGroup)) continue;
    if (cand.rarity === 'LEGENDARY') {
      if (!allowLegendary) continue;
      if (forgeGrade !== 'S' && lootRng.nextFloat() >= 0.22) continue;
    }
    usedMutex.add(cand.mutexGroup);
    chosen.push(cand.id);
  }
  return chosen;
}

export function computeWeaponScaledDps(
  weapon: RolledWeaponInstance,
  stats: Readonly<Record<StatColor, number>>
): { readonly baseDps: number; readonly critDps: number; readonly avgBreach: number } {
  const def = WEAPON_CATALOG[weapon.weaponId];
  let totalDmg = 0;
  let totalTicks = 0;
  let totalBreach = 0;
  const pelletMult = def.id === 'wpn_clockwork_repeater' ? 3 : 1;

  for (let i = 0; i < def.stages.length; i++) {
    const st = def.stages[i]!;
    totalDmg += st.baseDamage * pelletMult;
    totalBreach += st.breach * pelletMult;
    totalTicks += st.startupTicks + st.activeTicks + st.recoveryTicks;
  }

  const effectiveStats: Record<StatColor, number> = { ...stats };
  const bonusCol = weapon.isColorlessLegendary ? resolveHighestStatColor(stats) : weapon.bonusStatColor;
  if (bonusCol) {
    effectiveStats[bonusCol] += FORGE_GRADE_BONUS[weapon.forgeGrade].bonusScrollCount;
  }

  const scalingColors = weapon.isColorlessLegendary ? ALL_STAT_COLORS : def.colors;
  const mult =
    computeStatDamageMultiplier(scalingColors, effectiveStats) *
    computeGearTierMultiplier(weapon.level, weapon.forgeGrade) *
    computeAffixDamageMultiplier(weapon.affixIds, false);

  const cycleSec = Math.max(0.12, totalTicks / FIXED_SIM_HZ);
  const baseDps = Math.max(1, Math.round((totalDmg * mult) / cycleSec));
  const critDps = Math.max(1, Math.round(baseDps * def.critMultiplier));
  const avgBreach = Number((totalBreach / def.stages.length).toFixed(2));
  return { baseDps, critDps, avgBreach };
}

export function formatWeaponQualityBadge(level: QualityTier, grade: ForgeGrade): string {
  return `${level}${FORGE_GRADE_BONUS[grade].suffix}`;
}

export function projectWeaponSlotView(
  inst: RolledWeaponInstance,
  stats: Readonly<Record<StatColor, number>>,
  partnerAffixIds: readonly string[],
  partnerSkillProvidedTags: readonly SynergySemanticTag[] = []
): WeaponCompareSlotView {
  const def = WEAPON_CATALOG[inst.weaponId];
  const { baseDps, critDps, avgBreach } = computeWeaponScaledDps(inst, stats);

  const partnerProvides = new Set<SynergySemanticTag>(partnerSkillProvidedTags);
  const partnerConsumes = new Set<SynergySemanticTag>();
  for (const pid of partnerAffixIds) {
    const spec = AFFIX_BY_ID[pid as AffixId];
    if (!spec) continue;
    spec.providesTags.forEach((t) => partnerProvides.add(t));
    spec.consumesTags.forEach((t) => partnerConsumes.add(t));
  }

  const dynamicColors = inst.isColorlessLegendary ? [resolveHighestStatColor(stats)] : def.colors;
  return {
    weapon: inst,
    nameZh: inst.isColorlessLegendary ? `★无色·${def.nameZh}` : def.nameZh,
    nameEn: def.nameEn,
    iconSlot: def.iconSlot,
    qualityBadge: formatWeaponQualityBadge(inst.level, inst.forgeGrade),
    colors: dynamicColors,
    scaledDps: baseDps,
    critDps,
    avgBreach,
    critSummaryZh: def.critSummaryZh,
    mechanicSummaryZh: inst.isColorlessLegendary ? `【无色传奇】动态绑定当前最高属性系 · ${def.mechanicSummaryZh}` : def.mechanicSummaryZh,
    flavorInscriptionZh: def.flavorInscriptionZh,
    affixes: inst.affixIds.map((id) => {
      const spec = AFFIX_BY_ID[id as AffixId];
      const matchesPartner = Boolean(
        spec && (spec.consumesTags.some((t) => partnerProvides.has(t)) || spec.providesTags.some((t) => partnerConsumes.has(t)))
      );
      return { id, rarity: spec?.rarity ?? 'COMMON', labelZh: spec?.labelZh ?? id, hasSynergyWithOtherSlot: matchesPartner };
    }),
  };
}

export function projectSkillSlotView(
  inst: RolledSkillInstance,
  stats: Readonly<Record<StatColor, number>>,
  equippedWeaponAffixIds: readonly string[]
): SkillCompareSlotView {
  const def = SKILL_CATALOG[inst.skillId];
  const weaponConsumes = new Set<SynergySemanticTag>();
  for (const wid of equippedWeaponAffixIds) {
    AFFIX_BY_ID[wid as AffixId]?.consumesTags.forEach((t) => weaponConsumes.add(t));
  }
  const scaledDamage = Math.max(
    1,
    Math.round(
      def.baseDamage *
        computeStatDamageMultiplier(def.colors, stats) *
        computeGearTierMultiplier(inst.level, inst.forgeGrade)
    )
  );
  return {
    skill: inst,
    nameZh: def.nameZh,
    nameEn: def.nameEn,
    iconSlot: def.iconSlot,
    qualityBadge: formatWeaponQualityBadge(inst.level, inst.forgeGrade),
    colors: def.colors,
    baseCooldownSec: def.baseCooldownSec,
    scaledDamage,
    mechanicSummaryZh: def.mechanicSummaryZh,
    synergySummaryZh: def.synergySummaryZh,
    hasWeaponChemicalSynergy: def.providesTags.some((t) => weaponConsumes.has(t)),
    affixes: inst.affixIds.map((id) => {
      const spec = AFFIX_BY_ID[id as AffixId];
      return { id, rarity: spec?.rarity ?? 'COMMON', labelZh: spec?.labelZh ?? id };
    }),
  };
}

export { AFFIX_CATALOG };
