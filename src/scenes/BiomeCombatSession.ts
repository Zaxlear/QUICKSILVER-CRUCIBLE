/**
 * 关卡战斗与局内经济总编排器（src/scenes/BiomeCombatSession.ts，严格 <= 250 行）：
 * 衔接 EnemyDirector（12 普通怪 + 4 精英词缀）、12 武器、6 主动技能、6 元素反应、20 词条、12 变异与局内经济闭环。
 */

import Phaser from 'phaser';
import type { CombatTargetView, VoltaicChainSegment } from '../combat/CombatTypes';
import { HitboxManager } from '../combat/HitboxManager';
import { HitStopController } from '../combat/HitStopController';
import { ProjectilePool } from '../combat/ProjectilePool';
import type { ClockController } from '../core/ClockController';
import type { DeterministicRng } from '../core/DeterministicRng';
import { EventBus } from '../core/EventBus';
import { NarrativeStore } from '../core/NarrativeSessionStore';
import { RNG_CHANNEL_HASH, type TrapKind } from '../data/runes.data';
import type { SkillSlotId } from '../data/skills.data';
import { COMBAT_CONSTANTS, WEAPON_CATALOG, type PlayerCombatHudSnapshot, type WeaponId, type WeaponSlotId } from '../data/weapons.data';
import type { BaseEnemy } from '../entities/enemies/BaseEnemy';
import { EnemyDirector } from '../entities/enemies/EnemyDirector';
import type { PlayerEntity } from '../entities/player/PlayerEntity';
import type { CameraRig } from '../render/CameraRig';
import type { GhostTrailRenderer } from '../render/GhostTrailRenderer';
import type { LightingDirector } from '../render/LightingDirector';
import type { ActiveCameraPostFXBundle } from '../render/pipelines/PipelineRegistry';
import { ParticleDirector } from '../render/vfx/ParticleDirector';
import { CombatLootSpawner } from '../world/CombatLootSpawner';
import type { GeneratedBiomeDag } from '../world/DagBiomeGenerator';
import type { BakedStitchedWorld } from '../world/DoorSocketStitcher';
import { EnemyFloorHazardPool } from '../world/EnemyFloorHazardPool';
import type { IWorldDisplayRegistrar } from '../world/ParallaxComposer';
import { BiomeEconomyCoordinator } from './BiomeEconomyCoordinator';
import { applyResolvedProjectileImpacts, applyResolvedWeaponHits } from './CombatHitResolver';
import { buildPlayerCombatHudSnapshot, CombatModalController, executePlayerWeaponStageSpawn, resolvePlayerShieldAndCarapaceHooks, stepEnemyDirectorRoster } from './CombatModalAndRosterBridge';
import { QuicksilverEchoController } from './QuicksilverEchoSystem';
import { SkillAndSynergyCoordinator } from './SkillAndSynergyCoordinator';

export class BiomeCombatSession {
  public readonly hitStop: HitStopController;
  public readonly hitboxes: HitboxManager;
  public readonly projectiles: ProjectilePool;
  public readonly particles: ParticleDirector;
  public readonly hazards: EnemyFloorHazardPool;
  public readonly loot: CombatLootSpawner;
  public readonly director: EnemyDirector;
  public readonly synergy: SkillAndSynergyCoordinator;
  public readonly modals: CombatModalController;
  public readonly economy: BiomeEconomyCoordinator;
  public readonly defenseHooks: ReturnType<typeof resolvePlayerShieldAndCarapaceHooks>;

  private readonly dag: GeneratedBiomeDag;
  private readonly echoCtrl = new QuicksilverEchoController();
  private readonly targetViewsScratch: CombatTargetView[] = [];
  private readonly chainSegScratch: VoltaicChainSegment[] = [];
  private lastRecordedHitStopMs = 0;
  private shieldRefractPulseSec = 0;

