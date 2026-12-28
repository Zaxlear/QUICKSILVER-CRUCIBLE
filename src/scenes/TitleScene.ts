/**
 * 暗黑炼金 WebGL 动态主标题场景（src/scenes/TitleScene.ts，严格 <= 150 行）：
 * 在全屏 Phaser WebGL + Light2D + VignetteBloomPostFX 下渲染 48 色法线主视觉插画，
 * 伴随摇曳炼金炉火点光源、银灰灰烬/火星氛围粒子与缓慢呼吸镜头漂移，
 * 彻底取代冷冰冰的“开屏直丢大厅”，并以实时光影质感全面超越静态黑白标题页。
 */

import Phaser from 'phaser';
import { DepthLayer, PALETTE_VOID_HEX } from '../core/Constants';
import { CombatMomentum } from '../core/CombatMomentumTracker';
import { EventBus } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { PlayerProfile } from '../core/PlayerProfileStore';
import type { ActiveRunSnapshot } from '../data/storage.data';
import type { WeaponId } from '../data/weapons.data';
import { CameraRig } from '../render/CameraRig';
import { LightingDirector } from '../render/LightingDirector';
import { attachWorldCameraPostFX, type ActiveCameraPostFXBundle } from '../render/pipelines/PipelineRegistry';
import { CloudSync } from '../storage/CloudSyncCoordinator';
import { BiomeAtmosphereEmitter } from '../world/BiomeAtmosphereEmitter';
import type { IWorldDisplayRegistrar } from '../world/ParallaxComposer';

export interface TitleSceneInitData {
  readonly resumeSnapshot?: ActiveRunSnapshot | null;
}

export class TitleScene extends Phaser.Scene {
  private cameraRig!: CameraRig;
  private lighting!: LightingDirector;
  private postFx!: ActiveCameraPostFXBundle;
  private atmosphere!: BiomeAtmosphereEmitter;
  private keyArt!: Phaser.GameObjects.Image;
  private resumeSnapshot: ActiveRunSnapshot | null = null;
  private elapsedSec = 0;
  private unbindStart!: () => void;

  public constructor() {
    super({ key: 'TitleScene' });
  }

