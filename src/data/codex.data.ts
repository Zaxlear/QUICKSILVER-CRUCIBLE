/**
 * 《水银坩埚（QUICKSILVER CRUCIBLE）》炼金秘录、36 项熔炉成就、6 款九号躯壳涂装、
 * 14 种万象图鉴、群落章节铭文、Boss 戏剧台词、征兆对症体系与三阶目标指南针（src/data/codex.data.ts）。
 * 严格零运行时依赖。
 */

import type { EnemyId } from './biomes.data';
import type { BossId, TrueEndingSealFlag } from './dialogue.data';
import type { MutationId } from './mutations.data';
import type { BiomeId, RuneId } from './runes.data';
import type { SkillId } from './skills.data';
import type { WeaponId } from './weapons.data';

export type AchievementCategory = 'JOURNEY' | 'COMBAT' | 'ALCHEMY' | 'LORE';

export interface AchievementSpec {
  readonly id: string;
  readonly category: AchievementCategory;
  readonly titleZh: string;
  readonly descZh: string;
  readonly rewardMarks: number;
  readonly target: number;
  readonly rewardTitleZh?: string;
}

export interface CloakPaletteSpec {
  readonly id: string;
  readonly nameZh: string;
  readonly subtitleEn: string;
  readonly loreZh: string;
  readonly costMarks: number;
  readonly requireTrueEnding?: boolean;
  readonly tintHexNum: number;
  readonly previewSwatchHex: string;
  readonly accentHex: string;
}

export interface BestiaryEntrySpec {
  readonly id: EnemyId | BossId;
  readonly isBoss: boolean;
  readonly nameZh: string;
  readonly nameEn: string;
  readonly biomeLabelZh: string;
  readonly loreZh: string;
  readonly tacticZh: string;
  readonly weaknessZh: string;
  readonly accentHex: string;
}

export interface CrucibleOmenSpec {
  readonly id: 'omen_furnace_roar' | 'omen_astral_eclipse';
  readonly bossId: BossId;
  readonly titleZh: string;
  readonly sigilZh: string;
  readonly verseZh: string;
  readonly tacticsZh: string;
  readonly counterSummaryZh: string;
  readonly counterWeaponIds: readonly WeaponId[];
  readonly counterSkillIds: readonly SkillId[];
  readonly counterMutationIds: readonly MutationId[];
  readonly accentHex: string;
}

export interface BiomeChapterCardSpec {
  readonly biomeId: BiomeId | BossId;
  readonly chapterNumZh: string;
  readonly titleZh: string;
  readonly subtitleEn: string;
  readonly epigraphZh: string;
  readonly accentHex: string;
}

export interface NextGoalItem {
  readonly tier: '近' | '中' | '远';
  readonly titleZh: string;
  readonly detailZh: string;
  readonly completed: boolean;
}

export interface RunRecordEntry {
  readonly id: string;
  readonly timestampIso: string;
  readonly outcome: 'VICTORY_FALSE' | 'VICTORY_TRUE' | 'FALLEN';
  readonly biomeId: BiomeId;
  readonly biomeNameZh: string;
  readonly crucibleHeat: number;
  readonly durationMs: number;
  readonly kills: number;
  readonly crits: number;
  readonly parries: number;
  readonly echoes: number;
  readonly maxCombo: number;
  readonly bankedIchor: number;
  readonly lostIchor: number;
  readonly inheritedGold: number;
  readonly killedById: string;
  readonly killedByLabelZh: string;
  readonly primaryWeaponId: WeaponId;
  readonly secondaryWeaponId: WeaponId;
  readonly skillIds: readonly SkillId[];
  readonly mutationIds: readonly MutationId[];
}

