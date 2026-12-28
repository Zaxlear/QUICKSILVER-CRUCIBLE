/**
 * 移动端设备型号与屏幕硬件异形区（灵动岛 / 刘海 / 安卓挖空摄像头 / 药丸屏 / 平板手势条）
 * 纯静态避让配置表（src/data/deviceProfiles.data.ts）。
 *
 * 零运行时依赖，供 DeviceCutoutResolver 与单元测试共享。
 */

export type DeviceCutoutKind =
  | 'DYNAMIC_ISLAND'
  | 'NOTCH'
  | 'ANDROID_PILL_CUTOUT'
  | 'ANDROID_PUNCH_HOLE'
  | 'ANDROID_TEARDROP'
  | 'IPAD_HOME_BAR'
  | 'BEZEL_MOBILE'
  | 'DESKTOP';

export type ScreenOrientationHint =
  | 'landscape-primary'
  | 'landscape-secondary'
  | 'portrait-primary'
  | 'portrait-secondary'
  | 'unknown';

export type CutoutSide = 'left' | 'right' | 'both' | 'none';

export type OrientationPresentationMode = 'native-landscape' | 'virtual-landscape';

export interface SafeInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface DeviceCutoutSpec {
  readonly id: string;
  readonly label: string;
  readonly cutoutKind: DeviceCutoutKind;
  readonly isMobile: boolean;
  /** 灵动岛 / 刘海 / 挖空摄像头一侧的最小避让深度（CSS px） */
  readonly cutoutDepthPx: number;
  /** 横屏下非摄像头对侧最小净空（CSS px，避开屏幕大圆角与侧滑返回手势区） */
  readonly oppositeEdgePx: number;
  /** 横屏下顶部最小安全留白（CSS px） */
  readonly landscapeTopPx: number;
  /** 横屏下底部 Home Indicator / 手势条最小净空（CSS px） */
  readonly landscapeBottomPx: number;
  /** 物理竖屏下底部系统导航/Home Indicator 高度（CSS px，用于 90° 虚拟横屏右侧避让） */
  readonly portraitBottomPx: number;
  /** 原生横屏下是否强制左右对称避让（iOS 灵动岛/刘海遵循 Safari 双侧对称安全区） */
  readonly symmetricLandscapeX: boolean;
}

export interface IphoneScreenProfileRule {
  readonly shortSidePx: number;
  readonly longSidePx: number;
  readonly minDpr: number;
  readonly maxDpr: number;
  readonly spec: DeviceCutoutSpec;
}

export interface AndroidModelProfileRule {
  readonly pattern: RegExp;
  readonly spec: DeviceCutoutSpec;
}

export const DESKTOP_PROFILE: DeviceCutoutSpec = {
  id: 'desktop_standard',
  label: 'Desktop',
  cutoutKind: 'DESKTOP',
  isMobile: false,
  cutoutDepthPx: 24,
  oppositeEdgePx: 24,
  landscapeTopPx: 24,
  landscapeBottomPx: 24,
  portraitBottomPx: 24,
  symmetricLandscapeX: true,
};

export const IPAD_HOME_BAR_PROFILE: DeviceCutoutSpec = {
  id: 'ipad_home_bar',
  label: 'iPad (Home Indicator)',
  cutoutKind: 'IPAD_HOME_BAR',
  isMobile: false,
  cutoutDepthPx: 20,
  oppositeEdgePx: 20,
  landscapeTopPx: 18,
  landscapeBottomPx: 22,
  portraitBottomPx: 24,
  symmetricLandscapeX: true,
};

export const BEZEL_MOBILE_PROFILE: DeviceCutoutSpec = {
  id: 'mobile_bezel_classic',
  label: 'Classic Bezel / Under-Display Mobile',
  cutoutKind: 'BEZEL_MOBILE',
  isMobile: true,
  cutoutDepthPx: 16,
  oppositeEdgePx: 16,
  landscapeTopPx: 10,
  landscapeBottomPx: 14,
  portraitBottomPx: 16,
  symmetricLandscapeX: true,
};

export const IPHONE_DYNAMIC_ISLAND_PRO_16_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_dynamic_island_62',
  label: 'iPhone 16/17 Pro / Air (Dynamic Island 62px)',
  cutoutKind: 'DYNAMIC_ISLAND',
  isMobile: true,
  cutoutDepthPx: 62,
  oppositeEdgePx: 62,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const IPHONE_DYNAMIC_ISLAND_STD_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_dynamic_island_59',
  label: 'iPhone 14 Pro / 15 / 16 (Dynamic Island 59px)',
  cutoutKind: 'DYNAMIC_ISLAND',
  isMobile: true,
  cutoutDepthPx: 59,
  oppositeEdgePx: 59,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const IPHONE_NOTCH_MINI_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_notch_mini_50',
  label: 'iPhone 12/13 mini (Notch 50px)',
  cutoutKind: 'NOTCH',
  isMobile: true,
  cutoutDepthPx: 50,
  oppositeEdgePx: 50,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const IPHONE_NOTCH_STD_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_notch_47',
  label: 'iPhone 12/13/14/16e (Notch 47px)',
  cutoutKind: 'NOTCH',
  isMobile: true,
  cutoutDepthPx: 47,
  oppositeEdgePx: 47,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const IPHONE_NOTCH_X_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_notch_44',
  label: 'iPhone X/XS/11 Pro (Notch 44px)',
  cutoutKind: 'NOTCH',
  isMobile: true,
  cutoutDepthPx: 44,
  oppositeEdgePx: 44,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const IPHONE_NOTCH_XR_11_PROFILE: DeviceCutoutSpec = {
  id: 'iphone_notch_48',
  label: 'iPhone XR/11 (Notch 48px)',
  cutoutKind: 'NOTCH',
  isMobile: true,
  cutoutDepthPx: 48,
  oppositeEdgePx: 48,
  landscapeTopPx: 12,
  landscapeBottomPx: 22,
  portraitBottomPx: 34,
  symmetricLandscapeX: true,
};

