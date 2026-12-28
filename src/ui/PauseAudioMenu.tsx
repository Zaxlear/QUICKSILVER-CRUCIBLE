/**
 * 构筑总览与快捷调校暂停面板（src/ui/PauseAudioMenu.tsx，严格 <= 200 行）。
 */

import { useState } from 'preact/hooks';
import {
  EventBus,
  type AudioTelemetrySnapshot,
  type PauseAudioMenuPayload,
  type PlayerCombatHudSnapshot,
} from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { AudioDiagnosticsCard } from './AudioDiagnosticsCard';
import { PauseBuildSummaryColumn } from './PauseBuildSummary';
import { UI_SEAL_URL } from './UiAssetUrls';

export interface PauseAudioMenuProps {
  readonly pauseMenu: PauseAudioMenuPayload;
  readonly audio: AudioTelemetrySnapshot;
  readonly combat: PlayerCombatHudSnapshot;
  readonly compactMobileMode: boolean;
  readonly profileVersion: number;
}

export function PauseAudioMenu({
  pauseMenu, audio, combat, compactMobileMode, profileVersion: _pv,
}: PauseAudioMenuProps) {
  const [showAcoustics, setShowAcoustics] = useState(false);

  if (!pauseMenu.open) return null;

  const settings = PlayerProfile.settings;
  const closePause = (): void => EventBus.emit('ui:command:toggle_pause_menu', { open: false });

  return (
    <div
      data-testid="pause-audio-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-40 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div
        class={`qc-panel qc-anim-fade w-full overflow-y-auto qc-scroll-region max-h-full flex flex-col gap-3 ${
          compactMobileMode ? 'max-w-xl p-3' : 'max-w-3xl p-4'
        }`}
      >
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] pb-2.5">
          <div class="flex items-center gap-2.5">
            <img
              src={UI_SEAL_URL}
              alt="衔尾蛇星盘"
              class="w-7 h-7 pixel-crisp border border-[#7A5128] bg-[#161824] p-0.5"
            />
            <div>
              <div class="text-[9px] tracking-[0.22em] text-[#E0AE53] uppercase">PAUSED · 轮回暂歇</div>
              <h2 class="text-sm font-bold text-[#F8FAFC]">构筑总览与快捷调校</h2>
            </div>
          </div>

          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-resume-pause"
            onClick={closePause}
            class="cursor-pointer px-4 py-1.5 bg-[#3D2817] hover:bg-[#593A1E] border-2 border-[#FBBF24] text-xs font-bold text-[#FBBF24]"
          >
            继续战斗 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        <div class="grid grid-cols-1 @[640px]/stage:grid-cols-12 gap-3">
          <PauseBuildSummaryColumn combat={combat} />

          <div class="@[640px]/stage:col-span-5 flex flex-col gap-2">
            <div class="qc-subpanel p-2.5 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[10px] font-bold text-[#38BDF8]">声学与体感</span>
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="btn-audio-mute"
                  onClick={() => EventBus.emit('ui:command:update_audio_settings', { muted: !audio.settings.muted })}
                  class={`cursor-pointer px-2 py-0.5 border text-[9px] font-bold ${
                    audio.settings.muted ? 'bg-[#3B121E] border-[#E11D48] text-[#FB7185]' : 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]'
                  }`}
                >
                  {audio.settings.muted ? '🔇 已静音' : '🔊 发声中'}
                </button>
              </div>

              {[
                { id: 'slider-master-vol', label: '主音量', val: audio.settings.masterVolume, set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { masterVolume: v }) },
                { id: 'slider-bgm-vol', label: '交互音乐', val: audio.settings.bgmVolume, set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { bgmVolume: v }) },
                { id: 'slider-sfx-vol', label: '打击音效', val: audio.settings.sfxVolume, set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { sfxVolume: v }) },
              ].map((row) => (
                <div key={row.id} class="flex items-center gap-2 text-[10px]">
                  <span class="w-14 text-[#B8C4D4] shrink-0">{row.label}</span>
                  <input
                    type="range" min={0} max={100} step={1} value={Math.round(row.val * 100)}
                    data-ui-interactive="true" data-testid={row.id}
                    onInput={(ev) => row.set(Number((ev.currentTarget as HTMLInputElement).value) / 100)}
                    class="flex-1 h-1.5 cursor-pointer accent-[#FBBF24] bg-[#0B0C10]"
                  />
                  <span class="w-8 text-right text-[#FBBF24] font-bold">{Math.round(row.val * 100)}%</span>
                </div>
              ))}

              <div class="flex items-center justify-between gap-1.5 pt-1 border-t border-[#272C42] text-[9px]">
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={() => {
                    const next = settings.screenShake === 'strong' ? 'medium' : settings.screenShake === 'medium' ? 'off' : 'strong';
                    PlayerProfile.updateSettings({ screenShake: next });
                  }}
                  class="flex-1 cursor-pointer py-1 bg-[#0B0C10] hover:bg-[#1E2233] border border-[#414A6B] text-[#E8EFF5]"
                >
                  震动：{settings.screenShake === 'strong' ? '强' : settings.screenShake === 'medium' ? '中' : '关'}
                </button>
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={() => PlayerProfile.updateSettings({ hitFlash: !settings.hitFlash })}
                  class="flex-1 cursor-pointer py-1 bg-[#0B0C10] hover:bg-[#1E2233] border border-[#414A6B] text-[#E8EFF5]"
                >
                  白闪：{settings.hitFlash ? '开' : '关'}
                </button>
              </div>
            </div>

            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => setShowAcoustics((v) => !v)}
              class="cursor-pointer py-1 px-2 bg-[#11131C] hover:bg-[#1E2233] border border-[#323954] text-[9px] text-[#9AA5B8] text-left flex justify-between"
            >
              <span>声学混音实时监测</span>
              <span>{showAcoustics ? '收起 ▲' : '展开 ▾'}</span>
            </button>
          </div>
        </div>

        {showAcoustics && <AudioDiagnosticsCard audio={audio} />}

        <div class="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#272C42] pt-2.5 text-[10px]">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button" data-ui-interactive="true" data-testid="btn-pause-codex"
              onClick={() => { closePause(); EventBus.emit('ui:command:open_codex_modal', { open: true, tab: 'ARSENAL' }); }}
              class="cursor-pointer px-2.5 py-1 bg-[#161824] hover:bg-[#1E2233] border border-[#38BDF8] text-[#38BDF8] font-bold"
            >
              炼金秘录
            </button>
            <button
              type="button" data-ui-interactive="true" data-testid="btn-pause-archive"
              onClick={() => { closePause(); EventBus.emit('ui:command:open_archive_modal', { open: true, tab: 'ACHIEVEMENTS' }); }}
              class="cursor-pointer px-2.5 py-1 bg-[#161824] hover:bg-[#1E2233] border border-[#FBBF24] text-[#FBBF24] font-bold"
            >
              熔炉档案
            </button>
            <button
              type="button" data-ui-interactive="true" data-testid="btn-pause-settings"
              onClick={() => { closePause(); EventBus.emit('ui:command:open_settings_modal', { open: true, tab: 'KEYS' }); }}
              class="cursor-pointer px-2.5 py-1 bg-[#161824] hover:bg-[#1E2233] border border-[#E0AE53] text-[#E0AE53] font-bold"
            >
              键位设置
            </button>
            <button
              type="button" data-ui-interactive="true" data-testid="btn-pause-cloud"
              onClick={() => { closePause(); EventBus.emit('ui:command:toggle_auth_drawer', { open: true }); }}
              class="cursor-pointer px-2.5 py-1 bg-[#0B1F1D] hover:bg-[#12332F] border border-[#3CE682] text-[#3CE682] font-bold"
            >
              云端金库
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            {pauseMenu.activeSceneKey !== 'SanctumHubScene' && (
              <>
                <button
                  type="button" data-ui-interactive="true" data-testid="btn-pause-quick-restart"
                  onClick={() => EventBus.emit('ui:command:quick_restart_run', {})}
                  class="cursor-pointer px-2.5 py-1 bg-[#291A0E] hover:bg-[#3D2817] border border-[#FBBF24] text-[#FBBF24] font-bold"
                >
                  ↻ 重开本局
                </button>
                <button
                  type="button" data-ui-interactive="true" data-testid="btn-pause-return-sanctum"
                  onClick={() => { closePause(); EventBus.emit('ui:command:warp_campaign_stage', { target: 'sanctum' }); }}
                  class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#CF3650] text-[#FB7185] font-bold"
                >
                  返回圣所
                </button>
              </>
            )}
            <button
              type="button" data-ui-interactive="true" data-testid="btn-pause-return-title"
              onClick={() => EventBus.emit('ui:command:return_to_title', {})}
              class="cursor-pointer px-2.5 py-1 bg-[#11131C] hover:bg-[#1E2233] border border-[#556085] text-[#B8C4D4]"
            >
              返回标题
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
