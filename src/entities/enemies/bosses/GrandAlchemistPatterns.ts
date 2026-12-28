/**
 * 钙化至高炼金师·帕拉塞尔苏斯（Boss 2）三阶段招式选取、浑天星盘激光角度与血海剑林纯解算器
 * （src/entities/enemies/bosses/GrandAlchemistPatterns.ts）。
 */

import { BOSS_COMBAT_SPECS } from '../../../data/dialogue.data';
import type { BaseEnemy, EnemyStepContext } from '../BaseEnemy';
import { clampGroundX } from '../PerceptionSensor';
import type { BossArenaCallbacks } from './BossTypes';

export interface ParacelsusRuntimeBag {
  state: ParacelsusMoveState;
  timerMs: number;
  subStepCounter: number;
  subStepTimerMs: number;
  subStepPhase: 'WARN' | 'STRIKE';
  anchorX: number;
  strikeCommitted: boolean;
  moveCycle: number;
  desperationUsed: boolean;
  readonly floorY: number;
  readonly centerX: number;
  readonly arena: BossArenaCallbacks;
  enterState: (next: ParacelsusMoveState, durationMs: number, labelZh: string) => void;
}

export type ParacelsusMoveState =
  | 'IDLE_DECIDE'
  | 'P2_FUSION_TRANSITION'
  | 'AWAITING_CHOICE_STASIS'
  | 'P3_AWAKEN_TRANSITION'
  | 'A1_VOLLEY_CHARGE' | 'A1_VOLLEY_FIRE'
  | 'A1B_STARFAN_CHARGE' | 'A1B_STARFAN_FIRE'
  | 'A2_SLASH1_WINDUP' | 'A2_SLASH1_STRIKE'
  | 'A2_SLASH2_WINDUP' | 'A2_SLASH2_STRIKE'
  | 'A2_RED3_WINDUP' | 'A2_RED3_STRIKE'
  | 'A3_LASER_AIM' | 'A3_LASER_SWEEP'
  | 'A4_BLACKHOLE_PULL' | 'A4_BLACKHOLE_BLAST'
  | 'A5_MATRIX_WARN' | 'A5_MATRIX_BURN'
  | 'A6_MIRROR_WINDUP' | 'A6_MIRROR_THRUSTS'
  | 'A7_SEA_SUBMERGE' | 'A7_SEA_BLADES'
  | 'A8_SUN_CHARGE' | 'A8_SUN_DIVE'
  | 'RECOVER';

const P = BOSS_COMBAT_SPECS.PARACELSUS;

export function pickNextParacelsusMove(
  phase: 1 | 2 | 3,
  cycle: number,
  hpRatio: number,
  desperationUsed: boolean
): { readonly state: ParacelsusMoveState; readonly durationMs: number; readonly labelZh: string; readonly markDesperation: boolean } {
  if (phase === 1) {
    const slot = cycle % 3;
    if (slot === 0) return { state: 'A4_BLACKHOLE_PULL', durationMs: P.a4BlackholePullMs, labelZh: 'A4 · 原初质黑洞引力场', markDesperation: false };
    if (slot === 2) return { state: 'A1B_STARFAN_CHARGE', durationMs: 440, labelZh: 'A1B · 五芒星辉散射扇阵', markDesperation: false };
    return { state: 'A1_VOLLEY_CHARGE', durationMs: P.a1ChargeMs, labelZh: 'A1 · 四象炼金齐射', markDesperation: false };
  }
  if (phase === 2) {
    const slot = cycle % 4;
    if (slot === 1) return { state: 'A2_SLASH1_WINDUP', durationMs: P.a2Slash1WindupMs, labelZh: 'A2 · 水银圣剑三连斩', markDesperation: false };
    if (slot === 2) return { state: 'A3_LASER_AIM', durationMs: P.a3LaserAimMs, labelZh: 'A3 · 浑天星盘扫射激光', markDesperation: false };
    if (slot === 3) return { state: 'A5_MATRIX_WARN', durationMs: P.a5MatrixWarnMs, labelZh: 'A5 · 炼金矩阵地板转化', markDesperation: false };
    return { state: 'A4_BLACKHOLE_PULL', durationMs: P.a4BlackholePullMs, labelZh: 'A4 · 原初质黑洞坍缩', markDesperation: false };
  }
  if (!desperationUsed && hpRatio < P.a8DesperationRatio) {
    return { state: 'A8_SUN_CHARGE', durationMs: P.a8CalcinationChargeMs, labelZh: 'A8 · 终焉大煅烧（宿命决死）', markDesperation: true };
  }
  return cycle % 2 === 1
    ? { state: 'A6_MIRROR_WINDUP', durationMs: P.a6MirrorThrustWindupMs, labelZh: 'A6 · 镜像瞬步五连刺', markDesperation: false }
    : { state: 'A7_SEA_SUBMERGE', durationMs: 360, labelZh: 'A7 · 剥离之痛·血海穿刺', markDesperation: false };
}

