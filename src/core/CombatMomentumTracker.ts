/**
 * 局内战斗动量追踪器：连击计数、短时多杀横幅、水银残影（Quicksilver Echo）精准闪避与单局战绩统计
 * （src/core/CombatMomentumTracker.ts，严格 <= 210 行）。
 */

import { EventBus } from './EventBus';
import { PlayerProfile } from './PlayerProfileStore';

export interface CombatMomentumSnapshot {
  readonly comboCount: number;
  readonly comboRatio: number;
  readonly echoCritReady: boolean;
  readonly echoRemainingSec: number;
  readonly runElapsedMs: number;
  readonly runKills: number;
  readonly runCrits: number;
  readonly runParries: number;
  readonly runEchoes: number;
  readonly runMaxCombo: number;
}

export interface CombatCalloutBannerPayload {
  readonly id: number;
  readonly labelZh: string;
  readonly subLabelZh?: string;
  readonly accentHex: string;
}

const COMBO_DECAY_MS = 4200;
const MULTIKILL_WINDOW_MS = 2400;
const ECHO_BUFF_MS = 2400;
const ECHO_COOLDOWN_MS = 900;

export class CombatMomentumTracker {
  private comboCount = 0;
  private comboTimerMs = 0;
  private multiKillCount = 0;
  private multiKillTimerMs = 0;
  private echoCritMs = 0;
  private echoCooldownMs = 0;
  private echoDecoyX = 0;
  private echoDecoyY = 0;
  private echoDecoyMs = 0;

  private runElapsedMs = 0;
  private runKills = 0;
  private runCrits = 0;
  private runParries = 0;
  private runEchoes = 0;
  private runMaxCombo = 0;
  private calloutSeq = 1;
  private emitAccumMs = 0;

  public resetForNewRun(): void {
    this.comboCount = 0;
    this.comboTimerMs = 0;
    this.multiKillCount = 0;
    this.multiKillTimerMs = 0;
    this.echoCritMs = 0;
    this.echoCooldownMs = 0;
    this.echoDecoyMs = 0;
    this.runElapsedMs = 0;
    this.runKills = 0;
    this.runCrits = 0;
    this.runParries = 0;
    this.runEchoes = 0;
    this.runMaxCombo = 0;
    this.emitSnapshot();
  }

  public get isEchoCritArmed(): boolean { return this.echoCritMs > 0; }
  public get isEchoDecoyActive(): boolean { return this.echoDecoyMs > 0; }
  public get echoDecoyPos(): { readonly x: number; readonly y: number } { return { x: this.echoDecoyX, y: this.echoDecoyY }; }
  public get canTriggerEcho(): boolean { return this.echoCooldownMs <= 0; }

  public get statsSnapshot(): CombatMomentumSnapshot {
    return {
      comboCount: this.comboCount,
      comboRatio: this.comboTimerMs > 0 ? Math.min(1, this.comboTimerMs / COMBO_DECAY_MS) : 0,
      echoCritReady: this.echoCritMs > 0,
      echoRemainingSec: Number((this.echoCritMs / 1000).toFixed(2)),
      runElapsedMs: Math.round(this.runElapsedMs),
      runKills: this.runKills,
      runCrits: this.runCrits,
      runParries: this.runParries,
      runEchoes: this.runEchoes,
      runMaxCombo: this.runMaxCombo,
    };
  }

  public stepFixed(dtMs: number): void {
    this.runElapsedMs += dtMs;
    if (this.comboTimerMs > 0) {
      this.comboTimerMs = Math.max(0, this.comboTimerMs - dtMs);
      if (this.comboTimerMs === 0) this.comboCount = 0;
    }
    if (this.multiKillTimerMs > 0) {
      this.multiKillTimerMs = Math.max(0, this.multiKillTimerMs - dtMs);
      if (this.multiKillTimerMs === 0) this.multiKillCount = 0;
    }
    if (this.echoCritMs > 0) this.echoCritMs = Math.max(0, this.echoCritMs - dtMs);
    if (this.echoCooldownMs > 0) this.echoCooldownMs = Math.max(0, this.echoCooldownMs - dtMs);
    if (this.echoDecoyMs > 0) this.echoDecoyMs = Math.max(0, this.echoDecoyMs - dtMs);

    this.emitAccumMs += dtMs;
    if (this.emitAccumMs >= 100) {
      this.emitAccumMs = 0;
      this.emitSnapshot();
    }
  }

