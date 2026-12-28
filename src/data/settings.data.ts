/**
 * 可重绑定键位映射、操作预设、游玩舒适度设置与本地 JSON 存档导出/导入协议（src/data/settings.data.ts）。
 * 严格零运行时依赖。
 */

import type { ActionId } from './playerKinematics.data';

export type ScreenShakeLevel = 'strong' | 'medium' | 'off';
export type KeybindPresetId = 'classic_jkl' | 'wasd_mouse';

export type RebindableActionId =
  | 'move_left'
  | 'move_right'
  | 'move_up'
  | 'move_down'
  | ActionId;

export type CustomKeybindMap = Readonly<Record<RebindableActionId, readonly string[]>>;

export interface GameplayComfortSettings {
  readonly screenShake: ScreenShakeLevel;
  readonly hitFlash: boolean;
  readonly showOnboardingHints: boolean;
  readonly keybindPreset: KeybindPresetId;
  readonly keybinds: CustomKeybindMap;
}

export const KEYBIND_PRESET_CLASSIC_JKL: CustomKeybindMap = {
  move_left: ['KeyA', 'ArrowLeft'],
  move_right: ['KeyD', 'ArrowRight'],
  move_up: ['KeyW', 'ArrowUp'],
  move_down: ['KeyS', 'ArrowDown'],
  jump: ['Space', 'KeyW', 'ArrowUp'],
  dodge: ['ShiftLeft', 'ShiftRight', 'KeyL'],
  attack_primary: ['KeyJ', 'KeyZ'],
  attack_secondary: ['KeyK', 'KeyX'],
  skill_1: ['KeyQ', 'KeyU'],
  skill_2: ['KeyC', 'KeyI'],
  heal_flask: ['KeyF', 'KeyH'],
  interact: ['KeyE', 'Enter'],
  recycle: ['KeyR'],
  pause: ['Escape'],
} as const;

export const KEYBIND_PRESET_WASD_MOUSE: CustomKeybindMap = {
  move_left: ['KeyA', 'ArrowLeft'],
  move_right: ['KeyD', 'ArrowRight'],
  move_up: ['KeyW', 'ArrowUp'],
  move_down: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  dodge: ['ShiftLeft', 'ShiftRight'],
  attack_primary: ['KeyJ'],
  attack_secondary: ['KeyK'],
  skill_1: ['KeyQ'],
  skill_2: ['KeyC'],
  heal_flask: ['KeyF'],
  interact: ['KeyE'],
  recycle: ['KeyR'],
  pause: ['Escape'],
} as const;

export const DEFAULT_COMFORT_SETTINGS: GameplayComfortSettings = {
  screenShake: 'strong',
  hitFlash: true,
  showOnboardingHints: true,
  keybindPreset: 'classic_jkl',
  keybinds: KEYBIND_PRESET_CLASSIC_JKL,
};

export interface KeybindRowMeta {
  readonly action: RebindableActionId;
  readonly labelZh: string;
  readonly descZh: string;
  readonly category: 'MOVE' | 'COMBAT' | 'SYSTEM';
}

export const REBINDABLE_ACTION_ROWS: readonly KeybindRowMeta[] = [
  { action: 'move_left', labelZh: '向左移动', descZh: '角色向左奔跑或蹬墙', category: 'MOVE' },
  { action: 'move_right', labelZh: '向右移动', descZh: '角色向右奔跑或蹬墙', category: 'MOVE' },
  { action: 'move_down', labelZh: '下蹲 / 下穿', descZh: '配合跳跃穿透薄木/铁架平台', category: 'MOVE' },
  { action: 'jump', labelZh: '跳跃 / 二段跳', descZh: '支持 100ms 土狼时间与蹬墙跳', category: 'MOVE' },
  { action: 'dodge', labelZh: '水银翻滚', descZh: '穿过红光攻击触发「水银残影」必暴', category: 'COMBAT' },
  { action: 'attack_primary', labelZh: '主武器攻击', descZh: '连续挥砍或远距齐射（支持鼠标左键）', category: 'COMBAT' },
  { action: 'attack_secondary', labelZh: '副武器 / 盾反', descZh: '见 [!] 瞬间格挡触发黄金弹反（支持鼠标右键）', category: 'COMBAT' },
  { action: 'skill_1', labelZh: '炼金技艺 I', descZh: '释放左侧主动技能槽', category: 'COMBAT' },
  { action: 'skill_2', labelZh: '炼金技艺 II', descZh: '释放右侧主动技能槽', category: 'COMBAT' },
  { action: 'heal_flask', labelZh: '贤者灵液瓶', descZh: '恢复 60% 生命并激活二次蒸馏增伤', category: 'SYSTEM' },
  { action: 'interact', labelZh: '调查 / 拾取 / 读碑', descZh: '与 NPC 交谈、拾取兵器、激活传送碑', category: 'SYSTEM' },
  { action: 'recycle', labelZh: '长按熔解回收', descZh: '将地面多余兵器就地熔铸为金币', category: 'SYSTEM' },
] as const;

export function formatKeyCodeLabel(code: string | undefined): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Space': return 'SPACE';
    case 'ShiftLeft':
    case 'ShiftRight': return 'SHIFT';
    case 'ArrowLeft': return '←';
    case 'ArrowRight': return '→';
    case 'ArrowUp': return '↑';
    case 'ArrowDown': return '↓';
    case 'Enter': return 'ENTER';
    case 'Escape': return 'ESC';
    case 'Tab': return 'TAB';
    default: return code.toUpperCase();
  }
}

export function resolveShakeMultiplier(level: ScreenShakeLevel): number {
  if (level === 'off') return 0;
  if (level === 'medium') return 0.5;
  return 1.0;
}
