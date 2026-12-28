/**
 * 启程选器页兵器卡片子组件（src/ui/DepartureWeaponCard.tsx，严格 <= 80 行）。
 */

import { WEAPON_CRIT_RULE_SHORT } from '../data/codex.data';
import { STAT_COLOR_META, WEAPON_CATALOG, type WeaponId } from '../data/weapons.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';

export interface DepartureWeaponCardProps {
  readonly weaponId: WeaponId;
  readonly active: boolean;
  readonly isCounter: boolean;
  readonly slotLabel: string;
  readonly onSelect: () => void;
}

export function DepartureWeaponCard({
  weaponId, active, isCounter, slotLabel, onSelect,
}: DepartureWeaponCardProps) {
  const spec = WEAPON_CATALOG[weaponId];
  return (
    <button
      type="button"
      data-ui-interactive="true"
      data-testid={`depart-weapon-${weaponId}`}
      onClick={onSelect}
      class={`cursor-pointer text-left p-2.5 border transition-colors flex flex-col justify-between gap-1.5 ${
        active
          ? 'bg-[#1E2233] border-2 border-[#FBBF24] shadow-lg'
          : 'bg-[#11131C]/90 hover:bg-[#161824] border-[#323954]'
      }`}
    >
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="p-1 bg-[#0B0C10] border border-[#593A1E]">
            <WeaponPixelIcon iconSlot={spec.iconSlot} scale={1.5} />
          </div>
          <div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-bold text-[#F8FAFC]">{spec.nameZh}</span>
              {isCounter && (
                <span class="px-1.5 py-0.2 bg-[#0B1F1D] border border-[#3CE682] text-[9px] font-bold text-[#3CE682]">
                  对症
                </span>
              )}
            </div>
            <div class="flex items-center gap-1 mt-1">
              <span class="text-[9px] text-[#9AA5B8]">{slotLabel}</span>
              {spec.colors.map((c) => (
                <span
                  key={c}
                  class="px-1 text-[8px] font-bold border bg-[#0B0C10]"
                  style={{ borderColor: STAT_COLOR_META[c].accentHex, color: STAT_COLOR_META[c].accentHex }}
                >
                  {STAT_COLOR_META[c].shortZh}
                </span>
              ))}
            </div>
          </div>
        </div>
        {active && <span class="text-[10px] font-bold text-[#FBBF24]">✓ 已选</span>}
      </div>
      <div class="text-[10px] font-bold text-[#FBBF24] bg-[#291A0E]/75 border border-[#7A5128] px-2 py-1 leading-snug">
        ✦ {WEAPON_CRIT_RULE_SHORT[weaponId]}
      </div>
      <div class="text-[9px] text-[#9AA5B8] leading-snug line-clamp-2">{spec.flavorInscriptionZh}</div>
    </button>
  );
}
