/**
 * 局内沉浸战斗反馈覆层集合（src/ui/CombatHudOverlays.tsx，严格 <= 220 行）：
 * 1) 右中衰减连击计（N 连击）与「水银残影 · 下击必暴」就绪灯；
 * 2) 顶中多杀 / 弹反 / 残影金色呼号横幅（双杀、三杀、水银残影、黄金弹反）；
 * 3) 成就解锁鎏金弹窗通知（成就「...」· 印记 +N）；
 * 4) 群落/首领入场章节卡（第一层 · 矿渣蒸馏厂 + 卷首诗）；
 * 5) 零重叠渐进式情境引导条（读取玩家自定义键位，可一键关闭或随操作自动完成）。
 */

import { useEffect, useState } from 'preact/hooks';
import {
  EventBus,
  type BiomeChapterCardSpec,
  type CombatCalloutBannerPayload,
  type CombatMomentumSnapshot,
} from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { formatKeyCodeLabel } from '../data/settings.data';
import { UI_SEAL_URL } from './UiAssetUrls';

export interface CombatHudOverlaysProps {
  readonly activeSceneKey: string;
  readonly compactMobileMode: boolean;
  readonly dialogueVisible: boolean;
  readonly anyModalOpen: boolean;
}

interface AchievementToastItem {
  readonly id: string;
  readonly titleZh: string;
  readonly rewardMarks: number;
  readonly rewardTitleZh?: string;
}