  public constructor(
    scene: Phaser.Scene,
    registrar: IWorldDisplayRegistrar,
    dag: GeneratedBiomeDag,
    private readonly baked: BakedStitchedWorld,
    rootRng: DeterministicRng,
    private readonly player: PlayerEntity,
    private readonly clock: ClockController,
    private readonly cameraRig: CameraRig,
    private readonly lighting: LightingDirector,
    private readonly postFx: ActiveCameraPostFXBundle,
    private readonly heroSprite: Phaser.GameObjects.Sprite,
    private readonly onRespawnPlayer: () => void,
    private readonly ghostTrail: GhostTrailRenderer | null = null
  ) {
    this.dag = dag;
    const lootRng = rootRng.fork(RNG_CHANNEL_HASH.LOOT_AND_AFFIX);
    this.hitStop = new HitStopController(clock);
    this.hitboxes = new HitboxManager();
    this.projectiles = new ProjectilePool();
    this.particles = new ParticleDirector(scene, cameraRig, baked);
    this.hazards = new EnemyFloorHazardPool(scene, registrar, lighting);
    this.loot = new CombatLootSpawner(scene, registrar, dag, player.inventory, lootRng);
    this.director = new EnemyDirector(scene, registrar, dag, rootRng, NarrativeStore.maxCrucibleHeat);
    this.synergy = new SkillAndSynergyCoordinator(
      scene, dag.biomeId, player, this.director.enemies, this.projectiles, this.particles,
      cameraRig, lighting, postFx, () => this.targetViewsScratch,
      (victim) => this.director.notifyEnemyKilled(victim)
    );
    this.defenseHooks = resolvePlayerShieldAndCarapaceHooks(player, this.director.enemies, this.particles, lighting, this.synergy);
    this.modals = new CombatModalController(player, this.loot, lootRng, clock, cameraRig, () => this.emitHudSnapshot());
    this.economy = new BiomeEconomyCoordinator(
      scene, registrar, dag, rootRng, lootRng, player, this.loot, this.particles, cameraRig, postFx, this.modals,
      (wasFullHp) => this.synergy.mutations.resolveFlaskOrFoodModifier(player.inventory.loadout.activeMutationIds, wasFullHp).healMultiplier
    );
    this.modals.attachEconomyHooks(this.economy.buildModalHooks());
    this.refreshTargetViews();
    this.emitHudSnapshot();
  }

  public get agents(): readonly BaseEnemy[] { return this.director.enemies; }
  public get targetViews(): readonly CombatTargetView[] { return this.targetViewsScratch; }
  public get lastHitStopMs(): number { return this.lastRecordedHitStopMs; }
  public get isShieldRefractSustained(): boolean { return this.shieldRefractPulseSec > 0 || this.synergy.skillRuntime.aegisUrnSec > 0; }

  public applyTrapDamageToEnemy(enemyId: string, kind: TrapKind, flatDamage: number, wx: number, wy: number): void {
    this.synergy.applyAuxiliaryDamageToTarget(enemyId, flatDamage, true, wx, wy);
    if (kind === 'FLAME_NOZZLE') this.synergy.statusMachine.apply(enemyId, 'ignited', 3, 1.0, { worldX: wx, worldY: wy });
    if (kind === 'ACID_GEYSER') this.synergy.statusMachine.apply(enemyId, 'poisoned', 2, 1.0, { worldX: wx, worldY: wy });
    if (kind === 'VOLTAIC_ARC_GATE') this.synergy.statusMachine.apply(enemyId, 'electrified', 2, 1.0, { worldX: wx, worldY: wy });
  }

  public handlePlayerWeaponStageActive(weaponId: WeaponId, stageIndex: number, slot: WeaponSlotId): void {
    const stopMs = executePlayerWeaponStageSpawn({
      weaponId, stageIndex, slot, player: this.player, projectiles: this.projectiles,
      hitboxes: this.hitboxes, particles: this.particles, lighting: this.lighting,
      chainScratch: this.chainSegScratch, refreshTargets: () => this.refreshTargetViews(),
      resolverCtx: this.resolverCtx(),
    });
    if (stopMs > 0) this.lastRecordedHitStopMs = stopMs;
  }

