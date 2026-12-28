import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIXED_STEP_SEC } from '../../src/core/ClockController';
import { DeterministicRng } from '../../src/core/DeterministicRng';
import { AFFIX_BY_ID, AFFIX_CATALOG, type AffixId } from '../../src/data/affixes.data';
import { ALL_BIOME_IDS } from '../../src/data/biomes.data';
import { BIOME_DAG_CONFIGS } from '../../src/data/runes.data';
import { DEFAULT_STARTER_MUTATIONS } from '../../src/data/storage.data';
import type { EnemyStepContext } from '../../src/entities/enemies/BaseEnemy';
import { FurnaceWardenBoss } from '../../src/entities/enemies/bosses/FurnaceWardenBoss';
import { GrandAlchemistBoss } from '../../src/entities/enemies/bosses/GrandAlchemistBoss';
import { PlayerEntity } from '../../src/entities/player/PlayerEntity';
import { PlayerInventory } from '../../src/entities/player/PlayerInventory';
import { PlayerStats } from '../../src/entities/player/PlayerStats';
import { rollDeterministicAffixIds } from '../../src/entities/player/WeaponCompareProjection';
import { ActionMap } from '../../src/input/ActionMap';
import { GamepadProvider } from '../../src/input/GamepadProvider';
import { KeyboardMouseProvider } from '../../src/input/KeyboardMouseProvider';
import { TouchVirtualPadProvider } from '../../src/input/TouchVirtualPadProvider';
import {
  clampCameraScrollWithCentering,
  computeBossTheatricalFrame,
  createActionCameraState,
  snapActionCameraState,
  stepActionCameraFollow,
  unionCameraBounds,
} from '../../src/render/CameraDirectorMath';
import { buildViewportSnapshot } from '../../src/render/ViewportScaler';
import { CombatLootSpawner } from '../../src/world/CombatLootSpawner';
import { generateBiomeDag } from '../../src/world/DagBiomeGenerator';
import type { RoomChunkTemplate } from '../../src/world/RoomChunkSchema';

function loadAllRoomChunks(): RoomChunkTemplate[] {
  const dir = path.join(process.cwd(), 'public/assets/tilemaps/chunks');
  const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')) as { chunks: string[] };
  return idx.chunks.map((cid) => JSON.parse(fs.readFileSync(path.join(dir, `${cid}.json`), 'utf8')) as RoomChunkTemplate);
}

function makeBossStepCtx(
  boss: FurnaceWardenBoss | GrandAlchemistBoss,
  playerX: number,
  playerY: number,
  onStrike?: (dmg: number, parriable: boolean) => void
): EnemyStepContext {
  return {
    dtSec: FIXED_STEP_SEC,
    dtMs: FIXED_STEP_SEC * 1000,
    playerX,
    playerY,
    playerFacing: 1,
    playerStealthed: false,
    solidRects: [],
    roomAllies: [boss],
    onStrikePlayer: (dmg, _dir, parriable) => onStrike?.(dmg, parriable),
    onSpawnProjectile: () => {},
    onSpawnAcidOrFireHazard: () => {},
    onDrawGroundEffect: () => {},
  };
}

