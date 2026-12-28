import type { ViewportSnapshotPayload } from '../core/EventBus';

/**
 * 统一舞台容器（#app-stage）几何变换、横屏自适配与安全区 CSS 变量同步器（src/render/StagePresentationController.ts）。
 *
 * - 当物理屏幕处于竖屏态（isVirtualLandscape === true）时，自动将统一舞台无感顺时针旋转 90°，
 *   以零提示、零锁屏阻断的方式呈现原生全屏横屏游戏与 UI；
 * - 将融合设备型号避让 + 实测 env(safe-area-inset-*) 的安全区写入 CSS 自定义属性 `--qc-safe-*`，
 *   供 HUD、标题页与所有弹窗统一避让灵动岛、刘海与安卓挖空摄像头。
 */
export function applyStagePresentation(
  stageEl: HTMLElement | null,
  snap: ViewportSnapshotPayload,
  doc: Document | null = typeof document !== 'undefined' ? document : null
): void {
  const { top, right, bottom, left } = snap.safeInsets;

  if (doc?.documentElement) {
    const rootStyle = doc.documentElement.style;
    rootStyle.setProperty('--qc-safe-top', `${top}px`);
    rootStyle.setProperty('--qc-safe-right', `${right}px`);
    rootStyle.setProperty('--qc-safe-bottom', `${bottom}px`);
    rootStyle.setProperty('--qc-safe-left', `${left}px`);
    rootStyle.setProperty('--qc-stage-width', `${snap.cssWidth}px`);
    rootStyle.setProperty('--qc-stage-height', `${snap.cssHeight}px`);
  }

  if (!stageEl) return;

  stageEl.style.position = 'fixed';
  stageEl.style.left = `${snap.stageOffsetX}px`;
  stageEl.style.top = `${snap.stageOffsetY}px`;
  stageEl.style.width = `${snap.cssWidth}px`;
  stageEl.style.height = `${snap.cssHeight}px`;
  stageEl.style.transformOrigin = '0 0';
  stageEl.style.transform = snap.isVirtualLandscape
    ? `translate3d(${snap.physicalWidth}px, 0, 0) rotate(90deg)`
    : 'translate3d(0, 0, 0)';

  stageEl.dataset.orientationMode = snap.orientationMode;
  stageEl.dataset.deviceCutout = snap.cutoutKind;
  stageEl.dataset.deviceProfile = snap.deviceProfileId;
  stageEl.dataset.cutoutSide = snap.cutoutSide;
}

/**
 * 在支持 Screen Orientation Lock API 的环境（如 Android PWA / 全屏态）下静默请求系统横屏锁定；
 * 失败或不被支持（如 iOS Safari 常规标签页、开启系统竖屏锁定）时完全静默，由虚拟横屏旋转兜底。
 */
export function tryLockNativeLandscape(): void {
  if (typeof screen === 'undefined') return;
  const orientation = screen.orientation as
    | (ScreenOrientation & { lock?(mode: string): Promise<void> })
    | undefined;
  if (!orientation || typeof orientation.lock !== 'function') return;
  try {
    const maybePromise = orientation.lock('landscape');
    if (maybePromise && typeof maybePromise.catch === 'function') {
      void maybePromise.catch(() => {
        /* 浏览器未全屏或系统锁定竖屏时静默退回虚拟横屏舞台，绝不弹窗打扰 */
      });
    }
  } catch {
    /* 忽略同步异常 */
  }
}
