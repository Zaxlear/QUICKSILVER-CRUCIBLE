import Phaser from 'phaser';
import { PALETTE_VOID_HEX } from '../core/Constants';
import { PlayerProfile } from '../core/PlayerProfileStore';

// 静态确定性 1D 连续梯度表（[-1, 1] 均匀离散集），全程零非确定性随机调用
const DETERMINISTIC_GRAD_64: readonly number[] = [
  0.84, -0.62, 0.31, -0.95, 0.47, 0.18, -0.79, 0.66, -0.24, 0.91, -0.53, 0.12, 0.73, -0.88, 0.39,
  -0.15, -0.71, 0.58, -0.36, 0.97, -0.44, 0.27, 0.81, -0.69, 0.19, -0.92, 0.51, -0.08, -0.83, 0.64,
  -0.29, 0.76, 0.42, -0.75, 0.14, 0.89, -0.57, 0.33, -0.96, 0.22, 0.68, -0.49, 0.86, -0.17, -0.64,
  0.93, -0.38, 0.54, -0.81, 0.26, 0.72, -0.91, 0.45, -0.11, -0.67, 0.82, -0.32, 0.59, 0.16, -0.86,
  0.49, -0.73, 0.94, -0.21,
];

function smoothContinuousNoise1D(x: number): number {
  const xi = Math.floor(x);
  const xf = x - xi;
  // 五次 Hermite 平滑曲线 6t^5 - 15t^4 + 10t^3 确保高刷下导数连续不伤眼
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const g0 = DETERMINISTIC_GRAD_64[xi & 63]! * xf;
  const g1 = DETERMINISTIC_GRAD_64[(xi + 1) & 63]! * (xf - 1);
  return Math.max(-1, Math.min(1, (g0 + u * (g1 - g0)) * 1.85));
}

import {
  clampCameraScrollWithCentering,
  createActionCameraState,
  snapActionCameraState,
  stepActionCameraFollow,
  type ActionCameraInput,
  type WorldCameraBounds,
} from './CameraDirectorMath';

export type { ActionCameraInput, WorldCameraBounds } from './CameraDirectorMath';

/**
 * 双摄像机零污染同步控制器：
 * - WorldMainCam: 承载 Light2D 光照世界、Dead Cells 式死区前瞻、动态景别缩放、创伤震动与全屏 PostFX
 * - TelegraphOverlayCam: 透明背景叠加，仅同步基准 scrollX/Y 与 zoom，彻底免疫震动旋转与模糊
 */
export class CameraRig {
  public readonly worldMainCam: Phaser.Cameras.Scene2D.Camera;
  public readonly telegraphOverlayCam: Phaser.Cameras.Scene2D.Camera;

  private readonly scene: Phaser.Scene;
  private readonly worldLitObjects = new Set<Phaser.GameObjects.GameObject>();
  private readonly crispOverlayObjects = new Set<Phaser.GameObjects.GameObject>();
  private readonly actionState = createActionCameraState();

  private focusX = 0;
  private focusY = 0;
  private targetLookaheadX = 0;
  private targetLookaheadY = 0;
  private currentLookaheadX = 0;
  private currentLookaheadY = 0;
  private bounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  private targetBounds: WorldCameraBounds | null = null;

  private baseZoom = 1.0;
  private targetZoom = 1.0;
  private zoomPunch = 0;
  private trauma = 0;
  private noiseClockSec = 0;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const width = scene.scale.width;
    const height = scene.scale.height;

    this.worldMainCam = scene.cameras.main;
    this.worldMainCam.setName('world_main');
    this.worldMainCam.setBackgroundColor(PALETTE_VOID_HEX);
    this.worldMainCam.setSize(width, height);

    this.telegraphOverlayCam = scene.cameras.add(0, 0, width, height, false, 'telegraph');
    this.telegraphOverlayCam.transparent = true;

    this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncCameras, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  public get currentTrauma(): number {
    return this.trauma;
  }

  public get currentZoom(): number {
    return this.baseZoom + this.zoomPunch;
  }