export const WEAPON_CRIT_RULE_SHORT: Readonly<Record<WeaponId, string>> = {
  wpn_rust_scalpel: '暴击：绕至敌人背后 180° 刺击（背刺必暴）',
  wpn_quicksilver_rapier: '暴击：水银翻滚或盾反后 1.8s 内突刺',
  wpn_cinnabar_twinblades: '暴击：五段连击的第 3 击与第 5 击双刃绝斩',
  wpn_athanor_cleaver: '暴击：一击后踩中 220~380ms 节拍金光挥出二段',
  wpn_crucible_maul: '暴击：砸击处于冻结、定身或破防眩晕的敌人',
  wpn_pendulum_halberd: '暴击：以 64~112px 戟尖中距甜区精准横扫',
  wpn_alembic_bow: '暴击：≥160px 远距狙射或目标已插 ≥3 支箭',
  wpn_clockwork_repeater: '暴击：射击处于感电或被捕兽夹定身的目标',
  wpn_vitriol_thrower: '暴击：投掷命中沾染黑油或燃烧状态的敌人',
  wpn_voltaic_arc_staff: '暴击：敌人身处导电液体或电弧二段弹射命中',
  wpn_slag_buckler: '暴击：见 [!] 瞬间完美盾反触发破防震波',
  wpn_mirror_aegis: '暴击：镜面弹反触发三束星界棱镜穿透射线',
};

export const CRUCIBLE_OMEN_CATALOG: Readonly<Record<'omen_furnace_roar' | 'omen_astral_eclipse', CrucibleOmenSpec>> = {
  omen_furnace_roar: {
    id: 'omen_furnace_roar',
    bossId: 'boss_01_furnace_warden',
    titleZh: '黄铜香炉典狱长 · 征兆「炉鸣」',
    sigilZh: '炉鸣',
    verseZh: '“三号刑炉的铁门正在发烫。萨尔弗听见了回流管的脚步声。”',
    tacticsZh: '一阶挥舞铁链重击（见 [!] 可盾反或翻滚留残影），55% 血撕开胸膛引发地栅喷火与双链旋风。',
    counterSummaryZh: '对症：盾反破旋风 · 冰霜/水银残影打断节奏',
    counterWeaponIds: ['wpn_slag_buckler', 'wpn_quicksilver_rapier', 'wpn_crucible_maul'],
    counterSkillIds: ['skl_cryo_mercury_nova', 'skl_aegis_tonics'],
    counterMutationIds: ['mut_mercury_ward', 'mut_frostbite_shatter'],
    accentHex: '#FF5E2B',
  },
  omen_astral_eclipse: {
    id: 'omen_astral_eclipse',
    bossId: 'boss_02_grand_alchemist',
    titleZh: '至高炼金师 · 征兆「星蚀」',
    sigilZh: '星蚀',
    verseZh: '“王座上的原初质太阳开始逆转。他正在等待自己被剜下的那半灵魂。”',
    tacticsZh: '一阶拥有棱镜护盾与元素连射；二阶化作六翼发条炽天使施放星盘扫射；集齐三真名封印解锁终极三阶。',
    counterSummaryZh: '对症：高频破盾 · 电弧/镜盾反制激光与星阵',
    counterWeaponIds: ['wpn_mirror_aegis', 'wpn_voltaic_arc_staff', 'wpn_clockwork_repeater'],
    counterSkillIds: ['skl_tesla_coil_turret', 'skl_crimson_transfusion'],
    counterMutationIds: ['mut_tactical_reload', 'mut_emergency_carapace'],
    accentHex: '#FBBF24',
  },
};

export const BIOME_CHAPTER_CARDS: Readonly<Record<BiomeId | BossId, BiomeChapterCardSpec>> = {
  biome_01_slag_retort: {
    biomeId: 'biome_01_slag_retort',
    chapterNumZh: '第一层 · CHAPTER I',
    titleZh: '矿渣蒸馏厂',
    subtitleEn: 'THE SLAG RETORTS',
    epigraphZh: '“灰烬归于炉底，蒸汽归于苍穹，唯独不纯的记忆顺着铅管流回了沟渠。”',
    accentHex: '#FF5E2B',
  },
  biome_02_vitriol_sewers: {
    biomeId: 'biome_02_vitriol_sewers',
    chapterNumZh: '第二层 · CHAPTER II',
    titleZh: '矾酸暗渠',
    subtitleEn: 'THE VITRIOL SEWERS',
    epigraphZh: '“上城区饮下长生药液，把百年腐烂的罪孽全排进了这条绿矾暗河。”',
    accentHex: '#3CE682',
  },
  biome_03_clockwork_ossuary: {
    biomeId: 'biome_03_clockwork_ossuary',
    chapterNumZh: '第三层 · CHAPTER III',
    titleZh: '发条骸骨堂',
    subtitleEn: 'THE CLOCKWORK OSSUARY',
    epigraphZh: '“血肉腐败，唯齿轮永恒；心跳无序，唯擒纵精准。”',
    accentHex: '#E0AE53',
  },
  biome_04_crucible_apex: {
    biomeId: 'biome_04_crucible_apex',
    chapterNumZh: '第四层 · CHAPTER IV',
    titleZh: '星界熔炉之巅',
    subtitleEn: 'THE CRUCIBLE APEX',
    epigraphZh: '“再往上一步，连重力都会向那颗人造白金太阳低头。”',
    accentHex: '#FBBF24',
  },
  boss_01_furnace_warden: {
    biomeId: 'boss_01_furnace_warden',
    chapterNumZh: '守门首领 · ARCH-WARDEN',
    titleZh: '黄铜香炉典狱长·萨尔弗',
    subtitleEn: 'SULFUR, KEEPER OF HEARTH III',
    epigraphZh: '“迷迭香已经烧完了……进来吧，让我替你烤干那身冰冷的水银。”',
    accentHex: '#FF5E2B',
  },
  boss_02_grand_alchemist: {
    biomeId: 'boss_02_grand_alchemist',
    chapterNumZh: '终末首领 · THE SOVEREIGN',
    titleZh: '钙化至高炼金师·帕拉塞尔苏斯',
    subtitleEn: 'PARACELSUS PRIME · THE GREAT WORK',
    epigraphZh: '“九号残液，你本该在废液池里蒸发干净——为何带着凡人的痛觉爬上神座？”',
    accentHex: '#FBBF24',
  },
};

