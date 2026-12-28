/**
 * 设置面板「游玩舒适度」与「声学设置」分页子组件（src/ui/SettingsSubTabs.tsx，严格 <= 145 行）。
 */

import { EventBus, type AudioTelemetrySnapshot } from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import type { ScreenShakeLevel } from '../data/settings.data';

export function SettingsGameplayTab() {
  const settings = PlayerProfile.settings;
  return (
    <div class="space-y-3">
      <div class="qc-subpanel p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="text-xs font-bold text-[#F8FAFC]">屏幕震动强度</div>
          <div class="text-[10px] text-[#9AA5B8]">调整重击、弹反与首领砸地时的镜头创伤震幅</div>
        </div>
        <div class="flex items-center gap-1.5">
          {(
            [
              { id: 'strong', label: '强' },
              { id: 'medium', label: '中' },
              { id: 'off', label: '关' },
            ] as ReadonlyArray<{ readonly id: ScreenShakeLevel; readonly label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-ui-interactive="true"
              data-testid={`btn-shake-${opt.id}`}
              onClick={() => PlayerProfile.updateSettings({ screenShake: opt.id })}
              class={`cursor-pointer px-3 py-1 border text-[11px] font-bold ${
                settings.screenShake === opt.id
                  ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                  : 'bg-[#0B0C10] border-[#323954] text-[#9AA5B8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div class="qc-subpanel p-3 flex items-center justify-between gap-2">
        <div>
          <div class="text-xs font-bold text-[#F8FAFC]">受击白闪与暴击色差冲击</div>
          <div class="text-[10px] text-[#9AA5B8]">若对高频闪光敏感，可关闭全屏红蓝径向色差脉冲</div>
        </div>
        <button
          type="button"
          data-ui-interactive="true"
          data-testid="btn-toggle-hitflash"
          onClick={() => PlayerProfile.updateSettings({ hitFlash: !settings.hitFlash })}
          class={`cursor-pointer px-3.5 py-1 border text-[11px] font-bold ${
            settings.hitFlash ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]' : 'bg-[#240B12] border-[#E11D48] text-[#FB7185]'
          }`}
        >
          {settings.hitFlash ? '已开启' : '已关闭'}
        </button>
      </div>

      <div class="qc-subpanel p-3 flex items-center justify-between gap-2">
        <div>
          <div class="text-xs font-bold text-[#F8FAFC]">局内情境引导提示</div>
          <div class="text-[10px] text-[#9AA5B8]">在首次遭遇战斗时于底部柔和提示残影与弹反时机</div>
        </div>
        <button
          type="button"
          data-ui-interactive="true"
          data-testid="btn-toggle-hints"
          onClick={() => PlayerProfile.updateSettings({ showOnboardingHints: !settings.showOnboardingHints })}
          class={`cursor-pointer px-3.5 py-1 border text-[11px] font-bold ${
            settings.showOnboardingHints ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]' : 'bg-[#240B12] border-[#E11D48] text-[#FB7185]'
          }`}
        >
          {settings.showOnboardingHints ? '已开启' : '已关闭'}
        </button>
      </div>
    </div>
  );
}

export function SettingsAudioTab({ audio }: { readonly audio: AudioTelemetrySnapshot }) {
  return (
    <div class="space-y-2.5">
      {[
        { id: 'master', label: '主音量', val: audio.settings.masterVolume, color: '#FBBF24', set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { masterVolume: v }) },
        { id: 'bgm', label: '交互音乐（探索 / 战斗双轨）', val: audio.settings.bgmVolume, color: '#38BDF8', set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { bgmVolume: v }) },
        { id: 'sfx', label: '战斗与环境音效', val: audio.settings.sfxVolume, color: '#3CE682', set: (v: number) => EventBus.emit('ui:command:update_audio_settings', { sfxVolume: v }) },
      ].map((s) => (
        <div key={s.id} class="qc-subpanel p-3 flex flex-col gap-1.5">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-[#F8FAFC]">{s.label}</span>
            <span class="font-bold" style={{ color: s.color }}>{Math.round(s.val * 100)}%</span>
          </div>
          <input
            type="range" min={0} max={100} step={1} value={Math.round(s.val * 100)}
            onInput={(ev) => s.set(Number((ev.currentTarget as HTMLInputElement).value) / 100)}
            class="w-full h-1.5 cursor-pointer accent-[#FBBF24] bg-[#0B0C10]"
          />
        </div>
      ))}
      <div class="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          data-ui-interactive="true"
          onClick={() => EventBus.emit('ui:command:update_audio_settings', { muted: !audio.settings.muted })}
          class={`cursor-pointer px-3 py-1.5 border text-xs font-bold ${
            audio.settings.muted ? 'bg-[#3B121E] border-[#E11D48] text-[#FB7185]' : 'bg-[#161824] border-[#414A6B] text-[#E8EFF5]'
          }`}
        >
          {audio.settings.muted ? '🔇 已全局静音（点击恢复）' : '🔊 正常发声（点击静音）'}
        </button>
        <button
          type="button"
          data-ui-interactive="true"
          onClick={() => EventBus.emit('audio:sfx_requested', { sfxId: 'sfx_parry_clang' })}
          class="cursor-pointer px-3 py-1.5 bg-[#1E2233] hover:bg-[#272C42] border border-[#38BDF8] text-xs text-[#38BDF8] font-bold"
        >
          ⚡ 试听黄金弹反音效
        </button>
      </div>
    </div>
  );
}
