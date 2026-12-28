/**
 * 账号绑定（匿名无损转正 Magic Link / GitHub / Google）与双轨云同步遥测抽屉
 * （src/ui/AuthSyncDrawer.tsx）。
 *
 * 100% 挂载于 #ui-root DOM 层，零 Phaser 实例持有、零几何 SVG 占位符。
 */

import { useState } from 'preact/hooks';
import { EventBus, type CloudSyncStatusSnapshot } from '../core/EventBus';
import { UI_SEAL_URL } from './UiAssetUrls';

export interface AuthSyncDrawerProps {
  readonly syncStatus: CloudSyncStatusSnapshot | null;
  readonly compactMobileMode: boolean;
}

export function AuthSyncDrawer({ syncStatus, compactMobileMode }: AuthSyncDrawerProps) {
  const [emailInput, setEmailInput] = useState<string>('');

  if (!syncStatus || !syncStatus.drawerOpen) return null;

  const { metaSummary } = syncStatus;
  const isOnline = syncStatus.isNetworkOnline;

  return (
    <div
      data-testid="auth-sync-drawer"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-40 bg-[#0B0C10]/84 flex items-center justify-end qc-modal-backdrop"
    >
      <div
        class={`qc-panel qc-anim-fade w-full h-full max-h-full overflow-y-auto qc-scroll-region flex flex-col gap-2.5 ${
          compactMobileMode ? 'max-w-md p-2.5' : 'max-w-lg p-4'
        }`}
      >
        <div class="flex items-center justify-between gap-2 border-b border-[#3D2817] pb-2">
          <div class="flex items-center gap-2">
            <img
              src={UI_SEAL_URL}
              alt="炼金云端金库"
              class="w-6 h-6 pixel-crisp border border-[#7A5128] bg-[#161824] p-0.5"
            />
            <div>
              <div class="text-[8px] tracking-[0.2em] text-[#E0AE53] uppercase">
                ATHANOR CLOUD VAULT · 跨端存档中枢
              </div>
              <h2 class="text-xs sm:text-sm font-bold text-[#F8FAFC]">
                炼金契约与云端存档金库
              </h2>
            </div>
          </div>

          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-close-auth-drawer"
            onClick={() => EventBus.emit('ui:command:toggle_auth_drawer', { open: false })}
            class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#CF3650] text-[#FB7185] text-[10px] font-bold"
          >
            关闭 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        {/* 连接态与本地安全校验状态 */}
        <div class="grid grid-cols-2 gap-1.5 text-[9px]">
          <div class="bg-[#161824] border border-[#323954] px-2 py-1.5">
            <div class="text-[#9AA5B8]">同步连接状态</div>
            <div class={`font-bold mt-0.5 ${isOnline ? 'text-[#3CE682]' : 'text-[#FBBF24]'}`}>
              {isOnline ? '● 在线云同步就绪' : '⚡ 离线本地金库模式'}
            </div>
          </div>
          <div class="bg-[#161824] border border-[#323954] px-2 py-1.5">
            <div class="text-[#9AA5B8]">离线缓存状态</div>
            <div class="font-bold text-[#38BDF8] mt-0.5 truncate">
              {syncStatus.pwaSwReady ? '✦ 离线可玩已就绪' : '本地持久化已启用'}
            </div>
          </div>
          <div class="bg-[#161824] border border-[#323954] px-2 py-1.5">
            <div class="text-[#9AA5B8]">存档完整性印记</div>
            <div class="text-[#E8EFF5] mt-0.5">#{syncStatus.metaSha256Short}</div>
          </div>
          <div class="bg-[#161824] border border-[#323954] px-2 py-1.5">
            <div class="text-[#9AA5B8]">损坏自愈守护</div>
            <div class="font-bold text-[#FBBF24] mt-0.5">
              已守护 {syncStatus.tamperInterceptCount} 次异常恢复
            </div>
          </div>
        </div>

        {/* 玩家身份与匿名账号零丢档转正 */}
        <div class="bg-[#161824] border border-[#7A5128] p-2.5 flex flex-col gap-1.5">
          <div class="flex items-center justify-between text-[10px]">
            <span class="font-bold text-[#F8FAFC]">
              {syncStatus.displayMoniker} · <span class="text-[#9AA5B8]">{syncStatus.userId}</span>
            </span>
            <span
              class={`px-1.5 py-0.5 text-[8px] font-bold border ${
                syncStatus.isPromotedAccount
                  ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]'
                  : 'bg-[#291A0E] border-[#E0AE53] text-[#E0AE53]'
              }`}
            >
              {syncStatus.isPromotedAccount ? '已绑定正式账号' : '访客容器档案'}
            </span>
          </div>
          <div class="text-[9px] text-[#9AA5B8]">
            当前设备: {syncStatus.deviceLabel}
            {syncStatus.boundEmail ? ` · 已绑定 ${syncStatus.boundEmail}` : ' · 绑定后全部进度 100% 原位继承'}
          </div>

          <div class="flex items-center gap-1.5 mt-0.5">
            <input
              type="email"
              value={emailInput}
              placeholder="输入邮箱接收免密绑定链接..."
              onInput={(e) => setEmailInput((e.currentTarget as HTMLInputElement).value)}
              class="flex-1 bg-[#0B0C10] border border-[#414A6B] px-2 py-1 text-[10px] text-[#F8FAFC] outline-none focus:border-[#FBBF24]"
            />
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-auth-magic-link"
              onClick={() => EventBus.emit('ui:command:auth_promote', { method: 'magic_link', email: emailInput })}
              class="cursor-pointer px-2 py-1 bg-[#3D2817] hover:bg-[#593A1E] border border-[#FBBF24] text-[#FBBF24] text-[9px] font-bold shrink-0"
            >
              邮箱绑定
            </button>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-auth-github"
              onClick={() => EventBus.emit('ui:command:auth_promote', { method: 'github' })}
              class="flex-1 cursor-pointer py-1 bg-[#1E2233] hover:bg-[#272C42] border border-[#556085] text-[#E8EFF5] text-[9px] font-bold"
            >
              绑定 GitHub 账号
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-auth-google"
              onClick={() => EventBus.emit('ui:command:auth_promote', { method: 'google' })}
              class="flex-1 cursor-pointer py-1 bg-[#1E2233] hover:bg-[#272C42] border border-[#556085] text-[#E8EFF5] text-[9px] font-bold"
            >
              绑定 Google 账号
            </button>
          </div>
        </div>

        {/* 跨轮回永久成长总览 */}
        <div class="bg-[#161824] border border-[#323954] p-2 flex flex-col gap-1 text-[9px]">
          <div class="flex items-center justify-between text-[#E0AE53] font-bold">
            <span>跨端零丢失永久成长</span>
            <span>同步版本 #{metaSummary.crdtRevision}</span>
          </div>
          <div class="grid grid-cols-3 gap-1 text-[#D4DEE8] mt-0.5">
            <span>符文: {metaSummary.unlockedRunesCount}/4</span>
            <span>武器蓝图: {metaSummary.unlockedWeaponsCount}/12</span>
            <span>隐秘星印: {metaSummary.sealCount}/3</span>
            <span>入库灵液: ✦{metaSummary.bankedIchor}</span>
            <span>最高热阶: Heat {metaSummary.maxCrucibleHeat}</span>
            <span>通关/斩敌: {metaSummary.totalRunsCleared}周·{metaSummary.totalBestiaryKills}杀</span>
          </div>
        </div>

        {/* 手动同步、离线演练与双端分叉冲突演练按钮 */}
        <div class="mt-auto flex flex-col gap-1.5 border-t border-[#272C42] pt-2">
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-manual-cloud-sync"
              onClick={() => EventBus.emit('ui:command:trigger_cloud_sync', {})}
              class="flex-1 cursor-pointer py-1.5 bg-[#0B1F1D] hover:bg-[#12332F] border border-[#3CE682] text-[#3CE682] text-[10px] font-bold"
            >
              [✦ 立即同步云端]
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-toggle-offline-sim"
              onClick={() => EventBus.emit('ui:command:toggle_offline_mode', { offline: isOnline })}
              class="flex-1 cursor-pointer py-1.5 bg-[#1E2233] hover:bg-[#272C42] border border-[#38BDF8] text-[#38BDF8] text-[10px] font-bold"
            >
              {isOnline ? '[⚡ 切换离线断网]' : '[● 恢复联网同步]'}
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-simulate-save-conflict"
              onClick={() => EventBus.emit('ui:command:simulate_save_conflict', {})}
              class="flex-1 cursor-pointer py-1.5 bg-[#3D2817] hover:bg-[#593A1E] border border-[#FBBF24] text-[#FBBF24] text-[10px] font-bold"
            >
              [⚡ 模拟分叉冲突]
            </button>
          </div>
          <div data-testid="sync-status-message" class="text-[9px] text-[#9AA5B8] font-mono truncate">
            状态: {syncStatus.statusMessageZh}
          </div>
        </div>
      </div>
    </div>
  );
}
