/**
 * 商业级 2D 动作平台镜头导演数学核心（src/render/CameraDirectorMath.ts）：
 * 参考《死亡细胞（Dead Cells）》与《空洞骑士（Hollow Knight）》的镜头工程规范：
 * - 水平滞回死区（消除原地微调与转向抽搐）+ 速度加权前瞻；
 * - 落地锚定纵向平台吸附（起跳不晃屏、落新台平滑跟进、高速下坠主动下探视野）；
 * - 长按下键侦察下方视野（Look-Down）；
 * - 窄房间自动居中 + 动态缩放感知的中心夹持公式（彻底消除超宽屏左贴边黑洞）。
 */

export interface WorldCameraBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface ActionCameraInput {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly facing: -1 | 1;
  readonly isGrounded: boolean;
  readonly lookDownHeld: boolean;
  readonly verticalBiasPx?: number;
}

export interface BossCameraInput {
  readonly playerX: number;
  readonly playerY: number;
  readonly bossX: number;
  readonly bossY: number;
  readonly arenaFloorY: number;
  readonly viewWidth: number;
}

export interface ActionCameraState {
  anchorX: number;
  groundAnchorY: number;
  smoothX: number;
  smoothY: number;
  lookaheadX: number;
  lookaheadY: number;
  lookDownHoldSec: number;
  initialized: boolean;
}

export function createActionCameraState(): ActionCameraState {
  return {
    anchorX: 0,
    groundAnchorY: 0,
    smoothX: 0,
    smoothY: 0,
    lookaheadX: 0,
    lookaheadY: 0,
    lookDownHoldSec: 0,
    initialized: false,
  };
}

export function snapActionCameraState(st: ActionCameraState, x: number, y: number): void {
  st.anchorX = x;
  st.groundAnchorY = y;
  st.smoothX = x;
  st.smoothY = y;
  st.lookaheadX = 0;
  st.lookaheadY = 0;
  st.lookDownHoldSec = 0;
  st.initialized = true;
}

export function stepActionCameraFollow(
  st: ActionCameraState,
  input: ActionCameraInput,
  dtSec: number
): { readonly focusX: number; readonly focusY: number; readonly lookaheadX: number; readonly lookaheadY: number } {
  const biasY = input.verticalBiasPx ?? -32;
  if (!st.initialized) {
    snapActionCameraState(st, input.x, input.y + biasY);
  }

  // 1. 水平死区（±14px）：微小移动不拉扯画面
  const deadzoneX = 14;
  if (input.x > st.anchorX + deadzoneX) st.anchorX = input.x - deadzoneX;
  else if (input.x < st.anchorX - deadzoneX) st.anchorX = input.x + deadzoneX;

  // 2. 速度加权水平前瞻（站立轻前瞻 ±18px，冲刺满前瞻 ±48px）
  const speedRatio = Math.min(1, Math.abs(input.vx) / 160);
  const targetAheadX = input.facing * (18 + 30 * speedRatio);
  const aheadBlendX = 1 - Math.exp(-(speedRatio > 0.2 ? 5.2 : 3.0) * dtSec);
  st.lookaheadX += (targetAheadX - st.lookaheadX) * aheadBlendX;

  // 3. 落地锚定纵向跟随（跳跃不上下晃动，落新平台平滑切换，高速下坠提前下看）
  const desiredBaseY = input.y + biasY;
  if (input.isGrounded) {
    const landBlend = 1 - Math.exp(-8.5 * dtSec);
    st.groundAnchorY += (desiredBaseY - st.groundAnchorY) * landBlend;
  } else {
    // 空中超出舒适窗口（上升 >52px 或下坠 >24px）时才跟随，保持跳跃视觉稳定
    if (desiredBaseY < st.groundAnchorY - 52) {
      st.groundAnchorY = desiredBaseY + 52;
    } else if (desiredBaseY > st.groundAnchorY + 24) {
      st.groundAnchorY = desiredBaseY - 24;
    }
  }

  // 4. 下坠前瞻 + 蹲下侦察下看（Look-Down）
  const canLookDown = input.isGrounded && input.lookDownHeld && Math.abs(input.vx) < 24;
  st.lookDownHoldSec = canLookDown ? Math.min(1.0, st.lookDownHoldSec + dtSec) : 0;
  let targetAheadY = -6;
  if (!input.isGrounded && input.vy > 240) {
    targetAheadY = Math.min(54, ((input.vy - 240) / 360) * 54);
  } else if (st.lookDownHoldSec >= 0.26) {
    targetAheadY = 52;
  }
  const aheadBlendY = 1 - Math.exp(-(targetAheadY > 10 ? 6.5 : 4.2) * dtSec);
  st.lookaheadY += (targetAheadY - st.lookaheadY) * aheadBlendY;

  // 5. 临界阻尼平滑追踪焦点
  const followBlendX = 1 - Math.exp(-11.0 * dtSec);
  const followBlendY = 1 - Math.exp(-(!input.isGrounded && input.vy > 260 ? 12.0 : 8.0) * dtSec);
  st.smoothX += (st.anchorX - st.smoothX) * followBlendX;
  st.smoothY += (st.groundAnchorY - st.smoothY) * followBlendY;

  return {
    focusX: st.smoothX,
    focusY: st.smoothY,
    lookaheadX: st.lookaheadX,
    lookaheadY: st.lookaheadY,
  };
}

