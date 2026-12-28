import {
  ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE,
  ANDROID_FOLD_INNER_PROFILE,
  ANDROID_GENERIC_PUNCH_HOLE_PROFILE,
  ANDROID_MODEL_PROFILE_RULES,
  BEZEL_MOBILE_PROFILE,
  DESKTOP_PROFILE,
  IPAD_HOME_BAR_PROFILE,
  IPHONE_DYNAMIC_ISLAND_STD_PROFILE,
  IPHONE_NOTCH_STD_PROFILE,
  IPHONE_SCREEN_PROFILE_RULES,
  type CutoutSide,
  type DeviceCutoutSpec,
  type SafeInsets,
  type ScreenOrientationHint,
} from '../data/deviceProfiles.data';

export interface DeviceEnvironmentInput {
  readonly userAgent?: string;
  readonly uaModel?: string;
  readonly uaPlatform?: string;
  readonly screenWidth?: number;
  readonly screenHeight?: number;
  readonly hasTouch?: boolean;
  readonly orientationType?: ScreenOrientationHint;
  readonly envSafeInsets?: SafeInsets;
  readonly stageOffsetX?: number;
  readonly stageOffsetY?: number;
}

const ZERO_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

function matchIphoneScreenRule(
  shortSide: number,
  longSide: number,
  dpr: number,
  ignoreDpr = false
): DeviceCutoutSpec | null {
  for (let i = 0; i < IPHONE_SCREEN_PROFILE_RULES.length; i++) {
    const r = IPHONE_SCREEN_PROFILE_RULES[i]!;
    if (
      Math.abs(shortSide - r.shortSidePx) <= 2 &&
      Math.abs(longSide - r.longSidePx) <= 4 &&
      (ignoreDpr || (dpr >= r.minDpr && dpr <= r.maxDpr))
    ) {
      return r.spec;
    }
  }
  return null;
}

function resolveAndroidProfile(
  combinedUa: string,
  shortSide: number,
  longSide: number
): DeviceCutoutSpec {
  const aspect = longSide / Math.max(shortSide, 1);
  if (/\bSM-F9\d{2}/i.test(combinedUa) && aspect < 1.55) {
    return ANDROID_FOLD_INNER_PROFILE;
  }
  for (let i = 0; i < ANDROID_MODEL_PROFILE_RULES.length; i++) {
    const rule = ANDROID_MODEL_PROFILE_RULES[i]!;
    if (rule.pattern.test(combinedUa)) return rule.spec;
  }
  if (shortSide >= 600) return IPAD_HOME_BAR_PROFILE;
  return aspect >= 1.92 ? ANDROID_GENERIC_PUNCH_HOLE_PROFILE : BEZEL_MOBILE_PROFILE;
}

/**
 * 纯函数设备型号与异形屏避让规格解析器（零 DOM 依赖）：
 * 结合 UA、Client Hints model、物理屏幕尺寸与 DPR 精准区分 iPhone 灵动岛、刘海、
 * 华为/荣耀药丸三挖孔、Pixel/三星/小米/OPPO/vivo 单挖孔、经典无挖孔直屏与平板/桌面端。
 */
export function resolveDeviceCutoutProfile(
  physicalWidth: number,
  physicalHeight: number,
  rawDpr: number,
  env?: DeviceEnvironmentInput
): DeviceCutoutSpec {
  const dpr = Math.max(rawDpr || 1, 1);
  const ua = env?.userAgent ?? '';
  const uaModel = env?.uaModel ?? '';
  const uaPlatform = env?.uaPlatform ?? '';
  const combinedUa = `${uaModel} ${ua}`.trim();
  const isAndroid = /\bAndroid\b/i.test(combinedUa) || /^android$/i.test(uaPlatform);
  const isIosMobile = /\b(iPhone|iPod)\b/i.test(ua) || /^iOS$/i.test(uaPlatform);
  const physLong = Math.max(physicalWidth, physicalHeight);
  const screenLong =
    env?.screenWidth && env?.screenHeight ? Math.max(env.screenWidth, env.screenHeight) : 0;
  const useScreenDims = (isAndroid || isIosMobile) && screenLong > 0 && screenLong <= physLong * 1.45;
  const refW = useScreenDims && env?.screenWidth ? env.screenWidth : physicalWidth;
  const refH = useScreenDims && env?.screenHeight ? env.screenHeight : physicalHeight;
  const shortSide = Math.min(refW, refH);
  const longSide = Math.max(refW, refH);
  const aspect = longSide / Math.max(shortSide, 1);

  if (isAndroid) return resolveAndroidProfile(combinedUa, shortSide, longSide);

  const isIpad =
    /\biPad\b/i.test(ua) ||
    (/\bMacintosh\b/i.test(ua) && Boolean(env?.hasTouch) && shortSide >= 600);
  if (isIpad) return IPAD_HOME_BAR_PROFILE;

  if (isIosMobile) {
    const exact = matchIphoneScreenRule(shortSide, longSide, dpr, false);
    if (exact) return exact;
    if (aspect >= 2.15 && dpr >= 2.5) return IPHONE_DYNAMIC_ISLAND_STD_PROFILE;
    if (aspect >= 2.0) return IPHONE_NOTCH_STD_PROFILE;
    return BEZEL_MOBILE_PROFILE;
  }

  if (shortSide <= 460) {
    const exactIphone = matchIphoneScreenRule(shortSide, longSide, dpr, dpr <= 1.25);
    if (exactIphone) return exactIphone;
    if (aspect >= 1.92) return ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE;
    if (env?.hasTouch) return BEZEL_MOBILE_PROFILE;
  }

  return DESKTOP_PROFILE;
}