export const BOSS_DRAMATIC_QUOTES: Readonly<
  Record<BossId, { readonly introZh: string; readonly phase2Zh: string; readonly phase3Zh?: string; readonly defeatZh: string }>
> = {
  boss_01_furnace_warden: {
    introZh: '“排污管里又爬出了发抖的孩子……别怕，三号香炉一直为你们留着余温。”',
    phase2Zh: '“炉温降了！肋骨锁链——全给我扯开！把这整间刑室烧成迷迭香的灰！”',
    defeatZh: '“……终于……不冷了……小玛尔塔，你的咳嗽……好些了吗……”',
  },
  boss_02_grand_alchemist: {
    introZh: '“多么讽刺的器皿。我切去悲悯与痛觉才铸成永恒，而你竟用那些残渣握起了刀。”',
    phase2Zh: '“既如此，便以万千发条圣翼为证——原初质天球，降下大煅烧之光！”',
    phase3Zh: '“阿尔卡赫斯特……你竟敢把痛觉灌回我的心脏？！好——那便以凡躯剑锋决生死！”',
    defeatZh: '“原来……流血是滚烫的……阿兰比克……谢谢你，替我留住了哭泣的权利……”',
  },
};

export const CLOAK_CATALOG: readonly CloakPaletteSpec[] = [
  {
    id: 'cloak_porcelain',
    nameZh: '原初白瓷·九号',
    subtitleEn: 'VESSEL-09 PORCELAIN',
    loreZh: '自圣所排污银管苏醒时的原始白瓷甲与朱红围巾。',
    costMarks: 0,
    tintHexNum: 0xffffff,
    previewSwatchHex: '#E8EFF5',
    accentHex: '#38BDF8',
  },
  {
    id: 'cloak_cinnabar',
    nameZh: '赤化辰砂袍',
    subtitleEn: 'RUBEDO CINNABAR',
    loreZh: '浸透矿渣炉血与朱砂微粒的炼金战衣，刀锋所过皆留余烬。',
    costMarks: 30,
    tintHexNum: 0xffb4c2,
    previewSwatchHex: '#E11D48',
    accentHex: '#FB7185',
  },
  {
    id: 'cloak_verdigris',
    nameZh: '绿矾暗渠壳',
    subtitleEn: 'VITRIOL VERDIGRIS',
    loreZh: '经暗渠绿矾酸雾淬洗百次的防蚀铜绿甲壳。',
    costMarks: 50,
    tintHexNum: 0x9ef7c8,
    previewSwatchHex: '#3CE682',
    accentHex: '#A3E635',
  },
  {
    id: 'cloak_astral_gold',
    nameZh: '黄化星盘镀金',
    subtitleEn: 'CITRINITAS GILDED',
    loreZh: '仿造发条骸骨堂大圣钟摆锤镀层的圣金仪式甲。',
    costMarks: 80,
    tintHexNum: 0xffe29a,
    previewSwatchHex: '#FBBF24',
    accentHex: '#E0AE53',
  },
  {
    id: 'cloak_obsidian',
    nameZh: '虚空黑曜残影',
    subtitleEn: 'NIGREDO OBSIDIAN',
    loreZh: '炼金术第一阶段“黑化”的纯粹灰烬色，仅余银核微光。',
    costMarks: 120,
    tintHexNum: 0x9cb3d9,
    previewSwatchHex: '#556085',
    accentHex: '#A855F7',
  },
  {
    id: 'cloak_pure_prima',
    nameZh: '贤者原初质',
    subtitleEn: 'PURE PRIMA MATERIA',
    loreZh: '逆转大煅烧、完成真结局后赐予容器的星界辉光躯壳。',
    costMarks: 0,
    requireTrueEnding: true,
    tintHexNum: 0xd6f3ff,
    previewSwatchHex: '#F8FAFC',
    accentHex: '#38BDF8',
  },
] as const;

