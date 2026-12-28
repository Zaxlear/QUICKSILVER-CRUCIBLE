/**
 * 典狱长·萨尔弗（Boss 1）M5 刑炉格栅交替节拍与 M1~M6 招式选择及单步执行器
 * （src/entities/enemies/bosses/FurnaceWardenPatterns.ts）。
 */

import { BOSS_COMBAT_SPECS } from '../../../data/dialogue.data';
import type { BaseEnemy, EnemyStepContext } from '../BaseEnemy';
import { clampGroundX } from '../PerceptionSensor';
import type { BossArenaCallbacks, GrateStateKind } from './BossTypes';

export type SulfurMoveState =
  | 'IDLE_PROWL'
  | 'ROAR_TRANSITION'
  | 'M1_S1_WINDUP' | 'M1_S1_STRIKE' | 'M1_GAP' | 'M1_S2_WINDUP' | 'M1_S2_STRIKE'
  | 'M2_HOOK_WINDUP' | 'M2_HOOK_STRIKE'
  | 'M3_SMOKE_WINDUP' | 'M3_SMOKE_ACTIVE'
  | 'M4_LEAP' | 'M4_SLAM_WINDUP' | 'M4_SLAM_STRIKE'
  | 'M6_WHIRL_WINDUP' | 'M6_WHIRL_SPIN' | 'M6_WHIRL_PANT'
  | 'M7_MORTAR_WINDUP' | 'M7_MORTAR_FIRE'
  | 'RECOVER';

export interface SulfurRuntimeBag {
  state: SulfurMoveState;
  timerMs: number;
  strikeCommitted: boolean;
  moveCycle: number;
  whirlDir: -1 | 1;
  readonly floorY: number;
  leapStartX: number;
  leapTargetX: number;
  lastMoveKind: string;
  subStepCounter: number;
  subStepTimerMs: number;
  readonly arena: BossArenaCallbacks;
  enterState: (next: SulfurMoveState, durationMs: number, labelZh: string) => void;
}

const S = BOSS_COMBAT_SPECS.SULFUR;

export function advanceFurnaceGrateCycle(
  grateClockMs: number,
  grateParity: number,
  dtMs: number,
  phase: 1 | 2
): {
  readonly nextClockMs: number;
  readonly nextParity: number;
  readonly activeGrates: readonly (0 | 1 | 2 | 3)[];
  readonly gratePhase: GrateStateKind;
} {
  let clock = grateClockMs + dtMs;
  let parity = grateParity;
  const cycleMs = S.m5GrateWarnMs + S.m5GrateEruptMs + (phase === 2 ? 450 : 1600);
  if (clock >= cycleMs) {
    clock -= cycleMs;
    parity ^= 1;
  }
  const activeGrates: readonly (0 | 1 | 2 | 3)[] =
    phase === 2 ? (parity === 0 ? [0, 2] : [1, 3]) : [parity === 0 ? 0 : 3];
  const gratePhase: GrateStateKind =
    clock < S.m5GrateWarnMs ? 'WARN' : clock < S.m5GrateWarnMs + S.m5GrateEruptMs ? 'ERUPT' : 'IDLE';
  return { nextClockMs: clock, nextParity: parity, activeGrates, gratePhase };
}

