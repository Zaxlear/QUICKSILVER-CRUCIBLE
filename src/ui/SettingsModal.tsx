/**
 * 三分页「设置、键位与声学（SettingsModal）」（src/ui/SettingsModal.tsx，严格 <= 170 行）。
 */

import { useEffect, useState } from 'preact/hooks';
import type { AudioTelemetrySnapshot } from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import {
  formatKeyCodeLabel, REBINDABLE_ACTION_ROWS, type RebindableActionId,
} from '../data/settings.data';
import { SettingsAudioTab, SettingsGameplayTab } from './SettingsSubTabs';

export type SettingsTabId = 'GAMEPLAY' | 'KEYS' | 'AUDIO';

export interface SettingsModalProps {
  readonly open: boolean;
  readonly initialTab: SettingsTabId;
  readonly audio: AudioTelemetrySnapshot;
  readonly profileVersion: number;
  readonly onClose: () => void;
}

export function SettingsModal({ open, initialTab, audio, profileVersion: _pv, onClose }: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const [capturingAction, setCapturingAction] = useState<RebindableActionId | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setCapturingAction(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || !capturingAction) return;
    const onCapture = (ev: KeyboardEvent): void => {
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.code === 'Escape') {
        setCapturingAction(null);
        return;
      }
      PlayerProfile.rebindAction(capturingAction, ev.code);
      setCapturingAction(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [open, capturingAction]);

  if (!open) return null;

  const settings = PlayerProfile.settings;

  return (
    <div
      data-testid="settings-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-45 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div class="qc-panel qc-anim-fade max-w-3xl w-full max-h-full flex flex-col">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] px-4 py-3">
          <div>
            <div class="text-[9px] tracking-[0.24em] text-[#E0AE53] uppercase">
              SETTINGS &amp; CONTROLS · 设置与键位
            </div>
            <h2 class="text-sm font-bold text-[#F8FAFC]">游玩舒适度、自定义按键绑定与交互声学</h2>
          </div>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-close-settings"
            onClick={onClose}
            class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#E11D48] text-[10px] font-bold text-[#FB7185]"
          >
            完成 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-[#272C42] bg-[#0B0C10]/65">
          {(
            [
              { id: 'GAMEPLAY', label: '游玩舒适度' },
              { id: 'KEYS', label: '键位绑定' },
              { id: 'AUDIO', label: '声学设置' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-ui-interactive="true"
              data-testid={`settings-tab-${t.id}`}
              onClick={() => { setTab(t.id); setCapturingAction(null); }}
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
          {tab === 'GAMEPLAY' && <SettingsGameplayTab />}

          {tab === 'KEYS' && (
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 qc-subpanel p-2.5">
                <span class="text-[10px] text-[#D4DEE8]">快速切换方案（实时生效，点击任意键帽即可按下新按键重绑）：</span>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="btn-preset-classic"
                    onClick={() => PlayerProfile.applyKeybindPreset('classic_jkl')}
                    class={`cursor-pointer px-2.5 py-1 border text-[10px] font-bold ${
                      settings.keybindPreset === 'classic_jkl'
                        ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                        : 'bg-[#0B0C10] border-[#323954] text-[#B8C4D4]'
                    }`}
                  >
                    经典键盘 (AD + JKL)
                  </button>
                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="btn-preset-wasd"
                    onClick={() => PlayerProfile.applyKeybindPreset('wasd_mouse')}
                    class={`cursor-pointer px-2.5 py-1 border text-[10px] font-bold ${
                      settings.keybindPreset === 'wasd_mouse'
                        ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                        : 'bg-[#0B0C10] border-[#323954] text-[#B8C4D4]'
                    }`}
                  >
                    WASD + 鼠标左右键
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 @[560px]/stage:grid-cols-2 gap-1.5">
                {REBINDABLE_ACTION_ROWS.map((row) => {
                  const isCapturing = capturingAction === row.action;
                  const keyLabel = formatKeyCodeLabel(settings.keybinds[row.action]?.[0]);
                  return (
                    <div key={row.action} class="flex items-center justify-between gap-2 bg-[#161824] border border-[#323954] px-2.5 py-1.5">
                      <div class="min-w-0">
                        <div class="text-[11px] font-bold text-[#F8FAFC]">{row.labelZh}</div>
                        <div class="text-[9px] text-[#9AA5B8] truncate">{row.descZh}</div>
                      </div>
                      <button
                        type="button"
                        data-ui-interactive="true"
                        data-testid={`btn-rebind-${row.action}`}
                        onClick={() => setCapturingAction(isCapturing ? null : row.action)}
                        class={`cursor-pointer shrink-0 px-2.5 py-1 border text-[10px] font-bold min-w-[68px] ${
                          isCapturing
                            ? 'bg-[#0B1F2D] border-[#38BDF8] text-[#38BDF8] animate-pulse'
                            : 'bg-[#0B0C10] hover:border-[#FBBF24] border-[#7A5128] text-[#FBBF24]'
                        }`}
                      >
                        {isCapturing ? '按下按键...' : keyLabel}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'AUDIO' && <SettingsAudioTab audio={audio} />}
        </div>
      </div>
    </div>
  );
}