export function resolveCutoutSide(
  profile: DeviceCutoutSpec,
  isVirtualLandscape: boolean,
  orientationType: ScreenOrientationHint = 'unknown',
  envSafeInsets: SafeInsets = ZERO_INSETS
): CutoutSide {
  const hasCameraCutout =
    profile.cutoutKind === 'DYNAMIC_ISLAND' ||
    profile.cutoutKind === 'NOTCH' ||
    profile.cutoutKind === 'ANDROID_PILL_CUTOUT' ||
    profile.cutoutKind === 'ANDROID_PUNCH_HOLE' ||
    profile.cutoutKind === 'ANDROID_TEARDROP';

  if (!hasCameraCutout) return 'none';
  if (isVirtualLandscape) return 'left';
  if (profile.symmetricLandscapeX) return 'both';

  if (envSafeInsets.left > envSafeInsets.right + 8) return 'left';
  if (envSafeInsets.right > envSafeInsets.left + 8) return 'right';
  if (orientationType === 'landscape-primary') return 'left';
  if (orientationType === 'landscape-secondary') return 'right';
  return 'both';
}

export function computeDeviceSafeInsets(
  profile: DeviceCutoutSpec,
  isVirtualLandscape: boolean,
  orientationType: ScreenOrientationHint = 'unknown',
  envSafeInsets: SafeInsets = ZERO_INSETS
): { readonly safeInsets: SafeInsets; readonly cutoutSide: CutoutSide } {
  const cutoutSide = resolveCutoutSide(profile, isVirtualLandscape, orientationType, envSafeInsets);

  if (profile.cutoutKind === 'DESKTOP') {
    return {
      cutoutSide: 'none',
      safeInsets: {
        top: Math.max(envSafeInsets.top, profile.landscapeTopPx),
        right: Math.max(envSafeInsets.right, profile.oppositeEdgePx),
        bottom: Math.max(envSafeInsets.bottom, profile.landscapeBottomPx),
        left: Math.max(envSafeInsets.left, profile.cutoutDepthPx),
      },
    };
  }

  if (isVirtualLandscape) {
    // 90° 顺时针虚拟横屏映射：物理 top -> 舞台 left，物理 bottom -> 舞台 right
    return {
      cutoutSide,
      safeInsets: {
        top: Math.max(envSafeInsets.right, profile.landscapeTopPx),
        right: Math.max(envSafeInsets.bottom, profile.portraitBottomPx, 16),
        bottom: Math.max(envSafeInsets.left, profile.landscapeBottomPx),
        left: Math.max(envSafeInsets.top, profile.cutoutDepthPx),
      },
    };
  }

  const leftFloor =
    cutoutSide === 'left' || cutoutSide === 'both'
      ? profile.cutoutDepthPx
      : profile.oppositeEdgePx;
  const rightFloor =
    cutoutSide === 'right' || cutoutSide === 'both'
      ? profile.cutoutDepthPx
      : profile.oppositeEdgePx;

  return {
    cutoutSide,
    safeInsets: {
      top: Math.max(envSafeInsets.top, profile.landscapeTopPx),
      right: Math.max(envSafeInsets.right, rightFloor),
      bottom: Math.max(envSafeInsets.bottom, profile.landscapeBottomPx),
      left: Math.max(envSafeInsets.left, leftFloor),
    },
  };
}
