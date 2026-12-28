/**
 * 移动端竖屏星盘锁屏提示覆层子组件（src/ui/PortraitLockOverlay.tsx，严格 <= 30 行）。
 */

import { UI_SEAL_URL } from './UiAssetUrls';

export function PortraitLockOverlay({ locked }: { readonly locked: boolean }) {
  if (!locked) return null;
  return (
    <div
      data-testid="portrait-lock-overlay"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-50 bg-[#0B0C10]/96 flex flex-col items-center justify-center p-6 text-center"
    >
      <div class="qc-panel max-w-xs w-full p-6 flex flex-col items-center">
        <img src={UI_SEAL_URL} alt="衔尾蛇星盘" class="w-20 h-20 pixel-crisp mb-4" />
        <div class="text-[10px] tracking-[0.22em] text-[#E0AE53] uppercase mb-1.5">
          ASTROLABE ORIENTATION SEAL
        </div>
        <h2 class="text-base font-bold text-[#F8FAFC] leading-snug mb-2">
          请横向握持设备以唤醒炼金躯壳
        </h2>
        <p class="text-xs text-[#9AA5B8] leading-relaxed">
          旋转至横屏后将无缝恢复当前轮回。
        </p>
      </div>
    </div>
  );
}
