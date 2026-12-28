/**
 * 诗意化轮回结算弹窗（src/ui/RunSettlementModal.tsx，严格 <= 220 行）：
 * 呈现死亡（「炉灰重燃 · 白瓷碎裂」）或胜利（「大煅烧终局」/「以痛觉还魂 · 真结局」）的完整战报：
 * 致死宿敌、灵液结转/遗失、本局统计、构筑徽标、三阶下一步目标及零阻断重开/回圣所入口。
 */

import { useEffect } from 'preact/hooks';
import { EventBus, type RunRecordEntry } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { computeNextGoals } from '../data/codex.data';
import { MUTATION_CATALOG } from '../data/mutations.data';
import { SKILL_CATALOG } from '../data/skills.data';
import { WEAPON_CATALOG } from '../data/weapons.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';

export interface RunSettlementModalProps {
  readonly record: RunRecordEntry | null;
}

function formatDurationClock(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function RunSettlementModal({ record }: RunSettlementModalProps) {
  useEffect(() => {
    if (!record) return;
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.repeat) return;
      if (ev.code === 'KeyR') {
        ev.preventDefault();
        EventBus.emit('ui:command:quick_restart_run', {});
      } else if (ev.code === 'Enter') {
        ev.preventDefault();
        EventBus.emit('ui:settlement_opened', null);
        EventBus.emit('ui:command:warp_campaign_stage', { target: 'sanctum' });
      } else if (ev.code === 'Escape') {
        ev.preventDefault();
        EventBus.emit('ui:command:return_to_title', {});
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record]);

  if (!record) return null;

  const isVictory = record.outcome !== 'FALLEN';
  const isTrueEnd = record.outcome === 'VICTORY_TRUE';
  const accentHex = isTrueEnd ? '#38BDF8' : isVictory ? '#FBBF24' : '#E11D48';
  const titleZh = isTrueEnd
    ? '以痛觉还魂 · 真结局'
    : isVictory
      ? '大煅烧终局 · 登上白金王座'
      : '炉灰重燃 · 白瓷碎裂';
  const epitaphZh = isTrueEnd
    ? '“万能溶剂流过冰冷的太阳，衔尾蛇尖塔第一次听见了凡人的叹息。”'
    : isVictory
      ? '“旧神化作白灰，但炉火尚未熄灭。新的残液仍在管底苏醒。”'
      : '“白瓷碎作满地银珠，但属于你的记忆正沿着回流管流回圣所炉膛。”';

  const snap = PlayerProfile.snapshot;
  const bestiaryCount = Object.keys(snap.enemyKills).length + Object.keys(snap.bossDefeats).filter((k) => !snap.enemyKills[k]).length;
  const goals = computeNextGoals({
    defeatedBoss1: NarrativeStore.hasDefeatedBoss('boss_01_furnace_warden'),
    normalCleared: NarrativeStore.normalEndingCleared,
    trueCleared: NarrativeStore.trueEndingCleared,
    totalEchoes: snap.totalEchoes,
    totalParries: snap.totalParries,
    unlockedWeaponsCount: NarrativeStore.unlockedWeapons.length,
    discoveredLoreCount: NarrativeStore.discoveredLoreIds.length,
    sealsCount: NarrativeStore.collectedSeals.length,
    bestiaryUnlockedCount: bestiaryCount,
  });

  const primSpec = WEAPON_CATALOG[record.primaryWeaponId];
  const secSpec = WEAPON_CATALOG[record.secondaryWeaponId];

  return (
    <div
      data-testid="run-settlement-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-50 bg-[#0B0C10]/92 flex items-center justify-center qc-modal-backdrop"
    >
      <div
        class="qc-panel qc-anim-fade max-w-2xl w-full max-h-[94dvh] overflow-y-auto qc-scroll-region p-2.5 [@media(min-height:540px)]:p-5 flex flex-col gap-1.5 [@media(min-height:540px)]:gap-3.5"
        style={{ borderColor: accentHex }}
      >
        <div class="text-center border-b border-[#323954] pb-1.5 [@media(min-height:540px)]:pb-3">
          <div class="text-[9px] tracking-[0.22em] mb-0.5" style={{ color: accentHex }}>
            {isVictory ? '大作终成 · 黄金纪元' : '白瓷躯壳崩解 · 水银回流圣所'}
          </div>
          <h2 class="text-base [@media(min-height:540px)]:text-2xl font-bold text-[#F8FAFC] qc-title-shadow">{titleZh}</h2>
          <p class="hidden [@media(min-height:540px)]:block text-[11px] text-[#B8C4D4] mt-1.5 italic">{epitaphZh}</p>
          <div class="mt-0.5 [@media(min-height:540px)]:mt-2 flex items-center justify-center gap-2 text-[10px] text-[#9AA5B8] flex-wrap">
            <span>抵达：{record.biomeNameZh}</span>
            <span>·</span>
            <span>坩埚热阶 {record.crucibleHeat}</span>
            {!isVictory && (
              <>
                <span>·</span>
                <span class="text-[#FB7185] font-bold">倒于：{record.killedByLabelZh}</span>
              </>
            )}
          </div>
        </div>

        {/* 6 项核心战绩 */}
        <div class="grid grid-cols-6 gap-1 [@media(min-height:540px)]:gap-1.5 text-center">
          {[
            { k: '历时', v: formatDurationClock(record.durationMs), c: '#F8FAFC' },
            { k: '斩敌', v: String(record.kills), c: '#FB7185' },
            { k: '暴击', v: String(record.crits), c: '#FBBF24' },
            { k: '弹反', v: String(record.parries), c: '#E0AE53' },
            { k: '残影', v: String(record.echoes), c: '#38BDF8' },
            { k: '连击', v: `${record.maxCombo}连`, c: '#3CE682' },
          ].map((item) => (
            <div key={item.k} class="bg-[#0B0C10] border border-[#272C42] py-1 [@media(min-height:540px)]:py-1.5 px-1">
              <div class="text-[8px] [@media(min-height:540px)]:text-[9px] text-[#9AA5B8]">{item.k}</div>
              <div class="text-xs [@media(min-height:540px)]:text-sm font-bold mt-0.5" style={{ color: item.c }}>{item.v}</div>
            </div>
          ))}
        </div>

        {/* 灵液与遗产继承 */}
        <div class="grid grid-cols-3 gap-1.5 [@media(min-height:540px)]:gap-2 bg-[#161824] border border-[#3D2817] p-1.5 [@media(min-height:540px)]:p-2.5 text-center text-[10px]">
          <div>
            <div class="text-[#9AA5B8]">安全入库灵液</div>
            <div class="text-xs font-bold text-[#38BDF8] mt-0.5">✦ {record.bankedIchor}</div>
          </div>
          <div>
            <div class="text-[#9AA5B8]">遗失随身灵液</div>
            <div class="text-xs font-bold text-[#FB7185] mt-0.5">
              {record.lostIchor > 0 ? `-✦ ${record.lostIchor}` : '无损'}
            </div>
          </div>
          <div>
            <div class="text-[#9AA5B8]">下局继承遗产</div>
            <div class="text-xs font-bold text-[#FBBF24] mt-0.5">+{record.inheritedGold} 金</div>
          </div>
        </div>

        {/* 本局构筑总览 */}
        <div class="bg-[#11131C] border border-[#323954] p-1.5 [@media(min-height:540px)]:p-2.5 flex flex-wrap items-center gap-1 [@media(min-height:540px)]:gap-2">
          <span class="text-[9px] text-[#9AA5B8]">本局构筑：</span>
          {[primSpec, secSpec].map((w) => (
            <span key={w.id} class="inline-flex items-center gap-1 bg-[#161824] border border-[#7A5128] px-1.5 py-0.5 text-[10px] text-[#F8FAFC]">
              <WeaponPixelIcon iconSlot={w.iconSlot} scale={0.75} />
              {w.nameZh}
            </span>
          ))}
          {record.skillIds.map((sid) => {
            const s = SKILL_CATALOG[sid];
            return (
              <span key={sid} class="inline-flex items-center gap-1 bg-[#161824] border border-[#A855F7] px-1.5 py-0.5 text-[10px] text-[#E8EFF5]">
                <WeaponPixelIcon iconSlot={s.iconSlot} scale={0.75} />
                {s.nameZh}
              </span>
            );
          })}
          {record.mutationIds.map((mid) => (
            <span key={mid} class="px-1.5 py-0.5 bg-[#0B1F1D] border border-[#3CE682] text-[10px] text-[#3CE682]">
              {MUTATION_CATALOG[mid].nameZh}
            </span>
          ))}
        </div>

        {/* 下一步三阶指南针（矮屏移动端折叠节省高度，确保操作按钮完整可见） */}
        <div class="hidden [@media(min-height:540px)]:block bg-[#0B0C10] border border-[#272C42] p-2.5 space-y-1">
          <div class="text-[9px] text-[#E0AE53] tracking-wider font-bold">下一炉的指引</div>
          {goals.map((g) => (
            <div key={g.tier} class="flex items-center gap-2 text-[10px]">
              <span class="px-1 border border-[#414A6B] text-[9px] text-[#FBBF24]">{g.tier}</span>
              <span class="text-[#E8EFF5] font-bold">{g.titleZh}</span>
            </div>
          ))}
        </div>

        {/* 操作按钮 */}
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-settlement-title"
            onClick={() => EventBus.emit('ui:command:return_to_title', {})}
            class="cursor-pointer px-3 py-2 bg-[#161824] hover:bg-[#1E2233] border border-[#414A6B] text-xs text-[#B8C4D4]"
          >
            返回标题 <span class="qc-kbd ml-1">ESC</span>
          </button>

          <div class="flex items-center gap-2">
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-settlement-sanctum"
              onClick={() => {
                EventBus.emit('ui:settlement_opened', null);
                EventBus.emit('ui:command:warp_campaign_stage', { target: 'sanctum' });
              }}
              class="cursor-pointer px-4 py-2 bg-[#1E2233] hover:bg-[#272C42] border border-[#38BDF8] text-xs font-bold text-[#38BDF8]"
            >
              回到永恒圣所 <span class="qc-kbd ml-1">ENTER</span>
            </button>
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="btn-settlement-restart"
              onClick={() => EventBus.emit('ui:command:quick_restart_run', {})}
              class="cursor-pointer px-4 py-2 bg-[#3D2817] hover:bg-[#593A1E] border-2 border-[#FBBF24] text-xs font-bold text-[#FBBF24]"
            >
              ↻ 再入熔炉 <span class="qc-kbd ml-1">R</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
