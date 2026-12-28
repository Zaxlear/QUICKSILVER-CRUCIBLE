/**
 * 顶层 Preact UI 覆层根节点（src/ui/UiOverlayRoot.tsx，严格 <= 230 行）：
 * 实现严格单模态焦点栈、关闭自动失焦归还画布键盘权、标题/结算纯净无污染视图与全套游戏 HUD 编排。
 */

import { useEffect, useState } from 'preact/hooks';
import { isDevQaQueryEnabled } from '../core/Constants';
import {
  EventBus, type AudioTelemetrySnapshot, type BossHudSnapshot, type CloudSyncStatusSnapshot,
  type CollectorBlueprintModalPayload, type CursedChestModalPayload, type DialogueBannerSnapshot,
  type MinimapSnapshotPayload, type MutationForgeModalPayload, type PauseAudioMenuPayload,
  type PlayerCombatHudSnapshot, type RunRecordEntry, type SaveConflictModalPayload,
  type ScrollPickModalPayload, type ShopPurchaseModalPayload, type ShowcaseStatePayload,
  type SkillCompareModalPayload, type ViewportSnapshotPayload, type WeaponCompareModalPayload,
} from '../core/EventBus';
import { PlayerProfile } from '../core/PlayerProfileStore';
import { DEFAULT_AUDIO_TELEMETRY } from '../data/audio.data';
import { formatKeyCodeLabel } from '../data/settings.data';
import type { ArchiveTabId } from './ArchiveModal';
import { AuthSyncDrawer } from './AuthSyncDrawer';
import { BiomeMinimapWidget, WorldLoreBannerToast } from './BiomeMinimapOverlay';
import { BossHealthBar } from './BossHealthBar';
import type { CodexTabId } from './CodexModal';
import { CollectorBlueprintModal } from './CollectorBlueprintModal';
import { CombatHudOverlays } from './CombatHudOverlays';
import { CursedChestModal } from './CursedChestModal';
import { DialogueBanner } from './DialogueBanner';
import { DesktopWeaponLoadoutDock, HudBar } from './HudBar';
import { blurDomFocus, DEFAULT_COMBAT_HUD, MetaModalsLayer, type MetaOverlayKind } from './MetaModalsLayer';
import { MinimapTacticalModal } from './MinimapTacticalModal';
import { MutationForgeModal } from './MutationForgeModal';
import { PauseAudioMenu } from './PauseAudioMenu';
import type { RecordsTabId } from './RecordsModal';
import { RunSettlementModal } from './RunSettlementModal';
import { SaveConflictModal } from './SaveConflictModal';
import { ScrollPickModal } from './ScrollPickModal';
import type { SettingsTabId } from './SettingsModal';
import { ShaderQaDock } from './ShaderQaDock';
import { ShopPurchaseModal } from './ShopPurchaseModal';
import { SkillCompareModal } from './SkillCompareModal';
import { TitleOverlay } from './TitleOverlay';
import { TouchControlsOverlay } from './TouchControlsOverlay';
import { WeaponCompareModal } from './WeaponCompareModal';

export interface UiOverlayInitialState {
  readonly initialViewport: ViewportSnapshotPayload;
  readonly initialPortraitLocked: boolean;
}