export const BESTIARY_CATALOG: readonly BestiaryEntrySpec[] = [
  {
    id: 'mob_01_slag_husk', isBoss: false, nameZh: '炉渣焦尸', nameEn: 'SLAG HUSK', biomeLabelZh: 'I. 矿渣蒸馏厂',
    loreZh: '高温车间里烧空了肺叶的司炉工。早已忘记名字，只记得挥起烧红的火钳。',
    tacticZh: '前摇较长，见黄光 [!] 盾反或翻滚绕背即可一击带走。', weaknessZh: '背刺 / 盾反', accentHex: '#FF5E2B',
  },
  {
    id: 'mob_02_frenzied_miner', isBoss: false, nameZh: '狂热清渣矿工', nameEn: 'FRENZIED MINER', biomeLabelZh: 'I. 矿渣蒸馏厂',
    loreZh: '吸入过量水银蒸汽后疯狂掘壁的矿奴，见到亮光便举镐猛扑。',
    tacticZh: '突进速度快，迎面翻滚触发「水银残影」可令其扑空暴露破绽。', weaknessZh: '水银残影 / 冰霜', accentHex: '#FBBF24',
  },
  {
    id: 'mob_03_alembic_thrower', isBoss: false, nameZh: '曲颈瓶投毒者', nameEn: 'ALEMBIC THROWER', biomeLabelZh: 'I–II. 蒸馏厂 / 暗渠',
    loreZh: '背着沸腾绿矾玻璃罐的废液工，把剧毒药渣当作退敌的礼花。',
    tacticZh: '保持中距抛投酸瓶；用镜盾或圆盾弹反药瓶可反炸其本体。', weaknessZh: '弹反折射 / 贴脸突刺', accentHex: '#3CE682',
  },
  {
    id: 'mob_04_acid_spitter', isBoss: false, nameZh: '鼓胀绿囊虫', nameEn: 'ACID SPITTER', biomeLabelZh: 'II. 矾酸暗渠',
    loreZh: '喝饱上层贵族长生药渣而畸变的下水道甲虫，临死会炸开一滩绿酸。',
    tacticZh: '击杀瞬间立刻翻滚远离其自爆酸雾，或用远程弓弩提前点杀。', weaknessZh: '远程 / 紫火反应', accentHex: '#A3E635',
  },
  {
    id: 'mob_05_brass_sentinel', isBoss: false, nameZh: '黄铜举盾卫兵', nameEn: 'BRASS SENTINEL', biomeLabelZh: 'I–III. 尖塔各层',
    loreZh: '铆死在厚重塔盾后的发条执法官。正面斩击只会溅起冷笑般的火花。',
    tacticZh: '正面免疫轻击；必须翻滚绕背、用重锤破防，或触发完美盾反震开塔盾。', weaknessZh: '绕背 / 重刃破防', accentHex: '#E0AE53',
  },
  {
    id: 'mob_06_flail_executor', isBoss: false, nameZh: '炽链行刑者', nameEn: 'FLAIL EXECUTOR', biomeLabelZh: 'II–III. 暗渠 / 骸骨堂',
    loreZh: '披着暗红头罩的熔炉处刑官，铁链每一次呼啸都在清点欠缴的工时。',
    tacticZh: '链锤横扫附带震地火浪，红光 [✚!] 需跳跃或穿身翻滚躲避。', weaknessZh: '二段跳滞空 / 冰冻', accentHex: '#E11D48',
  },
  {
    id: 'mob_07_voltaic_weaver', isBoss: false, nameZh: '以太电弧织网者', nameEn: 'VOLTAIC WEAVER', biomeLabelZh: 'II–IV. 高空通道',
    loreZh: '悬浮于穹顶的黄铜特斯拉无人机，会用赤红激光锁定任何未经注册的水银体。',
    tacticZh: '红线瞄准锁定后瞬间放电；激光变亮瞬间翻滚或跃起贴身拆毁。', weaknessZh: '空中连斩 / 弓箭', accentHex: '#38BDF8',
  },
  {
    id: 'mob_08_clockwork_tick', isBoss: false, nameZh: '发条自爆蜱', nameEn: 'CLOCKWORK TICK', biomeLabelZh: 'III. 发条骸骨堂',
    loreZh: '教堂齿轮缝隙里滋生的机械跳蚤，卷曲成球滚向异端并引爆主发条。',
    tacticZh: '体小高速，成群出现时利用范围技（霜环/锯刃夹）一键清场。', weaknessZh: '范围技能 / 电弧连锁', accentHex: '#FB7185',
  },
  {
    id: 'mob_09_ossuary_prelate', isBoss: false, nameZh: '骸骨护盾司铎', nameEn: 'OSSUARY PRELATE', biomeLabelZh: 'III. 发条骸骨堂',
    loreZh: '诵念一万两千转发条祷词的骷髅主教，以黄金星杖为同伴套上无敌水银环。',
    tacticZh: '绝对优先击杀！不除掉司铎，被其金线庇护的敌人将免疫一切伤害。', weaknessZh: '优先斩首 / 高机动', accentHex: '#FBBF24',
  },
  {
    id: 'mob_10_pendulum_assassin', isBoss: false, nameZh: '钟摆影刃刺客', nameEn: 'PENDULUM ASSASSIN', biomeLabelZh: 'III–IV. 骸骨堂 / 熔炉之巅',
    loreZh: '藏身黑烟中的尖塔影卫，双弯刃永远瞄准你落地后停顿的那半拍。',
    tacticZh: '化烟瞬移至你身后！见紫烟散开瞬间转身按盾反或向前翻滚。', weaknessZh: '瞬间盾反 / 水银残影', accentHex: '#A855F7',
  },
  {
    id: 'mob_11_mercury_stalker', isBoss: false, nameZh: '液汞瓷脊猎犬', nameEn: 'MERCURY STALKER', biomeLabelZh: 'IV. 星界熔炉之巅',
    loreZh: '以失败实验体的白瓷骨片拼合而成的猎犬，能化作银泊在地面潜行。',
    tacticZh: '潜入银泊时免疫远程；待其破地突刺前兆现身，一击破冰或重锤砸碎。', weaknessZh: '近战反制 / 破冰', accentHex: '#38BDF8',
  },
  {
    id: 'mob_12_astral_inquisitor', isBoss: false, nameZh: '星界律法审讯官', nameEn: 'ASTRAL INQUISITOR', biomeLabelZh: 'IV. 星界熔炉之巅',
    loreZh: '高悬于白金长廊的机械天使卫，手中长枪替造物主宣判凡胎的死刑。',
    tacticZh: '擅长高空俯冲与重力法阵；避开地面紫阵后借二段跳追击弱点。', weaknessZh: '电弧连锁 / 远程压制', accentHex: '#FBBF24',
  },
  {
    id: 'boss_01_furnace_warden', isBoss: true, nameZh: '黄铜香炉典狱长·萨尔弗', nameEn: 'ARCH-WARDEN SULFUR', biomeLabelZh: '首领 · 大煅烧三号刑炉室',
    loreZh: '昔日为矿工调配迷迭香治矽肺的慈悲司炉长。大煅烧后，他掰开胸膛，将活人当柴维持恒温。',
    tacticZh: '一阶把握铁链两连劈盾反时机；二阶地栅喷火时紧盯安全格，旋风斩可被完美盾反打断 2.2 秒。',
    weaknessZh: '盾反打断 / 冰霜破防', accentHex: '#FF5E2B',
  },
  {
    id: 'boss_02_grand_alchemist', isBoss: true, nameZh: '钙化至高炼金师·帕拉塞尔苏斯', nameEn: 'PARACELSUS PRIME', biomeLabelZh: '终局首领 · 星界坩埚王座',
    loreZh: '为启动大煅烧而亲手剜下“悲悯”与“痛觉”的造物主——而九号容器，正是他遗弃的人性本身。',
    tacticZh: '一阶快攻破棱镜盾；二阶贴地翻滚躲星盘扫射与黑洞牵引；集齐三枚真名封印解锁终极剑斗三阶！',
    weaknessZh: '高频破盾 / 阿尔卡赫斯特', accentHex: '#FBBF24',
  },
] as const;

