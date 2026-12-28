import { useEffect, useState } from 'preact/hooks';
import { EventBus, type MinimapSnapshotPayload, type PlayerCombatHudSnapshot } from '../core/EventBus';
import type { TouchButtonHudItem, TouchHudSnapshot } from '../data/playerKinematics.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';
import { TOUCH_HUD_SHEET_URL as HUD_SHEET_URL } from './UiAssetUrls';

export interface TouchControlsOverlayProps {
  readonly touchHud?: TouchHudSnapshot | null;
  readonly combatHud?: PlayerCombatHudSnapshot | null;
  readonly minimap?: MinimapSnapshotPayload | null;
}

function readInitialTouchSnapshot(): TouchHudSnapshot | null {
  const am = typeof window !== 'undefined' ? window.__QC_ACTION_MAP__ : undefined;
  return am ? am.touchPad.buildHudSnapshot(am.activeDevice) : null;
}

function resolveButtonRingClasses(
  btn: TouchButtonHudItem,
  interactReady: boolean,
  isUnavailable: boolean
): string {
  if (btn.pressed) {
    if (btn.accentRole === 'primary' || btn.accentRole === 'secondary') {
      return 'border-[#FBBF24] bg-[#3D2817]/92 shadow-[0_0_12px_rgba(251,191,36,0.75)] scale-95';
    }
    return 'border-[#38BDF8] bg-[#1E2233]/94 shadow-[0_0_12px_rgba(56,189,248,0.75)] scale-95';
  }
  if (btn.action === 'interact') {
    return interactReady
      ? 'border-[#FBBF24] bg-[#3D2817]/92 shadow-[0_0_12px_rgba(251,191,36,0.7)] scale-105'
      : 'border-[#323954]/55 bg-[#0B0C10]/38 opacity-40';
  }
  if (isUnavailable) {
    return 'border-[#323954]/75 bg-[#0B0C10]/68 opacity-65';
  }
  switch (btn.accentRole) {
    case 'primary':
      return 'border-[#E11D48]/90 bg-[#240B12]/78 shadow-[0_2px_10px_rgba(0,0,0,0.65)]';
    case 'secondary':
      return 'border-[#E0AE53]/88 bg-[#291A0E]/75 shadow-[0_2px_8px_rgba(0,0,0,0.6)]';
    case 'mobility':
      return 'border-[#7C8599]/85 bg-[#161824]/72 shadow-[0_2px_8px_rgba(0,0,0,0.55)]';
    case 'utility':
      return btn.action === 'heal_flask'
        ? 'border-[#FB7185]/85 bg-[#240B12]/72 shadow-[0_2px_8px_rgba(0,0,0,0.55)]'
        : 'border-[#A855F7]/85 bg-[#1E1433]/74 shadow-[0_2px_8px_rgba(0,0,0,0.55)]';
  }
}

/**
 * 移动端纯图标人体工学触控覆盖层（src/ui/TouchControlsOverlay.tsx）：
 * - 彻底摒弃英文缩写标签，动态呈现当前装备的主/副武器像素图、主动技能图+冷却倒计时与药瓶余量；
 * - 跳跃/翻滚/药瓶/交互采用零边框通用视觉图标，交互键仅在靠近可交互对象时金色点亮；
 * - 全部热区严格 >= 44px 并避让灵动岛与底部安全区，使用 GPU translate3d 零回流合成。
 */