/** Boss 殿堂剧场构图：同时框住主角与首领、稳定地板视线，并按间距动态拉远/推近缩放 */
export function computeBossTheatricalFrame(input: BossCameraInput): {
  readonly focusX: number;
  readonly focusY: number;
  readonly targetZoom: number;
} {
  const dx = Math.abs(input.playerX - input.bossX);
  const focusX = input.playerX * 0.56 + input.bossX * 0.44;
  // 以地面为主锚点，避免主角跳上侧台时底部火焰炉栅或水银波脱离画面
  const aerialLift = Math.max(0, input.arenaFloorY - input.playerY) * 0.26;
  const focusY = input.arenaFloorY - 94 - aerialLift;
  // 按角色与 Boss 水平间距动态缩放：近战贴身 1.04x 张力拉满，远距离拉远至 0.94x 全景一览
  const sepRatio = Math.min(1, Math.max(0, (dx - 160) / Math.max(180, input.viewWidth * 0.48)));
  const targetZoom = 1.04 - sepRatio * 0.1;
  return { focusX, focusY, targetZoom };
}

/** 融合房间边界（用于跨走廊平滑过渡，杜绝单帧边界突变） */
export function unionCameraBounds(a: WorldCameraBounds, b: WorldCameraBounds): WorldCameraBounds {
  return {
    minX: Math.min(a.minX, b.minX),
    minY: Math.min(a.minY, b.minY),
    maxX: Math.max(a.maxX, b.maxX),
    maxY: Math.max(a.maxY, b.maxY),
  };
}

/**
 * 缩放感知 + 窄房间自动居中夹持算法：
 * 当房间宽度小于视口有效宽度（如超宽屏手机进入圣所/商店/Boss 1 殿堂）时自动水平居中，
 * 彻底根治旧版 `max(minX, maxX - viewW)` 导致的左贴边黑洞问题。
 */
export function clampCameraScrollWithCentering(
  desiredCenterX: number,
  desiredCenterY: number,
  viewW: number,
  viewH: number,
  zoom: number,
  bounds: WorldCameraBounds | null
): { readonly scrollX: number; readonly scrollY: number } {
  const safeZoom = Math.max(0.5, zoom);
  let cx = desiredCenterX;
  let cy = desiredCenterY;

  if (bounds) {
    const effW = viewW / safeZoom;
    const effH = viewH / safeZoom;
    const roomW = bounds.maxX - bounds.minX;
    const roomH = bounds.maxY - bounds.minY;

    if (roomW <= effW) {
      cx = (bounds.minX + bounds.maxX) * 0.5;
    } else {
      const minCx = bounds.minX + effW * 0.5;
      const maxCx = bounds.maxX - effW * 0.5;
      cx = Math.min(Math.max(cx, minCx), maxCx);
    }

    if (roomH <= effH) {
      cy = (bounds.minY + bounds.maxY) * 0.5;
    } else {
      const minCy = bounds.minY + effH * 0.5;
      const maxCy = bounds.maxY - effH * 0.5;
      cy = Math.min(Math.max(cy, minCy), maxCy);
    }
  }

  return {
    scrollX: cx - viewW * 0.5,
    scrollY: cy - viewH * 0.5,
  };
}