export function chooseNextSulfurAttack(
  phase: 1 | 2,
  moveCycle: number,
  absDx: number,
  lastMoveKind = ''
): { readonly state: SulfurMoveState; readonly durationMs: number; readonly labelZh: string; readonly kind: string } {
  if (absDx > 175) {
    if (lastMoveKind === 'M4') {
      return phase === 2
        ? { state: 'M7_MORTAR_WINDUP', durationMs: 520, labelZh: 'M7 · 炉膛熔渣迫击三连', kind: 'M7' }
        : { state: 'M2_HOOK_WINDUP', durationMs: S.m2HookWindupMs, labelZh: 'M2 · 锁链远距钩抓横扫', kind: 'M2' };
    }
    if (lastMoveKind === 'M7') {
      return { state: 'M2_HOOK_WINDUP', durationMs: S.m2HookWindupMs, labelZh: 'M2 · 锁链远距钩抓横扫', kind: 'M2' };
    }
    return { state: 'M4_LEAP', durationMs: S.m4LeapMs, labelZh: 'M4 · 陨铁抛物飞跃砸地', kind: 'M4' };
  }
  if (phase === 2 && moveCycle % 4 === 0 && lastMoveKind !== 'M6') {
    return { state: 'M6_WHIRL_WINDUP', durationMs: S.m6WhirlWindupMs, labelZh: 'M6 · 大焚化大风车冲锋', kind: 'M6' };
  }
  const slot = moveCycle % 4;
  if (slot === 1) return { state: 'M1_S1_WINDUP', durationMs: S.m1Stage1WindupMs, labelZh: 'M1 · 香炉摆锤二连砸', kind: 'M1' };
  if (slot === 2 && absDx < 145) return { state: 'M3_SMOKE_WINDUP', durationMs: S.m3SmokeWindupMs, labelZh: 'M3 · 硫磺毒烟喷发', kind: 'M3' };
  if (slot === 3 && phase === 2) return { state: 'M7_MORTAR_WINDUP', durationMs: 520, labelZh: 'M7 · 炉膛熔渣迫击三连', kind: 'M7' };
  return { state: 'M4_LEAP', durationMs: S.m4LeapMs, labelZh: 'M4 · 陨铁抛物飞跃砸地', kind: 'M4' };
}

