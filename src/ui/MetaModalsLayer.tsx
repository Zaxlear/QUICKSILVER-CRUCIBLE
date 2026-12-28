/**
 * 元进度弹窗集合与共享 UI 辅助常量（src/ui/MetaModalsLayer.tsx，严格 <= 80 行）：
 * 统一挂载启程选器、炼金秘录、熔炉档案、轮回纪事、设置键位与竖屏星盘锁。
 */

import type { AudioTelemetrySnapshot, PlayerCombatHudSnapshot } from '../core/EventBus';
import { ArchiveModal, type ArchiveTabId } from './ArchiveModal';
import { CodexModal, type CodexTabId } from './CodexModal';
import { DepartureModal } from './DepartureModal';
import { PortraitLockOverlay } from './PortraitLockOverlay';
import { RecordsModal, type RecordsTabId } from './RecordsModal';
import { SettingsModal, type SettingsTabId } from './SettingsModal';

export type MetaOverlayKind = 'NONE' | 'DEPARTURE' | 'CODEX' | 'ARCHIVE' | 'RECORDS' | 'SETTINGS';

export const DEFAULT_COMBAT_HUD: PlayerCombatHudSnapshot = {
  hp: 120, maxHp: 120, rallyOrangeHp: 0, rallyFrozen: false,
  stats: { rubedo: 1, citrinitas: 1, albedo: 1 },
  flaskCharges: 1, maxFlaskCharges: 1, gold: 0, ichor: 0,
  rapierCritReady: false, cleaverRhythmWindowOpen: false, isInvulnerable: false, isParryWindowActive: false,
  primarySlot: { slot: 'primary', weaponId: 'wpn_rust_scalpel', nameZh: '锈蚀解剖刃', iconSlot: 0, qualityBadge: 'I', colorHex: '#E11D48', scaledDps: 150, ammoLeft: null, maxAmmo: null, isReady: true },
  secondarySlot: { slot: 'secondary', weaponId: 'wpn_slag_buckler', nameZh: '矿渣反冲圆盾', iconSlot: 5, qualityBadge: 'I', colorHex: '#3CE682', scaledDps: 173, ammoLeft: null, maxAmmo: null, isReady: true },
};

export function blurDomFocus(): void {
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
}

export interface MetaModalsLayerProps {
  readonly metaOverlay: MetaOverlayKind;
  readonly codexTab: CodexTabId;
  readonly archiveTab: ArchiveTabId;
  readonly recordsTab: RecordsTabId;
  readonly settingsTab: SettingsTabId;
  readonly audioState: AudioTelemetrySnapshot;
  readonly profileVersion: number;
  readonly isPortraitLocked: boolean;
  readonly onCloseMeta: () => void;
}

export function MetaModalsLayer({
  metaOverlay, codexTab, archiveTab, recordsTab, settingsTab,
  audioState, profileVersion, isPortraitLocked, onCloseMeta,
}: MetaModalsLayerProps) {
  return (
    <>
      <DepartureModal open={metaOverlay === 'DEPARTURE'} onClose={onCloseMeta} />
      <CodexModal open={metaOverlay === 'CODEX'} initialTab={codexTab} onClose={onCloseMeta} />
      <ArchiveModal open={metaOverlay === 'ARCHIVE'} initialTab={archiveTab} profileVersion={profileVersion} onClose={onCloseMeta} />
      <RecordsModal open={metaOverlay === 'RECORDS'} initialTab={recordsTab} profileVersion={profileVersion} onClose={onCloseMeta} />
      <SettingsModal open={metaOverlay === 'SETTINGS'} initialTab={settingsTab} audio={audioState} profileVersion={profileVersion} onClose={onCloseMeta} />
      <PortraitLockOverlay locked={isPortraitLocked} />
    </>
  );
}
