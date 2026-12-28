/**
 * 场景级沉浸体验桥接器：九号躯壳涂装实时着色、群落/首领章节卡、Boss 戏剧台词、
 * 成就/残影事件路由及「返回标题 / 快速重开」全局场景切换（src/scenes/SceneExperienceBridge.ts，严格 <= 145 行）。
 */

import type Phaser from 'phaser';
import { CombatMomentum } from '../core/CombatMomentumTracker';
import { EventBus, type BiomeId, type BossId } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { BIOME_CHAPTER_CARDS, BOSS_DRAMATIC_QUOTES } from '../data/codex.data';
import { BOSS_COMBAT_SPECS } from '../data/dialogue.data';
import { CloudSync } from '../storage/CloudSyncCoordinator';

export function applyCloakTintToHero(heroSprite: Phaser.GameObjects.Sprite | null): void {
  if (!heroSprite) return;
  const tint = PlayerProfile.activeCloak.tintHexNum;
  if (tint === 0xffffff) heroSprite.clearTint();
  else heroSprite.setTint(tint);
}

export function attachSceneExperienceBridge(params: {
  readonly scene: Phaser.Scene;
  readonly heroSprite: Phaser.GameObjects.Sprite;
  readonly biomeId?: BiomeId;
  readonly bossId?: BossId;
  readonly onPauseToggle?: (paused: boolean) => void;
}): () => void {
  const { scene, heroSprite, biomeId, bossId } = params;
  PlayerProfile.ensureLoaded();
  applyCloakTintToHero(heroSprite);

  if (biomeId) {
    PlayerProfile.recordBiomeReached(biomeId);
    const card = BIOME_CHAPTER_CARDS[biomeId];
    if (card) EventBus.emit('world:chapter_card_triggered', card);
  }
  if (bossId) {
    const card = BIOME_CHAPTER_CARDS[bossId];
    if (card) EventBus.emit('world:chapter_card_triggered', card);
    const q = BOSS_DRAMATIC_QUOTES[bossId];
    const isSulfur = bossId === 'boss_01_furnace_warden';
    EventBus.emit('narrative:dialogue_updated', {
      id: `${bossId}_intro`,
      sourceKind: 'NPC',
      speakerNameZh: isSulfur ? BOSS_COMBAT_SPECS.SULFUR.nameZh : BOSS_COMBAT_SPECS.PARACELSUS.nameZh,
      speakerTitleZh: isSulfur ? BOSS_COMBAT_SPECS.SULFUR.arenaTitleZh : BOSS_COMBAT_SPECS.PARACELSUS.arenaTitleZh,
      bodyZh: q.introZh,
      portraitSlot: isSulfur ? 4 : 5,
      accentHex: isSulfur ? '#FF5E2B' : '#FBBF24',
      mode: 'COMPACT_SUBTITLE',
      badgeChipZh: '首领现身',
      canAdvance: false,
    });
  }

  const unbinds: Array<() => void> = [
    EventBus.on('profile:updated', () => applyCloakTintToHero(heroSprite)),
    EventBus.on('combat:parry_succeeded', () => CombatMomentum.registerParry()),
    EventBus.on('status:reaction_triggered', () => PlayerProfile.recordReaction()),
    EventBus.on('combat:curse_changed', ({ lifted }) => { if (lifted) PlayerProfile.recordCurseLifted(); }),
    EventBus.on('boss:phase_changed', ({ bossId: bid, phase }) => {
      const q = BOSS_DRAMATIC_QUOTES[bid];
      const text = phase === 2 ? q.phase2Zh : phase === 3 ? q.phase3Zh : undefined;
      if (!text) return;
      const isSulfur = bid === 'boss_01_furnace_warden';
      EventBus.emit('narrative:dialogue_updated', {
        id: `${bid}_p${phase}`,
        sourceKind: 'NPC',
        speakerNameZh: isSulfur ? BOSS_COMBAT_SPECS.SULFUR.nameZh : BOSS_COMBAT_SPECS.PARACELSUS.nameZh,
        speakerTitleZh: phase === 3 ? '星界大溶解 · 第三阶段' : '形态解放 · 第二阶段',
        bodyZh: text,
        portraitSlot: isSulfur ? 4 : 5,
        accentHex: phase === 3 ? '#38BDF8' : '#E11D48',
        mode: 'COMPACT_SUBTITLE',
        badgeChipZh: `阶段 ${phase}`,
        canAdvance: false,
      });
    }),
    EventBus.on('ui:command:return_to_title', () => {
      EventBus.emit('ui:pause_menu_updated', { open: false, activeSceneKey: 'TitleScene' });
      EventBus.emit('ui:settlement_opened', null);
      EventBus.emit('boss:hud_updated', null);
      EventBus.emit('narrative:dialogue_updated', null);
      scene.scene.start('TitleScene', { resumeSnapshot: null });
    }),
    EventBus.on('ui:command:quick_restart_run', () => {
      EventBus.emit('ui:pause_menu_updated', { open: false, activeSceneKey: 'BiomeRunScene' });
      EventBus.emit('ui:settlement_opened', null);
      EventBus.emit('boss:hud_updated', null);
      CombatMomentum.resetForNewRun();
      CloudSync.beginNewRunSession();
      const nextSeed = ((0x51c0ffee + Date.now() + NarrativeStore.deathCount * 0x85ebca6b) >>> 0) || 0x51c0ffee;
      scene.scene.start('BiomeRunScene', { biomeId: 'biome_01_slag_retort', seed: nextSeed });
    }),
  ];

  return () => { for (const off of unbinds) off(); };
}