export function stepSulfurAttackState(host: BaseEnemy, phase: 1 | 2, bag: SulfurRuntimeBag, ctx: EnemyStepContext): void {
  const dx = ctx.playerX - host.x;
  const absDx = Math.abs(dx);
  const dir: -1 | 1 = dx >= 0 ? 1 : -1;

  switch (bag.state) {
    case 'ROAR_TRANSITION':
      host.telegraph = 'RED_UNPARRIABLE';
      if (bag.timerMs <= 0) {
        host.telegraph = 'NONE'; bag.whirlDir = dir; bag.lastMoveKind = 'M6';
        bag.enterState('M6_WHIRL_WINDUP', S.m6WhirlWindupMs, 'M6 · 大焚化大风车冲锋');
      }
      return;
    case 'IDLE_PROWL':
      host.facing = dir; host.telegraph = 'NONE'; host.y = bag.floorY;
      if (absDx > 86) host.x = clampGroundX(host.x + dir * (phase === 2 ? 136 : 98) * host.speedScale * ctx.dtSec, host.patrolMinX, host.patrolMaxX);
      if (bag.timerMs <= 0) {
        bag.moveCycle += 1; bag.whirlDir = dir;
        const nx = chooseNextSulfurAttack(phase, bag.moveCycle, absDx, bag.lastMoveKind);
        bag.lastMoveKind = nx.kind;
        if (nx.state === 'M4_LEAP') {
          bag.leapStartX = host.x;
          bag.leapTargetX = clampGroundX(ctx.playerX, host.patrolMinX + 48, host.patrolMaxX - 48);
        }
        bag.enterState(nx.state, nx.durationMs, nx.labelZh);
      }
      return;
    case 'M1_S1_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE';
      if (bag.timerMs <= 0) bag.enterState('M1_S1_STRIKE', S.m1Stage1ActiveMs, 'M1 · 香炉摆锤首砸');
      return;
    case 'M1_S1_STRIKE':
      host.telegraph = 'NONE';
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        host.x = clampGroundX(host.x + host.facing * 26, host.patrolMinX, host.patrolMaxX);
        if (Math.abs(ctx.playerX - (host.x + host.facing * 42)) <= 68 && Math.abs(ctx.playerY - host.y) <= 52) ctx.onStrikePlayer(Math.round(38 * host.damageScale), host.facing, true, host);
      }
      if (bag.timerMs <= 0) bag.enterState('M1_GAP', S.m1Stage1RecoverMs, 'M1 · 二段蓄势');
      return;
    case 'M1_GAP':
      if (bag.timerMs <= 0) { host.facing = dir; bag.enterState('M1_S2_WINDUP', S.m1Stage2WindupMs, 'M1 · 香炉二连重砸'); }
      return;
    case 'M1_S2_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE';
      if (bag.timerMs <= 0) bag.enterState('M1_S2_STRIKE', S.m1Stage2ActiveMs, 'M1 · 熔火重锤裂地');
      return;
    case 'M1_S2_STRIKE':
      host.telegraph = 'NONE';
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        if (Math.abs(ctx.playerX - (host.x + host.facing * 48)) <= 76 && Math.abs(ctx.playerY - host.y) <= 56) ctx.onStrikePlayer(Math.round(46 * host.damageScale), host.facing, true, host);
        if (phase === 2) { bag.arena.onSpawnSulfurWave?.(host.x, bag.floorY, 1); bag.arena.onSpawnSulfurWave?.(host.x, bag.floorY, -1); }
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', S.m1Stage2RecoverMs, '收锤硬直');
      return;
    case 'M2_HOOK_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      ctx.onDrawBeam?.('WEAVER_RAY', host.x, host.y - 44, clampGroundX(host.x + host.facing * S.m2HookRangePx, host.patrolMinX, host.patrolMaxX), host.y - 40, false);
      if (bag.timerMs <= 0) bag.enterState('M2_HOOK_STRIKE', S.m2HookActiveMs + 70, 'M2 · 锁链钩抓横扫');
      return;
    case 'M2_HOOK_STRIKE':
      host.telegraph = 'NONE';
      ctx.onDrawBeam?.('PRELATE_TETHER', host.x, host.y - 44, clampGroundX(host.x + host.facing * S.m2HookRangePx, host.patrolMinX, host.patrolMaxX), host.y - 36, true);
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        if ((ctx.playerX - host.x) * host.facing > 0 && absDx <= S.m2HookRangePx && Math.abs(ctx.playerY - host.y) <= 46) ctx.onStrikePlayer(Math.round(36 * host.damageScale), host.facing, true, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', S.m2HookRecoverMs, '锁链回收');
      return;
    case 'M3_SMOKE_WINDUP':
      host.telegraph = 'RED_UNPARRIABLE';
      ctx.onDrawGroundEffect?.('GRAVITY_SIGIL', host.x, bag.floorY);
      if (bag.timerMs <= 0) bag.enterState('M3_SMOKE_ACTIVE', S.m3SmokeActiveMs, 'M3 · 硫磺毒烟喷发');
      return;
    case 'M3_SMOKE_ACTIVE':
      host.telegraph = 'RED_UNPARRIABLE';
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        ctx.onSpawnAcidOrFireHazard(host.x, bag.floorY, S.m3SmokeRadiusPx, false);
        if (Math.hypot(ctx.playerX - host.x, ctx.playerY - host.y) <= S.m3SmokeRadiusPx) ctx.onStrikePlayer(Math.round(40 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', S.m3SmokeRecoverMs, '炉门闭合');
      return;
    case 'M4_LEAP': {
      host.telegraph = 'RED_UNPARRIABLE';
      const prog = Math.max(0, Math.min(1, 1 - bag.timerMs / S.m4LeapMs));
      host.x = clampGroundX(bag.leapStartX + (bag.leapTargetX - bag.leapStartX) * prog, host.patrolMinX + 40, host.patrolMaxX - 40);
      host.y = bag.floorY - Math.sin(prog * Math.PI * 0.65) * 116;
      ctx.onDrawGroundEffect?.('GRAVITY_SIGIL', bag.leapTargetX, bag.floorY);
      if (bag.timerMs <= 0) bag.enterState('M4_SLAM_WINDUP', S.m4SlamWindupMs, 'M4 · 陨铁泰山压顶');
      return;
    }
    case 'M4_SLAM_WINDUP':
      host.telegraph = 'RED_UNPARRIABLE';
      host.x = bag.leapTargetX; host.y = bag.floorY - 94;
      ctx.onDrawGroundEffect?.('GRAVITY_SIGIL', bag.leapTargetX, bag.floorY);
      if (bag.timerMs <= 0) { host.y = bag.floorY; bag.enterState('M4_SLAM_STRIKE', S.m4SlamActiveMs, 'M4 · 熔铁震地双浪'); }
      return;
    case 'M4_SLAM_STRIKE':
      host.telegraph = 'NONE'; host.y = bag.floorY;
      if (!bag.strikeCommitted) {
        bag.strikeCommitted = true;
        ctx.onDrawGroundEffect?.('EXECUTOR_WAVE', host.x - 84, bag.floorY);
        ctx.onDrawGroundEffect?.('EXECUTOR_WAVE', host.x + 84, bag.floorY);
        bag.arena.onSpawnSulfurWave?.(host.x, bag.floorY, 1);
        bag.arena.onSpawnSulfurWave?.(host.x, bag.floorY, -1);
        if (Math.abs(ctx.playerX - host.x) <= 108 && ctx.playerY >= bag.floorY - 46) ctx.onStrikePlayer(Math.round(46 * host.damageScale), dir, false, host);
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', S.m4SlamRecoverMs, '拔锤大硬直');
      return;
    case 'M6_WHIRL_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE';
      if (bag.timerMs <= 0) bag.enterState('M6_WHIRL_SPIN', S.m6WhirlSpinMs, 'M6 · 双链焚化大风车');
      return;
    case 'M6_WHIRL_SPIN':
      host.telegraph = 'YELLOW_PARRIABLE';
      host.x += bag.whirlDir * 265 * host.speedScale * ctx.dtSec;
      if (host.x <= host.patrolMinX + 36) { host.x = host.patrolMinX + 36; bag.whirlDir = 1; }
      if (host.x >= host.patrolMaxX - 36) { host.x = host.patrolMaxX - 36; bag.whirlDir = -1; }
      host.facing = bag.whirlDir;
      if (!bag.strikeCommitted && Math.abs(ctx.playerX - host.x) <= 68 && Math.abs(ctx.playerY - host.y) <= 58) {
        bag.strikeCommitted = true;
        ctx.onStrikePlayer(Math.round(40 * host.damageScale), bag.whirlDir, true, host);
      }
      if (Math.floor(bag.timerMs / 280) % 2 === 0) bag.strikeCommitted = false;
      if (bag.timerMs <= 0) bag.enterState('M6_WHIRL_PANT', S.m6WhirlPantMs, '旋风过载喘息');
      return;
    case 'M7_MORTAR_WINDUP':
      host.telegraph = 'YELLOW_PARRIABLE'; host.facing = dir;
      if (bag.timerMs <= 0) { bag.subStepCounter = 0; bag.subStepTimerMs = 0; bag.enterState('M7_MORTAR_FIRE', 620, 'M7 · 炉膛熔渣迫击三连'); }
      return;
    case 'M7_MORTAR_FIRE':
      host.telegraph = 'NONE'; bag.subStepTimerMs -= ctx.dtMs;
      if (bag.subStepTimerMs <= 0 && bag.subStepCounter < 3) {
        const offset = (bag.subStepCounter - 1) * 90;
        const targetX = clampGroundX(ctx.playerX + offset, host.patrolMinX + 40, host.patrolMaxX - 40);
        const vx = Math.max(-280, Math.min(280, (targetX - host.x) * 1.15));
        ctx.onSpawnProjectile(host.id, host.x, host.y - 64, vx, -340 - bag.subStepCounter * 35, Math.round(32 * host.damageScale), 820, 'ENEMY_FLASK');
        bag.subStepCounter += 1; bag.subStepTimerMs = 175;
      }
      if (bag.timerMs <= 0) bag.enterState('RECOVER', 460, '炉膛泄压');
      return;
    case 'M6_WHIRL_PANT':
    case 'RECOVER':
      host.telegraph = 'NONE'; host.y = bag.floorY;
      if (bag.timerMs <= 0) bag.enterState('IDLE_PROWL', phase === 2 ? 260 : 380, '司炉步进');
  }
}