  public handlePlayerParrySucceeded(): void {
    const { x: px, y: py, facing } = this.player.physics;
    const shieldId = this.player.inventory.getEquippedShieldId() === 'wpn_mirror_aegis' ? 'wpn_mirror_aegis' : 'wpn_slag_buckler';
    this.shieldRefractPulseSec = shieldId === 'wpn_mirror_aegis' ? 0.45 : 0.22;
    this.hitboxes.spawnBucklerParryShockwave(px, py, facing, shieldId);
    this.particles.emitParrySunburst(px, py - 18, facing);
    this.particles.emitWeaponSmear('buckler_shockwave_0', px + facing * 34, py - 18, facing, 0.2);
    const cue = this.hitStop.registerImpact('PARRY', true, true, null, 0);
    this.lastRecordedHitStopMs = cue.hitStopMs;
    this.cameraRig.addTrauma(cue.traumaDelta);
    this.cameraRig.triggerZoomPunch(0.05);
    this.postFx.chromaticImpact.triggerPulse(cue.chromaticIntensity, px, py - 18, this.cameraRig.worldMainCam);
    this.lighting.spawnTransientFlash(px + facing * 14, py - 18, shieldId === 'wpn_mirror_aegis' ? 0x38bdf8 : 0xfbbf24, 240, 2.7, 190);
  }

  public handleSkillActivated(slot: SkillSlotId): void { this.synergy.activateSkillSlot(slot); }

  public stepFixed(dtSec: number, interactPressed: boolean, activeRoomId?: string, recycleHeld = false): void {
    const { x: px, y: py, facing } = this.player.physics;
    if (this.shieldRefractPulseSec > 0) this.shieldRefractPulseSec = Math.max(0, this.shieldRefractPulseSec - dtSec);

    if (this.player.ctx.isAttackHitboxActive) {
      const def = this.player.inventory.getSlotDefinition(this.player.ctx.activeWeaponSlot);
      const st = def.stages[this.player.ctx.comboIndex % def.stages.length]!;
      this.hitboxes.syncPlayerSwingPosition(px + facing * st.hitboxOffsetX, py + st.hitboxOffsetY);
    } else if (this.player.state !== 'Parry') this.hitboxes.cancelPlayerSwingBox();

    this.refreshTargetViews();
    const meleeHits = this.hitboxes.stepFixed(px, this.targetViewsScratch, (wid, sIdx) => WEAPON_CATALOG[wid].stages[sIdx % WEAPON_CATALOG[wid].stages.length]!.breach);
    if (meleeHits.length > 0) {
      const stopMs = applyResolvedWeaponHits(this.resolverCtx(), meleeHits);
      if (stopMs > 0) this.lastRecordedHitStopMs = stopMs;
    }

    const projImpacts = this.projectiles.stepFixed(
      dtSec, this.baked.solidRects, this.targetViewsScratch,
      { x: px, y: py, width: this.player.physics.colliderWidth, height: this.player.physics.colliderHeight, isParryWindowActive: this.player.ctx.isParryWindowActive, facing, equippedShieldId: this.player.inventory.getEquippedShieldId() },
      (_wx, _wy, sourceEnemyId) => {
        this.player.receiveIncomingHit(0, -facing as -1 | 1, true);
        this.director.enemies.find((a) => a.id === sourceEnemyId)?.forceStun(COMBAT_CONSTANTS.ENEMY_BREACH_STUN_MS);
      },
      (kind, wx, wy) => this.synergy.handleLobbedFlaskShattered(kind, wx, wy)
    );
    if (projImpacts.length > 0) applyResolvedProjectileImpacts(this.resolverCtx(), projImpacts, this.onRespawnPlayer);

    stepEnemyDirectorRoster(dtSec, this.director, this.baked.solidRects, this.player, this.projectiles, this.particles, this.lighting, this.synergy, this.onRespawnPlayer, this.cameraRig, activeRoomId, this.baked.oneWayPlatforms, this.dag.biomeId, this.hazards);
    this.hazards.stepFixed(dtSec, px, py, this.player.isInvulnerable, (dmg, dirX) => {
      if (this.player.receiveIncomingHit(dmg, dirX, false) === 'dead') this.onRespawnPlayer();
    });
    this.echoCtrl.stepFixed({
      dtMs: dtSec * 1000, clock: this.clock, player: this.player, enemies: this.director.enemies,
      projectiles: this.projectiles, particles: this.particles, lighting: this.lighting,
      cameraRig: this.cameraRig, postFx: this.postFx, ghostTrail: this.ghostTrail, heroFrameName: this.heroSprite.frame.name,
    });
    this.synergy.stepFixed(dtSec, this.heroSprite);
    const interactReady = interactPressed && !this.modals.isModalOpen;
    this.loot.stepFixed(dtSec, px, py, interactReady, (d) => this.modals.openWeaponCompare(d), (s) => this.modals.openScrollPick(s.id), () => this.modals.setMutationForgeOpen(true), (c) => this.modals.openCursedChestModal(c.id));
    this.economy.stepFixed(dtSec, px, py, interactReady, recycleHeld && !this.modals.isModalOpen, this.baked, this.modals);
    this.particles.syncProjectileSprites(this.projectiles);
    this.particles.syncPlayerWeaponCues(px, py, facing, this.player.stats.isCleaverRhythmWindowOpen, this.player.stats.rapierCritWindowMs > 0, (this.clock.totalFixedTicks >> 2) & 1 ? 1 : 0);
    this.particles.stepFixed(dtSec);
  }

