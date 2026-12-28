/**
 * 三分页「轮回纪事（RecordsModal）」：生涯战绩总览、最近轮回详单与本地存档导入导出
 * （src/ui/RecordsModal.tsx，严格 <= 175 行）。
 */

import { useEffect, useState } from 'preact/hooks';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { WEAPON_CATALOG, type WeaponId } from '../data/weapons.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';
import { RecordsSaveTab } from './RecordsSaveTab';

export type RecordsTabId = 'OVERVIEW' | 'RECENT' | 'SAVE';

export interface RecordsModalProps {
  readonly open: boolean;
  readonly initialTab: RecordsTabId;
  readonly profileVersion: number;
  readonly onClose: () => void;
}

function fmtTime(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function RecordsModal({ open, initialTab, profileVersion: _pv, onClose }: RecordsModalProps) {
  const [tab, setTab] = useState<RecordsTabId>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const snap = PlayerProfile.snapshot;
  const totalClears = snap.runRecords.filter((r) => r.outcome !== 'FALLEN').length;
  const weaponStats = Object.entries(snap.weaponRuns).sort((a, b) => b[1] - a[1]).slice(0, 6);

  return (
    <div
      data-testid="records-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-45 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div class="qc-panel qc-anim-fade max-w-4xl w-full max-h-full flex flex-col">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] px-4 py-3">
          <div>
            <div class="text-[9px] tracking-[0.24em] text-[#3CE682] uppercase">
              CHRONICLE &amp; RECORDS · 轮回纪事
            </div>
            <h2 class="text-sm font-bold text-[#F8FAFC]">历次入炉战绩统计与档案导入导出</h2>
          </div>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-close-records"
            onClick={onClose}
            class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#E11D48] text-[10px] font-bold text-[#FB7185]"
          >
            关闭 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-[#272C42] bg-[#0B0C10]/65">
          {(
            [
              { id: 'OVERVIEW', label: '战绩总览' },
              { id: 'RECENT', label: `最近轮回 (${snap.runRecords.length})` },
              { id: 'SAVE', label: '存档导入 / 导出' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-ui-interactive="true"
              data-testid={`records-tab-${t.id}`}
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
          {tab === 'OVERVIEW' && (
            <>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[
                  { k: '累计斩敌', v: snap.totalKills, c: '#FB7185' },
                  { k: '累计暴击', v: snap.totalCrits, c: '#FBBF24' },
                  { k: '黄金弹反', v: snap.totalParries, c: '#E0AE53' },
                  { k: '水银残影', v: snap.totalEchoes, c: '#38BDF8' },
                  { k: '元素反应', v: snap.totalReactions, c: '#A855F7' },
                  { k: '最高连击', v: `${snap.bestCombo}x`, c: '#3CE682' },
                  { k: '解咒次数', v: snap.curseLiftedCount, c: '#FB7185' },
                  { k: '登顶通关', v: totalClears, c: '#FBBF24' },
                ].map((m) => (
                  <div key={m.k} class="qc-subpanel p-2.5">
                    <div class="text-[9px] text-[#9AA5B8]">{m.k}</div>
                    <div class="text-lg font-bold mt-0.5" style={{ color: m.c }}>{m.v}</div>
                  </div>
                ))}
              </div>

              <div class="qc-subpanel p-3">
                <div class="text-xs font-bold text-[#FBBF24] mb-2">常用兵刃战绩</div>
                {weaponStats.length === 0 ? (
                  <div class="text-[10px] text-[#9AA5B8]">尚无已结算的轮回记录，启程入炉后将自动收录各兵器出战与通关胜率。</div>
                ) : (
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {weaponStats.map(([wid, runs]) => {
                      const spec = WEAPON_CATALOG[wid as WeaponId];
                      if (!spec) return null;
                      const clears = snap.weaponClears[wid] ?? 0;
                      return (
                        <div key={wid} class="flex items-center justify-between bg-[#0B0C10] border border-[#272C42] p-2">
                          <div class="flex items-center gap-2">
                            <WeaponPixelIcon iconSlot={spec.iconSlot} scale={1} />
                            <span class="text-xs font-bold text-[#F8FAFC]">{spec.nameZh}</span>
                          </div>
                          <span class="text-[10px] text-[#B8C4D4]">出战 {runs} · 通关 {clears}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'RECENT' && (
            <div class="space-y-2">
              {snap.runRecords.length === 0 ? (
                <div class="qc-subpanel p-4 text-center text-xs text-[#9AA5B8]">
                  尚无已完成的轮回记录。每一次陨落或登顶都会在此铭刻战报。
                </div>
              ) : (
                snap.runRecords.map((rec) => {
                  const win = rec.outcome !== 'FALLEN';
                  return (
                    <div key={rec.id} class={`p-2.5 border ${win ? 'bg-[#0B1F1D]/55 border-[#3CE682]' : 'bg-[#161824] border-[#414A6B]'}`}>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                          <span class={`px-1.5 py-0.5 text-[9px] font-bold border ${win ? 'border-[#3CE682] text-[#3CE682]' : 'border-[#E11D48] text-[#FB7185]'}`}>
                            {rec.outcome === 'VICTORY_TRUE' ? '真结局登顶' : win ? '常规登顶' : '陨落'}
                          </span>
                          <span class="text-xs font-bold text-[#F8FAFC]">{rec.biomeNameZh}</span>
                          {!win && <span class="text-[10px] text-[#FB7185]">倒于：{rec.killedByLabelZh}</span>}
                        </div>
                        <span class="text-[10px] text-[#9AA5B8]">
                          历时 {fmtTime(rec.durationMs)} · 斩敌 {rec.kills} · 残影 {rec.echoes} · 最高 {rec.maxCombo} 连击
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'SAVE' && <RecordsSaveTab />}
        </div>
      </div>
    </div>
  );
}