export const ACHIEVEMENT_CATALOG: readonly AchievementSpec[] = [
  // JOURNEY (轮回历程)
  { id: 'ach_first_step', category: 'JOURNEY', titleZh: '初入坩埚', descZh: '首次踏出圣所，进入矿渣蒸馏厂。', rewardMarks: 10, target: 1, rewardTitleZh: '九号残液' },
  { id: 'ach_first_blood', category: 'JOURNEY', titleZh: '炉灰初燃', descZh: '在单局轮回中击杀 10 名尖塔守卫。', rewardMarks: 10, target: 10 },
  { id: 'ach_reach_b2', category: 'JOURNEY', titleZh: '潜入绿矾暗河', descZh: '活过矿渣蒸馏厂，踏入第二层矾酸暗渠。', rewardMarks: 15, target: 1 },
  { id: 'ach_slay_sulfur', category: 'JOURNEY', titleZh: '熄灭三号刑炉', descZh: '击败黄铜香炉典狱长·萨尔弗。', rewardMarks: 25, target: 1, rewardTitleZh: '熄炉行者' },
  { id: 'ach_reach_b3', category: 'JOURNEY', titleZh: '钟声与白骨', descZh: '踏入第三层发条骸骨堂。', rewardMarks: 20, target: 1 },
  { id: 'ach_reach_b4', category: 'JOURNEY', titleZh: '直视人造太阳', descZh: '抵达第四层星界熔炉之巅。', rewardMarks: 25, target: 1 },
  { id: 'ach_normal_clear', category: 'JOURNEY', titleZh: '白金王座的囚徒', descZh: '首次击败帕拉塞尔苏斯，完成常规结局。', rewardMarks: 40, target: 1, rewardTitleZh: '弑神容器' },
  { id: 'ach_true_ending', category: 'JOURNEY', titleZh: '以痛觉还魂', descZh: '集齐三枚真名封印并击败三阶剥离之主，达成真结局。', rewardMarks: 80, target: 1, rewardTitleZh: '阿兰比克·归痛者' },
  { id: 'ach_heat_2', category: 'JOURNEY', titleZh: '沸腾坩埚', descZh: '开启至少 2 阶坩埚热阶完成一次轮回。', rewardMarks: 45, target: 1, rewardTitleZh: '高热锻刃' },
  { id: 'ach_veteran_50', category: 'JOURNEY', titleZh: '百战瓷躯', descZh: '累计击杀 50 名尖塔敌人。', rewardMarks: 15, target: 50 },
  { id: 'ach_slayer_250', category: 'JOURNEY', titleZh: '清扫尖塔', descZh: '累计击杀 250 名尖塔敌人。', rewardMarks: 30, target: 250, rewardTitleZh: '水银清道夫' },
  { id: 'ach_forge_patron', category: 'JOURNEY', titleZh: '大熔炉淬火', descZh: '向大熔炉或蓝图圣柜累计注入灵液完成升级。', rewardMarks: 15, target: 1 },

  // COMBAT (武艺极境)
  { id: 'ach_first_echo', category: 'COMBAT', titleZh: '水银残影', descZh: '在敌人攻击落下的瞬间翻滚穿过，首次触发「水银残影」。', rewardMarks: 15, target: 1, rewardTitleZh: '银影游侠' },
  { id: 'ach_echo_master', category: 'COMBAT', titleZh: '捉影捕风', descZh: '累计触发 15 次「水银残影」。', rewardMarks: 25, target: 15 },
  { id: 'ach_first_parry', category: 'COMBAT', titleZh: '黄金瞬反', descZh: '见 [!] 瞬间使用盾牌完成一次完美弹反。', rewardMarks: 15, target: 1 },
  { id: 'ach_parry_20', category: 'COMBAT', titleZh: '钢铁叹息', descZh: '累计完成 20 次完美弹反。', rewardMarks: 30, target: 20, rewardTitleZh: '不动铁壁' },
  { id: 'ach_crit_50', category: 'COMBAT', titleZh: '精准解剖', descZh: '按兵器规则累计触发 50 次暴击。', rewardMarks: 20, target: 50 },
  { id: 'ach_combo_10', category: 'COMBAT', titleZh: '行云流水', descZh: '单次战斗连击达到 10 连击。', rewardMarks: 15, target: 10 },
  { id: 'ach_combo_25', category: 'COMBAT', titleZh: '无尽银潮', descZh: '单次战斗连击达到 25 连击。', rewardMarks: 35, target: 25, rewardTitleZh: '连斩大师' },
  { id: 'ach_double_kill', category: 'COMBAT', titleZh: '一刃双落', descZh: '在短时间内连续斩杀两名敌人触发「双杀」。', rewardMarks: 15, target: 1 },
  { id: 'ach_triple_kill', category: 'COMBAT', titleZh: '三连清场', descZh: '短时间内连续斩杀三名敌人触发「三杀」。', rewardMarks: 25, target: 1 },
  { id: 'ach_curse_breaker', category: 'COMBAT', titleZh: '刀尖赌徒', descZh: '开启受诅咒秘匣并毫发无伤地完成 10 杀解咒。', rewardMarks: 35, target: 1, rewardTitleZh: '破咒赌徒' },

  // ALCHEMY (炼金共鸣)
  { id: 'ach_first_reaction', category: 'ALCHEMY', titleZh: '初识化学反应', descZh: '首次在敌人身上触发元素联动反应（紫火/碎冰/感电/过载）。', rewardMarks: 15, target: 1 },
  { id: 'ach_reactions_25', category: 'ALCHEMY', titleZh: '炼金反应炉', descZh: '累计触发 25 次元素化学联动反应。', rewardMarks: 30, target: 25, rewardTitleZh: '大炼金术士' },
  { id: 'ach_full_mutations', category: 'ALCHEMY', titleZh: '三重变异体', descZh: '同时装备满 3 个炼金变异出战。', rewardMarks: 15, target: 1 },
  { id: 'ach_arsenal_6', category: 'ALCHEMY', titleZh: '军械收藏家', descZh: '累计解锁 6 把兵器蓝图点亮圣所悬吊瓶。', rewardMarks: 25, target: 6 },
  { id: 'ach_arsenal_12', category: 'ALCHEMY', titleZh: '满墙星银', descZh: '解锁全部 12 把兵器蓝图。', rewardMarks: 50, target: 12, rewardTitleZh: '百兵之主' },
  { id: 'ach_all_runes', category: 'ALCHEMY', titleZh: '四符文全通', descZh: '集齐全部 4 枚探索符文（藤蔓/导管/震地/磁爪）。', rewardMarks: 40, target: 4 },

  // LORE (真名秘辛)
  { id: 'ach_lore_first', category: 'LORE', titleZh: '拾起残页', descZh: '首次在尖塔中调查一间环境叙事剧情房。', rewardMarks: 10, target: 1 },
  { id: 'ach_lore_5', category: 'LORE', titleZh: '废墟考据者', descZh: '累计发现 5 篇环境叙事残页。', rewardMarks: 25, target: 5 },
  { id: 'ach_lore_all', category: 'LORE', titleZh: '大煅烧全史', descZh: '收集全部 10 篇环境叙事残页。', rewardMarks: 50, target: 10, rewardTitleZh: '尖塔编史官' },
  { id: 'ach_seal_1', category: 'LORE', titleZh: '第一道裂痕', descZh: '发现第一枚原初质真名封印。', rewardMarks: 25, target: 1 },
  { id: 'ach_seal_3', category: 'LORE', titleZh: '万能溶剂共鸣', descZh: '集齐全部 3 枚真名封印，唤醒阿尔卡赫斯特。', rewardMarks: 60, target: 3 },
  { id: 'ach_npc_bond', category: 'LORE', titleZh: '暗夜倾听者', descZh: '倾听科尔维斯、伊索尔德与维斯帕累计 10 段对话。', rewardMarks: 20, target: 10 },
  { id: 'ach_bestiary_half', category: 'LORE', titleZh: '尖塔解剖录', descZh: '击败至少 7 种不同的尖塔生灵收录图鉴。', rewardMarks: 25, target: 7 },
  { id: 'ach_bestiary_all', category: 'LORE', titleZh: '万象尽收', descZh: '击败全部 12 种生灵与 2 位首领点亮完整图鉴。', rewardMarks: 60, target: 14, rewardTitleZh: '万象博物官' },
];

