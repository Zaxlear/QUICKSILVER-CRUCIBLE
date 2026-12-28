import Phaser from 'phaser';
import { DepthLayer } from '../core/Constants';
import { ObjectPool, type IPoolable } from '../core/ObjectPool';
import type { CameraRig } from './CameraRig';

const GHOST_INITIAL_ALPHA = 0.65;
const GHOST_LIFETIME_SEC = 0.18; // 180ms 线性渐隐归零
const GHOST_CYAN_TINT = 0x38bdf8;

class PooledGhostImage implements IPoolable {
  public readonly image: Phaser.GameObjects.Image;
  public active = false;
  public elapsedSec = 0;
  public lifetimeSec = GHOST_LIFETIME_SEC;
  public initAlpha = GHOST_INITIAL_ALPHA;
  public isEcho = false;

  public constructor(scene: Phaser.Scene, cameraRig: CameraRig) {
    this.image = scene.add
      .image(0, 0, 'hero_atlas', 'hero_dodge_roll_1')
      .setOrigin(0.5, 1.0)
      .setDepth(DepthLayer.PLAYER_GHOST)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTintFill(GHOST_CYAN_TINT)
      .setVisible(false)
      .setActive(false);
    cameraRig.registerWorldLit(this.image);
  }

  public activate(
    x: number,
    y: number,
    frameKey: string,
    flipX: boolean,
    scale: number,
    lifetimeSec = GHOST_LIFETIME_SEC,
    initAlpha = GHOST_INITIAL_ALPHA,
    isEcho = false
  ): void {
    this.active = true;
    this.elapsedSec = 0;
    this.lifetimeSec = lifetimeSec;
    this.initAlpha = initAlpha;
    this.isEcho = isEcho;
    this.image
      .setTexture('hero_atlas', frameKey)
      .setPosition(x, y)
      .setFlipX(flipX)
      .setScale(scale)
      .setTintFill(isEcho ? 0x38bdf8 : GHOST_CYAN_TINT)
      .setAlpha(initAlpha)
      .setVisible(true)
      .setActive(true);
  }

  public reset(): void {
    this.active = false;
    this.elapsedSec = 0;
    this.lifetimeSec = GHOST_LIFETIME_SEC;
    this.isEcho = false;
    this.image.setVisible(false).setActive(false).setAlpha(0);
  }
}

/**
 * 翻滚残影与「水银残影（Quicksilver Echo）」留驻诱饵零 GC 对象池（src/render/GhostTrailRenderer.ts）。
 */
export class GhostTrailRenderer {
  private readonly pool: ObjectPool<PooledGhostImage>;

  public constructor(scene: Phaser.Scene, cameraRig: CameraRig) {
    this.pool = new ObjectPool<PooledGhostImage>(
      () => new PooledGhostImage(scene, cameraRig),
      24,
      48
    );
  }

  public get activeGhostCount(): number {
    return this.pool.activeCount;
  }

  public spawnGhost(x: number, y: number, frameKey: string, flipX: boolean, scale = 1.0): void {
    const slot = this.pool.acquire();
    slot.activate(x, y, frameKey, flipX, scale);
  }

  public spawnEchoDecoy(x: number, y: number, frameKey: string, flipX: boolean, scale = 1.18): void {
    const slot = this.pool.acquire();
    slot.activate(x, y, frameKey, flipX, scale, 1.75, 0.92, true);
  }

  public step(dtSec: number): void {
    this.pool.forEachActive((slot) => {
      slot.elapsedSec += dtSec;
      if (slot.elapsedSec >= slot.lifetimeSec) {
        this.pool.release(slot);
      } else {
        const ratio = 1 - slot.elapsedSec / slot.lifetimeSec;
        const pulse = slot.isEcho ? 0.72 + 0.28 * Math.sin(slot.elapsedSec * 16) : 1.0;
        slot.image.setAlpha(slot.initAlpha * ratio * pulse);
      }
    });
  }

  public clearAll(): void {
    this.pool.releaseAll();
  }
}
