/**
 * 敌人与 Boss 持续地面酸液/硫磺毒火池对象池（src/world/EnemyFloorHazardPool.ts，热路径零 GC）：
 * 取代早期的 220ms 纯闪光占位，真正落地可持续 3.2s 的可见脉冲毒酸/硫磺火池并周期性灼烧立足其上的玩家。
 */

import type Phaser from 'phaser';
import { DepthLayer } from '../core/Constants';
import type { LightingDirector } from '../render/LightingDirector';
import type { IWorldDisplayRegistrar } from './ParallaxComposer';

interface EnemyHazardPoolSlot {
  active: boolean;
  x: number;
  y: number;
  radiusPx: number;
  isPoison: boolean;
  remainingSec: number;
  maxDurationSec: number;
  tickDmg: number;
  tickAccumSec: number;
  readonly sprite: Phaser.GameObjects.Sprite | null;
}

const MAX_ENEMY_HAZARD_POOLS = 12;

export class EnemyFloorHazardPool {
  private readonly slots: readonly EnemyHazardPoolSlot[];
  private pulseClockSec = 0;

  public constructor(
    scene: Phaser.Scene | null,
    private readonly registrar: IWorldDisplayRegistrar | null,
    private readonly lighting: LightingDirector | null
  ) {
    const arr: EnemyHazardPoolSlot[] = [];
    for (let i = 0; i < MAX_ENEMY_HAZARD_POOLS; i++) {
      const sprite =
        scene && registrar
          ? registrar.registerWorldLit(
              scene.add
                .sprite(-999, -999, 'synergy_fx_atlas', 'zone_poison_cloud_0')
                .setOrigin(0.5, 0.88)
                .setDepth(DepthLayer.TRAPS + 1)
                .setBlendMode(1)
                .setVisible(false)
            )
          : null;
      arr.push({
        active: false,
        x: 0,
        y: 0,
        radiusPx: 48,
        isPoison: true,
        remainingSec: 0,
        maxDurationSec: 3.2,
        tickDmg: 10,
        tickAccumSec: 0,
        sprite,
      });
    }
    this.slots = arr;
  }

  public spawn(
    x: number,
    y: number,
    radiusPx: number,
    isPoison: boolean,
    durationSec = 3.2,
    tickDmg = 10
  ): void {
    let target = this.slots.find((s) => !s.active);
    if (!target) {
      target = this.slots.reduce((best, cur) => (cur.remainingSec < best.remainingSec ? cur : best));
    }
    target.active = true;
    target.x = x;
    target.y = y;
    target.radiusPx = Math.max(32, Math.min(130, radiusPx));
    target.isPoison = isPoison;
    target.remainingSec = durationSec;
    target.maxDurationSec = durationSec;
    target.tickDmg = tickDmg;
    target.tickAccumSec = 0.25;

    if (target.sprite) {
      target.sprite
        .setFrame(isPoison ? 'zone_poison_cloud_0' : 'zone_oil_puddle_0')
        .setTint(isPoison ? 0x3ce682 : 0xff5e2b)
        .setPosition(x, y)
        .setScale(Math.max(0.85, target.radiusPx / 46), 0.72)
        .setAlpha(0.76)
        .setVisible(true);
    }
    this.lighting?.spawnTransientFlash(x, y - 14, isPoison ? 0x3ce682 : 0xff5e2b, radiusPx * 2.0, 2.2, 260);
  }

  public stepFixed(
    dtSec: number,
    playerX: number,
    playerY: number,
    playerInvulnerable: boolean,
    onDamagePlayer: (dmg: number, dirX: -1 | 1, isPoison: boolean) => void
  ): void {
    this.pulseClockSec += dtSec;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]!;
      if (!s.active) continue;
      s.remainingSec -= dtSec;
      if (s.remainingSec <= 0) {
        s.active = false;
        s.sprite?.setVisible(false);
        continue;
      }

      if (s.sprite) {
        const fade = Math.min(1, s.remainingSec / 0.55);
        const pulse = 0.62 + 0.16 * Math.sin(this.pulseClockSec * 8 + i);
        s.sprite.setAlpha(fade * pulse);
      }

      s.tickAccumSec += dtSec;
      if (s.tickAccumSec >= 0.55) {
        if (!playerInvulnerable && Math.abs(playerX - s.x) <= s.radiusPx && Math.abs(playerY - s.y) <= 26) {
          s.tickAccumSec = 0;
          onDamagePlayer(s.tickDmg, playerX >= s.x ? 1 : -1, s.isPoison);
        } else {
          s.tickAccumSec = 0.42;
        }
      }
    }
  }

  public clearAll(): void {
    for (const s of this.slots) {
      s.active = false;
      s.sprite?.setVisible(false);
    }
  }

  public destroy(): void {
    for (const s of this.slots) {
      if (s.sprite && this.registrar) {
        this.registrar.unregister(s.sprite);
        s.sprite.destroy();
      }
    }
  }
}
