import type { SafeInsets, ScreenOrientationHint } from '../data/deviceProfiles.data';
import type { DeviceEnvironmentInput } from './DeviceCutoutResolver';

export interface BrowserViewportSample {
  readonly physicalWidth: number;
  readonly physicalHeight: number;
  readonly dpr: number;
  readonly env: DeviceEnvironmentInput;
}

const ZERO_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

function parsePx(raw: string): number {
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/**
 * 读取独立于旋转舞台之外的物理安全区探针（#qc-safe-area-probe），
 * 获取浏览器实时计算的 OS env(safe-area-inset-top/right/bottom/left) 像素值。
 */
export function measureCssSafeAreaInsets(
  doc: Document | null = typeof document !== 'undefined' ? document : null
): SafeInsets {
  if (!doc || typeof window === 'undefined') return ZERO_INSETS;
  const probe = doc.getElementById('qc-safe-area-probe');
  if (!probe) return ZERO_INSETS;
  const cs = window.getComputedStyle(probe);
  return {
    top: parsePx(cs.paddingTop),
    right: parsePx(cs.paddingRight),
    bottom: parsePx(cs.paddingBottom),
    left: parsePx(cs.paddingLeft),
  };
}

function readOrientationHint(win: Window): ScreenOrientationHint {
  const type = win.screen?.orientation?.type;
  if (
    type === 'landscape-primary' ||
    type === 'landscape-secondary' ||
    type === 'portrait-primary' ||
    type === 'portrait-secondary'
  ) {
    return type;
  }
  const legacyAngle = (win as Window & { orientation?: number }).orientation;
  if (legacyAngle === 90) return 'landscape-primary';
  if (legacyAngle === -90) return 'landscape-secondary';
  if (legacyAngle === 0) return 'portrait-primary';
  if (legacyAngle === 180) return 'portrait-secondary';
  return 'unknown';
}

export function sampleBrowserViewport(
  win: Window = window,
  hints?: { readonly uaModel?: string; readonly uaPlatform?: string }
): BrowserViewportSample {
  const vv = win.visualViewport;
  const physicalWidth = Math.max(Math.round(vv?.width || win.innerWidth || 640), 1);
  const physicalHeight = Math.max(Math.round(vv?.height || win.innerHeight || 360), 1);
  const nav = win.navigator;
  const hasTouch = (nav?.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in win;
  return {
    physicalWidth,
    physicalHeight,
    dpr: win.devicePixelRatio || 1,
    env: {
      userAgent: nav?.userAgent ?? '',
      uaModel: hints?.uaModel,
      uaPlatform: hints?.uaPlatform,
      screenWidth: win.screen?.width,
      screenHeight: win.screen?.height,
      hasTouch,
      orientationType: readOrientationHint(win),
      envSafeInsets: measureCssSafeAreaInsets(win.document),
      stageOffsetX: Math.round(vv?.offsetLeft || 0),
      stageOffsetY: Math.round(vv?.offsetTop || 0),
    },
  };
}

interface NavigatorWithUAData extends Navigator {
  readonly userAgentData?: {
    readonly platform?: string;
    getHighEntropyValues?(hints: readonly string[]): Promise<{
      readonly model?: string;
      readonly platform?: string;
    }>;
  };
}

/**
 * 异步请求 Android Chrome / Edge 高熵 User-Agent Client Hints（model / platform），
 * 突破 UA-Reduction（Android 10; K）限制以获取真实设备型号并细化挖空摄像头避让。
 */
export function requestHighEntropyDeviceHints(
  onResolved: (hints: { readonly uaModel?: string; readonly uaPlatform?: string }) => void
): void {
  if (typeof navigator === 'undefined') return;
  const uad = (navigator as NavigatorWithUAData).userAgentData;
  if (!uad || typeof uad.getHighEntropyValues !== 'function') return;
  try {
    void uad
      .getHighEntropyValues(['model', 'platform'])
      .then((res) => {
        if (res?.model || res?.platform) {
          onResolved({ uaModel: res.model, uaPlatform: res.platform });
        }
      })
      .catch(() => {
        /* 沙盒或权限拒绝时静默保持 UA / 尺寸识别兜底 */
      });
  } catch {
    /* 忽略不支持高熵 Client Hints 的运行环境 */
  }
}