export const ANDROID_PILL_CUTOUT_PROFILE: DeviceCutoutSpec = {
  id: 'android_pill_cutout',
  label: 'Android Pill / Multi-Hole (Huawei Mate / Honor Magic)',
  cutoutKind: 'ANDROID_PILL_CUTOUT',
  isMobile: true,
  cutoutDepthPx: 46,
  oppositeEdgePx: 22,
  landscapeTopPx: 10,
  landscapeBottomPx: 18,
  portraitBottomPx: 24,
  symmetricLandscapeX: false,
};

export const ANDROID_PIXEL_PUNCH_HOLE_PROFILE: DeviceCutoutSpec = {
  id: 'android_pixel_punch_hole',
  label: 'Google Pixel (Center Punch-Hole 42px)',
  cutoutKind: 'ANDROID_PUNCH_HOLE',
  isMobile: true,
  cutoutDepthPx: 42,
  oppositeEdgePx: 20,
  landscapeTopPx: 10,
  landscapeBottomPx: 18,
  portraitBottomPx: 24,
  symmetricLandscapeX: false,
};

export const ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE: DeviceCutoutSpec = {
  id: 'android_flagship_punch_hole',
  label: 'Android Flagship Punch-Hole (Samsung / Xiaomi / OPPO / vivo)',
  cutoutKind: 'ANDROID_PUNCH_HOLE',
  isMobile: true,
  cutoutDepthPx: 38,
  oppositeEdgePx: 20,
  landscapeTopPx: 10,
  landscapeBottomPx: 18,
  portraitBottomPx: 24,
  symmetricLandscapeX: false,
};

export const ANDROID_GENERIC_PUNCH_HOLE_PROFILE: DeviceCutoutSpec = {
  id: 'android_generic_punch_hole',
  label: 'Android Tall Full-Screen Punch-Hole',
  cutoutKind: 'ANDROID_PUNCH_HOLE',
  isMobile: true,
  cutoutDepthPx: 36,
  oppositeEdgePx: 20,
  landscapeTopPx: 10,
  landscapeBottomPx: 18,
  portraitBottomPx: 24,
  symmetricLandscapeX: false,
};

export const ANDROID_FOLD_INNER_PROFILE: DeviceCutoutSpec = {
  id: 'android_fold_inner',
  label: 'Android Foldable Inner Screen',
  cutoutKind: 'ANDROID_PUNCH_HOLE',
  isMobile: true,
  cutoutDepthPx: 30,
  oppositeEdgePx: 20,
  landscapeTopPx: 14,
  landscapeBottomPx: 20,
  portraitBottomPx: 22,
  symmetricLandscapeX: false,
};

/**
 * iPhone 逻辑分辨率 × DPR 精准硬件查表：
 * iOS Safari 不在 UA 中暴露具体型号，按物理逻辑尺寸 + DPR 精准区分灵动岛（59/62px）、刘海（44/47/48/50px）与经典无刘海机。
 */
