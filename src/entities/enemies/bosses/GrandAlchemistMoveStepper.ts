/**
 * 钙化至高炼金师·帕拉塞尔苏斯（Boss 2）A1~A8 全招式帧级执行步进器
 * （src/entities/enemies/bosses/GrandAlchemistMoveStepper.ts）。
 */

import { BOSS_COMBAT_SPECS } from '../../../data/dialogue.data';
import type { BaseEnemy, EnemyStepContext } from '../BaseEnemy';
import { clampGroundX } from '../PerceptionSensor';
import {
  computeAstrolabeLaserAngleRad,
  doesLaserIntersectPlayer,
  pickNextParacelsusMove,
  stepParacelsusPhase3Move,
  type ParacelsusRuntimeBag,
} from './GrandAlchemistPatterns';

export type { ParacelsusRuntimeBag };

const P = BOSS_COMBAT_SPECS.PARACELSUS;

export function stepParacelsusMoveState(
  host: BaseEnemy,
  phase: 1 | 2 | 3,
  bag: ParacelsusRuntimeBag,
  ctx: EnemyStepContext
): void {
  const dx = ctx.playerX - host.x;
  const dir: -1 | 1 = dx >= 0 ? 1 : -1;
  const astroY = bag.floorY - 196;

  if (stepParacelsusPhase3Move(host, bag, ctx, dir)) return;

  switch (bag.state) {
    case 'AWAITING_CHOICE_STASIS':
      host.telegraph = 'NONE';
      return;
    case 'P2_FUSION_TRANSITION':
    case 'P3_AWAKEN_TRANSITION':
      host.telegraph = 'RED_UNPARRIABLE';
      if (bag.timerMs <= 0) bag.enterState('IDLE_DECIDE', 220, phase === 3 ? '水银剑势对峙' : '神躯威压');
      return;
    case 'IDLE_DECIDE':
      host.facing = dir; host.telegraph = 'NONE';
      if (phase === 1) host.y = bag.floorY - 30 + Math.sin(bag.timerMs * 0.015) * 6;
      if (phase === 3 && Math.abs(dx) > 74) {
        host.x = clampGroundX(host.x + dir * 190 * host.speedScale * ctx.dtSec, host.patrolMinX, host.patrolMaxX);
      }
      if (bag.timerMs <= 0) {
        bag.moveCycle += 1;
        const pick = pickNextParacelsusMove(phase, bag.moveCycle, host.hp / Math.max(1, host.maxHp), bag.desperationUsed);
        if (pick.markDesperation) bag.desperationUsed = true;
        if (pick.state === 'A4_BLACKHOLE_PULL') {
          bag.anchorX = phase === 1 ? clampGroundX(ctx.playerX, host.patrolMinX + 92, host.patrolMaxX - 92) : bag.centerX;
        }
        bag.enterState(pick.state, pick.durationMs, pick.labelZh);
      }
      return;
    case 'A1_VOLLEY_CHARGE':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) { bag.subStepCounter = 0; bag.subStepTimerMs = 0; bag.enterState('A1_VOLLEY_FIRE', P.a1VolleyIntervalMs * 4 + 80, 'A1 · 四象追踪齐射'); }
      return;
    case 'A1_VOLLEY_FIRE':
      host.telegraph = 'YELLOW_PARRIABLE'; bag.subStepTimerMs -= ctx.dtMs;
      if (bag.subStepTimerMs <= 0 && bag.subStepCounter < 4) {
        const kinds = ['ENEMY_ASTRAL_BLADE', 'ENEMY_ACID_GLOB', 'ENEMY_ASTRAL_BLADE', 'ENEMY_FLASK'] as const;
        const ang = Math.atan2(ctx.playerY - 18 - (host.y - 24), ctx.playerX - host.x);
        ctx.onSpawnProjectile(host.id, host.x, host.y - 24, Math.cos(ang) * 320, Math.sin(ang) * 320, Math.round(30 * host.damageScale), 0, kinds[bag.subStepCounter]!);
        bag.subStepCounter += 1; bag.subStepTimerMs = P.a1VolleyIntervalMs;
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 380, '法球回旋');
      return;
    case 'A1B_STARFAN_CHARGE':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) bag.enterState('A1B_STARFAN_FIRE', 220, 'A1B · 五芒星辉散射');
      return;
    case 'A1B_STARFAN_FIRE':
      host.telegraph = 'NONE';
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        const baseAng = Math.atan2(ctx.playerY - 18 - (host.y - 24), ctx.playerX - host.x);
        for (let i = -2; i <= 2; i++) {
          const ang = baseAng + i * 0.21;
          ctx.onSpawnProjectile(host.id, host.x, host.y - 24, Math.cos(ang) * 290, Math.sin(ang) * 290, Math.round(26 * host.damageScale), 0, 'ENEMY_ASTRAL_BLADE');
        }
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 420, '星辉收敛');
      return;
    case 'A2_SLASH1_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) bag.enterState('A2_SLASH1_STRIKE', 100, 'A2 · 圣剑横斩 (1/3)');
      return;
    case 'A2_SLASH1_STRIKE':
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        host.x = clampGroundX(host.x + dir * 72, host.patrolMinX + 44, host.patrolMaxX - 44);
        if (Math.abs(ctx.playerX - host.x) <= 132 && Math.abs(ctx.playerY - bag.floorY) <= 72) ctx.onStrikePlayer(Math.round(42 * host.damageScale), dir, true, host);
      }
      if (bag.timerMs <= 0) bag.enterState('A2_SLASH2_WINDUP', P.a2Slash2WindupMs, 'A2 · 圣剑上挑 (2/3)');
      return;
    case 'A2_SLASH2_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) bag.enterState('A2_SLASH2_STRIKE', 100, 'A2 · 圣剑挑斩');
      return;
    case 'A2_SLASH2_STRIKE':
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        host.x = clampGroundX(host.x + dir * 72, host.patrolMinX + 44, host.patrolMaxX - 44);
        if (Math.abs(ctx.playerX - host.x) <= 138 && Math.abs(ctx.playerY - bag.floorY) <= 84) ctx.onStrikePlayer(Math.round(44 * host.damageScale), dir, true, host);
      }
      if (bag.timerMs <= 0) bag.enterState('A2_RED3_WINDUP', P.a2DelayedRedMs, 'A2 · 延迟纵贯重劈 (破防!)');
      return;
    case 'A2_RED3_WINDUP':
      host.telegraph = 'RED_UNPARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) bag.enterState('A2_RED3_STRIKE', 110, 'A2 · 圣剑灭世纵劈');
      return;
    case 'A2_RED3_STRIKE':
      host.telegraph = 'NONE';
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        host.x = clampGroundX(host.x + dir * 86, host.patrolMinX + 44, host.patrolMaxX - 44);
        ctx.onDrawGroundEffect?.('EXECUTOR_WAVE', host.x + dir * 76, bag.floorY);
        if (Math.abs(ctx.playerX - host.x) <= 162 && Math.abs(ctx.playerY - bag.floorY) <= 88) ctx.onStrikePlayer(Math.round(56 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 620, '圣剑归位');
      return;
    case 'A3_LASER_AIM':
      host.telegraph = 'RED_UNPARRIABLE';
      bag.arena.onElevatePorcelainPlatforms?.(true);
      bag.arena.onSyncAstrolabeLaser?.({ active: true, isHotBeam: false, originX: bag.centerX, originY: astroY, angleRad: computeAstrolabeLaserAngleRad(0) });
      if (bag.timerMs <= 0) bag.enterState('A3_LASER_SWEEP', P.a3LaserSweepMs, 'A3 · 天顶浑天星盘激光扫射！');
      return;
    case 'A3_LASER_SWEEP': {
      host.telegraph = 'RED_UNPARRIABLE';
      const prog = 1 - Math.max(0, bag.timerMs) / P.a3LaserSweepMs;
      const ang = computeAstrolabeLaserAngleRad(prog);
      bag.arena.onSyncAstrolabeLaser?.({ active: true, isHotBeam: true, originX: bag.centerX, originY: astroY, angleRad: ang });
      if (!bag.strikeCommitted && doesLaserIntersectPlayer(bag.centerX, astroY, ang, ctx.playerX, ctx.playerY)) {
        bag.strikeCommitted = true; ctx.onStrikePlayer(Math.round(48 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) {
        bag.arena.onSyncAstrolabeLaser?.({ active: false, isHotBeam: false, originX: bag.centerX, originY: astroY, angleRad: ang });
        bag.arena.onElevatePorcelainPlatforms?.(false);
        bag.enterState('RECOVER', 520, '星盘冷却');
      }
      return;
    }
    case 'A4_BLACKHOLE_PULL':
      host.telegraph = 'RED_UNPARRIABLE';
      bag.arena.onApplyBlackholePull?.(bag.anchorX, bag.floorY - 42, P.a4PullSpeedPxS, true);
      ctx.onDrawGroundEffect?.('GRAVITY_SIGIL', bag.anchorX, bag.floorY);
      if (bag.timerMs <= 0) bag.enterState('A4_BLACKHOLE_BLAST', 160, 'A4 · 奇点坍缩引爆');
      return;
    case 'A4_BLACKHOLE_BLAST':
      bag.arena.onApplyBlackholePull?.(bag.anchorX, bag.floorY - 42, 0, false);
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        if (Math.hypot(ctx.playerX - bag.anchorX, ctx.playerY - bag.floorY) <= P.a4BlastRadiusPx) ctx.onStrikePlayer(Math.round(50 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 460, '引力消散');
      return;
    case 'A5_MATRIX_WARN':
      host.telegraph = 'RED_UNPARRIABLE';
      bag.arena.onElevatePorcelainPlatforms?.(true);
      bag.arena.onSyncMatrixFloor?.('WARN', bag.centerX);
      if (bag.timerMs <= 0) bag.enterState('A5_MATRIX_BURN', P.a5MatrixBurnMs, 'A5 · 紫火电弧矩阵灼烧');
      return;
    case 'A5_MATRIX_BURN':
      host.telegraph = 'NONE';
      bag.arena.onSyncMatrixFloor?.('BURN', bag.centerX);
      if (!bag.strikeCommitted && ctx.playerY >= bag.floorY - 22 && Math.abs(ctx.playerX - bag.centerX) <= 390) {
        bag.strikeCommitted = true; ctx.onStrikePlayer(Math.round(38 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) { bag.arena.onSyncMatrixFloor?.('OFF', bag.centerX); bag.arena.onElevatePorcelainPlatforms?.(false); bag.enterState('RECOVER', 420, '矩阵熄灭'); }
      return;
    case 'RECOVER':
      host.telegraph = 'NONE';
      if (bag.timerMs <= 0) {
        if (phase === 1 && (Math.abs(dx) < 110 || bag.moveCycle % 2 === 0)) {
          const targetSide = ctx.playerX >= bag.centerX ? -1 : 1;
          host.x = clampGroundX(bag.centerX + targetSide * 145, host.patrolMinX + 48, host.patrolMaxX - 48);
        }
        bag.enterState('IDLE_DECIDE', phase === 3 ? 180 : 280, '蓄势观测');
      }
  }
}
