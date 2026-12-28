/**
 * 暗黑炼金战斗 HUD、白光拖尾血条、双武器双技能槽与精简横屏移动端顶栏（src/ui/HudBar.tsx，严格 <= 230 行）。
 * 100% 挂载于 #ui-root DOM 层，零 Phaser 引用、零开发术语泄漏。
 */

import { memo } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { EventBus, type CloudSyncStatusSnapshot } from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { MUTATION_CATALOG } from '../data/mutations.data';
import { formatKeyCodeLabel } from '../data/settings.data';
import type { PlayerCombatHudSnapshot } from '../data/weapons.data';
import { SkillSlotCard, WeaponPixelIcon, WeaponSlotCard } from './LoadoutSlotCards';
import { UI_SEAL_URL } from './UiAssetUrls';

export { WeaponPixelIcon };

export interface HudBarProps {
  readonly combat: PlayerCombatHudSnapshot;
  readonly compactMobileMode: boolean;
  readonly syncStatus?: CloudSyncStatusSnapshot | null;
  readonly profileVersion?: number;
}

export const HudBar = memo(function HudBar({
  combat, compactMobileMode, syncStatus, profileVersion: _pv,
}: HudBarProps) {
  const maxHp = Math.max(1, combat.maxHp);
  const redPct = Math.min(100, Math.max(0, (combat.hp / maxHp) * 100));
  const totalWithRallyPct = Math.min(100, Math.max(redPct, ((combat.hp + combat.rallyOrangeHp) / maxHp) * 100));
  const [lagPct, setLagPct] = useState(redPct);

  useEffect(() => {
    if (redPct >= lagPct) {
      setLagPct(redPct);
      return;
    }
    const tid = setTimeout(() => setLagPct(redPct), 220);
    return () => clearTimeout(tid);
  }, [redPct, lagPct]);

  const activeMuts = combat.activeMutationIds ?? [];
  const isCriticalLowHp = combat.hp > 0 && combat.hp < maxHp * 0.25;
  const cursedKills = combat.cursedKillsRemaining ?? 0;
  const carriedBps = combat.carriedBlueprintsCount ?? 0;
  const isConflict = syncStatus?.fsmState === 'CONFLICT_MODAL_OPEN';
  const keys = PlayerProfile.settings.keybinds;
  const flaskKey = formatKeyCodeLabel(keys.heal_flask[0]);

  return (
    <div data-testid="hud-combat-bar" class="flex flex-col gap-1 pointer-events-none">
      {cursedKills > 0 && (
        <div
          data-testid="hud-curse-warning-bar"
          class="bg-[#3B0764]/95 border-2 border-[#A855F7] px-2.5 py-0.5 text-[10px] font-bold text-[#F8FAFC] tracking-wide animate-pulse shadow-lg"
        >
          ☠ 血咒剩余 {cursedKills} 杀 · 触之即死
        </div>
      )}

      <div
        data-testid="hud-badge-renderer"
        class={`bg-[#11131C]/92 border border-[#7A5128] shadow-lg flex flex-col gap-1 ${
          compactMobileMode ? 'px-2 py-1' : 'px-2.5 py-1.5'
        }`}
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-[#F8FAFC]">
            <img src={UI_SEAL_URL} alt="水银核" class="w-3.5 h-3.5 pixel-crisp" />
            <span>{combat.hp}/{combat.maxHp}</span>
            {combat.rallyOrangeHp > 0 && (
              <span data-testid="hud-rally-numeric" class="text-[#FBBF24] text-[9px]">
                (+{combat.rallyOrangeHp})
              </span>
            )}
            {(combat.aegisShieldHp ?? 0) > 0 && (
              <span class="text-[#38BDF8] text-[9px] font-bold">+{combat.aegisShieldHp}护盾</span>
            )}
          </div>

          <div class="flex items-center gap-1 flex-wrap justify-end">
            {combat.isParryWindowActive && (
              <span class="px-1 bg-[#FBBF24]/25 border border-[#FBBF24] text-[#FBBF24] text-[8px] font-bold">盾反</span>
            )}
            {combat.rapierCritReady && (
              <span class="px-1 bg-[#38BDF8]/20 border border-[#38BDF8] text-[#38BDF8] text-[8px] font-bold">突刺必暴</span>
            )}
            {combat.cleaverRhythmWindowOpen && (
              <span class="px-1 bg-[#FF5E2B]/30 border border-[#FBBF24] text-[#FBBF24] text-[8px] font-bold">节拍金光!</span>
            )}
            {combat.teslaTetherLinked && (
              <span data-testid="hud-tether-badge" class="px-1 bg-[#38BDF8]/30 border border-[#38BDF8] text-[#E8EFF5] text-[8px] font-bold">⚡电弧</span>
            )}
            {combat.crimsonTransfusionActive && (
              <span class="px-1 bg-[#E11D48]/30 border border-[#FB7185] text-[#FB7185] text-[8px] font-bold">沸血</span>
            )}
            {combat.predatorStealthActive && (
              <span class="px-1 bg-[#A855F7]/30 border border-[#A855F7] text-[#E8EFF5] text-[8px] font-bold">拟态</span>
            )}
            {isCriticalLowHp && (
              <span data-testid="hud-lowpass-critical-badge" class="px-1 bg-[#3B121E] border border-[#E11D48] text-[#FB7185] text-[8px] font-bold animate-pulse">
                危殆
              </span>
            )}
          </div>
        </div>

        {/* 三层响应血条：白色受击拖尾 + 橙血可回 + 猩红实血 */}
        <div
          data-testid="hud-hp-bar"
          class={`relative bg-[#0B0C10] border border-[#593A1E] overflow-hidden ${
            compactMobileMode ? 'h-2.5 w-44' : 'h-3 w-64'
          }`}
        >
          <div
            class="absolute inset-y-0 left-0 bg-[#F8FAFC]/80 transition-[width] duration-300"
            style={{ width: `${lagPct.toFixed(1)}%` }}
          />
          <div
            data-testid="hud-rally-orange-fill"
            class={`absolute inset-y-0 left-0 transition-[width] duration-75 ${
              combat.rallyFrozen ? 'bg-[#FBBF24]' : 'bg-[#FF5E2B]'
            }`}
            style={{ width: `${totalWithRallyPct.toFixed(1)}%` }}
          />
          <div
            data-testid="hud-hp-red-fill"
            class="absolute inset-y-0 left-0 bg-[#E11D48] border-t border-[#FB7185] transition-[width] duration-75"
            style={{ width: `${redPct.toFixed(1)}%` }}
          />
        </div>

        <div class="flex items-center justify-between gap-1.5 text-[9px] flex-wrap">
          <div class="flex items-center gap-1">
            <span data-testid="stat-badge-rubedo" class="px-1 bg-[#240B12] border border-[#E11D48] text-[#FB7185] font-bold">
              赤{combat.stats.rubedo}
            </span>
            <span data-testid="stat-badge-citrinitas" class="px-1 bg-[#291A0E] border border-[#FBBF24] text-[#FBBF24] font-bold">
              黄{combat.stats.citrinitas}
            </span>
            <span data-testid="stat-badge-albedo" class="px-1 bg-[#0B1F1D] border border-[#3CE682] text-[#3CE682] font-bold">
              白{combat.stats.albedo}
            </span>
            <span class="text-[#FB7185] font-bold ml-0.5">
              {compactMobileMode ? `🧪${combat.flaskCharges}` : `[${flaskKey}] ${combat.flaskCharges}/${combat.maxFlaskCharges}`}
            </span>
            <span class="text-[#FBBF24] font-bold">{combat.gold}G</span>
            <span class="text-[#38BDF8] font-bold">✦{combat.ichor}</span>
            {carriedBps > 0 && <span data-testid="hud-blueprint-badge" class="text-[#3CE682]">📜{carriedBps}</span>}
          </div>

          <div class="flex items-center gap-1">
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-open-mutation-forge"
              onClick={() => EventBus.emit('ui:command:toggle_mutation_forge', { open: true })}
              class="pointer-events-auto cursor-pointer px-1.5 py-0.2 bg-[#1E2233] hover:bg-[#272C42] border border-[#A855F7] text-[#E8EFF5] text-[8px] font-bold"
            >
              {compactMobileMode ? `锻炉` : `锻炉 ${activeMuts.length}/3`}
            </button>
            {!compactMobileMode && (
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="btn-hud-codex"
                onClick={() => EventBus.emit('ui:command:open_codex_modal', { open: true, tab: 'ARSENAL' })}
                class="pointer-events-auto cursor-pointer px-1.5 py-0.2 bg-[#161824] hover:bg-[#1E2233] border border-[#38BDF8] text-[#38BDF8] text-[8px] font-bold"
              >
                秘录
              </button>
            )}
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-open-pause-audio"
              onClick={() => EventBus.emit('ui:command:toggle_pause_menu', { open: true })}
              class="pointer-events-auto cursor-pointer px-1.5 py-0.2 bg-[#291A0E] hover:bg-[#3D2817] border border-[#FBBF24] text-[#FBBF24] text-[8px] font-bold"
            >
              {compactMobileMode ? '暂停' : '暂停 [ESC]'}
            </button>
            {isConflict && (
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="btn-open-auth-sync"
                onClick={() => EventBus.emit('ui:command:toggle_auth_drawer', { open: true })}
                class="pointer-events-auto cursor-pointer px-1.5 py-0.2 bg-[#3B121E] border border-[#E11D48] text-[#FB7185] text-[8px] font-bold animate-pulse"
              >
                ⚠ 同步冲突
              </button>
            )}
          </div>
        </div>

        {activeMuts.length > 0 && !compactMobileMode && (
          <div class="flex items-center gap-1 pt-0.5 border-t border-[#272C42]">
            {activeMuts.map((mid) => {
              const m = MUTATION_CATALOG[mid];
              return (
                <div key={mid} class="flex items-center gap-1 bg-[#161824] border border-[#323954] px-1 py-0.5">
                  <WeaponPixelIcon iconSlot={m.iconSlot} scale={0.75} />
                  <span class="text-[8px] text-[#D4DEE8] font-semibold">{m.nameZh}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 移动端仅用紧凑一行图标徽章展示双武器与双技能，严控顶部总高度 */}
      {compactMobileMode && (
        <div class="flex items-center gap-1">
          <WeaponSlotCard slotInfo={combat.primarySlot} keyLabel="主" compact={true} />
          <WeaponSlotCard slotInfo={combat.secondarySlot} keyLabel="副" compact={true} />
          {combat.skillOneSlot && <SkillSlotCard skillInfo={combat.skillOneSlot} keyLabel="技1" compact={true} />}
          {combat.skillTwoSlot && <SkillSlotCard skillInfo={combat.skillTwoSlot} keyLabel="技2" compact={true} />}
        </div>
      )}
    </div>
  );
});

export const DesktopWeaponLoadoutDock = memo(function DesktopWeaponLoadoutDock({
  combat,
  profileVersion: _pv,
}: {
  readonly combat: PlayerCombatHudSnapshot;
  readonly profileVersion?: number;
}) {
  const keys = PlayerProfile.settings.keybinds;
  return (
    <div data-testid="hud-weapon-dock" class="pointer-events-none flex items-center gap-1.5 flex-wrap">
      <WeaponSlotCard slotInfo={combat.primarySlot} keyLabel={formatKeyCodeLabel(keys.attack_primary[0])} compact={false} />
      <WeaponSlotCard slotInfo={combat.secondarySlot} keyLabel={formatKeyCodeLabel(keys.attack_secondary[0])} compact={false} />
      {combat.skillOneSlot && <SkillSlotCard skillInfo={combat.skillOneSlot} keyLabel={formatKeyCodeLabel(keys.skill_1[0])} compact={false} />}
      {combat.skillTwoSlot && <SkillSlotCard skillInfo={combat.skillTwoSlot} keyLabel={formatKeyCodeLabel(keys.skill_2[0])} compact={false} />}
    </div>
  );
});