export function stepParacelsusPhase3Move(host: BaseEnemy, bag: ParacelsusRuntimeBag, ctx: EnemyStepContext, dir: -1 | 1): boolean {
  switch (bag.state) {
    case 'A6_MIRROR_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) { bag.subStepCounter = 0; bag.subStepPhase = 'WARN'; bag.subStepTimerMs = 0; bag.enterState('A6_MIRROR_THRUSTS', 1680, 'A6 · 镜像瞬步五连刺'); }
      return true;
    case 'A6_MIRROR_THRUSTS':
      bag.subStepTimerMs -= ctx.dtMs;
      if (bag.subStepTimerMs <= 0 && bag.subStepCounter < 5) {
        if (bag.subStepPhase === 'WARN') {
          host.x = clampGroundX(ctx.playerX - dir * 56, host.patrolMinX + 28, host.patrolMaxX - 28);
          host.facing = dir; host.telegraph = 'YELLOW_PARRIABLE';
          bag.subStepPhase = 'STRIKE'; bag.subStepTimerMs = 220;
        } else {
          host.telegraph = 'NONE';
          host.x = clampGroundX(host.x + host.facing * 34, host.patrolMinX + 24, host.patrolMaxX - 24);
          if (Math.abs(ctx.playerX - host.x) <= 72 && Math.abs(ctx.playerY - host.y) <= 44) ctx.onStrikePlayer(Math.round(30 * host.damageScale), host.facing, true, host);
          bag.subStepCounter += 1; bag.subStepPhase = 'WARN'; bag.subStepTimerMs = 100;
        }
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 520, '剑锋收势');
      return true;
    case 'A7_SEA_SUBMERGE':
      host.telegraph = 'RED_UNPARRIABLE';
      if (bag.timerMs <= 0) { bag.subStepCounter = 0; bag.subStepPhase = 'WARN'; bag.subStepTimerMs = 0; bag.enterState('A7_SEA_BLADES', 2780, 'A7 · 剥离之痛·水银剑林'); }
      return true;
    case 'A7_SEA_BLADES':
      host.telegraph = 'RED_UNPARRIABLE'; bag.subStepTimerMs -= ctx.dtMs;
      if (bag.subStepTimerMs <= 0 && bag.subStepCounter < 3) {
        const safeX = bag.centerX + (bag.subStepCounter - 1) * 140;
        if (bag.subStepPhase === 'WARN') {
          bag.arena.onSyncQuicksilverBlades?.({ waveIndex: bag.subStepCounter, safeGapCenterX: safeX, safeGapHalfWidthPx: 54, state: 'RIPPLE_WARN', remainingMs: 520 });
          bag.subStepPhase = 'STRIKE'; bag.subStepTimerMs = 520;
        } else {
          bag.arena.onSyncQuicksilverBlades?.({ waveIndex: bag.subStepCounter, safeGapCenterX: safeX, safeGapHalfWidthPx: 54, state: 'BLADE_ERUPT', remainingMs: 380 });
          if (Math.abs(ctx.playerX - safeX) > 54 && ctx.playerY >= bag.floorY - 48) ctx.onStrikePlayer(Math.round(42 * host.damageScale), dir, false, host);
          bag.subStepCounter += 1; bag.subStepPhase = 'WARN'; bag.subStepTimerMs = 380;
        }
      }
      if (bag.timerMs <= 0) { bag.arena.onSyncQuicksilverBlades?.(null); host.x = clampGroundX(ctx.playerX + dir * 96, host.patrolMinX + 36, host.patrolMaxX - 36); bag.enterState('RECOVER', 460, '水银重凝'); }
      return true;
    case 'A8_SUN_CHARGE':
      host.telegraph = 'YELLOW_PARRIABLE'; host.x = bag.centerX; host.y = bag.floorY - 56;
      if (bag.timerMs > 360) bag.anchorX = clampGroundX(ctx.playerX, host.patrolMinX + 48, host.patrolMaxX - 48);
      ctx.onDrawGroundEffect?.('GRAVITY_SIGIL', bag.anchorX, bag.floorY);
      bag.arena.onSyncCalcinationSun?.(true, host.x, host.y - 68, 1 - Math.max(0, bag.timerMs) / P.a8CalcinationChargeMs);
      if (bag.timerMs <= 0) { host.x = bag.anchorX; host.y = bag.floorY; bag.enterState('A8_SUN_DIVE', 200, 'A8 · 宿命一闪坠击！'); }
      return true;
    case 'A8_SUN_DIVE':
      host.telegraph = 'YELLOW_PARRIABLE';
      bag.arena.onSyncCalcinationSun?.(false, host.x, host.y, 1);
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        if (Math.abs(ctx.playerX - host.x) <= 165 && Math.abs(ctx.playerY - bag.floorY) <= 84) ctx.onStrikePlayer(Math.round(74 * host.damageScale), dir, true, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 800, '余烬喘息');
      return true;
    default:
      return false;
  }
}

