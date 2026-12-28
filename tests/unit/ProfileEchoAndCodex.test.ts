/**
 * 单元测试：水银残影动量追踪器、玩家持久档案与成就/涂装/键位/JSON 存档、
 * 反剧透封印门禁、三阶目标指南针与 12 兵器显式暴击名牌映射（tests/unit/ProfileEchoAndCodex.test.ts）。
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { CombatMomentum } from '../../src/core/CombatMomentumTracker';
import { EventBus } from '../../src/core/EventBus';
import { NarrativeStore } from '../../src/core/NarrativeSessionStore';
import { PlayerProfile } from '../../src/core/PlayerProfileStore';
import {
  checkSealDiscoveryVisible, computeNextGoals, resolveKillerDisplayNameZh, WEAPON_CRIT_RULE_SHORT,
} from '../../src/data/codex.data';
import { ALL_TRUE_ENDING_SEALS } from '../../src/data/dialogue.data';
import { ALL_WEAPON_IDS, WEAPON_CATALOG } from '../../src/data/weapons.data';
import { resolveExplicitCritTagZh } from '../../src/scenes/QuicksilverEchoSystem';

describe('Quicksilver Echo, Combat Momentum, PlayerProfile & Codex Suite', () => {
  beforeEach(() => {
    EventBus.clearAll();
    PlayerProfile.resetForTest();
    CombatMomentum.resetForNewRun();
  });

  it('tracks combo decay, multi-kill banners, Quicksilver Echo cooldown, and guaranteed crit consumption', () => {
    const banners: string[] = [];
    EventBus.on('combat:callout_banner', (b) => banners.push(b.labelZh));

    expect(CombatMomentum.triggerQuicksilverEcho(120, 300)).toBe(true);
    expect(CombatMomentum.isEchoCritArmed).toBe(true);
    expect(CombatMomentum.canTriggerEcho).toBe(false);
    // Cooldown rejects immediate double-trigger
    expect(CombatMomentum.triggerQuicksilverEcho(140, 300)).toBe(false);
    expect(CombatMomentum.consumeEchoCrit()).toBe(true);
    expect(CombatMomentum.consumeEchoCrit()).toBe(false);

    // Multi-kill progression
    expect(CombatMomentum.registerKill('mob_01_slag_husk', false)).toBeNull();
    expect(CombatMomentum.registerKill('mob_01_slag_husk', false)).toBe('双杀');
    expect(CombatMomentum.registerKill('mob_02_frenzied_miner', false)).toBe('三杀');
    expect(banners).toContain('水银残影');
    expect(banners).toContain('双杀');
    expect(banners).toContain('三杀');

    // Combo resets after 4.3s decay or taking damage
    CombatMomentum.stepFixed(4300);
    expect(CombatMomentum.statsSnapshot.comboCount).toBe(0);
    expect(CombatMomentum.canTriggerEcho).toBe(true);

    CombatMomentum.registerHit(true);
    expect(CombatMomentum.statsSnapshot.comboCount).toBe(1);
    CombatMomentum.registerPlayerDamaged();
    expect(CombatMomentum.statsSnapshot.comboCount).toBe(0);
  });

  it('grants achievement marks, supports cloak unlock/equip, custom keybinds, and JSON export/import round-trip', () => {
    PlayerProfile.recordBiomeReached('biome_01_slag_retort');
    PlayerProfile.recordEcho();
    PlayerProfile.recordParry();
    PlayerProfile.recordComboPeak(10, 2);

    expect(PlayerProfile.snapshot.unlockedAchievements).toContain('ach_first_step');
    expect(PlayerProfile.snapshot.unlockedAchievements).toContain('ach_first_echo');
    expect(PlayerProfile.snapshot.unlockedAchievements).toContain('ach_first_parry');
    expect(PlayerProfile.snapshot.unlockedAchievements).toContain('ach_double_kill');
    expect(PlayerProfile.snapshot.marks).toBeGreaterThanOrEqual(55);

    // Purchase & equip Cinnabar cloak (costs 30 marks)
    const marksBefore = PlayerProfile.snapshot.marks;
    expect(PlayerProfile.unlockAndEquipCloak('cloak_cinnabar')).toBe(true);
    expect(PlayerProfile.snapshot.equippedCloakId).toBe('cloak_cinnabar');
    expect(PlayerProfile.snapshot.marks).toBe(marksBefore - 30);

    // Keybind presets and custom action rebind
    PlayerProfile.applyKeybindPreset('wasd_mouse');
    expect(PlayerProfile.settings.keybindPreset).toBe('wasd_mouse');
    PlayerProfile.rebindAction('dodge', 'KeyC');
    expect(PlayerProfile.settings.keybinds.dodge[0]).toBe('KeyC');

    // JSON export & import round-trip
    const exported = PlayerProfile.exportSaveJson();
    PlayerProfile.resetForTest();
    expect(PlayerProfile.snapshot.equippedCloakId).toBe('cloak_porcelain');

    const bad = PlayerProfile.importSaveJson('{"broken":true}');
    expect(bad.ok).toBe(false);

    const ok = PlayerProfile.importSaveJson(exported);
    expect(ok.ok).toBe(true);
    expect(PlayerProfile.snapshot.equippedCloakId).toBe('cloak_cinnabar');
    expect(PlayerProfile.settings.keybinds.dodge[0]).toBe('KeyC');
  });

  it('enforces anti-spoiler seal visibility, maps all 12 weapons crit rules, and builds 3-tier goals', () => {
    // Anti-spoiler check: hidden early on, revealed once >=2 runes, >=1 seal, or normal clear
    expect(checkSealDiscoveryVisible([], false, [])).toBe(false);
    expect(checkSealDiscoveryVisible([], false, ['rune_vitriol_tendril'])).toBe(false);
    expect(checkSealDiscoveryVisible([], false, ['rune_vitriol_tendril', 'rune_mercury_conduit'])).toBe(true);
    expect(checkSealDiscoveryVisible([ALL_TRUE_ENDING_SEALS[0]!], false, [])).toBe(true);
    expect(checkSealDiscoveryVisible([], true, [])).toBe(true);

    // Every single one of the 12 weapons has both a short crit rule string and explicit world crit tag
    for (const wid of ALL_WEAPON_IDS) {
      expect(WEAPON_CRIT_RULE_SHORT[wid].length).toBeGreaterThan(6);
      const tag = resolveExplicitCritTagZh(WEAPON_CATALOG[wid].critRule, false, false);
      expect(tag).not.toBeNull();
    }
    expect(resolveExplicitCritTagZh('BACKSTAB_180', true, false)).toBe('-水银残影-');
    expect(resolveExplicitCritTagZh('BACKSTAB_180', false, true)).toBe('-完美弹反-');
    expect(resolveKillerDisplayNameZh('boss_01_furnace_warden')).toContain('萨尔弗');
    expect(resolveKillerDisplayNameZh('spike_bed')).toBe('铁刺陷阱');

    const goals = computeNextGoals({
      defeatedBoss1: false,
      normalCleared: NarrativeStore.normalEndingCleared,
      trueCleared: NarrativeStore.trueEndingCleared,
      totalEchoes: 0,
      totalParries: 0,
      unlockedWeaponsCount: 4,
      discoveredLoreCount: 1,
      sealsCount: 0,
      bestiaryUnlockedCount: 2,
    });
    expect(goals).toHaveLength(3);
    expect(goals.map((g) => g.tier)).toEqual(['近', '中', '远']);
  });
});