export function UiOverlayRoot({ initialViewport, initialPortraitLocked }: UiOverlayInitialState) {
  const [viewport, setViewport] = useState<ViewportSnapshotPayload>(initialViewport);
  const [isPortraitLocked, setIsPortraitLocked] = useState(initialPortraitLocked);
  const [titleState, setTitleState] = useState({ active: true, hasActiveRun: false });
  const [settlement, setSettlement] = useState<RunRecordEntry | null>(null);
  const [metaOverlay, setMetaOverlay] = useState<MetaOverlayKind>('NONE');
  const [codexTab, setCodexTab] = useState<CodexTabId>('CONTROLS');
  const [archiveTab, setArchiveTab] = useState<ArchiveTabId>('ACHIEVEMENTS');
  const [recordsTab, setRecordsTab] = useState<RecordsTabId>('OVERVIEW');
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('GAMEPLAY');
  const [profileVer, setProfileVer] = useState(0);

  const [combatHud, setCombatHud] = useState<PlayerCombatHudSnapshot>(DEFAULT_COMBAT_HUD);
  const [bossHud, setBossHud] = useState<BossHudSnapshot | null>(null);
  const [dialogueBanner, setDialogueBanner] = useState<DialogueBannerSnapshot | null>(null);
  const [compareModal, setCompareModal] = useState<WeaponCompareModalPayload | null>(null);
  const [skillModal, setSkillModal] = useState<SkillCompareModalPayload | null>(null);
  const [shopModal, setShopModal] = useState<ShopPurchaseModalPayload | null>(null);
  const [collectorModal, setCollectorModal] = useState<CollectorBlueprintModalPayload | null>(null);
  const [cursedModal, setCursedModal] = useState<CursedChestModalPayload | null>(null);
  const [scrollModal, setScrollModal] = useState<ScrollPickModalPayload | null>(null);
  const [mutationModal, setMutationModal] = useState<MutationForgeModalPayload | null>(null);
  const [pauseMenu, setPauseMenu] = useState<PauseAudioMenuPayload>({ open: false, activeSceneKey: 'TitleScene' });
  const [audioState, setAudioState] = useState<AudioTelemetrySnapshot>(DEFAULT_AUDIO_TELEMETRY);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatusSnapshot | null>(null);
  const [conflictModal, setConflictModal] = useState<SaveConflictModalPayload | null>(null);
  const [touchVisible, setTouchVisible] = useState(initialViewport.tier === 'TIER_3_MOBILE_EXPAND');
  const [minimap, setMinimap] = useState<MinimapSnapshotPayload | null>(null);
  const [showcase, setShowcase] = useState<ShowcaseStatePayload>({
    activeSceneKey: 'TitleScene', heroAnimKey: 'hero_idle', activeLights: 4,
    shaders: { hitFlash: false, ashDissolve: false, shieldRefract: false, chromaticImpact: false, vignetteBloom: true },
  });
  const [devModeOpen, setDevModeOpen] = useState(() => isDevQaQueryEnabled());

  const closeMetaOverlay = (): void => {
    setMetaOverlay('NONE');
    EventBus.emit('ui:command:open_departure_modal', { open: false });
    EventBus.emit('ui:command:open_codex_modal', { open: false });
    EventBus.emit('ui:command:open_archive_modal', { open: false });
    EventBus.emit('ui:command:open_records_modal', { open: false });
    EventBus.emit('ui:command:open_settings_modal', { open: false });
    blurDomFocus();
  };

  useEffect(() => {
    const openSingleMeta = (kind: MetaOverlayKind): void => {
      setMetaOverlay(kind);
      if (kind !== 'NONE') {
        EventBus.emit('ui:command:toggle_auth_drawer', { open: false });
        EventBus.emit('ui:command:toggle_pause_menu', { open: false });
      }
    };
    const unbinds = [
      EventBus.on('system:viewport_changed', setViewport),
      EventBus.on('system:orientation_lock_changed', ({ isPortraitLocked: locked }) => {
        setIsPortraitLocked(locked);
        EventBus.emit('ui:command:set_orientation_pause', { paused: locked });
      }),
      EventBus.on('system:showcase_state_changed', setShowcase),
      EventBus.on('ui:title_state_changed', (st) => { setTitleState(st); if (st.active) { setMinimap(null); setMetaOverlay('NONE'); } }),
      EventBus.on('ui:settlement_opened', (rec) => { setSettlement(rec); if (rec) setMetaOverlay('NONE'); }),
      EventBus.on('profile:updated', ({ version }) => setProfileVer(version)),
      EventBus.on('ui:command:open_departure_modal', ({ open }) => { if (open) openSingleMeta('DEPARTURE'); else setMetaOverlay((p) => (p === 'DEPARTURE' ? 'NONE' : p)); }),
      EventBus.on('ui:command:open_codex_modal', ({ open, tab }) => { if (tab) setCodexTab(tab); if (open) openSingleMeta('CODEX'); else setMetaOverlay((p) => (p === 'CODEX' ? 'NONE' : p)); }),
      EventBus.on('ui:command:open_archive_modal', ({ open, tab }) => { if (tab) setArchiveTab(tab); if (open) openSingleMeta('ARCHIVE'); else setMetaOverlay((p) => (p === 'ARCHIVE' ? 'NONE' : p)); }),
      EventBus.on('ui:command:open_records_modal', ({ open, tab }) => { if (tab) setRecordsTab(tab); if (open) openSingleMeta('RECORDS'); else setMetaOverlay((p) => (p === 'RECORDS' ? 'NONE' : p)); }),
      EventBus.on('ui:command:open_settings_modal', ({ open, tab }) => { if (tab) setSettingsTab(tab); if (open) openSingleMeta('SETTINGS'); else setMetaOverlay((p) => (p === 'SETTINGS' ? 'NONE' : p)); }),
      EventBus.on('player:combat_hud_updated', setCombatHud),
      EventBus.on('boss:hud_updated', setBossHud),
      EventBus.on('narrative:dialogue_updated', setDialogueBanner),
      EventBus.on('combat:weapon_compare_opened', (p) => { setCompareModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('combat:skill_compare_opened', (p) => { setSkillModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('world:shop_modal_opened', (p) => { setShopModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('narrative:collector_modal_opened', (p) => { setCollectorModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('world:cursed_chest_modal_opened', (p) => { setCursedModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('combat:scroll_pick_opened', (p) => { setScrollModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('combat:mutation_forge_opened', (p) => { setMutationModal(p); if (!p) blurDomFocus(); }),
      EventBus.on('ui:pause_menu_updated', (p) => { setPauseMenu(p); if (!p.open) blurDomFocus(); }),
      EventBus.on('audio:state_updated', setAudioState),
      EventBus.on('save:sync_status_updated', (s) => { setSyncStatus(s); if (!s.drawerOpen) blurDomFocus(); }),
      EventBus.on('save:conflict_modal_updated', setConflictModal),
      EventBus.on('input:touch_hud_updated', (snap) => setTouchVisible((prev) => (prev === snap.visible ? prev : snap.visible))),
      EventBus.on('world:minimap_updated', setMinimap),
    ];
    const onUiClick = (ev: MouseEvent): void => {
      const el = ev.target as Element | null;
      if (el && typeof el.closest === 'function' && el.closest('[data-ui-interactive="true"]')) {
        EventBus.emit('audio:sfx_requested', { sfxId: 'sfx_ui_confirm_cancel' });
      }
    };
    window.addEventListener('click', onUiClick, true);
    return () => {
      window.removeEventListener('click', onUiClick, true);
      for (const off of unbinds) off();
    };
  }, []);

  useEffect(() => {
    const onGlobalKeys = (ev: KeyboardEvent): void => {
      if (ev.repeat) return;
      if (import.meta.env.DEV && ev.code === 'F9') { ev.preventDefault(); setDevModeOpen((p) => !p); return; }
      const inInput = ev.target instanceof HTMLElement && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA');
      if (ev.code === 'Escape') {
        if (metaOverlay !== 'NONE') { ev.preventDefault(); closeMetaOverlay(); return; }
        if (syncStatus?.drawerOpen) { ev.preventDefault(); EventBus.emit('ui:command:toggle_auth_drawer', { open: false }); return; }
      }
      if (!inInput && !titleState.active && !settlement && metaOverlay === 'NONE' && !pauseMenu.open && ev.code === 'KeyB') {
        ev.preventDefault();
        EventBus.emit('ui:command:open_codex_modal', { open: true, tab: 'ARSENAL' });
      }
    };
    window.addEventListener('keydown', onGlobalKeys);
    return () => window.removeEventListener('keydown', onGlobalKeys);
  }, [metaOverlay, syncStatus?.drawerOpen, titleState.active, settlement, pauseMenu.open]);

  const { top, right, bottom, left } = viewport.safeInsets;
  const isTouchModeVisible = touchVisible || viewport.tier === 'TIER_3_MOBILE_EXPAND';
  const showDevQaTools = Boolean(import.meta.env.DEV && devModeOpen);
  const anyModalBlocking = Boolean(
    metaOverlay !== 'NONE' || pauseMenu.open || compareModal?.open || skillModal?.open || shopModal?.open ||
    collectorModal?.open || cursedModal?.open || scrollModal?.open || mutationModal?.open ||
    conflictModal?.open || syncStatus?.drawerOpen || settlement
  ) || bossHud?.endingState === 'AWAITING_ALKAHEST_CHOICE';
  const showGameplayHud = !titleState.active && !settlement;
  const keys = PlayerProfile.settings.keybinds;

  return (
    <>
      {showGameplayHud && (
        <div
          data-testid="ui-safe-frame"
          class="relative w-full h-full flex flex-col justify-between box-border text-[#E8EFF5]"
          style={{
            paddingTop: `max(env(safe-area-inset-top, 0px), ${top}px)`,
            paddingRight: `max(env(safe-area-inset-right, 0px), ${right}px)`,
            paddingBottom: `max(env(safe-area-inset-bottom, 0px), ${bottom}px)`,
            paddingLeft: `max(env(safe-area-inset-left, 0px), ${left}px)`,
          }}
        >
          <div class="flex items-start justify-between gap-2">
            <HudBar combat={combatHud} compactMobileMode={isTouchModeVisible} syncStatus={syncStatus} profileVersion={profileVer} />
            {showDevQaTools && isTouchModeVisible && <ShaderQaDock showcase={showcase} compactMobileMode={true} />}
            <BiomeMinimapWidget minimap={minimap} compactMobileMode={isTouchModeVisible} />
          </div>

          {!isTouchModeVisible && (
            <div class="flex flex-wrap items-end justify-between gap-2">
              <div class="flex items-end gap-2">
                <DesktopWeaponLoadoutDock combat={combatHud} profileVersion={profileVer} />
                <div class="bg-[#11131C]/86 border border-[#323954] px-2.5 py-1 text-[9px] text-[#9AA5B8] flex items-center gap-2 shadow-md">
                  <span><span class="qc-kbd">{formatKeyCodeLabel(keys.dodge[0])}</span> 翻滚残影</span>
                  <span><span class="qc-kbd">{formatKeyCodeLabel(keys.interact[0])}</span> 交互</span>
                  <span><span class="qc-kbd">V</span> 锻炉</span>
                  <span><span class="qc-kbd">B</span> 秘录</span>
                  <span><span class="qc-kbd">M</span> 星盘</span>
                </div>
              </div>
              {showDevQaTools && <ShaderQaDock showcase={showcase} compactMobileMode={false} />}
            </div>
          )}
        </div>
      )}

      <TitleOverlay visible={titleState.active} hasActiveRun={titleState.hasActiveRun} anyModalOpen={anyModalBlocking} syncStatus={syncStatus} profileVersion={profileVer} compactMobileMode={isTouchModeVisible} />
      <CombatHudOverlays activeSceneKey={titleState.active ? 'TitleScene' : showcase.activeSceneKey} compactMobileMode={isTouchModeVisible} dialogueVisible={Boolean(dialogueBanner)} anyModalOpen={anyModalBlocking} />
      <BossHealthBar payload={bossHud} compactMobileMode={isTouchModeVisible} />
      <DialogueBanner payload={dialogueBanner} compactMobileMode={isTouchModeVisible} />
      <WorldLoreBannerToast minimap={minimap} />
      {minimap && <MinimapTacticalModal minimap={minimap} devModeEnabled={showDevQaTools} />}
      <MetaModalsLayer
        metaOverlay={metaOverlay} codexTab={codexTab} archiveTab={archiveTab}
        recordsTab={recordsTab} settingsTab={settingsTab} audioState={audioState}
        profileVersion={profileVer} isPortraitLocked={isPortraitLocked} onCloseMeta={closeMetaOverlay}
      />
      <WeaponCompareModal payload={compareModal} />
      <SkillCompareModal payload={skillModal} />
      <ShopPurchaseModal payload={shopModal} />
      <CollectorBlueprintModal payload={collectorModal} />
      <CursedChestModal payload={cursedModal} />
      <ScrollPickModal payload={scrollModal} />
      <MutationForgeModal payload={mutationModal} />
      <PauseAudioMenu pauseMenu={pauseMenu} audio={audioState} combat={combatHud} compactMobileMode={isTouchModeVisible} profileVersion={profileVer} />
      <AuthSyncDrawer syncStatus={syncStatus} compactMobileMode={isTouchModeVisible} />
      <SaveConflictModal payload={conflictModal} />
      <RunSettlementModal record={settlement} />
      {showGameplayHud && !isPortraitLocked && !anyModalBlocking && <TouchControlsOverlay />}
    </>
  );
}