  public registerHit(isCrit: boolean): void {
    this.comboCount += 1;
    this.comboTimerMs = COMBO_DECAY_MS;
    if (this.comboCount > this.runMaxCombo) this.runMaxCombo = this.comboCount;
    if (isCrit) {
      this.runCrits += 1;
      PlayerProfile.recordCrit();
    }
    PlayerProfile.recordComboPeak(this.comboCount, 0);
    this.emitSnapshot();
  }

  public registerKill(speciesId: string, isBoss: boolean): string | null {
    this.runKills += 1;
    this.comboCount += 1;
    this.comboTimerMs = COMBO_DECAY_MS;
    if (this.comboCount > this.runMaxCombo) this.runMaxCombo = this.comboCount;

    this.multiKillCount += 1;
    this.multiKillTimerMs = MULTIKILL_WINDOW_MS;
    PlayerProfile.recordEnemyKill(speciesId, isBoss);
    PlayerProfile.recordComboPeak(this.comboCount, this.multiKillCount);

    let bannerLabel: string | null = null;
    if (this.multiKillCount === 2) bannerLabel = '双杀';
    else if (this.multiKillCount === 3) bannerLabel = '三杀';
    else if (this.multiKillCount === 4) bannerLabel = '四连斩';
    else if (this.multiKillCount >= 5) bannerLabel = `${this.multiKillCount} 连屠戮`;

    if (bannerLabel) {
      EventBus.emit('combat:callout_banner', {
        id: ++this.calloutSeq,
        labelZh: bannerLabel,
        subLabelZh: `${this.comboCount} 连击`,
        accentHex: '#FBBF24',
      });
    }
    this.emitSnapshot();
    return bannerLabel;
  }

  public registerParry(): void {
    this.runParries += 1;
    this.comboCount += 2;
    this.comboTimerMs = COMBO_DECAY_MS;
    if (this.comboCount > this.runMaxCombo) this.runMaxCombo = this.comboCount;
    PlayerProfile.recordParry();
    PlayerProfile.markHintCompleted('hint_parry');
    EventBus.emit('combat:callout_banner', {
      id: ++this.calloutSeq,
      labelZh: '黄金弹反',
      subLabelZh: '破防反击必暴',
      accentHex: '#FBBF24',
    });
    this.emitSnapshot();
  }

  /** 翻滚精准穿过攻击：留驻青银色水银残影、赋予以太必暴并计入连击与档案 */
  public triggerQuicksilverEcho(worldX: number, worldY: number): boolean {
    if (this.echoCooldownMs > 0) return false;
    this.echoCooldownMs = ECHO_COOLDOWN_MS;
    this.echoCritMs = ECHO_BUFF_MS;
    this.echoDecoyX = worldX;
    this.echoDecoyY = worldY;
    this.echoDecoyMs = 1750;
    this.runEchoes += 1;
    this.comboCount += 1;
    this.comboTimerMs = COMBO_DECAY_MS;
    if (this.comboCount > this.runMaxCombo) this.runMaxCombo = this.comboCount;
    PlayerProfile.recordEcho();
    PlayerProfile.markHintCompleted('hint_dodge');
    EventBus.emit('combat:callout_banner', {
      id: ++this.calloutSeq,
      labelZh: '水银残影',
      subLabelZh: '下击必暴 · 敌方惑乱',
      accentHex: '#38BDF8',
    });
    this.emitSnapshot();
    return true;
  }

  public consumeEchoCrit(): boolean {
    if (this.echoCritMs <= 0) return false;
    this.echoCritMs = 0;
    this.emitSnapshot();
    return true;
  }

  public registerPlayerDamaged(): void {
    this.comboCount = 0;
    this.comboTimerMs = 0;
    this.emitSnapshot();
  }

  public emitSnapshot(): void {
    EventBus.emit('combat:momentum_updated', this.statsSnapshot);
  }
}

export const CombatMomentum = new CombatMomentumTracker();
