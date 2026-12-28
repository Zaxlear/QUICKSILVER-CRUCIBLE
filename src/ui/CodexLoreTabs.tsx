/**
 * 炼金秘录（CodexModal）后两页子组件：万象图鉴（Bestiary）与残页纪事（Chronicle）
 * （src/ui/CodexLoreTabs.tsx，严格 <= 120 行）。
 */

import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { BESTIARY_CATALOG, checkSealDiscoveryVisible } from '../data/codex.data';
import { ALL_TRUE_ENDING_SEALS, LORE_ROOMS_CATALOG, TRUE_ENDING_SEAL_META } from '../data/dialogue.data';

export function CodexBestiaryTab() {
  const snap = PlayerProfile.snapshot;
  return (
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
      {BESTIARY_CATALOG.map((entry) => {
        const kills = entry.isBoss
          ? (snap.bossDefeats[entry.id] ?? (NarrativeStore.hasDefeatedBoss(entry.id as 'boss_01_furnace_warden' | 'boss_02_grand_alchemist') ? 1 : 0))
          : (snap.enemyKills[entry.id] ?? 0);
        const discovered = kills > 0;
        return (
          <div
            key={entry.id}
            class={`p-2.5 border ${discovered ? 'bg-[#161824] border-[#414A6B]' : 'bg-[#0B0C10]/85 border-[#272C42] opacity-75'}`}
          >
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="text-xs font-bold" style={{ color: discovered ? entry.accentHex : '#7C8599' }}>
                  {discovered ? entry.nameZh : '？？？ · 未收录生灵'}
                  {entry.isBoss && <span class="ml-1.5 px-1 bg-[#3D2817] border border-[#FBBF24] text-[8px] text-[#FBBF24]">首领</span>}
                </div>
                <div class="text-[9px] text-[#9AA5B8]">{entry.biomeLabelZh}</div>
              </div>
              <span class="text-[10px] font-bold text-[#D4DEE8]">{discovered ? `已斩 ${kills}` : '未遭遇'}</span>
            </div>
            <div class="text-[10px] text-[#E8EFF5] mt-1.5 leading-snug">
              {discovered ? entry.loreZh : '在对应生态群落中击杀该敌方后解锁完整生态解剖与对策记录。'}
            </div>
            {discovered && (
              <div class="mt-1.5 pt-1 border-t border-[#272C42] text-[9px] flex flex-col gap-0.5">
                <span class="text-[#FBBF24]">对策：{entry.tacticZh}</span>
                <span class="text-[#3CE682]">弱点：{entry.weaknessZh}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function CodexChronicleTab() {
  const discoveredLore = new Set(NarrativeStore.discoveredLoreIds);
  const sealsVisible = checkSealDiscoveryVisible(
    NarrativeStore.collectedSeals, NarrativeStore.normalEndingCleared, NarrativeStore.unlockedRunes
  );
  const collectedSeals = new Set(NarrativeStore.collectedSeals);
  return (
    <div class="space-y-3">
      <div class="qc-subpanel p-2.5">
        <div class="text-xs font-bold text-[#FBBF24] mb-1.5">
          {sealsVisible ? `原初质真名封印（${collectedSeals.size} / 3）` : '隐秘星印（尚待发掘）'}
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {ALL_TRUE_ENDING_SEALS.map((flag) => {
            const lit = collectedSeals.has(flag);
            const meta = TRUE_ENDING_SEAL_META[flag];
            return (
              <div key={flag} class={`p-2 border text-[10px] ${lit ? 'bg-[#1E2233] border-[#FBBF24]' : 'bg-[#0B0C10] border-[#272C42] text-[#7C8599]'}`}>
                <div class="font-bold" style={{ color: lit ? meta.accentHex : '#7C8599' }}>
                  {lit ? `✦ ${meta.shortZh}` : '○ ？？？'}
                </div>
                <div class="text-[9px] mt-0.5">
                  {lit ? meta.nameZh : sealsVisible ? '藏于符文秘道尽头的隐秘叙事房。' : '继续攀登尖塔以揭晓真相。'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
        {Object.values(LORE_ROOMS_CATALOG).map((lore) => {
          const found = discoveredLore.has(lore.id);
          return (
            <div key={lore.id} class={`p-2.5 border ${found ? 'bg-[#161824] border-[#593A1E]' : 'bg-[#0B0C10]/80 border-[#272C42] opacity-65'}`}>
              <div class="text-xs font-bold" style={{ color: found ? lore.accentHex : '#7C8599' }}>
                {found ? lore.titleZh : '【未发掘残页】'}
              </div>
              <div class="text-[9px] text-[#9AA5B8] mt-0.5">
                {found ? lore.decorDescZh : '在尖塔四层中的环境叙事密室调查石碑以收录。'}
              </div>
              {found && <div class="text-[10px] text-[#E8EFF5] mt-1.5 leading-relaxed">{lore.bodyZh}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