export function computeNextGoals(input: {
  readonly defeatedBoss1: boolean;
  readonly normalCleared: boolean;
  readonly trueCleared: boolean;
  readonly totalEchoes: number;
  readonly totalParries: number;
  readonly unlockedWeaponsCount: number;
  readonly discoveredLoreCount: number;
  readonly sealsCount: number;
  readonly bestiaryUnlockedCount: number;
}): readonly NextGoalItem[] {
  const near: NextGoalItem = !input.defeatedBoss1
    ? {
        tier: '近',
        titleZh: '横穿矿渣蒸馏厂，直面黄铜香炉典狱长·萨尔弗',
        detailZh: '留意兵器金色暴击条件，翻滚穿过红光触发「水银残影」',
        completed: false,
      }
    : !input.normalCleared
      ? {
          tier: '近',
          titleZh: '攀登发条骸骨堂与星界熔炉之巅，挑战帕拉塞尔苏斯',
          detailZh: '用灵液升级大熔炉与蓝图，凑齐紫火/碎冰元素联动',
          completed: false,
        }
      : {
          tier: '近',
          titleZh: '在更高坩埚热阶下磨炼无伤连斩与完美盾反',
          detailZh: `已触发残影 ${input.totalEchoes} 次 · 完美盾反 ${input.totalParries} 次`,
          completed: input.totalEchoes >= 15 && input.totalParries >= 20,
        };

  const mid: NextGoalItem = input.unlockedWeaponsCount < 8
    ? {
        tier: '中',
        titleZh: `收集蓝图解锁新兵器（${input.unlockedWeaponsCount} / 12）`,
        detailZh: '击败精英与首领带回图纸，交予科尔维斯点亮圣所悬吊瓶',
        completed: false,
      }
    : input.sealsCount < 3
      ? {
          tier: '中',
          titleZh: `凭探索符文寻齐三枚原初质真名封印（${input.sealsCount} / 3）`,
          detailZh: '隐藏于暗渠、骸骨堂与熔炉之巅的密室之中',
          completed: false,
        }
      : {
          tier: '中',
          titleZh: '携带万能溶剂直面三阶剥离之主，见证真结局',
          detailZh: '在帕拉塞尔苏斯二阶落败时选择注入阿尔卡赫斯特',
          completed: input.trueCleared,
        };

  const far: NextGoalItem = {
    tier: '远',
    titleZh: `点亮万象图鉴（${input.bestiaryUnlockedCount} / 14）与残页纪事（${input.discoveredLoreCount} / 10）`,
    detailZh: '解锁全部成就印记、称号与九号躯壳炼金涂装',
    completed: input.bestiaryUnlockedCount >= 14 && input.discoveredLoreCount >= 10,
  };

  return [near, mid, far];
}