export const IPHONE_SCREEN_PROFILE_RULES: readonly IphoneScreenProfileRule[] = [
  // iPhone 16 Pro / 17 Pro (402×874 @3x) & 16 Pro Max / 17 Pro Max (440×956 @3x) & 17 Air (420×912 @3x)
  { shortSidePx: 402, longSidePx: 874, minDpr: 2.5, maxDpr: 4, spec: IPHONE_DYNAMIC_ISLAND_PRO_16_PROFILE },
  { shortSidePx: 440, longSidePx: 956, minDpr: 2.5, maxDpr: 4, spec: IPHONE_DYNAMIC_ISLAND_PRO_16_PROFILE },
  { shortSidePx: 420, longSidePx: 912, minDpr: 2.5, maxDpr: 4, spec: IPHONE_DYNAMIC_ISLAND_PRO_16_PROFILE },
  // iPhone 14 Pro / 15 / 15 Pro / 16 / 17 (393×852 @3x) & 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus (430×932 @3x)
  { shortSidePx: 393, longSidePx: 852, minDpr: 2.5, maxDpr: 4, spec: IPHONE_DYNAMIC_ISLAND_STD_PROFILE },
  { shortSidePx: 430, longSidePx: 932, minDpr: 2.5, maxDpr: 4, spec: IPHONE_DYNAMIC_ISLAND_STD_PROFILE },
  // iPhone 12/13/14/16e (390×844 @3x) & 12 Pro Max / 13 Pro Max / 14 Plus (428×926 @3x)
  { shortSidePx: 390, longSidePx: 844, minDpr: 2.5, maxDpr: 4, spec: IPHONE_NOTCH_STD_PROFILE },
  { shortSidePx: 428, longSidePx: 926, minDpr: 2.5, maxDpr: 4, spec: IPHONE_NOTCH_STD_PROFILE },
  // iPhone 12/13 mini (360×780 @3x)
  { shortSidePx: 360, longSidePx: 780, minDpr: 2.5, maxDpr: 4, spec: IPHONE_NOTCH_MINI_PROFILE },
  // iPhone X / XS / 11 Pro (375×812 @3x)
  { shortSidePx: 375, longSidePx: 812, minDpr: 2.5, maxDpr: 4, spec: IPHONE_NOTCH_X_PROFILE },
  // iPhone XR / 11 (414×896 @2x) & XS Max / 11 Pro Max (414×896 @3x)
  { shortSidePx: 414, longSidePx: 896, minDpr: 1.5, maxDpr: 2.4, spec: IPHONE_NOTCH_XR_11_PROFILE },
  { shortSidePx: 414, longSidePx: 896, minDpr: 2.5, maxDpr: 4, spec: IPHONE_NOTCH_X_PROFILE },
  // iPhone SE 2/3 / 6/7/8 (375×667 @2x) & Plus (414×736 @3x) — 无刘海无灵动岛
  { shortSidePx: 375, longSidePx: 667, minDpr: 1.5, maxDpr: 2.5, spec: BEZEL_MOBILE_PROFILE },
  { shortSidePx: 414, longSidePx: 736, minDpr: 2.5, maxDpr: 4, spec: BEZEL_MOBILE_PROFILE },
];

/**
 * 安卓设备型号 / OEM 异形屏避让正则表（优先匹配完整 Client Hints model 与 UA 字符串）。
 * 顺序敏感：无挖孔电竞/屏下摄像机 > 华为/荣耀药丸三挖孔 > Pixel 居中挖孔 > 三星/小米/OPPO/OnePlus/vivo 挖孔。
 */
export const ANDROID_MODEL_PROFILE_RULES: readonly AndroidModelProfileRule[] = [
  // 无挖孔边框 / 真屏下摄像头机型（Sony Xperia / 红魔 / ROG）
  { pattern: /\b(XQ-[A-Z0-9]+|SO-5\d[A-Z]|SOG0\d|Sony\s+Xperia|NX7\d{2}[A-Z]?|RedMagic|ASUS_AI2\d+|ROG\s*Phone)/i, spec: BEZEL_MOBILE_PROFILE },
  // 华为 Mate 60/70 / Pura / P60 / 荣耀 Magic Pro（居中/左侧药丸或三挖孔，更宽更深）
  { pattern: /\b(ALN-|BRA-|CET-|PLR-|CFR-|VLI-|HBK-|MNA-|LNA-|PGT-|BVL-|PTP-|ELP-|HUAWEI|HONOR|HarmonyOS|HMSCore)/i, spec: ANDROID_PILL_CUTOUT_PROFILE },
  // Google Pixel 5 / 6 / 7 / 8 / 9 / 10 系列（挖孔距顶边较深，需 >= 42px）
  { pattern: /\bPixel\s*(5|6|7|8|9|10|Fold)\b/i, spec: ANDROID_PIXEL_PUNCH_HOLE_PROFILE },
  // 三星 Galaxy S / Note / A / Z Flip 系列居中挖孔
  { pattern: /\b(SM-S9\d{2}|SM-G9\d{2}|SM-N98|SM-A[357]\d{2}|SM-F7\d{2}|Samsung)/i, spec: ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE },
  // 小米 / Redmi / POCO 挖孔屏
  { pattern: /\b(Xiaomi|Redmi|POCO|Mi\s*1\d|2[2-6]\d{4}[A-Z0-9]{2,}|HyperOS|MIUI)/i, spec: ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE },
  // OPPO / OnePlus / Realme 居中或左上角挖孔
  { pattern: /\b(OPPO|OnePlus|Realme|CPH\d{4}|P[A-Z]{2}\d{2}|LE2\d{3}|NE2\d{3}|RMX\d{4}|ColorOS)/i, spec: ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE },
  // vivo / iQOO 居中挖孔
  { pattern: /\b(vivo|iQOO|V2[1-5]\d{2}|OriginOS)/i, spec: ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE },
  // Nothing / Motorola 挖孔屏
  { pattern: /\b(Nothing|A063|A065|A142|moto\s|Motorola|XT2\d{3})/i, spec: ANDROID_FLAGSHIP_PUNCH_HOLE_PROFILE },
];