  public create(data?: TitleSceneInitData): void {
    PlayerProfile.ensureLoaded();
    this.resumeSnapshot = data?.resumeSnapshot ?? null;
    this.elapsedSec = 0;

    EventBus.emit('boss:hud_updated', null);
    EventBus.emit('narrative:dialogue_updated', null);
    EventBus.emit('ui:settlement_opened', null);

    this.cameraRig = new CameraRig(this);
    this.cameraRig.worldMainCam.setBackgroundColor(PALETTE_VOID_HEX);
    this.postFx = attachWorldCameraPostFX(this.cameraRig.worldMainCam);
    this.lighting = new LightingDirector(this, 0x3b405a);

    const registrar: IWorldDisplayRegistrar = {
      registerWorldLit: (obj) => this.cameraRig.registerWorldLit(obj),
      registerCrispOverlay: (obj) => this.cameraRig.registerCrispOverlay(obj),
      unregister: (obj) => this.cameraRig.unregister(obj),
      registerAmbientLight: (cfg) => { this.lighting.registerAmbientAnchor(cfg); },
      spawnLightFlash: (x, y, col, rad, peak, dur) => { this.lighting.spawnTransientFlash(x, y, col, rad, peak, dur); },
    };

    this.keyArt = registrar.registerWorldLit(
      this.add.image(0, 0, 'title_keyart').setOrigin(0.5, 0.5).setDepth(DepthLayer.PARALLAX_FAR).setPipeline('Light2D')
    );
    this.layoutKeyArt();

    // 摇曳暗黑炼金法线光源：主角水银核青光 + 巨像星盘炽金火光 + 圣堂冷月侧光
    this.lighting.registerAmbientAnchor({ id: 'title_vessel_core', x: -12, y: 74, preset: 'MERCURY_SILVER', radiusPx: 210, flickerAmplitude: 0.08, baseIntensity: 2.2 });
    this.lighting.registerAmbientAnchor({ id: 'title_colossus_halo', x: 108, y: -58, preset: 'FURNACE_CRIMSON', radiusPx: 290, flickerAmplitude: 0.14, baseIntensity: 2.6 });
    this.lighting.registerAmbientAnchor({ id: 'title_cathedral_moon', x: -200, y: -40, preset: 'VOLTAIC_CYAN', radiusPx: 240, flickerAmplitude: 0.04, baseIntensity: 1.35 });
    this.lighting.registerAmbientAnchor({ id: 'title_ember_floor', x: 195, y: 110, preset: 'TORCH_AMBER', radiusPx: 220, flickerAmplitude: 0.16, baseIntensity: 2.1 });

    this.atmosphere = new BiomeAtmosphereEmitter(this, registrar, 'SLAG_EMBERS');
    this.cameraRig.setFocus(0, 0);

    this.unbindStart = EventBus.on('ui:command:start_from_title', (cmd) => {
      EventBus.emit('ui:title_state_changed', { active: false, hasActiveRun: false });
      if (cmd.mode === 'RESUME' && this.resumeSnapshot) {
        this.scene.start('BiomeRunScene', { resumeSnapshot: this.resumeSnapshot });
        return;
      }
      if (cmd.mode === 'SANCTUM') {
        this.scene.start('SanctumHubScene', { freshRunSeed: this.nextSeed(), skipPrologue: NarrativeStore.prologueCompleted });
        return;
      }
      // QUICK_RUN or DEPARTURE confirmed -> enter Biome 1 directly with selected starter weapons & Heat
      CombatMomentum.resetForNewRun();
      CloudSync.beginNewRunSession();
      this.scene.start('BiomeRunScene', {
        biomeId: 'biome_01_slag_retort',
        seed: this.nextSeed(),
        starterOverride: cmd.primaryWeaponId && cmd.secondaryWeaponId
          ? { primaryWeaponId: cmd.primaryWeaponId as WeaponId, secondaryWeaponId: cmd.secondaryWeaponId as WeaponId }
          : undefined,
      });
    });

    EventBus.emit('ui:title_state_changed', {
      active: true,
      hasActiveRun: Boolean(this.resumeSnapshot && this.resumeSnapshot.lifecycleState === 'ACTIVE'),
    });

    this.scale.on(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
  }

  public override update(_time: number, deltaMs: number): void {
    const dtSec = Math.min(0.05, Math.max(0.001, deltaMs / 1000));
    this.elapsedSec += dtSec;

    const driftX = Math.sin(this.elapsedSec * 0.42) * 8;
    const driftY = Math.cos(this.elapsedSec * 0.31) * 4;
    this.cameraRig.setFocus(driftX, driftY);
    this.cameraRig.stepSimulation(dtSec);

    const cam = this.cameraRig.worldMainCam;
    this.atmosphere.stepFixed(dtSec, cam.scrollX, cam.scrollY, cam.width, cam.height);
    this.lighting.setHeroCorePosition(-8 + driftX * 0.3, 64 + driftY * 0.3);
    this.lighting.step(dtSec, 0, 0);
    this.postFx.chromaticImpact.stepDecay(dtSec);
  }

  private layoutKeyArt(): void {
    const vw = Math.max(320, this.scale.width);
    const vh = Math.max(180, this.scale.height);
    const scale = Math.max((vw + 24) / 640, (vh + 16) / 360);
    this.keyArt.setScale(scale);
  }

  private nextSeed(): number {
    return ((0x51c0ffee + Date.now() + NarrativeStore.deathCount * 0x9e3779b9) >>> 0) || 0x51c0ffee;
  }

  private handleResize(gs: Phaser.Structs.Size): void {
    this.cameraRig.resize(gs.width, gs.height);
    this.layoutKeyArt();
  }

  private cleanup(): void {
    EventBus.emit('ui:title_state_changed', { active: false, hasActiveRun: false });
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleResize, this);
    this.unbindStart();
    this.atmosphere.destroy();
    this.keyArt.destroy();
  }
}
