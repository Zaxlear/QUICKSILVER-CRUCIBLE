/**
 * 玩家持久档案库：成就印记、称号、九号涂装、万象图鉴击杀数、轮回战绩历史、
 * 键位与游玩舒适度设置以及本地 JSON 存档导出/导入（src/core/PlayerProfileStore.ts，严格 <= 200 行）。
 */

import {
  ACHIEVEMENT_CATALOG, CLOAK_CATALOG, type AchievementSpec, type CloakPaletteSpec, type RunRecordEntry,
} from '../data/codex.data';
import {
  KEYBIND_PRESET_CLASSIC_JKL, KEYBIND_PRESET_WASD_MOUSE, resolveShakeMultiplier,
  type CustomKeybindMap, type GameplayComfortSettings, type KeybindPresetId, type RebindableActionId,
} from '../data/settings.data';
import { EventBus } from './EventBus';
import { NarrativeStore } from './NarrativeSessionStore';
import {
  computeAchievementProgressValue, createDefaultProfileState, mergePartialProfileState,
  parseProfileImportJson, serializeProfileExportJson, type PlayerProfileState,
} from './ProfileHelpers';

export type { PlayerProfileState };

const STORAGE_KEY = 'quicksilver_crucible_profile_v2';

export class PlayerProfileStoreImpl {
  private state: PlayerProfileState = createDefaultProfileState();
  private loaded = false;

