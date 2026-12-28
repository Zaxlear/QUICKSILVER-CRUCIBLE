/**
 * 暂停面板左侧构筑总览与征兆对策列子组件（src/ui/PauseBuildSummary.tsx，严格 <= 80 行）。
 */

import type { PlayerCombatHudSnapshot } from '../core/EventBus';
import { CRUCIBLE_OMEN_CATALOG, WEAPON_CRIT_RULE_SHORT } from '../data/codex.data';
import { MUTATION_CATALOG } from '../data/mutations.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';

export function PauseBuildSummaryColumn({ combat }: { readonly combat: PlayerCombatHudSnapshot }) {
  const activeMuts = combat.activeMutationIds ?? [];
  const omen = CRUCIBLE_OMEN_CATALOG.omen_furnace_roar;
  return (
    <div class="@[640px]/stage:col-span-7 flex flex-col gap-2">
      <div class="qc-subpanel p-2.5 space-y-2">
        <div class="flex items-center justify-between text-[10px]">
          <span class="font-bold text-[#FBBF24]">当前兵刃与暴击法则</span>
          <span class="text-[#9AA5B8]">
            赤 {combat.stats.rubedo} · 黄 {combat.stats.citrinitas} · 白 {combat.stats.albedo}
          </span>
        </div>

        {[combat.primarySlot, combat.secondarySlot].map((slot) => (
          <div key={slot.slot} class="bg-[#0B0C10] border border-[#323954] p-2 flex items-start gap-2">
            <WeaponPixelIcon iconSlot={slot.iconSlot} scale={1} />
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-[#F8FAFC]">
                  {slot.nameZh} <span style={{ color: slot.colorHex }}>{slot.qualityBadge}</span>
                </span>
                <span class="text-[10px] text-[#B8C4D4]">{slot.scaledDps} DPS</span>
              </div>
              <div class="text-[9px] text-[#FBBF24] mt-0.5">
                ✦ {WEAPON_CRIT_RULE_SHORT[slot.weaponId]}
              </div>
            </div>
          </div>
        ))}

        <div class="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#272C42]">
          {[combat.skillOneSlot, combat.skillTwoSlot].filter(Boolean).map((sk) => (
            <span key={sk!.slot} class="inline-flex items-center gap-1 bg-[#161824] border border-[#A855F7] px-1.5 py-0.5 text-[9px] text-[#E8EFF5]">
              <WeaponPixelIcon iconSlot={sk!.iconSlot} scale={0.75} />
              {sk!.nameZh}
            </span>
          ))}
          {activeMuts.map((mid) => (
            <span key={mid} class="px-1.5 py-0.5 bg-[#0B1F1D] border border-[#3CE682] text-[9px] text-[#3CE682]">
              {MUTATION_CATALOG[mid].nameZh}
            </span>
          ))}
          {activeMuts.length === 0 && (
            <span class="text-[9px] text-[#7C8599]">尚未装配变异（按 V 打开锻炉装配）</span>
          )}
        </div>
      </div>

      <div class="bg-[#161824] border-l-4 border border-[#3D2817] border-l-[#FF5E2B] px-2.5 py-1.5 text-[10px]">
        <div class="font-bold text-[#FF5E2B]">征兆提示 · {omen.titleZh}</div>
        <div class="text-[#3CE682] mt-0.5">✦ {omen.counterSummaryZh}</div>
      </div>
    </div>
  );
}
