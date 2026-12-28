import {
  INTEGER_ZOOM_SNAP_TOLERANCE,
  LOGICAL_BASE_HEIGHT,
  LOGICAL_BASE_WIDTH,
  LOGICAL_MAX_HEIGHT,
  LOGICAL_MAX_WIDTH,
  MAX_DPR_CAP,
  STANDARD_ASPECT_RATIO,
} from '../core/Constants';
import type { ViewportSnapshotPayload, ViewportTierId } from '../core/EventBus';
import {
  computeDeviceSafeInsets,
  resolveDeviceCutoutProfile,
  type DeviceEnvironmentInput,
} from './DeviceCutoutResolver';

export interface ViewportMetrics {
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly zoomFactor: number;
  readonly dpr: number;
}

/**
 * 四端自适应分辨率缩放纯函数：
 * - 16:9 桌面端精确锁定 640×360 并吸附整数倍（1080p=3×, 1440p=4×, 4K=6×）
 * - 超宽全面屏手机（如 852×393）锁定高度 360px，水平 EXPAND 至 780×360 零黑边
 * - 4:3 / 1.43:1 平板（如 1194×834）锁定宽度 640px，垂直 EXPAND 至 640×448
 */
export function computeViewportMetrics(
  cssWidth: number,
  cssHeight: number,
  rawDpr: number
): ViewportMetrics {
  const dpr = Math.min(Math.max(rawDpr || 1, 1), MAX_DPR_CAP);
  const safeWidth = Math.max(cssWidth, 320);
  const safeHeight = Math.max(cssHeight, 240);
  const aspect = safeWidth / safeHeight;

  let logicalWidth = LOGICAL_BASE_WIDTH;
  let logicalHeight = LOGICAL_BASE_HEIGHT;

  if (aspect >= STANDARD_ASPECT_RATIO) {
    logicalHeight = LOGICAL_BASE_HEIGHT;
    logicalWidth = Math.min(
      LOGICAL_MAX_WIDTH,
      Math.round((LOGICAL_BASE_HEIGHT * aspect) / 2) * 2
    );
  } else {
    logicalWidth = LOGICAL_BASE_WIDTH;
    logicalHeight = Math.min(
      LOGICAL_MAX_HEIGHT,
      Math.round((LOGICAL_BASE_WIDTH / aspect) / 2) * 2
    );
  }

  const physicalHeight = safeHeight * dpr;
  const rawZoom = physicalHeight / logicalHeight;
  const nearestInt = Math.round(rawZoom);
  const zoomFactor =
    Math.abs(rawZoom - nearestInt) < INTEGER_ZOOM_SNAP_TOLERANCE
      ? Math.max(1, nearestInt)
      : Number(rawZoom.toFixed(4));

  return { logicalWidth, logicalHeight, zoomFactor, dpr };
}

export function classifyViewportTier(
  cssWidth: number,
  cssHeight: number,
  dpr: number,
  isMobileDevice = false
): ViewportTierId {
  const safeHeight = Math.max(cssHeight, 1);
  const aspect = cssWidth / safeHeight;

  if (aspect >= 1.92 || (isMobileDevice && safeHeight <= 480)) {
    return 'TIER_3_MOBILE_EXPAND';
  }
  if (aspect < STANDARD_ASPECT_RATIO - 0.03) {
    return 'TIER_4_TABLET_EXPAND';
  }
  if (safeHeight * dpr > 1100) {
    return 'TIER_2_DESKTOP_HIRES';
  }
  return 'TIER_1_DESKTOP_FHD';
}

/**
 * 判定物理竖屏设备是否自动切换为 90° 顺时针虚拟横屏舞台：
 * 即使系统开启了竖屏锁定，仍直接无缝以横屏态渲染与操作，绝不弹出横屏/解锁提示。
 */
export function shouldUseVirtualLandscape(
  physicalWidth: number,
  physicalHeight: number,
  hasTouchCapability = false
): boolean {
  if (physicalHeight <= physicalWidth) return false;
  return hasTouchCapability || physicalWidth <= 900;
}

/**
 * 保留导出兼容签名：移动端竖屏已默认无感切换横屏态，永不阻断锁屏。
 */
export function isPortraitOrientationLocked(
  _cssWidth: number,
  _cssHeight: number,
  _hasTouchCapability = false
): boolean {
  return false;
}

export { mapClientPointToStage } from '../core/SystemPayloads';

export function computeSafeInsetsFloor(
  cssWidth: number,
  cssHeight: number,
  rawDpr = 3,
  env?: DeviceEnvironmentInput
): ViewportSnapshotPayload['safeInsets'] {
  const profile = resolveDeviceCutoutProfile(cssWidth, cssHeight, rawDpr, env);
  const isVirtual = shouldUseVirtualLandscape(
    cssWidth,
    cssHeight,
    Boolean(env?.hasTouch || profile.isMobile)
  );
  return computeDeviceSafeInsets(profile, isVirtual, env?.orientationType, env?.envSafeInsets)
    .safeInsets;
}

export function buildViewportSnapshot(
  physicalWidth: number,
  physicalHeight: number,
  rawDpr: number,
  env?: DeviceEnvironmentInput
): ViewportSnapshotPayload {
  const safePhysW = Math.max(physicalWidth, 1);
  const safePhysH = Math.max(physicalHeight, 1);
  const profile = resolveDeviceCutoutProfile(safePhysW, safePhysH, rawDpr, env);
  const hasTouch = Boolean(env?.hasTouch || profile.isMobile);
  const isVirtualLandscape = shouldUseVirtualLandscape(safePhysW, safePhysH, hasTouch);

  const cssWidth = isVirtualLandscape ? safePhysH : safePhysW;
  const cssHeight = isVirtualLandscape ? safePhysW : safePhysH;
  const metrics = computeViewportMetrics(cssWidth, cssHeight, rawDpr);
  const tier = classifyViewportTier(cssWidth, cssHeight, metrics.dpr, profile.isMobile);
  const { safeInsets, cutoutSide } = computeDeviceSafeInsets(
    profile,
    isVirtualLandscape,
    env?.orientationType,
    env?.envSafeInsets
  );

  return {
    cssWidth,
    cssHeight,
    physicalWidth: safePhysW,
    physicalHeight: safePhysH,
    stageOffsetX: env?.stageOffsetX ?? 0,
    stageOffsetY: env?.stageOffsetY ?? 0,
    isVirtualLandscape,
    orientationMode: isVirtualLandscape ? 'virtual-landscape' : 'native-landscape',
    logicalWidth: metrics.logicalWidth,
    logicalHeight: metrics.logicalHeight,
    zoomFactor: metrics.zoomFactor,
    dpr: metrics.dpr,
    tier,
    deviceProfileId: profile.id,
    cutoutKind: profile.cutoutKind,
    cutoutSide,
    safeInsets,
  };
}