export function TouchControlsOverlay({
  touchHud: externalHud,
  combatHud,
  minimap,
}: TouchControlsOverlayProps) {
  const [liveHud, setLiveHud] = useState<TouchHudSnapshot | null>(() => externalHud ?? readInitialTouchSnapshot());
  const [recycleHint, setRecycleHint] = useState<{ readonly lootId: string; readonly goldValue: number } | null>(null);

  useEffect(() => {
    const offHint = EventBus.on('world:floor_recycle_hint', setRecycleHint);
    if (externalHud !== undefined) return offHint;
    const seed = readInitialTouchSnapshot();
    if (seed) setLiveHud(seed);
    const offHud = EventBus.on('input:touch_hud_updated', setLiveHud);
    return () => { offHint(); offHud(); };
  }, [externalHud]);

  const activeHud = externalHud !== undefined ? externalHud : liveHud;
  if (!activeHud || !activeHud.visible) return null;

  const { stick, buttons } = activeHud;
  const interactReady = Boolean(minimap?.interactPrompt);

  return (
    <div data-testid="touch-controls-overlay" class="pointer-events-none fixed inset-0 z-20 select-none">
      {/* 左半屏空心星盘浮动虚拟摇杆 */}
      <div
        data-testid="touch-floating-stick"
        data-active={stick.active ? 'true' : 'false'}
        class={`absolute left-0 top-0 w-16 h-16 will-change-transform transition-opacity duration-75 ${
          stick.active ? 'opacity-95' : 'opacity-45'
        }`}
        style={{ transform: `translate3d(${stick.originX - 32}px, ${stick.originY - 32}px, 0)` }}
      >
        <div
          class="w-16 h-16 pixel-crisp"
          style={{ backgroundImage: `url('${HUD_SHEET_URL}')`, backgroundSize: '256px 96px', backgroundPosition: '0px -32px' }}
        />
      </div>

      {/* 活态水银球核心 */}
      <div
        data-testid="touch-stick-knob"
        class={`absolute left-0 top-0 w-16 h-16 will-change-transform transition-opacity duration-75 ${
          stick.active ? 'opacity-100' : 'opacity-55'
        }`}
        style={{ transform: `translate3d(${stick.knobX - 32}px, ${stick.knobY - 32}px, 0)` }}
      >
        <div
          class="w-16 h-16 pixel-crisp"
          style={{ backgroundImage: `url('${HUD_SHEET_URL}')`, backgroundSize: '256px 96px', backgroundPosition: '-64px -32px' }}
        />
      </div>

      {/* 右半屏纯图标人体工学动作键组 */}
      {buttons.map((btn) => {
        const diameter = btn.radiusPx * 2;
        const skillSlot =
          btn.action === 'skill_1' ? combatHud?.skillOneSlot ?? null :
          btn.action === 'skill_2' ? combatHud?.skillTwoSlot ?? null : null;
        const weaponSlot =
          btn.action === 'attack_primary' ? combatHud?.primarySlot ?? null :
          btn.action === 'attack_secondary' ? combatHud?.secondarySlot ?? null : null;

        const isSkillCooling = Boolean(skillSlot && !skillSlot.isReady && skillSlot.cooldownLeftSec > 0.05);
        const isEmptySkill = (btn.action === 'skill_1' || btn.action === 'skill_2') && !skillSlot;
        const isEmptyFlask = btn.action === 'heal_flask' && (combatHud?.flaskCharges ?? 0) <= 0;
        const isUnavailable = isSkillCooling || isEmptySkill || isEmptyFlask;

        const cdRatio =
          isSkillCooling && skillSlot
            ? Math.min(1, Math.max(0, skillSlot.cooldownLeftSec / Math.max(0.5, skillSlot.baseCooldownSec)))
            : 0;
        const dynamicIconSlot = weaponSlot?.iconSlot ?? skillSlot?.iconSlot ?? null;
        const iconScale = btn.radiusPx >= 30 ? 1.15 : btn.radiusPx >= 24 ? 0.96 : 0.85;

        return (
          <div
            key={btn.action}
            data-testid={`touch-btn-${btn.action}`}
            data-pressed={btn.pressed ? 'true' : 'false'}
            aria-label={btn.label}
            class={`absolute left-0 top-0 rounded-full border-2 flex items-center justify-center overflow-visible transition-all duration-75 ${resolveButtonRingClasses(
              btn,
              interactReady,
              isUnavailable
            )}`}
            style={{
              width: `${diameter}px`,
              height: `${diameter}px`,
              transform: `translate3d(${btn.centerX - btn.radiusPx}px, ${btn.centerY - btn.radiusPx}px, 0)`,
            }}
          >
            {/* 技能冷却竖向遮罩 */}
            {isSkillCooling && (
              <div
                class="absolute inset-0 rounded-full overflow-hidden pointer-events-none"
              >
                <div
                  class="absolute inset-x-0 bottom-0 bg-[#0B0C10]/78"
                  style={{ height: `${Math.round(cdRatio * 100)}%` }}
                />
              </div>
            )}

            {/* 动态武器/技能像素图标 或 通用动作图标 */}
            {dynamicIconSlot !== null ? (
              <div style={{ transform: `scale(${btn.radiusPx >= 30 ? 1.2 : btn.radiusPx >= 24 ? 1.0 : 0.92})` }}>
                <WeaponPixelIcon iconSlot={dynamicIconSlot} scale={1} />
              </div>
            ) : (
              <div
                class="pixel-crisp shrink-0 bg-no-repeat"
                style={{
                  backgroundImage: `url('${HUD_SHEET_URL}')`,
                  backgroundSize: '256px 96px',
                  backgroundPosition: `-${btn.spriteSlot * 32}px 0px`,
                  width: '32px',
                  height: '32px',
                  transform: `scale(${iconScale})`,
                }}
              />
            )}

            {/* 冷却倒计时数字（仅冷却中显示） */}
            {isSkillCooling && skillSlot && (
              <span class="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[#F8FAFC] drop-shadow-[0_1px_2px_#0B0C10]">
                {skillSlot.cooldownLeftSec >= 10
                  ? Math.ceil(skillSlot.cooldownLeftSec)
                  : skillSlot.cooldownLeftSec.toFixed(1)}
              </span>
            )}

            {/* 药瓶余量徽章 */}
            {btn.action === 'heal_flask' && combatHud && (
              <span
                class={`absolute -bottom-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full border text-[9px] font-bold flex items-center justify-center leading-none ${
                  combatHud.flaskCharges > 0
                    ? 'bg-[#240B12] border-[#FB7185] text-[#F8FAFC]'
                    : 'bg-[#11131C] border-[#414A6B] text-[#7C8599]'
                }`}
              >
                {combatHud.flaskCharges}
              </span>
            )}

            {/* 远程武器箭矢/弹药余量徽章 */}
            {weaponSlot && weaponSlot.maxAmmo !== null && (
              <span class="absolute -bottom-1 -right-1 px-1 rounded-full bg-[#11131C] border border-[#FBBF24] text-[8px] font-bold text-[#FBBF24] leading-tight">
                {weaponSlot.ammoLeft}
              </span>
            )}
          </div>
        );
      })}

      {/* 地面掉落一键回收胶囊（纯中文） */}
      {recycleHint && (() => {
        const actBtn = buttons.find((b) => b.action === 'interact');
        const cx = Math.max(96, actBtn ? actBtn.centerX - 114 : 450);
        const cy = Math.max(64, actBtn ? actBtn.centerY - 14 : 236);
        return (
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="touch-btn-recycle-capsule"
            onClick={() => EventBus.emit('ui:command:recycle_floor_loot', { lootId: recycleHint.lootId })}
            class="pointer-events-auto absolute left-0 top-0 px-2.5 py-1 rounded-full bg-[#291A0E]/92 border border-[#FBBF24] text-[10px] font-bold text-[#FBBF24] shadow-lg"
            style={{ transform: `translate3d(${cx}px, ${cy}px, 0)` }}
          >
            ♻ 回收 +{recycleHint.goldValue}金
          </button>
        );
      })()}
    </div>
  );
}