describe('Overhaul Regression Suite — Camera Director, Boss Choreography & Global Balance', () => {
  it('verifies CameraDirectorMath: deadzone, ground-anchored vertical snap, narrow centering, union bounds & Boss framing', () => {
    const cam = createActionCameraState();
    snapActionCameraState(cam, 200, 268);

    // 1. Horizontal deadzone (±14px): micro movement within ±10px does not move anchorX
    stepActionCameraFollow(cam, { x: 209, y: 300, vx: 0, vy: 0, facing: 1, isGrounded: true, lookDownHeld: false }, 0.016);
    expect(cam.anchorX).toBe(200);
    stepActionCameraFollow(cam, { x: 240, y: 300, vx: 160, vy: 0, facing: 1, isGrounded: true, lookDownHeld: false }, 0.1);
    expect(cam.anchorX).toBe(226);

    // 2. Ground-anchored vertical platform snap: small jump (36px) keeps groundAnchorY steady
    const groundYBeforeJump = cam.groundAnchorY;
    stepActionCameraFollow(cam, { x: 240, y: 264, vx: 0, vy: -180, facing: 1, isGrounded: false, lookDownHeld: false }, 0.05);
    expect(cam.groundAnchorY).toBeCloseTo(groundYBeforeJump, 3);

    // 3. Narrow-room centering: 320px room in 640px viewport centers around midpoint (160)
    const centered = clampCameraScrollWithCentering(80, 140, 640, 360, 1.0, { minX: 0, minY: 0, maxX: 320, maxY: 240 });
    expect(centered.scrollX).toBeCloseTo(160 - 320, 4);
    expect(centered.scrollY).toBeCloseTo(120 - 180, 4);

    // 4. Union room bounds covers both rooms cleanly during doorway crossing
    expect(unionCameraBounds({ minX: 0, minY: 0, maxX: 400, maxY: 300 }, { minX: 380, minY: -80, maxX: 820, maxY: 320 }))
      .toEqual({ minX: 0, minY: -80, maxX: 820, maxY: 320 });

    // 5. Boss theatrical framing pulls zoom out when separated and tightens up close
    const closeFrame = computeBossTheatricalFrame({ playerX: 280, playerY: 288, bossX: 360, bossY: 288, arenaFloorY: 288, viewWidth: 640 });
    const wideFrame = computeBossTheatricalFrame({ playerX: 120, playerY: 288, bossX: 640, bossY: 288, arenaFloorY: 288, viewWidth: 640 });
    expect(closeFrame.targetZoom).toBeGreaterThan(wideFrame.targetZoom);
    expect(wideFrame.targetZoom).toBeCloseTo(0.94, 2);
  });

  it('verifies Boss 1 (Sulfur) roar grate pause, M4 twin waves & poise HUD; Boss 2 (Paracelsus) P3 RIPPLE_WARN before BLADE_ERUPT', () => {
    let sulfurWaveCount = 0;
    const sulfur = new FurnaceWardenBoss(null, null, null, {
      x: 560, y: 416, minX: 80, maxX: 740,
      arenaCallbacks: { onSpawnSulfurWave: () => { sulfurWaveCount += 1; } },
    });
    expect(sulfur.buildBossHudSnapshot().maxPoise).toBeGreaterThan(0);

    // Long-range engagement in P1 executes parabolic M4 leap & spawns twin jumpable flame waves
    for (let t = 0; t < 200; t++) sulfur.stepFixed(makeBossStepCtx(sulfur, 140, 416), 0);
    expect(sulfurWaveCount).toBeGreaterThanOrEqual(2);

    // Trigger Phase 2 roar -> grates must immediately pause to IDLE
    sulfur.forcePhase2ForTest();
    sulfur.stepFixed(makeBossStepCtx(sulfur, 200, 416), 0);
    expect(sulfur.phase).toBe(2);
    expect(sulfur.gratePhase).toBe('IDLE');

    // Boss 2 Phase 3: verify RIPPLE_WARN strictly precedes BLADE_ERUPT and A6 WARN precedes parriable thrust
    let sawRippleWarn = false;
    let sawBladeErupt = false;
    let sawA6YellowWarn = false;
    let a6ParriableHits = 0;
    const para = new GrandAlchemistBoss(null, null, null, {
      x: 460, y: 416, minX: 80, maxX: 740,
      arenaCallbacks: {
        onSyncQuicksilverBlades: (wave) => {
          if (!wave) return;
          if (wave.state === 'RIPPLE_WARN') sawRippleWarn = true;
          if (wave.state === 'BLADE_ERUPT') {
            expect(sawRippleWarn).toBe(true);
            sawBladeErupt = true;
          }
        },
      },
    });
    expect(para.buildBossHudSnapshot().maxPoise).toBeGreaterThan(0);
    para.awakenPhase3Alkahest();
    for (let t = 0; t < 1800; t++) {
      para.stepFixed(
        makeBossStepCtx(para, 220, 416, (_dmg, parriable) => {
          if (parriable) {
            expect(sawA6YellowWarn).toBe(true);
            a6ParriableHits += 1;
          }
        }),
        0
      );
      if (para.telegraph === 'YELLOW_PARRIABLE') sawA6YellowWarn = true;
    }
    expect(sawRippleWarn).toBe(true);
    expect(sawBladeErupt).toBe(true);
    expect(a6ParriableHits).toBeGreaterThanOrEqual(3);
  });

  it('verifies Step 6 loot quotas, affix gating, Arc Staff cadence, passive ammo regen, Forge exploit fix & Gastronomy distill', () => {
    // 1. Exact guaranteed scroll quota across all 4 biomes + floor weapon drop
    const library = loadAllRoomChunks();
    for (const biomeId of ALL_BIOME_IDS) {
      const cfg = BIOME_DAG_CONFIGS[biomeId];
      const dag = generateBiomeDag(new DeterministicRng(202607), biomeId, library);
      const spawner = new CombatLootSpawner(null, null, dag, new PlayerInventory(), new DeterministicRng(202607));
      expect(spawner.scrollDrops.length).toBe(cfg.guaranteedMainScrolls + cfg.guaranteedDualScrolls);
      expect(spawner.weaponDrops.length).toBeGreaterThanOrEqual(1);
    }

    // 2. No dead DEPLOY_OR_THROWN weapon affixes & LEGENDARY affixes strictly gated to Tier III+ DOUBLE_PLUS/S
    const rng = new DeterministicRng(9001);
    const inv = new PlayerInventory();
    for (let i = 0; i < 60; i++) {
      const earlyWpn = inv.rollWeaponInstance(rng, 'wpn_rust_scalpel', 'I', 'PLUS');
      for (const afx of earlyWpn.affixIds) {
        const spec = AFFIX_BY_ID[afx as AffixId];
        expect(spec.rarity).not.toBe('LEGENDARY');
        expect(spec.slotFilter).not.toBe('DEPLOY_OR_THROWN');
      }
      const lateAffixes = rollDeterministicAffixIds(rng, AFFIX_CATALOG, 'S', 'IV');
      expect(new Set(lateAffixes).size).toBe(lateAffixes.length);
    }

    // 3. Passive Boss-safe ranged ammo regen recovers arrows over time
    inv.equipToSlot('secondary', inv.rollWeaponInstance(rng, 'wpn_clockwork_repeater', 'II', 'BASE'));
    while (inv.tryConsumeBowArrow()) { /* empty quiver */ }
    expect(inv.bowAmmoLeft).toBe(0);
    for (let i = 0; i < 120; i++) inv.stepAmmoRegen(FIXED_STEP_SEC); // 1.0s > 0.9s crossbow regen
    expect(inv.bowAmmoLeft).toBeGreaterThanOrEqual(1);

    // 4. Arc Staff repeat cadence is 22 ticks (183ms), NOT 12/s spam
    const vp = buildViewportSnapshot(1920, 1080, 1);
    const kbm = new KeyboardMouseProvider(null);
    const am = new ActionMap(vp, { keyboardMouse: kbm, gamepad: new GamepadProvider(() => []), touchPad: new TouchVirtualPadProvider(vp, null) });
    const pStats = new PlayerStats();
    const pInv = new PlayerInventory();
    pInv.equipToSlot('primary', pInv.rollWeaponInstance(rng, 'wpn_voltaic_arc_staff', 'I', 'BASE'));
    const player = new PlayerEntity({
      spawnX: 160, spawnY: 0, input: am, stats: pStats, inventory: pInv,
      world: { solidRects: [{ x: 0, y: 0, w: 600, h: 32 }], oneWayPlatforms: [], climbableWalls: [] },
    });
    kbm.injectKey('KeyJ', true);
    let activeStarts = 0;
    let prevActive = false;
    for (let t = 0; t < 120; t++) {
      am.sampleFixedTick();
      player.fixedUpdate(FIXED_STEP_SEC);
      const nowActive = player.ctx.isAttackHitboxActive;
      if (nowActive && !prevActive) activeStarts++;
      prevActive = nowActive;
    }
    expect(activeStarts).toBeGreaterThanOrEqual(4);
    expect(activeStarts).toBeLessThanOrEqual(6);

    // 5. 1-Ichor Forge exploit blocked for discrete upgrades & formerly orphaned 4 mutations in starter pool
    pStats.ichor = 1;
    expect(pInv.loadout.investForgeIchor('upg_flask_tier', pStats, 1)).toBe(0);
    expect(DEFAULT_STARTER_MUTATIONS).toContain('mut_barbed_tips');
    expect(DEFAULT_STARTER_MUTATIONS).toContain('mut_support_resonance');

    // 6. Gastronomy full-HP flask distill allowed only when allowFullHpDistill=true
    pStats.resetFullHealth();
    expect(pStats.tryDrinkElixirFlask(1.0, false)).toBe(0);
    expect(pStats.flaskCharges).toBe(pStats.maxFlaskCharges);
    pStats.tryDrinkElixirFlask(1.0, true);
    expect(pStats.flaskCharges).toBe(pStats.maxFlaskCharges - 1);
  });
});
