/**
 * 暗黑炼金非阻断叙事剧场卷轴与伴随轻字幕组件（src/ui/DialogueBanner.tsx，严格 <= 140 行）：
 * - 适配全新 384×64（6 × 64×64）哥特像素立绘条；
 * - 顶部安全定位（避开主角脚下与底部兵器槽），自带打字机渐显动画；
 * - 与科尔维斯 / 伊索尔德交谈时提供行内直达【秘银蓝图圣柜】/【永恒大熔炉】按钮，绝不强弹弹窗压死台词。
 */

import { useEffect, useState } from 'preact/hooks';
import { EventBus, type DialogueBannerSnapshot } from '../core/EventBus';
import { NPC_PORTRAIT_SHEET_URL as PORTRAIT_SHEET } from './UiAssetUrls';

export interface DialogueBannerProps {
  readonly payload: DialogueBannerSnapshot | null;
  readonly compactMobileMode?: boolean;
}

export function DialogueBanner({ payload, compactMobileMode = false }: DialogueBannerProps) {
  const [revealChars, setRevealChars] = useState(0);

  useEffect(() => {
    if (!payload) {
      setRevealChars(0);
      return;
    }
    if (payload.mode === 'COMPACT_SUBTITLE') {
      setRevealChars(payload.bodyZh.length);
      return;
    }
    setRevealChars(0);
    const total = payload.bodyZh.length;
    const tid = setInterval(() => {
      setRevealChars((n) => {
        if (n + 3 >= total) {
          clearInterval(tid);
          return total;
        }
        return n + 3;
      });
    }, 20);
    return () => clearInterval(tid);
  }, [payload?.id, payload?.bodyZh, payload?.mode]);

  if (!payload) return null;

  const isCorvus = payload.portraitSlot === 1;
  const isIsolde = payload.portraitSlot === 2;

  if (payload.mode === 'COMPACT_SUBTITLE') {
    return (
      <div
        data-testid="dialogue-banner-compact"
        class={`pointer-events-none fixed left-1/2 -translate-x-1/2 ${
          compactMobileMode ? 'max-w-[336px] px-2 py-1' : 'bottom-16 max-w-2xl px-3 py-1.5'
        } w-[82%] z-30 bg-[#0B0C10]/90 border shadow-xl flex items-center gap-2 transition-all duration-300`}
        style={{
          borderColor: payload.accentHex,
          ...(compactMobileMode ? { top: 'calc(max(12px, var(--qc-safe-top, 12px)) + 68px)' } : {}),
        }}
      >
        <span
          class="w-6 h-6 pixel-crisp shrink-0 inline-block border border-[#323954] bg-[#0B0C10]"
          style={{
            backgroundImage: `url('${PORTRAIT_SHEET}')`,
            backgroundSize: '144px 24px',
            backgroundPosition: `-${payload.portraitSlot * 24}px 0px`,
          }}
        />
        <span class="text-[10px] font-bold shrink-0" style={{ color: payload.accentHex }}>
          {payload.speakerNameZh}：
        </span>
        <span class="text-[10px] text-[#E8EFF5] truncate">{payload.bodyZh}</span>
      </div>
    );
  }

  const visibleBody = payload.bodyZh.slice(0, revealChars);

  return (
    <div
      data-testid="dialogue-banner-full"
      class={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${
        compactMobileMode ? 'top-[62px] max-w-lg p-2' : 'top-20 max-w-2xl p-3'
      } w-[80%] z-35 qc-panel qc-anim-fade transition-all duration-300`}
      style={{ borderColor: payload.accentHex }}
    >
      <div class="flex items-start gap-3">
        <div
          class="w-16 h-16 pixel-crisp shrink-0 border-2 bg-[#0B0C10] shadow-inner"
          style={{
            borderColor: payload.accentHex,
            backgroundImage: `url('${PORTRAIT_SHEET}')`,
            backgroundSize: '384px 64px',
            backgroundPosition: `-${payload.portraitSlot * 64}px 0px`,
          }}
        />
        <div class="flex-1 min-w-0">
          <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1">
            <div class="flex items-baseline gap-2 flex-wrap">
              <span class="text-xs font-bold" style={{ color: payload.accentHex }}>
                {payload.speakerNameZh}
              </span>
              <span class="text-[9px] text-[#9AA5B8]">{payload.speakerTitleZh}</span>
            </div>
            <div class="flex items-center gap-1.5">
              {payload.badgeChipZh && (
                <span
                  data-testid="dialogue-reward-chip"
                  class="px-1.5 py-0.5 bg-[#161824] border border-[#FBBF24] text-[9px] font-bold text-[#FBBF24]"
                >
                  {payload.badgeChipZh}
                </span>
              )}
              {isCorvus && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="btn-dialogue-open-corvus"
                  onClick={() => {
                    EventBus.emit('ui:command:advance_or_dismiss_dialogue', { action: 'dismiss' });
                    EventBus.emit('ui:command:open_collector_modal', {});
                  }}
                  class="cursor-pointer px-2 py-0.5 bg-[#0B1F1D] hover:bg-[#12332F] border border-[#38BDF8] text-[9px] font-bold text-[#38BDF8]"
                >
                  📜 开启蓝图圣柜
                </button>
              )}
              {isIsolde && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="btn-dialogue-open-forge"
                  onClick={() => {
                    EventBus.emit('ui:command:advance_or_dismiss_dialogue', { action: 'dismiss' });
                    EventBus.emit('ui:command:toggle_mutation_forge', { open: true });
                  }}
                  class="cursor-pointer px-2 py-0.5 bg-[#291A0E] hover:bg-[#3D2817] border border-[#FBBF24] text-[9px] font-bold text-[#FBBF24]"
                >
                  🔥 开启永恒大熔炉
                </button>
              )}
              {payload.canAdvance && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="btn-dialogue-next"
                  onClick={() => {
                    if (revealChars < payload.bodyZh.length) setRevealChars(payload.bodyZh.length);
                    else EventBus.emit('ui:command:advance_or_dismiss_dialogue', { action: 'next' });
                  }}
                  class="cursor-pointer px-2 py-0.5 bg-[#1E2233] hover:bg-[#272C42] border border-[#556085] text-[9px] text-[#D4DEE8]"
                >
                  {revealChars < payload.bodyZh.length ? '跳过' : '继续 / 收起'}
                </button>
              )}
            </div>
          </div>

          <p class="text-[11px] text-[#E8EFF5] leading-relaxed min-h-[2.4em]">{visibleBody}</p>
          <div class="text-[9px] text-[#7C8599] mt-1">
            {payload.sourceKind === 'LORE'
              ? '移动或翻滚可随时零阻断收起石碑铭文'
              : '角色行动未锁定，直接移动或翻滚将自动折叠为底部伴随字幕'}
          </div>
        </div>
      </div>
    </div>
  );
}
