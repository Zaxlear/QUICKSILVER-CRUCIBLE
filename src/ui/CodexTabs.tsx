/**
 * 炼金秘录（CodexModal）五大标签页内容渲染子组件（src/ui/CodexTabs.tsx，严格 <= 235 行）：
 * 1) 操作与机制（实时显示玩家自定义键帽与水银残影/弹反/橙血/元素联动详解）
 * 2) 兵器与技艺（12 兵器金色显式暴击条件 + 6 主动技能）
 * 3) 群落与设施（四大群落 + 尖塔征兆 + 四大探索符文）
 * 4) 万象图鉴（12 怪 + 2 首领，未击杀者呈 ??? 迷雾）
 * 5) 残页纪事（10 间环境叙事房 + 反剧透真名封印）
 */

import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { ALL_BIOME_IDS, BIOME_CATALOG } from '../data/biomes.data';
import { CRUCIBLE_OMEN_CATALOG, WEAPON_CRIT_RULE_SHORT } from '../data/codex.data';
import { ALL_RUNE_IDS, EXPLORATION_RUNES } from '../data/runes.data';
import { formatKeyCodeLabel, REBINDABLE_ACTION_ROWS } from '../data/settings.data';
import { ALL_SKILL_IDS, SKILL_CATALOG } from '../data/skills.data';
import { ALL_WEAPON_IDS, STAT_COLOR_META, WEAPON_CATALOG } from '../data/weapons.data';
import { WeaponPixelIcon } from './LoadoutSlotCards';