/** 计算 A3 浑天星盘顺时针 120°（30° -> 150°）扫射激光弧角与命中判定 */
export function computeAstrolabeLaserAngleRad(progress01: number): number {
  const startRad = (30 * Math.PI) / 180;
  const sweepSpanRad = (120 * Math.PI) / 180;
  return startRad + Math.max(0, Math.min(1, progress01)) * sweepSpanRad;
}

export function doesLaserIntersectPlayer(
  originX: number, originY: number, angleRad: number, playerX: number, playerY: number
): boolean {
  const dx = Math.cos(angleRad); const dy = Math.sin(angleRad);
  const px = playerX - originX; const py = playerY - 16 - originY;
  const proj = px * dx + py * dy;
  if (proj < 16 || proj > 560) return false;
  return Math.abs(px * dy - py * dx) <= 18;
}

export function mapParacelsusPoseSuffix(state: ParacelsusMoveState, phase: 1 | 2 | 3, animClockMs: number): string {
  if (phase === 1) {
    if (state === 'A1_VOLLEY_CHARGE' || state === 'A1B_STARFAN_CHARGE' || state === 'A4_BLACKHOLE_PULL') return 'p1_windup_0';
    if (state === 'A1_VOLLEY_FIRE' || state === 'A1B_STARFAN_FIRE' || state === 'A4_BLACKHOLE_BLAST') return 'p1_attack_0';
    return (Math.floor(animClockMs / 240) & 1) === 0 ? 'p1_idle_0' : 'p1_idle_1';
  }
  if (phase === 2) {
    if (state === 'A3_LASER_AIM' || state === 'A3_LASER_SWEEP') return 'p2_laser_0';
    if (state.includes('WINDUP') || state === 'A5_MATRIX_WARN') return 'p2_windup_0';
    if (state === 'A2_RED3_STRIKE') return 'p2_slam_0';
    if (state.includes('STRIKE') || state === 'A5_MATRIX_BURN') return 'p2_slash_0';
    return 'p2_idle_0';
  }
  if (state === 'A7_SEA_SUBMERGE' || state === 'A7_SEA_BLADES') return 'p3_submerge_0';
  if (state === 'A8_SUN_CHARGE' || state === 'A8_SUN_DIVE') return 'p3_sun_0';
  if (state === 'A6_MIRROR_WINDUP') return 'p3_windup_0';
  if (state === 'A6_MIRROR_THRUSTS') return 'p3_thrust_0';
  return (Math.floor(animClockMs / 180) & 1) === 0 ? 'p3_idle_0' : 'p3_move_0';
}
