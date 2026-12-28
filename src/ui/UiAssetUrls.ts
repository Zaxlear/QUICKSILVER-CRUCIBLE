/**
 * 内联零网络延迟 UI 像素图标与立绘表 URI 中心（src/ui/UiAssetUrls.ts，严格 <= 20 行）：
 * 直接读取 public/assets/atlases 48 色锁定图集的编译期 Data URI，确保任何网络环境与高并发下零破图。
 */

import { INLINE_UI_ASSETS } from 'virtual:qc-inline-assets';

export const UI_SEAL_URL = INLINE_UI_ASSETS.seal;
export const WEAPON_ICON_SHEET_URL = INLINE_UI_ASSETS.weaponIcons;
export const NPC_PORTRAIT_SHEET_URL = INLINE_UI_ASSETS.npcPortraits;
export const MINIMAP_ICON_SHEET_URL = INLINE_UI_ASSETS.minimapIcons;
export const TOUCH_HUD_SHEET_URL = INLINE_UI_ASSETS.touchHud;