export function CodexControlsTab() {
  const binds = PlayerProfile.settings.keybinds;
  return (
    <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-3">
      <div class="qc-subpanel p-3 space-y-2">
        <div class="text-xs font-bold text-[#FBBF24] border-b border-[#323954] pb-1">核心战斗法则</div>
        <div class="text-[10px] text-[#E8EFF5] leading-relaxed space-y-2">
          <div>
            <span class="text-[#38BDF8] font-bold">✦ 水银残影（精准闪避）：</span>
            在敌人黄/红预警攻势落下的瞬间翻滚穿过，可触发短瞬慢动作，在原地留下青银色诱饵惑乱敌方，并赋予下一次攻击必暴！
          </div>
          <div>
            <span class="text-[#FBBF24] font-bold">✦ 黄金弹反：</span>
            敌人头顶浮现金色 <span class="text-[#FBBF24]">[!]</span> 时举盾格挡，立即震晕敌方、反弹投射物并释放破防冲击波。红色 <span class="text-[#E11D48]">[✚!]</span> 不可格挡，请翻滚或跳跃。
          </div>
          <div>
            <span class="text-[#FF5E2B] font-bold">✦ 橙血反击（Rally）：</span>
            受伤后损失的生命值会短暂转为橙血，迅速反击造成伤害即可按比例吸回生命。
          </div>
          <div>
            <span class="text-[#3CE682] font-bold">✦ 六大元素反应：</span>
            黑油+火焰=【紫火焚烧】、冰冻+重击=【脆化碎冰】、毒酸+火焰=【毒爆】、导电液体+电弧=【电解过载】，善用双槽词条叠加爆发！
          </div>
        </div>
      </div>

      <div class="qc-subpanel p-3">
        <div class="text-xs font-bold text-[#38BDF8] border-b border-[#323954] pb-1 mb-2">当前按键布局（可在设置中自定义）</div>
        <div class="grid grid-cols-1 gap-1.5">
          {REBINDABLE_ACTION_ROWS.map((row) => (
            <div key={row.action} class="flex items-center justify-between gap-2 text-[10px] border-b border-[#272C42]/60 pb-1">
              <div>
                <span class="font-bold text-[#F8FAFC]">{row.labelZh}</span>
                <span class="text-[9px] text-[#9AA5B8] ml-1.5">{row.descZh}</span>
              </div>
              <span class="qc-kbd shrink-0">{formatKeyCodeLabel(binds[row.action]?.[0])}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CodexArsenalTab() {
  const unlockedWpns = new Set(NarrativeStore.unlockedWeapons);
  const unlockedSkls = new Set(NarrativeStore.unlockedSkills);
  return (
    <div class="space-y-3">
      <div class="text-[10px] text-[#FBBF24] font-bold tracking-wider">
        十二件炼金兵器（已解锁 {unlockedWpns.size} / 12）
      </div>
      <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-2">
        {ALL_WEAPON_IDS.map((wid) => {
          const w = WEAPON_CATALOG[wid];
          const unlocked = unlockedWpns.has(wid);
          return (
            <div
              key={wid}
              class={`p-2.5 border flex flex-col gap-1.5 ${
                unlocked ? 'bg-[#161824] border-[#593A1E]' : 'bg-[#0B0C10]/85 border-[#272C42] opacity-70'
              }`}
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <div class="p-1 bg-[#0B0C10] border border-[#323954]">
                    <WeaponPixelIcon iconSlot={w.iconSlot} scale={1} />
                  </div>
                  <div>
                    <div class="text-xs font-bold text-[#F8FAFC]">
                      {w.nameZh}{' '}
                      <span class="text-[9px] font-normal text-[#9AA5B8]">{unlocked ? '' : '[蓝图未解锁]'}</span>
                    </div>
                    <div class="flex items-center gap-1 mt-0.5">
                      {w.colors.map((c) => (
                        <span key={c} class="px-1 text-[8px] border bg-[#0B0C10]" style={{ borderColor: STAT_COLOR_META[c].accentHex, color: STAT_COLOR_META[c].accentHex }}>
                          {STAT_COLOR_META[c].shortZh}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div class="text-[10px] font-bold text-[#FBBF24]">✦ {WEAPON_CRIT_RULE_SHORT[wid]}</div>
              <div class="text-[9px] text-[#B8C4D4]">{w.mechanicSummaryZh}</div>
              <div class="text-[9px] italic text-[#7C8599]">{w.flavorInscriptionZh}</div>
            </div>
          );
        })}
      </div>

      <div class="text-[10px] text-[#A855F7] font-bold tracking-wider pt-2">
        六大主动炼金技艺（已解锁 {unlockedSkls.size} / 6）
      </div>
      <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-2">
        {ALL_SKILL_IDS.map((sid) => {
          const s = SKILL_CATALOG[sid];
          const unlocked = unlockedSkls.has(sid);
          return (
            <div key={sid} class={`p-2 border flex items-start gap-2 ${unlocked ? 'bg-[#161824] border-[#414A6B]' : 'bg-[#0B0C10]/85 border-[#272C42] opacity-65'}`}>
              <WeaponPixelIcon iconSlot={s.iconSlot} scale={1} />
              <div class="min-w-0">
                <div class="text-xs font-bold text-[#F8FAFC]">
                  {s.nameZh} <span class="text-[9px] text-[#38BDF8]">CD {s.baseCooldownSec}s</span>
                </div>
                <div class="text-[9px] text-[#B8C4D4] mt-0.5">{s.mechanicSummaryZh}</div>
                <div class="text-[9px] text-[#3CE682] mt-0.5">联动：{s.synergySummaryZh}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CodexWorldTab() {
  const reached = new Set(PlayerProfile.snapshot.reachedBiomes);
  const unlockedRunes = new Set(NarrativeStore.unlockedRunes);
  return (
    <div class="space-y-3">
      <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-2">
        {ALL_BIOME_IDS.map((bid) => {
          const b = BIOME_CATALOG[bid];
          const visited = reached.has(bid);
          return (
            <div key={bid} class="qc-subpanel p-2.5 border-l-4" style={{ borderLeftColor: b.lorePreview.accentHex }}>
              <div class="flex items-center justify-between">
                <span class="text-xs font-bold text-[#F8FAFC]">{b.romanTier}. {b.nameZh}</span>
                <span class={`text-[9px] px-1.5 border ${visited ? 'border-[#3CE682] text-[#3CE682]' : 'border-[#323954] text-[#7C8599]'}`}>
                  {visited ? '已踏足' : '未抵达'}
                </span>
              </div>
              <div class="text-[10px] text-[#B8C4D4] mt-1">{b.subtitleZh}</div>
            </div>
          );
        })}
      </div>

      <div class="grid grid-cols-1 @[640px]/stage:grid-cols-2 gap-2">
        {Object.values(CRUCIBLE_OMEN_CATALOG).map((omen) => (
          <div key={omen.id} class="bg-[#161824] border border-[#593A1E] p-2.5">
            <div class="text-xs font-bold" style={{ color: omen.accentHex }}>{omen.titleZh}</div>
            <div class="text-[10px] text-[#D4DEE8] mt-1">{omen.tacticsZh}</div>
            <div class="text-[10px] text-[#3CE682] font-bold mt-1">✦ {omen.counterSummaryZh}</div>
          </div>
        ))}
      </div>

      <div class="grid grid-cols-2 @[640px]/stage:grid-cols-4 gap-2">
        {ALL_RUNE_IDS.map((rid) => {
          const r = EXPLORATION_RUNES[rid];
          const has = unlockedRunes.has(rid);
          return (
            <div key={rid} class={`p-2 border ${has ? 'bg-[#161824] border-[#C28B42]' : 'bg-[#0B0C10] border-[#272C42] opacity-65'}`}>
              <div class="text-[11px] font-bold text-[#F8FAFC]">{r.nameZh}</div>
              <div class="text-[9px] text-[#9AA5B8] mt-0.5">{has ? r.mechanicDescZh : '击败守坛精英或首领后永久习得'}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { CodexBestiaryTab, CodexChronicleTab } from './CodexLoreTabs';
