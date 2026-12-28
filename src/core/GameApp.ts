import Phaser from 'phaser';
import { MAX_HARDWARE_LIGHTS, PALETTE_VOID_HEX } from './Constants';
import { EventBus, type ViewportSnapshotPayload } from './EventBus';

export interface GameAppConfig {
  readonly parentId: string;
  readonly stageElementId?: string;
  readonly scenes: Phaser.Types.Scenes.SceneType[];
  readonly sampleViewportSnapshot: () => ViewportSnapshotPayload;
  readonly applyStagePresentation?: (stageEl: HTMLElement | null, snap: ViewportSnapshotPayload) => void;
  readonly tryLockNativeLandscape?: () => void;
}

declare global {
  interface Window {
    __QC_GAME_APP__?: GameApp;
  }
}

/**
 * Phaser.Game WebGL 实例工厂与自适应横屏舞台生命周期总控（src/core/GameApp.ts）。
 * 遵循 core 层单向依赖原则，由入口注入设备视口采样器、舞台旋转变换器与场景列表。
 */
export class GameApp {
  public readonly game: Phaser.Game;
  private readonly config: GameAppConfig;
  private readonly stageEl: HTMLElement | null;
  private lastSnapshot: ViewportSnapshotPayload;
  private settledResizeTimer: ReturnType<typeof setTimeout> | null = null;
  private settledRafId = 0;

  public constructor(config: GameAppConfig) {
    this.config = config;
    this.stageEl =
      typeof document !== 'undefined'
        ? document.getElementById(config.stageElementId ?? 'app-stage')
        : null;
    this.assertWebGLSupport();

    const initialSnap = config.sampleViewportSnapshot();
    this.lastSnapshot = initialSnap;
    this.config.applyStagePresentation?.(this.stageEl, initialSnap);

    this.game = new Phaser.Game({
      type: Phaser.WEBGL,
      parent: config.parentId,
      width: initialSnap.logicalWidth,
      height: initialSnap.logicalHeight,
      backgroundColor: PALETTE_VOID_HEX,
      banner: false,
      audio: { noAudio: true },
      render: {
        pixelArt: true,
        antialias: false,
        roundPixels: false,
        preserveDrawingBuffer: Boolean(import.meta.env.DEV),
        maxLights: MAX_HARDWARE_LIGHTS,
        powerPreference: 'high-performance',
      },
      callbacks: {
        postBoot: () => {
          this.applyCanvasPresentation(this.lastSnapshot);
        },
      },
      scale: {
        mode: Phaser.Scale.NONE,
        width: initialSnap.logicalWidth,
        height: initialSnap.logicalHeight,
      },
      scene: config.scenes,
    });

    this.applyCanvasPresentation(initialSnap);
    EventBus.emit('system:orientation_lock_changed', { isPortraitLocked: false });
    EventBus.emit('ui:command:set_orientation_pause', { paused: false });
    EventBus.emit('system:viewport_changed', initialSnap);

    window.addEventListener('resize', this.handleWindowResize, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientationSettledResize, { passive: true });
    window.visualViewport?.addEventListener('resize', this.handleWindowResize, { passive: true });
    window.visualViewport?.addEventListener('scroll', this.handleWindowResize, { passive: true });
    window.screen?.orientation?.addEventListener?.('change', this.handleOrientationSettledResize);
    window.addEventListener('pointerdown', this.handleGestureOrientationHint, { passive: true, capture: true });
    window.__QC_GAME_APP__ = this;
  }

  public get currentViewport(): ViewportSnapshotPayload {
    return this.lastSnapshot;
  }

  public get isPortraitLocked(): boolean {
    return false;
  }

  public refreshViewport(): void {
    this.handleWindowResize();
  }

  public destroy(): void {
    window.removeEventListener('resize', this.handleWindowResize);
    window.removeEventListener('orientationchange', this.handleOrientationSettledResize);
    window.visualViewport?.removeEventListener('resize', this.handleWindowResize);
    window.visualViewport?.removeEventListener('scroll', this.handleWindowResize);
    window.screen?.orientation?.removeEventListener?.('change', this.handleOrientationSettledResize);
    window.removeEventListener('pointerdown', this.handleGestureOrientationHint, true);
    if (this.settledResizeTimer) clearTimeout(this.settledResizeTimer);
    if (this.settledRafId) window.cancelAnimationFrame(this.settledRafId);
    this.game.destroy(true);
  }

  private readonly handleWindowResize = (): void => {
    const snap = this.config.sampleViewportSnapshot();
    const sizeChanged =
      snap.logicalWidth !== this.lastSnapshot.logicalWidth ||
      snap.logicalHeight !== this.lastSnapshot.logicalHeight;

    this.lastSnapshot = snap;
    this.config.applyStagePresentation?.(this.stageEl, snap);
    if (sizeChanged) {
      this.game.scale.resize(snap.logicalWidth, snap.logicalHeight);
    }
    this.applyCanvasPresentation(snap);
    EventBus.emit('system:viewport_changed', snap);
  };

  /**
   * iOS Safari 与部分安卓 WebView 在旋转后 1~2 帧才更新 visualViewport 与 env(safe-area-inset-*)，
   * 立即刷新一次并在 rAF + 160ms 后复测，彻底消除旋转后半截黑边或安全区滞后。
   */
  private readonly handleOrientationSettledResize = (): void => {
    this.handleWindowResize();
    if (this.settledRafId) window.cancelAnimationFrame(this.settledRafId);
    this.settledRafId = window.requestAnimationFrame(() => {
      this.settledRafId = 0;
      this.handleWindowResize();
    });
    if (this.settledResizeTimer) clearTimeout(this.settledResizeTimer);
    this.settledResizeTimer = setTimeout(() => {
      this.settledResizeTimer = null;
      this.handleWindowResize();
    }, 160);
  };

  private readonly handleGestureOrientationHint = (ev: PointerEvent): void => {
    if (ev.pointerType !== 'touch' || !this.lastSnapshot.isVirtualLandscape) return;
    this.config.tryLockNativeLandscape?.();
  };

  private applyCanvasPresentation(snap: ViewportSnapshotPayload): void {
    const canvas = this.game.canvas;
    if (!canvas) return;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    // Tier 1/2/4 整数倍开启像素锐化；Tier 3 非整数物理倍率开启双线性边缘防摩尔纹
    const isIntegerZoom = Math.abs(snap.zoomFactor - Math.round(snap.zoomFactor)) < 1e-3;
    canvas.style.imageRendering = isIntegerZoom ? 'pixelated' : 'auto';
  }

  private assertWebGLSupport(): void {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') ?? probe.getContext('webgl');
    if (!gl) {
      throw new Error('WebGL context unavailable: QUICKSILVER CRUCIBLE forbids Canvas fallback.');
    }
  }
}