export function resolveKillerDisplayNameZh(killedById: string): string {
  const bestiary = BESTIARY_CATALOG.find((b) => b.id === killedById || killedById.includes(b.id));
  if (bestiary) return bestiary.nameZh;
  if (killedById.includes('spike')) return '铁刺陷阱';
  if (killedById.includes('flame') || killedById.includes('grate')) return '熔炉喷焰';
  if (killedById.includes('acid') || killedById.includes('vitriol')) return '绿矾酸池';
  if (killedById.includes('pendulum')) return '钟摆铡刀';
  if (killedById.includes('voltaic')) return '高压电弧门';
  if (killedById.includes('curse')) return '血咒反噬';
  if (killedById.includes('thorns')) return '精英棘壳反伤';
  return '尖塔守卫';
}

export function getActiveOmenForBiome(biomeId: BiomeId): CrucibleOmenSpec {
  return biomeId === 'biome_01_slag_retort' || biomeId === 'biome_02_vitriol_sewers'
    ? CRUCIBLE_OMEN_CATALOG.omen_furnace_roar
    : CRUCIBLE_OMEN_CATALOG.omen_astral_eclipse;
}

export function checkSealDiscoveryVisible(
  collectedSeals: readonly TrueEndingSealFlag[],
  normalEndingCleared: boolean,
  unlockedRunes: readonly RuneId[]
): boolean {
  return collectedSeals.length > 0 || normalEndingCleared || unlockedRunes.length >= 2;
}