  public sampleRenderJitter(rawDeltaMs: number): number {
    const j = this.hitStop.sampleRenderJitter(rawDeltaMs);
    if (j.targetId) {
      const ag = this.director.enemies.find((a) => a.id === j.targetId);
      if (ag && ag.isAlive && ag.sprite) ag.sprite.setX(ag.x + j.targetOffsetX);
    }
    return j.attackerOffsetX;
  }

  public emitHudSnapshot(): PlayerCombatHudSnapshot {
    const snap = buildPlayerCombatHudSnapshot(this.player, this.synergy);
    EventBus.emit('player:combat_hud_updated', snap);
    return snap;
  }

  public destroy(): void {
    this.economy.destroy(); this.modals.destroy(); this.synergy.destroy(); this.hazards.destroy();
    this.director.destroy(); this.loot.destroy(); this.particles.destroy();
    this.hitboxes.releaseAll(); this.projectiles.releaseAll();
  }

  private resolverCtx() {
    return {
      biomeId: this.dag.biomeId, player: this.player, agents: this.director.enemies,
      projectilePool: this.projectiles, hitStop: this.hitStop, particles: this.particles,
      cameraRig: this.cameraRig, lighting: this.lighting, postFx: this.postFx, synergy: this.synergy,
      getTargets: () => this.targetViewsScratch,
      isPlayerInConductiveHazard: () => this.synergy.skillRuntime.isPointInConductiveZone(this.player.physics.x, this.player.physics.y),
      onEnemySlain: (v: BaseEnemy) => this.director.notifyEnemyKilled(v),
      onPlayerKilled: this.onRespawnPlayer,
    };
  }

  private refreshTargetViews(): void {
    this.targetViewsScratch.length = 0;
    const list = this.director.enemies;
    for (let i = 0; i < list.length; i++) {
      const ag = list[i]!;
      this.targetViewsScratch.push(ag.toTargetView(this.synergy.skillRuntime.isPointInConductiveZone(ag.x, ag.y)));
    }
  }
}
