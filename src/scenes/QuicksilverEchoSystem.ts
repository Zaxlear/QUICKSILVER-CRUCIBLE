/**
 * 「水银残影（Quicksilver Echo）」精准闪避慢动作诱饵系统与显式暴击名牌映射器
 * （src/scenes/QuicksilverEchoSystem.ts，严格 <= 120 行）。
 */

import type { ProjectilePool } from '../combat/ProjectilePool';
import type { ClockController } from '../core/ClockController';
import { CombatMomentum } from '../core/CombatMomentumTracker';
import { EventBus } from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import type { WeaponCritRuleId } from '../data/weapons.data';
import type { BaseEnemy } from '../entities/enemies/BaseEnemy';
import type { PlayerEntity } from '../entities/player/PlayerEntity';
import type { CameraRig } from '../render/CameraRig';
import type { GhostTrailRenderer } from '../render/GhostTrailRenderer';
import type { LightingDirector } from '../render/LightingDirector';
import type { ActiveCameraPostFXBundle } from '../render/pipelines/PipelineRegistry';
import type { ParticleDirector } from '../render/vfx/ParticleDirector';

export function resolveExplicitCritTagZh(rule: WeaponCritRuleId, usedEcho: boolean, forcedParry: boolean): string | null {
  if (usedEcho) return '-水银残影-';
  if (forcedParry) return '-完美弹反-';
  switch (rule) {
    case 'BACKSTAB_180': return '-背刺必暴-';
    case 'POST_DODGE_OR_PARRY_1800MS': return '-翻滚突刺-';
    case 'COMBO_STAGE_3_AND_5': return '-双刃绝斩-';
    case 'RHYTHM_WINDOW_220_380MS': return '-节拍重斩-';
    case 'CRUSH_FROZEN_STUN_ROOT': return '-破防碎击-';
    case 'HALBERD_SWEETSPOT_64_112PX': return '-戟尖甜区-';
    case 'SNIPER_160PX_OR_3_STUCK_ARROWS': return '-远距穿刺-';
    case 'ELECTRIFIED_OR_ROOTED': return '-感电钉杀-';
    case 'CATALYST_OILED_OR_IGNITED': return '-催化燃爆-';
    case 'LIQUID_CONDUCTOR_OR_CHAIN_BOUNCE': return '-电弧过载-';
    case 'PARRY_SHOCKWAVE': return '-盾反破防-';
    case 'PRISM_PARRY_TRIPLE_BEAM': return '-镜光折射-';
    default: return null;
  }
}

export class QuicksilverEchoController {
  private slowMoRemainingMs = 0;

  public stepFixed(params: {
    readonly dtMs: number;
    readonly clock: ClockController;
    readonly player: PlayerEntity;
    readonly enemies: readonly BaseEnemy[];
    readonly projectiles: ProjectilePool;
    readonly particles: ParticleDirector;
    readonly lighting: LightingDirector;
    readonly cameraRig: CameraRig;
    readonly postFx: ActiveCameraPostFXBundle;
    readonly ghostTrail?: GhostTrailRenderer | null;
    readonly heroFrameName?: string;
  }): void {
    const { dtMs, clock, player, enemies, projectiles, particles, lighting, cameraRig, postFx, ghostTrail, heroFrameName } = params;

    CombatMomentum.stepFixed(dtMs);

    if (this.slowMoRemainingMs > 0) {
      this.slowMoRemainingMs = Math.max(0, this.slowMoRemainingMs - dtMs);
      if (this.slowMoRemainingMs === 0 && !clock.isPaused) {
        clock.setTimeScale(1.0);
      }
    }

    if (player.state !== 'DodgeRoll' || !player.ctx.isInvulnerable || !CombatMomentum.canTriggerEcho) return;

    const px = player.physics.x;
    const py = player.physics.y;
    let threatenedBy: BaseEnemy | null = null;

    for (let i = 0; i < enemies.length; i++) {
      const ag = enemies[i]!;
      if (!ag.isAlive) continue;
      if (ag.telegraph === 'NONE') continue;
      if (Math.hypot(ag.x - px, ag.y - py) <= 68) {
        threatenedBy = ag;
        break;
      }
    }

    let nearEnemyProj = false;
    if (!threatenedBy && projectiles.activeCount > 0) {
      projectiles.forEachActive((p) => {
        if (!nearEnemyProj && p.faction === 'ENEMY' && Math.hypot(p.x - px, p.y - (py - 16)) <= 32) {
          nearEnemyProj = true;
        }
      });
    }

    if (!threatenedBy && !nearEnemyProj) return;
    if (!CombatMomentum.triggerQuicksilverEcho(px, py)) return;

    this.slowMoRemainingMs = 95;
    clock.setTimeScale(0.28);
    ghostTrail?.spawnEchoDecoy(px, py, heroFrameName || 'hero_idle_0', player.physics.facing < 0, 1.18);
    particles.damageNumbers.spawnLabel(px, py - 42, '✦ 水银残影!', 'PARRY');
    lighting.spawnTransientFlash(px, py - 18, 0x38bdf8, 220, 2.5, 240);
    if (PlayerProfile.settings.hitFlash) {
      postFx.chromaticImpact.triggerPulse(0.42, px, py - 18, cameraRig.worldMainCam);
    }
    cameraRig.addTrauma(0.16);
    cameraRig.triggerZoomPunch(0.04);
    EventBus.emit('audio:sfx_requested', { sfxId: 'sfx_parry_clang', worldX: px });

    if (threatenedBy) {
      if (threatenedBy.isBoss) {
        // Boss 免疫闪避打断硬直（防止无限滚晕），但精准残影削减 1.5 韧性加速破防！
        threatenedBy.poise = Math.max(0.4, threatenedBy.poise - 1.5);
        particles.damageNumbers.spawnLabel(threatenedBy.x, threatenedBy.y - 54, '✦破韧!', 'PARRY');
      } else {
        threatenedBy.forceStun(560);
        particles.damageNumbers.spawnLabel(threatenedBy.x, threatenedBy.y - 44, '? ?', 'PARRY');
      }
    }
  }
}
