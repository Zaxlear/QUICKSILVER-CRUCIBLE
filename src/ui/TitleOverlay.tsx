/**
 * 暗黑炼金全屏动态主标题覆层（src/ui/TitleOverlay.tsx，严格 <= 220 行）：
 * 覆于实时 Light2D + VignetteBloom 的 TitleScene 主视觉插画之上，
 * 提供启程入炉、永恒圣所、炼金秘录、熔炉档案、轮回纪事、设置与键位及三阶目标指南针。
 */

import { useEffect } from 'preact/hooks';
import { EventBus, type CloudSyncStatusSnapshot } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { ACHIEVEMENT_CATALOG, computeNextGoals } from '../data/codex.data';
import { UI_SEAL_URL } from './UiAssetUrls';

export interface TitleOverlayProps {
  readonly visible: boolean;
  readonly hasActiveRun: boolean;
  readonly anyModalOpen: boolean;
  readonly syncStatus: CloudSyncStatusSnapshot | null;
  readonly profileVersion: number;
  readonly compactMobileMode: boolean;
}

export function TitleOverlay({
  visible, hasActiveRun, anyModalOpen, syncStatus, profileVersion: _pv, compactMobileMode,
}: TitleOverlayProps) {
  useEffect(() => {
    if (!visible || anyModalOpen) return;
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.repeat) return;
      if (ev.code === 'Enter' || ev.code === 'Space') {
        ev.preventDefault();
        if (hasActiveRun) EventBus.emit('ui:command:start_from_title', { mode: 'RESUME' });
        else EventBus.emit('ui:command:open_departure_modal', { open: true });
      } else if (ev.code === 'KeyH') {
        ev.preventDefault();
        EventBus.emit('ui:command:start_from_title', { mode: 'SANCTUM' });
      } else if (ev.code === 'KeyB') {
        ev.preventDefault();
        EventBus.emit('ui:command:open_codex_modal', { open: true, tab: 'CONTROLS' });
      } else if (ev.code === 'KeyA') {
        ev.preventDefault();
        EventBus.emit('ui:command:open_archive_modal', { open: true, tab: 'ACHIEVEMENTS' });
      } else if (ev.code === 'KeyT') {
        ev.preventDefault();
        EventBus.emit('ui:command:open_records_modal', { open: true, tab: 'OVERVIEW' });
      } else if (ev.code === 'KeyO') {
        ev.preventDefault();
        EventBus.emit('ui:command:open_settings_modal', { open: true, tab: 'GAMEPLAY' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, hasActiveRun, anyModalOpen]);

  if (!visible) return null;

  const snap = PlayerProfile.snapshot;
  const bestiaryCount = Object.keys(snap.enemyKills).length + Object.keys(snap.bossDefeats).filter((k) => !snap.enemyKills[k]).length;
  const goals = computeNextGoals({
    defeatedBoss1: NarrativeStore.hasDefeatedBoss('boss_01_furnace_warden'),
    normalCleared: NarrativeStore.normalEndingCleared,
    trueCleared: NarrativeStore.trueEndingCleared,
    totalEchoes: snap.totalEchoes,
    totalParries: snap.totalParries,
    unlockedWeaponsCount: NarrativeStore.unlockedWeapons.length,
    discoveredLoreCount: NarrativeStore.discoveredLoreIds.length,
    sealsCount: NarrativeStore.collectedSeals.length,
    bestiaryUnlockedCount: bestiaryCount,
  });

  return (
    <div
      data-testid="title-screen-overlay"
      class="pointer-events-auto fixed inset-0 z-25 flex flex-col justify-between qc-safe-pad"
      style={{
        background:
          'linear-gradient(95deg, rgba(11,12,16,0.92) 0%, rgba(11,12,16,0.70) 42%, rgba(11,12,16,0.18) 76%, rgba(11,12,16,0.52) 100%)',
      }}
    >
      {/* 顶部栏：九号称号、印记库存、成就完成度与云端金库入口 */}
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2 bg-[#11131C]/86 border border-[#7A5128] px-2.5 py-1.5 shadow-lg">
          <img src={UI_SEAL_URL} alt="衔尾蛇星盘" class="w-5 h-5 pixel-crisp" />
          <div class="leading-tight">
            <div class="text-[11px] font-bold text-[#FBBF24]">「{snap.equippedTitleZh}」</div>
            <div class="text-[9px] text-[#9AA5B8]">
              涂装：{PlayerProfile.activeCloak.nameZh} · 成就 {snap.unlockedAchievements.length}/{ACHIEVEMENT_CATALOG.length}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <div class="bg-[#11131C]/86 border border-[#C28B42] px-2.5 py-1.5 text-[11px] font-bold text-[#FBBF24] shadow-lg">
            ✦ 熔炉印记 {snap.marks}
          </div>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-title-cloud-vault"
            onClick={() => EventBus.emit('ui:command:toggle_auth_drawer', { open: true })}
            class="cursor-pointer bg-[#0B1F1D]/90 hover:bg-[#12332F] border border-[#3CE682] px-2.5 py-1.5 text-[10px] font-bold text-[#3CE682] shadow-lg"
          >
            {syncStatus && !syncStatus.isNetworkOnline ? '⚡ 离线金库' : '☁ 云端金库'}
          </button>
        </div>
      </div>

      {/* 主体左侧：哥特暗黑炼金大标题、诗意副题与完整入口矩阵 */}
      <div class={`flex flex-col ${compactMobileMode ? 'gap-2 max-w-[420px]' : 'gap-4 max-w-lg'} my-auto`}>
        <div>
          <div class="text-[10px] tracking-[0.34em] text-[#E0AE53] uppercase mb-1">
            QUICKSILVER CRUCIBLE · DARK ALCHEMY ROGUELITE
          </div>
          <h1
            class={`${compactMobileMode ? 'text-2xl' : 'text-4xl @[640px]/stage:text-5xl'} font-bold tracking-[0.14em] text-[#F8FAFC] qc-title-shadow leading-none`}
          >
            水银坩埚
          </h1>
          <div class="mt-2 h-[2px] w-48 bg-gradient-to-r from-[#FBBF24] via-[#C28B42] to-transparent" />
          <p class={`${compactMobileMode ? 'text-[10px] mt-1.5' : 'text-xs mt-2.5'} text-[#D4DEE8] leading-relaxed`}>
            “凡由炉火煅烧之不朽，终将以痛觉还魂。”
          </p>
        </div>

        <div class="flex flex-col gap-2">
          {hasActiveRun && (
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-resume-run"
              onClick={() => EventBus.emit('ui:command:start_from_title', { mode: 'RESUME' })}
              class={`cursor-pointer ${compactMobileMode ? 'w-72 py-2 px-3' : 'w-80 py-2.5 px-4'} max-w-full bg-[#12332F]/95 hover:bg-[#184842] border-2 border-[#3CE682] text-left flex items-center justify-between shadow-xl transition-colors`}
            >
              <span class="text-sm font-bold text-[#F8FAFC] tracking-wider">✦ 继续未竟轮回</span>
              <span class="qc-kbd">ENTER</span>
            </button>
          )}

          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-title-depart"
            onClick={() => EventBus.emit('ui:command:open_departure_modal', { open: true })}
            class={`cursor-pointer ${compactMobileMode ? 'w-72 py-2 px-3' : 'w-80 py-2.5 px-4'} max-w-full bg-[#3D2817]/95 hover:bg-[#593A1E] border-2 border-[#FBBF24] text-left flex items-center justify-between shadow-xl transition-colors`}
          >
            <span class="text-sm font-bold text-[#FBBF24] tracking-wider">
              ⚔ {hasActiveRun ? '择器重开轮回' : '启程 · 择器入炉'}
            </span>
            <span class="qc-kbd">{hasActiveRun ? '点击' : 'ENTER'}</span>
          </button>

          <div class={`grid grid-cols-3 gap-1.5 max-w-full ${compactMobileMode ? 'w-[390px]' : 'w-[420px]'}`}>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-sanctum"
              onClick={() => EventBus.emit('ui:command:start_from_title', { mode: 'SANCTUM' })}
              class="cursor-pointer py-1.5 px-2.5 bg-[#11131C]/90 hover:bg-[#1E2233] border border-[#7A5128] hover:border-[#FBBF24] text-[11px] text-[#E8EFF5] flex items-center justify-between"
            >
              <span>永恒圣所</span>
              <span class="qc-kbd">H</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-codex"
              onClick={() => EventBus.emit('ui:command:open_codex_modal', { open: true, tab: 'CONTROLS' })}
              class="cursor-pointer py-1.5 px-2.5 bg-[#11131C]/90 hover:bg-[#1E2233] border border-[#414A6B] hover:border-[#38BDF8] text-[11px] text-[#E8EFF5] flex items-center justify-between"
            >
              <span>炼金秘录</span>
              <span class="qc-kbd">B</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-archive"
              onClick={() => EventBus.emit('ui:command:open_archive_modal', { open: true, tab: 'ACHIEVEMENTS' })}
              class="cursor-pointer py-1.5 px-2.5 bg-[#11131C]/90 hover:bg-[#1E2233] border border-[#414A6B] hover:border-[#FBBF24] text-[11px] text-[#E8EFF5] flex items-center justify-between"
            >
              <span>熔炉档案</span>
              <span class="qc-kbd">A</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-records"
              onClick={() => EventBus.emit('ui:command:open_records_modal', { open: true, tab: 'OVERVIEW' })}
              class="cursor-pointer py-1.5 px-2.5 bg-[#11131C]/90 hover:bg-[#1E2233] border border-[#414A6B] hover:border-[#3CE682] text-[11px] text-[#E8EFF5] flex items-center justify-between"
            >
              <span>轮回纪事</span>
              <span class="qc-kbd">T</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-title-settings"
              onClick={() => EventBus.emit('ui:command:open_settings_modal', { open: true, tab: 'GAMEPLAY' })}
              class="cursor-pointer py-1.5 px-2.5 bg-[#11131C]/90 hover:bg-[#1E2233] border border-[#414A6B] hover:border-[#E0AE53] text-[11px] text-[#E8EFF5] flex items-center justify-between col-span-2"
            >
              <span>设置、键位与声学</span>
              <span class="qc-kbd">O</span>
            </button>
          </div>
        </div>
      </div>

      {/* 底部：三阶目标指南针（近/中/远） */}
      {!compactMobileMode && (
        <div class="grid grid-cols-3 gap-2 max-w-4xl bg-[#0B0C10]/86 border border-[#323954] p-2.5 shadow-xl">
          {goals.map((g) => (
            <div key={g.tier} class="flex items-start gap-2 min-w-0">
              <span
                class={`px-1.5 py-0.5 text-[9px] font-bold border shrink-0 ${
                  g.completed
                    ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]'
                    : g.tier === '近'
                      ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                      : 'bg-[#161824] border-[#414A6B] text-[#B8C4D4]'
                }`}
              >
                {g.completed ? '✓' : g.tier}
              </span>
              <div class="min-w-0 leading-snug">
                <div class="text-[10px] font-bold text-[#F8FAFC] truncate">{g.titleZh}</div>
                <div class="text-[9px] text-[#9AA5B8] truncate">{g.detailZh}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
