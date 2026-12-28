/**
 * 系统视口、WebGL 着色器巡检台与 120Hz 时钟遥测快照纯类型定义
 * （src/core/SystemPayloads.ts）。
 */

import type {
  CutoutSide,
  DeviceCutoutKind,
  OrientationPresentationMode,
  SafeInsets,
} from '../data/deviceProfiles.data';

export type ViewportTierId =
  | 'TIER_1_DESKTOP_FHD'
  | 'TIER_2_DESKTOP_HIRES'
  | 'TIER_3_MOBILE_EXPAND'
  | 'TIER_4_TABLET_EXPAND';

export interface ViewportSnapshotPayload {
  /** 有效横屏舞台宽（物理竖屏自动切换虚拟横屏时为 physicalHeight） */
  readonly cssWidth: number;
  /** 有效横屏舞台高（物理竖屏自动切换虚拟横屏时为 physicalWidth） */
  readonly cssHeight: number;
  /** 浏览器原始物理可视区宽度 */
  readonly physicalWidth: number;
  /** 浏览器原始物理可视区高度 */
  readonly physicalHeight: number;
  /** visualViewport 水平偏移（应对移动端动态地址栏/缩放） */
  readonly stageOffsetX: number;
  /** visualViewport 垂直偏移 */
  readonly stageOffsetY: number;
  /** 当前是否处于竖屏自动旋转 90° 的虚拟横屏模式 */
  readonly isVirtualLandscape: boolean;
  readonly orientationMode: OrientationPresentationMode;
  readonly logicalWidth: number;
  readonly logicalHeight: number;
  readonly zoomFactor: number;
  readonly dpr: number;
  readonly tier: ViewportTierId;
  readonly deviceProfileId: string;
  readonly cutoutKind: DeviceCutoutKind;
  readonly cutoutSide: CutoutSide;
  readonly safeInsets: SafeInsets;
}

/**
 * 将浏览器物理屏幕 PointerEvent 坐标 (clientX, clientY) 逆变换为横屏舞台局部坐标：
 * - 原生横屏：直接扣除 visualViewport 偏移；
 * - 虚拟横屏（translate3d(physicalWidth, 0, 0) rotate(90deg)）：lx = clientY - oy, ly = physicalWidth - (clientX - ox)。
 */
export function mapClientPointToStage(
  clientX: number,
  clientY: number,
  viewport: ViewportSnapshotPayload
): { readonly x: number; readonly y: number } {
  const ox = viewport.stageOffsetX;
  const oy = viewport.stageOffsetY;
  if (viewport.isVirtualLandscape) {
    return {
      x: clientY - oy,
      y: viewport.physicalWidth - (clientX - ox),
    };
  }
  return {
    x: clientX - ox,
    y: clientY - oy,
  };
}

export type ShowcaseShaderId =
  | 'hitFlash'
  | 'ashDissolve'
  | 'shieldRefract'
  | 'chromaticImpact'
  | 'vignetteBloom';

export interface ShowcaseStatePayload {
  readonly activeSceneKey: string;
  readonly heroAnimKey: string;
  readonly activeLights: number;
  readonly shaders: {
    readonly hitFlash: boolean;
    readonly ashDissolve: boolean;
    readonly shieldRefract: boolean;
    readonly chromaticImpact: boolean;
    readonly vignetteBloom: boolean;
  };
}

export interface BootTelemetryPayload {
  readonly rendererType: number;
  readonly isWebGL: boolean;
  readonly framebufferLit: boolean;
  readonly maxLights: number;
  readonly activeLights: number;
  readonly fixedSimHz: number;
  readonly totalFixedTicks: number;
  readonly isPaused: boolean;
  readonly trauma: number;
  readonly rngSeed: number;
}