  public ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (raw) this.state = mergePartialProfileState(JSON.parse(raw) as Partial<PlayerProfileState>);
    } catch { /* ignore storage errors in headless/private mode */ }
  }

  public get snapshot(): Readonly<PlayerProfileState> { this.ensureLoaded(); return this.state; }
  public get settings(): GameplayComfortSettings { this.ensureLoaded(); return this.state.settings; }
  public get shakeMultiplier(): number { return resolveShakeMultiplier(this.settings.screenShake); }
  public get activeCloak(): CloakPaletteSpec {
    this.ensureLoaded();
    return CLOAK_CATALOG.find((c) => c.id === this.state.equippedCloakId) ?? CLOAK_CATALOG[0]!;
  }

  public updateSettings(patch: Partial<GameplayComfortSettings>): void {
    this.ensureLoaded();
    this.state.settings = { ...this.state.settings, ...patch };
    this.persistAndBroadcast();
  }

  public applyKeybindPreset(preset: KeybindPresetId): void {
    this.ensureLoaded();
    const map: CustomKeybindMap = preset === 'wasd_mouse' ? KEYBIND_PRESET_WASD_MOUSE : KEYBIND_PRESET_CLASSIC_JKL;
    this.state.settings = { ...this.state.settings, keybindPreset: preset, keybinds: { ...map } };
    this.persistAndBroadcast();
  }

  public rebindAction(action: RebindableActionId, primaryCode: string): void {
    this.ensureLoaded();
    const prev = this.state.settings.keybinds[action] ?? [];
    const nextCodes = [primaryCode, ...prev.filter((c) => c !== primaryCode).slice(0, 1)];
    this.state.settings = {
      ...this.state.settings,
      keybinds: { ...this.state.settings.keybinds, [action]: nextCodes },
    };
    this.persistAndBroadcast();
  }

  public markHintCompleted(hintId: string): void {
    this.ensureLoaded();
    if (this.state.completedHints.includes(hintId)) return;
    this.state.completedHints.push(hintId);
    this.persistAndBroadcast();
  }

  public unlockAndEquipCloak(cloakId: string): boolean {
    this.ensureLoaded();
    const spec = CLOAK_CATALOG.find((c) => c.id === cloakId);
    if (!spec) return false;
    if (this.state.unlockedCloaks.includes(cloakId)) {
      this.state.equippedCloakId = cloakId;
      this.persistAndBroadcast();
      return true;
    }
    if (spec.requireTrueEnding) {
      if (!NarrativeStore.trueEndingCleared && !NarrativeStore.unlockedPurePrimaSkin) return false;
      this.state.unlockedCloaks.push(cloakId);
      this.state.equippedCloakId = cloakId;
      this.persistAndBroadcast();
      return true;
    }
    if (this.state.marks < spec.costMarks) return false;
    this.state.marks -= spec.costMarks;
    this.state.unlockedCloaks.push(cloakId);
    this.state.equippedCloakId = cloakId;
    this.persistAndBroadcast();
    return true;
  }

  public equipTitle(titleZh: string): void {
    this.ensureLoaded();
    this.state.equippedTitleZh = titleZh;
    this.persistAndBroadcast();
  }

  public recordBiomeReached(biomeId: string): void {
    this.ensureLoaded();
    if (!this.state.reachedBiomes.includes(biomeId)) this.state.reachedBiomes.push(biomeId);
    this.evaluateAchievements();
  }

  public recordEnemyKill(speciesId: string, isBoss: boolean): void {
    this.ensureLoaded();
    this.state.totalKills += 1;
    this.state.enemyKills[speciesId] = (this.state.enemyKills[speciesId] ?? 0) + 1;
    if (isBoss) this.state.bossDefeats[speciesId] = (this.state.bossDefeats[speciesId] ?? 0) + 1;
    this.evaluateAchievements();
  }

  public recordCrit(): void { this.ensureLoaded(); this.state.totalCrits += 1; this.evaluateAchievements(); }
  public recordParry(): void { this.ensureLoaded(); this.state.totalParries += 1; this.evaluateAchievements(); }
  public recordEcho(): void { this.ensureLoaded(); this.state.totalEchoes += 1; this.evaluateAchievements(); }
  public recordReaction(): void { this.ensureLoaded(); this.state.totalReactions += 1; this.evaluateAchievements(); }
  public recordCurseLifted(): void { this.ensureLoaded(); this.state.curseLiftedCount += 1; this.evaluateAchievements(); }

  public recordComboPeak(combo: number, multiKillCount = 0): void {
    this.ensureLoaded();
    if (combo > this.state.bestCombo) this.state.bestCombo = combo;
    if (multiKillCount >= 2) this.tryGrant('ach_double_kill');
    if (multiKillCount >= 3) this.tryGrant('ach_triple_kill');
    this.evaluateAchievements();
  }

  public recordRunCompleted(entry: RunRecordEntry): void {
    this.ensureLoaded();
    this.state.runRecords = [entry, ...this.state.runRecords].slice(0, 30);
    this.state.weaponRuns[entry.primaryWeaponId] = (this.state.weaponRuns[entry.primaryWeaponId] ?? 0) + 1;
    if (entry.outcome !== 'FALLEN') {
      this.state.weaponClears[entry.primaryWeaponId] = (this.state.weaponClears[entry.primaryWeaponId] ?? 0) + 1;
    }
    this.evaluateAchievements();
  }

  public getAchievementProgress(spec: AchievementSpec): number {
    this.ensureLoaded();
    return computeAchievementProgressValue(this.state, spec);
  }

  public evaluateAchievements(activeMutationCount = 0): void {
    this.ensureLoaded();
    if (activeMutationCount >= 3) this.tryGrant('ach_full_mutations');
    let changed = false;
    for (const spec of ACHIEVEMENT_CATALOG) {
      if (this.state.unlockedAchievements.includes(spec.id)) continue;
      if (this.getAchievementProgress(spec) >= spec.target) {
        this.grantAchievementSpec(spec);
        changed = true;
      }
    }
    if (changed) this.persistAndBroadcast();
    else this.saveSilent();
  }

  public exportSaveJson(): string {
    this.ensureLoaded();
    return serializeProfileExportJson(this.state);
  }

  public importSaveJson(rawJson: string): { readonly ok: boolean; readonly messageZh: string } {
    const res = parseProfileImportJson(rawJson);
    if (!res.ok) return res;
    this.state = mergePartialProfileState(res.profile);
    this.persistAndBroadcast();
    return { ok: true, messageZh: '档案导入成功：成就、涂装、战绩与键位设置已同步生效。' };
  }

  public resetForTest(): void { this.state = createDefaultProfileState(); this.loaded = true; }

  private tryGrant(id: string): void {
    if (this.state.unlockedAchievements.includes(id)) return;
    const spec = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
    if (spec) { this.grantAchievementSpec(spec); this.persistAndBroadcast(); }
  }

  private grantAchievementSpec(spec: AchievementSpec): void {
    this.state.unlockedAchievements.push(spec.id);
    this.state.marks += spec.rewardMarks;
    EventBus.emit('profile:achievement_unlocked', {
      id: spec.id, titleZh: spec.titleZh, rewardMarks: spec.rewardMarks, rewardTitleZh: spec.rewardTitleZh,
    });
  }

  private saveSilent(): void {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  }

  private persistAndBroadcast(): void {
    this.saveSilent();
    EventBus.emit('profile:updated', { version: Date.now() });
  }
}

export const PlayerProfile = new PlayerProfileStoreImpl();
