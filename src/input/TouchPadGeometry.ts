import type { ViewportSnapshotPayload } from '../core/EventBus';
import {
  ERGONOMIC_TOUCH_ARC_SPECS,
  TOUCH_PAD_METRICS,
  type ActionId,
  type TouchButtonHudItem,
} from '../data/playerKinematics.data';

export interface StickDriftState {
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  moveX: number;
  moveY: number;
}

const MIN_TOUCH_EDGE_X_PX = 16;
const MIN_TOUCH_EDGE_BOTTOM_PX = 14;

/**
 * 触控人体工学弧形按键几何布局与 48px 跟手漂移摇杆纯数学求解器。
 * 完全遵循 ViewportSnapshotPayload.safeInsets（已按设备型号避让灵动岛/刘海/安卓挖空摄像头及虚拟横屏旋转映射）。
 */
export function computeRestingStickOrigin(viewport: ViewportSnapshotPayload): {
  readonly x: number;
  readonly y: number;
} {
  const leftSafe = Math.max(viewport.safeInsets.left, MIN_TOUCH_EDGE_X_PX);
  const bottomSafe = Math.max(viewport.safeInsets.bottom, MIN_TOUCH_EDGE_BOTTOM_PX);
  const topFloor = Math.max(120, viewport.safeInsets.top + 88);
  return {
    x: leftSafe + 68,
    y: Math.max(topFloor, viewport.cssHeight - bottomSafe - 72),
  };
}

export function clampInitialStickSpawn(
  viewport: ViewportSnapshotPayload,
  rawX: number,
  rawY: number
): { readonly x: number; readonly y: number } {
  const splitX = viewport.cssWidth * TOUCH_PAD_METRICS.LEFT_ZONE_WIDTH_RATIO;
  const leftSafe = Math.max(viewport.safeInsets.left, MIN_TOUCH_EDGE_X_PX) + 32;
  const topLimit = Math.max(72, viewport.safeInsets.top + 56);
  const bottomLimit =
    viewport.cssHeight - Math.max(viewport.safeInsets.bottom, MIN_TOUCH_EDGE_BOTTOM_PX) - 32;
  return {
    x: Math.max(leftSafe, Math.min(Math.max(leftSafe, splitX - 36), rawX)),
    y: Math.max(topLimit, Math.min(Math.max(topLimit, bottomLimit), rawY)),
  };
}

export function buildErgonomicArcButtons(
  viewport: ViewportSnapshotPayload,
  isPressedFn: (action: ActionId) => boolean
): TouchButtonHudItem[] {
  const rightSafe = Math.max(viewport.safeInsets.right, MIN_TOUCH_EDGE_X_PX);
  const bottomSafe = Math.max(viewport.safeInsets.bottom, MIN_TOUCH_EDGE_BOTTOM_PX);
  const anchorX = viewport.cssWidth - rightSafe;
  const anchorY = viewport.cssHeight - bottomSafe;

  // 在 360px 矮屏安卓（如 Galaxy S24 800×360）上自适应缩放弧度，防止顶键与右上小地图碰撞
  const usableH = Math.max(240, viewport.cssHeight - viewport.safeInsets.top - bottomSafe);
  const arcScale = viewport.cssHeight >= 385 ? 1 : Math.max(0.84, Math.min(1, usableH / 355));

  return ERGONOMIC_TOUCH_ARC_SPECS.map((spec) => {
    const radiusPx = Math.max(15, Math.round(spec.radiusPx * arcScale));
    const offsetRight = Math.round(spec.offsetRightPx * arcScale);
    const offsetBottom = Math.round(spec.offsetBottomPx * arcScale);
    const centerX = Math.min(anchorX - radiusPx, Math.round(anchorX - offsetRight));
    const centerY = Math.min(anchorY - radiusPx, Math.round(anchorY - offsetBottom));
    return {
      action: spec.action,
      label: spec.label,
      centerX,
      centerY,
      radiusPx,
      spriteSlot: spec.spriteSlot,
      pressed: isPressedFn(spec.action),
      accentRole: spec.accentRole,
    };
  });
}

export function solveFloatingStickStep(
  state: StickDriftState,
  fingerX: number,
  fingerY: number
): void {
  let dx = fingerX - state.originX;
  let dy = fingerY - state.originY;
  let dist = Math.hypot(dx, dy);

  const driftCap = TOUCH_PAD_METRICS.STICK_ORIGIN_DRIFT_LIMIT_PX;
  if (dist > driftCap) {
    const excess = dist - driftCap;
    state.originX += (dx / dist) * excess;
    state.originY += (dy / dist) * excess;
    dx = fingerX - state.originX;
    dy = fingerY - state.originY;
    dist = Math.hypot(dx, dy);
  }

  const maxR = TOUCH_PAD_METRICS.STICK_MAX_RADIUS_PX;
  const clampedR = Math.min(dist, maxR);
  state.knobX = dist > 1e-4 ? state.originX + (dx / dist) * clampedR : state.originX;
  state.knobY = dist > 1e-4 ? state.originY + (dy / dist) * clampedR : state.originY;

  if (dist <= TOUCH_PAD_METRICS.STICK_DEADZONE_PX) {
    state.moveX = 0;
    state.moveY = 0;
    return;
  }

  const norm = Math.min(
    1,
    (dist - TOUCH_PAD_METRICS.STICK_DEADZONE_PX) /
      (maxR - TOUCH_PAD_METRICS.STICK_DEADZONE_PX)
  );
  state.moveX = (dx / dist) * norm;
  state.moveY = (dy / dist) * norm;
}

export function hitTestTouchArcButton(
  buttons: readonly TouchButtonHudItem[],
  x: number,
  y: number,
  slopPx: number
): ActionId | null {
  let best: ActionId | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < buttons.length; i++) {
    const btn = buttons[i]!;
    const d = Math.hypot(x - btn.centerX, y - btn.centerY);
    if (d <= btn.radiusPx + slopPx && d < bestDist) {
      bestDist = d;
      best = btn.action;
    }
  }
  return best;
}