export function CombatHudOverlays({
  activeSceneKey, compactMobileMode, dialogueVisible, anyModalOpen,
}: CombatHudOverlaysProps) {
  const [momentum, setMomentum] = useState<CombatMomentumSnapshot | null>(null);
  const [callout, setCallout] = useState<CombatCalloutBannerPayload | null>(null);
  const [chapterCard, setChapterCard] = useState<BiomeChapterCardSpec | null>(null);
  const [toast, setToast] = useState<AchievementToastItem | null>(null);
  const [dismissedHint, setDismissedHint] = useState(false);

  useEffect(() => {
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;
    let chapterTimer: ReturnType<typeof setTimeout> | null = null;
    let toastTimer: ReturnType<typeof setTimeout> | null = null;

    const unbinds = [
      EventBus.on('combat:momentum_updated', setMomentum),
      EventBus.on('combat:callout_banner', (payload) => {
        setCallout(payload);
        if (calloutTimer) clearTimeout(calloutTimer);
        calloutTimer = setTimeout(() => setCallout(null), 1500);
      }),
      EventBus.on('world:chapter_card_triggered', (card) => {
        setChapterCard(card);
        if (chapterTimer) clearTimeout(chapterTimer);
        chapterTimer = setTimeout(() => setChapterCard(null), 3700);
      }),
      EventBus.on('profile:achievement_unlocked', (ach) => {
        setToast(ach);
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => setToast(null), 3400);
      }),
    ];
    return () => {
      for (const off of unbinds) off();
      if (calloutTimer) clearTimeout(calloutTimer);
      if (chapterTimer) clearTimeout(chapterTimer);
      if (toastTimer) clearTimeout(toastTimer);
    };
  }, []);

  const isTitle = activeSceneKey === 'TitleScene';
  const showHints = !isTitle && !compactMobileMode && !dialogueVisible && !anyModalOpen && !dismissedHint && PlayerProfile.settings.showOnboardingHints;
  const keys = PlayerProfile.settings.keybinds;
  const doneHints = PlayerProfile.snapshot.completedHints;
  const activeHint = !doneHints.includes('hint_dodge')
    ? {
        id: 'hint_dodge',
        tag: '水银残影',
        text: `在敌人攻击落下的瞬间按 [${formatKeyCodeLabel(keys.dodge[0])}] 翻滚穿过，可留驻青色残影、惑乱敌人并赋予下击必暴`,
      }
    : !doneHints.includes('hint_parry')
      ? {
          id: 'hint_parry',
          tag: '黄金弹反',
          text: `见敌人头顶亮起金光 [!] 瞬间按 [${formatKeyCodeLabel(keys.attack_secondary[0])}] 盾反，破除防御并回敬震波暴击`,
        }
      : null;

  return (
    <>
      {/* 1. 章节入场标题卡（顶部中景，零遮挡主角与顶栏） */}
      {chapterCard && !isTitle && (
        <div
          key={chapterCard.biomeId}
          data-testid="biome-chapter-card"
          class={`pointer-events-none fixed ${
            activeSceneKey === 'BossArenaScene'
              ? compactMobileMode ? 'top-[82px] max-w-sm' : 'top-[114px] max-w-lg'
              : compactMobileMode ? 'top-[62px] max-w-sm' : 'top-16 max-w-lg'
          } left-1/2 -translate-x-1/2 z-30 qc-anim-chapter text-center w-[76%]`}
        >
          <div class={`bg-[#0B0C10]/86 border-y-2 ${compactMobileMode ? 'py-1.5 px-4' : 'py-2.5 px-6'} shadow-2xl`} style={{ borderColor: chapterCard.accentHex }}>
            <div class="text-[9px] tracking-[0.26em]" style={{ color: chapterCard.accentHex }}>
              {compactMobileMode ? chapterCard.chapterNumZh : `${chapterCard.chapterNumZh} · ${chapterCard.subtitleEn}`}
            </div>
            <div class={`${compactMobileMode ? 'text-base' : 'text-lg @[640px]/stage:text-xl'} font-bold text-[#F8FAFC] tracking-[0.16em] mt-0.5 qc-title-shadow`}>
              {chapterCard.titleZh}
            </div>
            {!compactMobileMode && (
              <div class="text-[10px] text-[#B8C4D4] mt-1 italic">{chapterCard.epigraphZh}</div>
            )}
          </div>
        </div>
      )}

      {/* 2. 多杀 / 水银残影 / 黄金弹反呼号横幅 */}
      {callout && !isTitle && (
        <div
          key={callout.id}
          data-testid="combat-callout-banner"
          class={`pointer-events-none fixed ${compactMobileMode ? 'top-[64px]' : 'top-24'} left-1/2 -translate-x-1/2 z-32 qc-anim-callout text-center`}
        >
          <div
            class="px-4 py-1 bg-[#0B0C10]/90 border-2 shadow-2xl"
            style={{ borderColor: callout.accentHex }}
          >
            <div class="text-sm @[640px]/stage:text-base font-bold tracking-[0.16em]" style={{ color: callout.accentHex }}>
              ✦ {callout.labelZh} ✦
            </div>
            {callout.subLabelZh && (
              <div class="text-[9px] text-[#E8EFF5] tracking-wider">{callout.subLabelZh}</div>
            )}
          </div>
        </div>
      )}

      {/* 3. 右侧衰减连击计 & 水银残影必暴指示 */}
      {!isTitle && !anyModalOpen && momentum && (momentum.comboCount >= 2 || momentum.echoCritReady) && (
        <div
          data-testid="combat-momentum-widget"
          class={`pointer-events-none fixed ${compactMobileMode ? 'top-[68px]' : 'top-36'} z-25 flex flex-col items-end gap-1.5`}
          style={{ right: 'max(12px, var(--qc-safe-right, 12px))' }}
        >
          {momentum.comboCount >= 2 && (
            <div class="bg-[#11131C]/90 border-r-4 border border-[#7A5128] border-r-[#FBBF24] px-2.5 py-1 text-right shadow-lg min-w-[96px]">
              <div class="flex items-baseline justify-end gap-1">
                <span class="text-xl font-bold text-[#FBBF24] leading-none">{momentum.comboCount}</span>
                <span class="text-[10px] font-bold text-[#E8EFF5]">连击</span>
              </div>
              <div class="h-1 w-full bg-[#0B0C10] mt-1 overflow-hidden">
                <div
                  class="h-full bg-[#FBBF24] transition-[width] duration-75"
                  style={{ width: `${Math.round(momentum.comboRatio * 100)}%` }}
                />
              </div>
            </div>
          )}

          {momentum.echoCritReady && (
            <div
              data-testid="echo-crit-ready-pill"
              class="bg-[#0B1F2D]/94 border border-[#38BDF8] px-2.5 py-1 text-[10px] font-bold text-[#38BDF8] shadow-lg animate-pulse"
            >
              ✦ 水银残影 · 下击必暴 ({momentum.echoRemainingSec.toFixed(1)}s)
            </div>
          )}
        </div>
      )}

      {/* 4. 成就解锁鎏金横幅 */}
      {toast && (
        <div
          key={toast.id}
          data-testid="achievement-unlock-toast"
          class="pointer-events-none fixed left-1/2 -translate-x-1/2 z-50 qc-anim-fade bg-[#11131C]/96 border-2 border-[#FBBF24] px-4 py-2 shadow-2xl flex items-center gap-2.5"
          style={{ top: 'max(10px, var(--qc-safe-top, 10px))' }}
        >
          <img src={UI_SEAL_URL} alt="成就印记" class="w-6 h-6 pixel-crisp" />
          <div>
            <div class="text-[9px] tracking-[0.2em] text-[#E0AE53] uppercase">
              成就解锁 · 印记 +{toast.rewardMarks}
            </div>
            <div class="text-xs font-bold text-[#F8FAFC]">
              「{toast.titleZh}」
              {toast.rewardTitleZh && <span class="text-[#3CE682] ml-1.5">解锁称号：{toast.rewardTitleZh}</span>}
            </div>
          </div>
        </div>
      )}

      {/* 5. 零重叠渐进式情境引导条（位于底部装备槽正上方，留足呼吸空隙） */}
      {showHints && activeHint && activeSceneKey === 'BiomeRunScene' && (
        <div
          data-testid="onboarding-hint-bar"
          class="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 z-25 bg-[#11131C]/92 border border-[#38BDF8]/70 px-3 py-1 shadow-lg flex items-center gap-2 max-w-xl"
        >
          <span class="px-1.5 py-0.5 bg-[#0B1F2D] border border-[#38BDF8] text-[9px] font-bold text-[#38BDF8] shrink-0">
            提示 · {activeHint.tag}
          </span>
          <span class="text-[10px] text-[#D4DEE8]">{activeHint.text}</span>
          <button
            type="button"
            data-ui-interactive="true"
            onClick={() => {
              PlayerProfile.markHintCompleted(activeHint.id);
              setDismissedHint(true);
            }}
            class="cursor-pointer text-[10px] text-[#9AA5B8] hover:text-[#F8FAFC] px-1 shrink-0"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}
