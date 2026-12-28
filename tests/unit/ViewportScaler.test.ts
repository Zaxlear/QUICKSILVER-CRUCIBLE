import { describe, expect, it } from 'vitest';
import { isDevQaQueryEnabled } from '../../src/core/Constants';
import {
  buildViewportSnapshot,
  computeViewportMetrics,
  isPortraitOrientationLocked,
  mapClientPointToStage,
  shouldUseVirtualLandscape,
} from '../../src/render/ViewportScaler';

describe('ViewportScaler Adaptive Resolution Matrix & Hardware Cutout Avoidance', () => {
  it('locks Tier 1 1920x1080 (DPR 1) to exact 640x360 with 3x integer zoom', () => {
    const snap = buildViewportSnapshot(1920, 1080, 1.0);
    expect(snap.logicalWidth).toBe(640);
    expect(snap.logicalHeight).toBe(360);
    expect(snap.zoomFactor).toBe(3);
    expect(snap.tier).toBe('TIER_1_DESKTOP_FHD');
    expect(snap.isVirtualLandscape).toBe(false);
    expect(snap.cutoutKind).toBe('DESKTOP');
    expect(snap.safeInsets).toEqual({ top: 24, right: 24, bottom: 24, left: 24 });
  });

  it('locks Tier 2 2560x1440 (DPR 1) to exact 640x360 with 4x integer zoom', () => {
    const snap = buildViewportSnapshot(2560, 1440, 1.0);
    expect(snap.logicalWidth).toBe(640);
    expect(snap.logicalHeight).toBe(360);
    expect(snap.zoomFactor).toBe(4);
    expect(snap.tier).toBe('TIER_2_DESKTOP_HIRES');
  });

  it('expands Tier 3 iPhone 15 Pro landscape 852x393 (DPR 3) horizontally to 780x360 with 59px Dynamic Island safe area', () => {
    const snap = buildViewportSnapshot(852, 393, 3.0);
    expect(snap.logicalWidth).toBe(780);
    expect(snap.logicalHeight).toBe(360);
    expect(snap.dpr).toBe(3);
    expect(snap.zoomFactor).toBeCloseTo(3.275, 3);
    expect(snap.tier).toBe('TIER_3_MOBILE_EXPAND');
    expect(snap.isVirtualLandscape).toBe(false);
    expect(snap.cutoutKind).toBe('DYNAMIC_ISLAND');
    expect(snap.safeInsets.left).toBe(59);
    expect(snap.safeInsets.right).toBe(59);
    expect(snap.safeInsets.bottom).toBe(22);
  });

  it('differentiates iPhone 16 Pro (62px Dynamic Island), iPhone 14 (47px Notch), iPhone X (44px Notch), and iPhone SE (16px bezel)', () => {
    const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

    const ip16Pro = buildViewportSnapshot(874, 402, 3.0, { userAgent: iphoneUa, hasTouch: true });
    expect(ip16Pro.cutoutKind).toBe('DYNAMIC_ISLAND');
    expect(ip16Pro.safeInsets.left).toBe(62);
    expect(ip16Pro.safeInsets.right).toBe(62);

    const ip14 = buildViewportSnapshot(844, 390, 3.0, { userAgent: iphoneUa, hasTouch: true });
    expect(ip14.cutoutKind).toBe('NOTCH');
    expect(ip14.safeInsets.left).toBe(47);
    expect(ip14.safeInsets.right).toBe(47);

    const ipX = buildViewportSnapshot(812, 375, 3.0, { userAgent: iphoneUa, hasTouch: true });
    expect(ipX.cutoutKind).toBe('NOTCH');
    expect(ipX.safeInsets.left).toBe(44);

    const ipSe = buildViewportSnapshot(667, 375, 2.0, { userAgent: iphoneUa, hasTouch: true });
    expect(ipSe.cutoutKind).toBe('BEZEL_MOBILE');
    expect(ipSe.tier).toBe('TIER_3_MOBILE_EXPAND');
    expect(ipSe.safeInsets.left).toBe(16);
    expect(ipSe.safeInsets.right).toBe(16);
  });

  it('tailors Android punch-hole, pill cutout, and bezel models with directional landscape-primary / secondary avoidance', () => {
    const pixelPrimary = buildViewportSnapshot(915, 412, 2.625, {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
      hasTouch: true,
      orientationType: 'landscape-primary',
    });
    expect(pixelPrimary.cutoutKind).toBe('ANDROID_PUNCH_HOLE');
    expect(pixelPrimary.cutoutSide).toBe('left');
    expect(pixelPrimary.safeInsets.left).toBe(42);
    expect(pixelPrimary.safeInsets.right).toBe(20);

    const pixelSecondary = buildViewportSnapshot(915, 412, 2.625, {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
      hasTouch: true,
      orientationType: 'landscape-secondary',
    });
    expect(pixelSecondary.cutoutSide).toBe('right');
    expect(pixelSecondary.safeInsets.left).toBe(20);
    expect(pixelSecondary.safeInsets.right).toBe(42);

    const huaweiPill = buildViewportSnapshot(912, 420, 3.0, {
      userAgent: 'Mozilla/5.0 (Linux; Android 12; ALN-AL00) AppleWebKit/537.36 Mobile Safari/537.36',
      hasTouch: true,
      orientationType: 'unknown',
    });
    expect(huaweiPill.cutoutKind).toBe('ANDROID_PILL_CUTOUT');
    expect(huaweiPill.cutoutSide).toBe('both');
    expect(huaweiPill.safeInsets.left).toBe(46);
    expect(huaweiPill.safeInsets.right).toBe(46);

    // Chrome UA-Reduction (Android 10; K) + high-entropy Client Hints model refinement
    const reducedUaWithHints = buildViewportSnapshot(800, 360, 3.0, {
      userAgent: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36',
      uaModel: 'SM-S921B',
      uaPlatform: 'Android',
      hasTouch: true,
      orientationType: 'landscape-primary',
    });
    expect(reducedUaWithHints.cutoutKind).toBe('ANDROID_PUNCH_HOLE');
    expect(reducedUaWithHints.safeInsets.left).toBe(38);
    expect(reducedUaWithHints.safeInsets.right).toBe(20);

    // Sony Xperia 21:9 bezel (no punch-hole)
    const xperia = buildViewportSnapshot(914, 392, 3.0, {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; XQ-DQ72) AppleWebKit/537.36 Mobile Safari/537.36',
      hasTouch: true,
    });
    expect(xperia.cutoutKind).toBe('BEZEL_MOBILE');
    expect(xperia.safeInsets.left).toBe(16);
  });

  it('auto-switches portrait mobile devices into 90deg virtual landscape with zero portrait lock and rotated cutout safe insets', () => {
    expect(isPortraitOrientationLocked(393, 852, true)).toBe(false);
    expect(isPortraitOrientationLocked(393, 852, false)).toBe(false);
    expect(isPortraitOrientationLocked(852, 393, true)).toBe(false);
    expect(shouldUseVirtualLandscape(393, 852, true)).toBe(true);
    expect(shouldUseVirtualLandscape(852, 393, true)).toBe(false);
    expect(shouldUseVirtualLandscape(1920, 1080, false)).toBe(false);

    // iPhone 15 Pro held vertically (393x852) -> virtual landscape 852x393, Dynamic Island on stage left, Home Indicator on stage right
    const portraitIphone = buildViewportSnapshot(393, 852, 3.0, {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      hasTouch: true,
      envSafeInsets: { top: 59, right: 0, bottom: 34, left: 0 },
    });
    expect(portraitIphone.isVirtualLandscape).toBe(true);
    expect(portraitIphone.orientationMode).toBe('virtual-landscape');
    expect(portraitIphone.cssWidth).toBe(852);
    expect(portraitIphone.cssHeight).toBe(393);
    expect(portraitIphone.physicalWidth).toBe(393);
    expect(portraitIphone.physicalHeight).toBe(852);
    expect(portraitIphone.logicalWidth).toBe(780);
    expect(portraitIphone.logicalHeight).toBe(360);
    expect(portraitIphone.tier).toBe('TIER_3_MOBILE_EXPAND');
    expect(portraitIphone.cutoutSide).toBe('left');
    expect(portraitIphone.safeInsets.left).toBe(59);
    expect(portraitIphone.safeInsets.right).toBe(34);
    expect(portraitIphone.safeInsets.bottom).toBe(22);

    // Verify 90deg CW inverse pointer mapping round-trip
    // Stage (lx, ly) -> Screen (sx = 393 - ly, sy = lx) -> mapClientPointToStage(sx, sy) === (lx, ly)
    const mapped = mapClientPointToStage(393 - 299, 127, portraitIphone);
    expect(mapped).toEqual({ x: 127, y: 299 });

    // Android Pixel 9 held vertically with 0px browser env insets -> model floor still protects punch-hole (42px) & gesture bar (24px)
    const portraitPixel = buildViewportSnapshot(412, 915, 2.625, {
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Mobile Safari/537.36',
      hasTouch: true,
      envSafeInsets: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    expect(portraitPixel.isVirtualLandscape).toBe(true);
    expect(portraitPixel.cssWidth).toBe(915);
    expect(portraitPixel.cssHeight).toBe(412);
    expect(portraitPixel.safeInsets.left).toBe(42);
    expect(portraitPixel.safeInsets.right).toBe(24);
  });

  it('expands Tier 4 iPad Pro 11" landscape 1194x834 (DPR 2) vertically to 640x448', () => {
    const metrics = computeViewportMetrics(1194, 834, 2.0);
    expect(metrics.logicalWidth).toBe(640);
    expect(metrics.logicalHeight).toBe(448);
    expect(metrics.dpr).toBe(2);
  });

  it('gates QA shader dock & minimap cheat controls strictly behind dev env + ?dev=1 / ?qa=1', () => {
    expect(isDevQaQueryEnabled('', true)).toBe(false);
    expect(isDevQaQueryEnabled('?dev=1', true)).toBe(true);
    expect(isDevQaQueryEnabled('?qa=1', true)).toBe(true);
    expect(isDevQaQueryEnabled('?dev=1', false)).toBe(false);
    expect(isDevQaQueryEnabled('?qa=1', false)).toBe(false);
  });
});
