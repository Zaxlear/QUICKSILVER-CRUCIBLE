/**
 * 启程前「择器入炉」备战弹窗（src/ui/DepartureModal.tsx，严格 <= 200 行）：
 * 展示当前尖塔征兆（Crucible Omen）与对症策略、坩埚热阶选择、
 * 主副手起始兵器挑选（委托 DepartureWeaponCard 渲染）以及直入第一层/先赴圣所入口。
 */

import { useEffect, useMemo, useState } from 'preact/hooks';
import { EventBus } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { CRUCIBLE_OMEN_CATALOG } from '../data/codex.data';
import type { WeaponId } from '../data/weapons.data';
import { DepartureWeaponCard } from './DepartureWeaponCard';

export interface DepartureModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const DEFAULT_PRIMARY_POOL: readonly WeaponId[] = [
  'wpn_rust_scalpel', 'wpn_quicksilver_rapier', 'wpn_cinnabar_twinblades',
  'wpn_athanor_cleaver', 'wpn_crucible_maul', 'wpn_pendulum_halberd',
];

const DEFAULT_SECONDARY_POOL: readonly WeaponId[] = [
  'wpn_slag_buckler', 'wpn_mirror_aegis', 'wpn_alembic_bow',
  'wpn_clockwork_repeater', 'wpn_vitriol_thrower', 'wpn_voltaic_arc_staff',
];

function pickDeterministicPair(pool: readonly WeaponId[], offset: number): readonly [WeaponId, WeaponId] {
  const first = pool[offset % pool.length]!;
  const second = pool[(offset + 1) % pool.length] ?? first;
  return [first, second];
}

