/**
 * 三分页「熔炉档案（ArchiveModal）」：36 项成就进度、可佩戴称号与 6 款九号躯壳涂装实时换装
 * （src/ui/ArchiveModal.tsx，严格 <= 220 行）。
 */

import { useEffect, useState } from 'preact/hooks';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import {
  ACHIEVEMENT_CATALOG, CLOAK_CATALOG, type AchievementCategory,
} from '../data/codex.data';
import { UI_SEAL_URL } from './UiAssetUrls';

export type ArchiveTabId = 'ACHIEVEMENTS' | 'TITLES' | 'CLOAKS';

export interface ArchiveModalProps {
  readonly open: boolean;
  readonly initialTab: ArchiveTabId;
  readonly profileVersion: number;
  readonly onClose: () => void;
}

const CAT_LABELS: Readonly<Record<AchievementCategory | 'ALL', string>> = {
  ALL: '全部',
  JOURNEY: '轮回历程',
  COMBAT: '武艺极境',
  ALCHEMY: '炼金共鸣',
  LORE: '真名秘辛',
};

export function ArchiveModal({ open, initialTab, profileVersion: _pv, onClose }: ArchiveModalProps) {
  const [tab, setTab] = useState<ArchiveTabId>(initialTab);
  const [catFilter, setCatFilter] = useState<AchievementCategory | 'ALL'>('ALL');

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const snap = PlayerProfile.snapshot;
  const unlockedAchSet = new Set(snap.unlockedAchievements);
  const unlockedCloakSet = new Set(snap.unlockedCloaks);

  const unlockedTitles: Array<{ readonly titleZh: string; readonly sourceZh: string }> = [
    { titleZh: '九号蒸馏体', sourceZh: '初始容器称号' },
    ...ACHIEVEMENT_CATALOG.filter((a) => a.rewardTitleZh && unlockedAchSet.has(a.id)).map((a) => ({
      titleZh: a.rewardTitleZh!,
      sourceZh: `达成成就「${a.titleZh}」`,
    })),
  ];

  const filteredAch = catFilter === 'ALL'
    ? ACHIEVEMENT_CATALOG
    : ACHIEVEMENT_CATALOG.filter((a) => a.category === catFilter);

  return (
    <div
      data-testid="archive-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-45 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div class="qc-panel qc-anim-fade max-w-4xl w-full max-h-full flex flex-col">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] px-4 py-3">
          <div>
            <div class="text-[9px] tracking-[0.24em] text-[#FBBF24] uppercase">
              CRUCIBLE ARCHIVE · 熔炉档案
            </div>
            <h2 class="text-sm font-bold text-[#F8FAFC]">
              成就 {snap.unlockedAchievements.length}/{ACHIEVEMENT_CATALOG.length} · 熔炉印记{' '}
              <span class="text-[#FBBF24]">✦ {snap.marks}</span> · 当前称号「{snap.equippedTitleZh}」
            </h2>
          </div>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-close-archive"
            onClick={onClose}
            class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#E11D48] text-[10px] font-bold text-[#FB7185]"
          >
            关闭 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-[#272C42] bg-[#0B0C10]/65">
          {(
            [
              { id: 'ACHIEVEMENTS', label: `成就 (${snap.unlockedAchievements.length}/${ACHIEVEMENT_CATALOG.length})` },
              { id: 'TITLES', label: `称号 (${unlockedTitles.length})` },
              { id: 'CLOAKS', label: `九号涂装 (${snap.unlockedCloaks.length}/${CLOAK_CATALOG.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-ui-interactive="true"
              data-testid={`archive-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              class={`cursor-pointer px-3 py-1 border text-[11px] font-bold ${
                tab === t.id
                  ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                  : 'bg-[#11131C] hover:bg-[#1E2233] border-[#323954] text-[#B8C4D4]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div class="p-4 overflow-y-auto qc-scroll-region flex-1 space-y-3">
          {tab === 'ACHIEVEMENTS' && (
            <>
              <div class="flex flex-wrap gap-1.5">
                {(['ALL', 'JOURNEY', 'COMBAT', 'ALCHEMY', 'LORE'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-ui-interactive="true"
                    onClick={() => setCatFilter(cat)}
                    class={`cursor-pointer px-2.5 py-0.5 border text-[10px] ${
                      catFilter === cat
                        ? 'bg-[#1E2233] border-[#38BDF8] text-[#38BDF8] font-bold'
                        : 'bg-[#0B0C10] border-[#323954] text-[#9AA5B8]'
                    }`}
                  >
                    {CAT_LABELS[cat]}
                  </button>
                ))}
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                {filteredAch.map((spec) => {
                  const done = unlockedAchSet.has(spec.id);
                  const prog = Math.min(spec.target, PlayerProfile.getAchievementProgress(spec));
                  const pct = Math.min(100, Math.round((prog / Math.max(1, spec.target)) * 100));
                  return (
                    <div
                      key={spec.id}
                      class={`p-2.5 border flex flex-col gap-1 ${
                        done ? 'bg-[#0B1F1D]/65 border-[#3CE682]' : 'bg-[#161824] border-[#323954]'
                      }`}
                    >
                      <div class="flex items-center justify-between gap-2">
                        <span class={`text-xs font-bold ${done ? 'text-[#3CE682]' : 'text-[#F8FAFC]'}`}>
                          {done ? '✓ ' : '○ '}
                          {spec.titleZh}
                        </span>
                        <span class="text-[10px] font-bold text-[#FBBF24]">✦ +{spec.rewardMarks}</span>
                      </div>
                      <div class="text-[10px] text-[#B8C4D4]">{spec.descZh}</div>
                      {spec.rewardTitleZh && (
                        <div class="text-[9px] text-[#38BDF8]">附赠称号：「{spec.rewardTitleZh}」</div>
                      )}
                      <div class="flex items-center gap-2 mt-0.5">
                        <div class="flex-1 h-1.5 bg-[#0B0C10] border border-[#272C42] overflow-hidden">
                          <div class={done ? 'h-full bg-[#3CE682]' : 'h-full bg-[#C28B42]'} style={{ width: `${pct}%` }} />
                        </div>
                        <span class="text-[9px] text-[#9AA5B8]">{prog}/{spec.target}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'TITLES' && (
            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {unlockedTitles.map((item) => {
                const active = snap.equippedTitleZh === item.titleZh;
                return (
                  <button
                    key={item.titleZh}
                    type="button"
                    data-ui-interactive="true"
                    onClick={() => PlayerProfile.equipTitle(item.titleZh)}
                    class={`cursor-pointer text-left p-3 border ${
                      active ? 'bg-[#3D2817] border-2 border-[#FBBF24]' : 'bg-[#161824] hover:bg-[#1E2233] border-[#323954]'
                    }`}
                  >
                    <div class="text-xs font-bold text-[#F8FAFC]">「{item.titleZh}」</div>
                    <div class="text-[9px] text-[#9AA5B8] mt-1">{item.sourceZh}</div>
                    <div class="text-[9px] font-bold mt-1.5 text-[#FBBF24]">{active ? '✓ 当前佩戴' : '点击佩戴'}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'CLOAKS' && (
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CLOAK_CATALOG.map((cloak) => {
                const owned = unlockedCloakSet.has(cloak.id);
                const equipped = snap.equippedCloakId === cloak.id;
                const canAfford = cloak.requireTrueEnding
                  ? NarrativeStore.trueEndingCleared || NarrativeStore.unlockedPurePrimaSkin
                  : snap.marks >= cloak.costMarks;
                return (
                  <div
                    key={cloak.id}
                    class={`p-3 border flex items-start justify-between gap-3 ${
                      equipped ? 'bg-[#1E2233] border-2 border-[#FBBF24]' : 'bg-[#161824] border-[#323954]'
                    }`}
                  >
                    <div class="flex items-start gap-2.5">
                      <div
                        class="w-10 h-10 shrink-0 border-2 flex items-center justify-center"
                        style={{ backgroundColor: cloak.previewSwatchHex, borderColor: cloak.accentHex }}
                      >
                        <img src={UI_SEAL_URL} alt={cloak.nameZh} class="w-6 h-6 pixel-crisp opacity-85" />
                      </div>
                      <div>
                        <div class="text-xs font-bold text-[#F8FAFC]">{cloak.nameZh}</div>
                        <div class="text-[8px] tracking-wider uppercase" style={{ color: cloak.accentHex }}>{cloak.subtitleEn}</div>
                        <div class="text-[10px] text-[#B8C4D4] mt-1">{cloak.loreZh}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-ui-interactive="true"
                      data-testid={`btn-cloak-${cloak.id}`}
                      disabled={!owned && !canAfford}
                      onClick={() => PlayerProfile.unlockAndEquipCloak(cloak.id)}
                      class={`cursor-pointer disabled:opacity-45 shrink-0 px-2.5 py-1 border text-[10px] font-bold ${
                        equipped
                          ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]'
                          : owned
                            ? 'bg-[#291A0E] border-[#FBBF24] text-[#FBBF24]'
                            : 'bg-[#161824] border-[#C28B42] text-[#E0AE53]'
                      }`}
                    >
                      {equipped ? '已穿戴' : owned ? '穿戴' : cloak.requireTrueEnding ? '真结局解锁' : `✦${cloak.costMarks} 解锁`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