  public registerWorldLit<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.worldLitObjects.add(obj);
    this.telegraphOverlayCam.ignore(obj);
    return obj;
  }

  public registerCrispOverlay<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.crispOverlayObjects.add(obj);
    this.worldMainCam.ignore(obj);
    return obj;
  }

  public unregister(obj: Phaser.GameObjects.GameObject): void {
    this.worldLitObjects.delete(obj);
    this.crispOverlayObjects.delete(obj);
  }

  public setFocus(worldX: number, worldY: number, snap = false): void {
    this.focusX = worldX;
    this.focusY = worldY;
    if (snap) snapActionCameraState(this.actionState, worldX, worldY);
  }

  public followActionTarget(input: ActionCameraInput, dtSec: number): void {
    const out = stepActionCameraFollow(this.actionState, input, dtSec);
    this.focusX = out.focusX;
    this.focusY = out.focusY;
    this.targetLookaheadX = out.lookaheadX;
    this.targetLookaheadY = out.lookaheadY;
    this.currentLookaheadX = out.lookaheadX;
    this.currentLookaheadY = out.lookaheadY;
  }

  public setLookahead(offsetX: number, offsetY = 0): void {
    this.targetLookaheadX = offsetX;
    this.targetLookaheadY = offsetY;
  }

  public setTargetZoom(zoom: number, immediate = false): void {
    this.targetZoom = Math.max(0.82, Math.min(1.28, zoom));
    if (immediate) this.baseZoom = this.targetZoom;
  }

  public triggerZoomPunch(deltaZoom: number): void {
    this.zoomPunch = Math.max(-0.08, Math.min(0.12, this.zoomPunch + deltaZoom));
  }

  public setWorldBounds(bounds: WorldCameraBounds | null): void {
    this.bounds = bounds ? { ...bounds } : null;
    this.targetBounds = bounds;
  }

  /** 跨房间/走廊过渡时平滑阻尼插值摄像机边界，杜绝镜头硬切跳变 */
  public transitionWorldBounds(nextBounds: WorldCameraBounds | null, immediate = false): void {
    if (!nextBounds || immediate || !this.bounds) {
      this.setWorldBounds(nextBounds);
      return;
    }
    this.targetBounds = nextBounds;
  }

  public addTrauma(amount: number): void {
    if (amount <= 0) return;
    this.trauma = Math.min(1.0, Math.max(0, this.trauma + amount));
  }

  /** 在 120Hz 固定步长或帧步进中衰减创伤度、缩放冲击与边界阻尼 */
  public stepSimulation(dtSec: number): void {
    this.noiseClockSec += dtSec;

    if (this.trauma > 0) {
      const decay = (1.85 * this.trauma + 0.65) * dtSec;
      this.trauma = Math.max(0, this.trauma - decay);
    }

    const blend = 1 - Math.exp(-8.5 * dtSec);
    this.currentLookaheadX += (this.targetLookaheadX - this.currentLookaheadX) * blend;
    this.currentLookaheadY += (this.targetLookaheadY - this.currentLookaheadY) * blend;

    const zoomBlend = 1 - Math.exp(-5.0 * dtSec);
    this.baseZoom += (this.targetZoom - this.baseZoom) * zoomBlend;
    if (Math.abs(this.zoomPunch) > 0.0005) {
      this.zoomPunch *= Math.exp(-9.5 * dtSec);
    } else {
      this.zoomPunch = 0;
    }

    if (this.bounds && this.targetBounds) {
      const bBlend = 1 - Math.exp(-7.5 * dtSec);
      this.bounds.minX += (this.targetBounds.minX - this.bounds.minX) * bBlend;
      this.bounds.minY += (this.targetBounds.minY - this.bounds.minY) * bBlend;
      this.bounds.maxX += (this.targetBounds.maxX - this.bounds.maxX) * bBlend;
      this.bounds.maxY += (this.targetBounds.maxY - this.bounds.maxY) * bBlend;
    }
  }

  public resize(logicalWidth: number, logicalHeight: number): void {
    this.worldMainCam.setSize(logicalWidth, logicalHeight);
    this.telegraphOverlayCam.setSize(logicalWidth, logicalHeight);
    this.syncCameras();
  }

  public syncCameras(): void {
    const viewW = this.worldMainCam.width;
    const viewH = this.worldMainCam.height;
    const effectiveZoom = Math.max(0.8, Math.min(1.35, this.baseZoom + this.zoomPunch));

    const { scrollX: baseScrollX, scrollY: baseScrollY } = clampCameraScrollWithCentering(
      this.focusX + this.currentLookaheadX,
      this.focusY + this.currentLookaheadY,
      viewW,
      viewH,
      effectiveZoom,
      this.bounds
    );

    const t2 = this.trauma * this.trauma;
    const t3 = t2 * this.trauma;
    const tSec = this.noiseClockSec;

    const shakeMult = PlayerProfile.shakeMultiplier;
    const shakeX = t2 > 0 && shakeMult > 0 ? 12.0 * t2 * shakeMult * smoothContinuousNoise1D(28.0 * tSec) : 0;
    const shakeY = t2 > 0 && shakeMult > 0 ? 8.5 * t2 * shakeMult * smoothContinuousNoise1D(28.0 * tSec + 100.0) : 0;
    const shakeDeg = t3 > 0 && shakeMult > 0 ? 1.3 * t3 * shakeMult * smoothContinuousNoise1D(22.0 * tSec + 200.0) : 0;

    this.worldMainCam.setZoom(effectiveZoom);
    this.worldMainCam.setScroll(baseScrollX + shakeX, baseScrollY + shakeY);
    this.worldMainCam.setRotation((shakeDeg * Math.PI) / 180.0);

    // TelegraphOverlayCam 严格同步无震动基准坐标与缩放，杜绝旋转与后处理重影
    this.telegraphOverlayCam.setZoom(effectiveZoom);
    this.telegraphOverlayCam.setScroll(baseScrollX, baseScrollY);
    this.telegraphOverlayCam.setRotation(0);
  }

  public destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncCameras, this);
    this.worldLitObjects.clear();
    this.crispOverlayObjects.clear();
  }
}