export function DepartureModal({ open, onClose }: DepartureModalProps) {
  const [rollOffset, setRollOffset] = useState(0);
  const [selectedPrimary, setSelectedPrimary] = useState<WeaponId>('wpn_rust_scalpel');
  const [selectedSecondary, setSelectedSecondary] = useState<WeaponId>('wpn_slag_buckler');
  const [selectedHeat, setSelectedHeat] = useState<number>(0);

  const unlockedSet = useMemo(() => new Set<WeaponId>(NarrativeStore.unlockedWeapons), [open]);
  const primaryPool = useMemo(() => {
    const avail = DEFAULT_PRIMARY_POOL.filter((id) => unlockedSet.has(id));
    return avail.length >= 2 ? avail : DEFAULT_PRIMARY_POOL.slice(0, 3);
  }, [unlockedSet]);
  const secondaryPool = useMemo(() => {
    const avail = DEFAULT_SECONDARY_POOL.filter((id) => unlockedSet.has(id));
    return avail.length >= 2 ? avail : DEFAULT_SECONDARY_POOL.slice(0, 3);
  }, [unlockedSet]);

  const primaryChoices = useMemo(() => pickDeterministicPair(primaryPool, rollOffset), [primaryPool, rollOffset]);
  const secondaryChoices = useMemo(() => pickDeterministicPair(secondaryPool, rollOffset), [secondaryPool, rollOffset]);

  useEffect(() => {
    setSelectedPrimary(primaryChoices[0]);
    setSelectedSecondary(secondaryChoices[0]);
  }, [primaryChoices, secondaryChoices]);

  const omen = NarrativeStore.hasDefeatedBoss('boss_01_furnace_warden') && NarrativeStore.deathCount % 2 === 1
    ? CRUCIBLE_OMEN_CATALOG.omen_astral_eclipse
    : CRUCIBLE_OMEN_CATALOG.omen_furnace_roar;
  const maxHeat = Math.min(3, NarrativeStore.maxCrucibleHeat);

  const launchBiomeRun = (): void => {
    onClose();
    EventBus.emit('ui:command:start_from_title', {
      mode: 'DEPARTURE',
      primaryWeaponId: selectedPrimary,
      secondaryWeaponId: selectedSecondary,
      crucibleHeat: selectedHeat,
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.repeat) return;
      if (ev.code === 'Enter') { ev.preventDefault(); launchBiomeRun(); }
      else if (ev.code === 'KeyR') { ev.preventDefault(); setRollOffset((n) => n + 2); }
      else if (ev.code === 'KeyH') {
        ev.preventDefault();
        onClose();
        EventBus.emit('ui:command:start_from_title', { mode: 'SANCTUM' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, selectedPrimary, selectedSecondary, selectedHeat]);

  if (!open) return null;

  return (
    <div
      data-testid="departure-loadout-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-45 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div class="qc-panel qc-anim-fade max-w-4xl w-full max-h-full p-3 flex flex-col gap-2.5 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] pb-2 shrink-0">
          <div>
            <div class="text-[9px] tracking-[0.24em] text-[#E0AE53] uppercase">
              DEPARTURE · 选择兵刃与炼金征兆
            </div>
            <h2 class="text-base font-bold text-[#F8FAFC]">启程 · 择器入炉</h2>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-reroll-starter"
              onClick={() => setRollOffset((n) => n + 2)}
              class="cursor-pointer px-2.5 py-1 bg-[#161824] hover:bg-[#1E2233] border border-[#556085] text-[10px] text-[#D4DEE8]"
            >
              ↻ 换一批兵器 <span class="qc-kbd ml-1">R</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-close-departure"
              onClick={onClose}
              class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#E11D48] text-[10px] font-bold text-[#FB7185]"
            >
              返回 <span class="qc-kbd ml-1">ESC</span>
            </button>
          </div>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto qc-scroll-region flex flex-col gap-2.5 pr-0.5">
          <div
            class="bg-[#161824] border-l-4 border border-[#3D2817] p-2 flex flex-col @[560px]/stage:flex-row @[560px]/stage:items-center justify-between gap-2"
            style={{ borderLeftColor: omen.accentHex }}
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="px-1.5 py-0.5 text-[9px] font-bold bg-[#291A0E] border border-[#FBBF24] text-[#FBBF24]">
                  征兆「{omen.sigilZh}」
                </span>
                <span class="text-xs font-bold text-[#F8FAFC]">{omen.titleZh}</span>
              </div>
              <div class="text-[10px] text-[#B8C4D4] mt-0.5">{omen.verseZh} {omen.tacticsZh}</div>
              <div class="text-[10px] text-[#3CE682] font-bold mt-0.5">✦ {omen.counterSummaryZh}</div>
            </div>

            {maxHeat > 0 && (
              <div class="shrink-0 bg-[#0B0C10] border border-[#323954] px-2.5 py-1.5">
                <div class="text-[9px] text-[#9AA5B8] mb-1">坩埚热阶 (HEAT)</div>
                <div class="flex items-center gap-1">
                  {[0, 1, 2, 3].filter((h) => h <= maxHeat).map((h) => (
                    <button
                      key={h}
                      type="button"
                      data-ui-interactive="true"
                      onClick={() => setSelectedHeat(h)}
                      class={`cursor-pointer px-2 py-0.5 border text-[10px] font-bold ${
                        selectedHeat === h
                          ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                          : 'bg-[#11131C] border-[#323954] text-[#9AA5B8]'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-2.5">
            <div class="flex flex-col gap-2">
              <div class="text-[10px] font-bold tracking-wider text-[#FB7185] uppercase">主手兵刃 [J] · 择一随行</div>
              {primaryChoices.map((wid) => (
                <DepartureWeaponCard
                  key={wid} weaponId={wid} active={selectedPrimary === wid}
                  isCounter={omen.counterWeaponIds.includes(wid)} slotLabel="主手"
                  onSelect={() => setSelectedPrimary(wid)}
                />
              ))}
            </div>
            <div class="flex flex-col gap-2">
              <div class="text-[10px] font-bold tracking-wider text-[#38BDF8] uppercase">副手兵刃 / 盾牌 [K] · 择一随行</div>
              {secondaryChoices.map((wid) => (
                <DepartureWeaponCard
                  key={wid} weaponId={wid} active={selectedSecondary === wid}
                  isCounter={omen.counterWeaponIds.includes(wid)} slotLabel="副手"
                  onSelect={() => setSelectedSecondary(wid)}
                />
              ))}
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[#323954] pt-2 shrink-0">
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-depart-sanctum"
            onClick={() => { onClose(); EventBus.emit('ui:command:start_from_title', { mode: 'SANCTUM' }); }}
            class="cursor-pointer px-3 py-1.5 bg-[#161824] hover:bg-[#1E2233] border border-[#7A5128] text-xs text-[#E8EFF5]"
          >
            先赴永恒锻炉圣所（交付蓝图 / 升级熔炉） <span class="qc-kbd ml-1">H</span>
          </button>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-depart-launch-biome"
            onClick={launchBiomeRun}
            class="cursor-pointer px-5 py-1.5 bg-[#3D2817] hover:bg-[#593A1E] border-2 border-[#FBBF24] text-xs font-bold text-[#FBBF24] shadow-lg"
          >
            ⚔ 携器直入第一层 · 矿渣蒸馏厂 <span class="qc-kbd ml-1">ENTER</span>
          </button>
        </div>
      </div>
    </div>
  );
}
