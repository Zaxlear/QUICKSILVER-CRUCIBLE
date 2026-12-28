import Phaser from 'phaser';
import { BUNDLED_ROOM_CHUNKS } from 'virtual:qc-biome-chunks';
import { ALL_BIOME_IDS, BIOME_CATALOG } from '../data/biomes.data';
import { registerCruciblePipelines } from '../render/pipelines/PipelineRegistry';
import { CloudSync } from '../storage/CloudSyncCoordinator';
import { validateRoomChunkTemplate, type RoomChunkTemplate } from '../world/RoomChunkSchema';
import { registerHeroAnimations } from './ShowcaseStageBuilder';

/**
 * 资源预加载与着色器预注册场景（src/scenes/PreloadScene.ts）：
 * 节流并发（maxParallelDownloads = 4）加载法线图集与四大群落视差/瓦片，
 * 56 份房间切片模板已编译期直连零额外 HTTP 请求，避免浏览器并发峰值限流。
 */
export class PreloadScene extends Phaser.Scene {
  public constructor() {
    super({ key: 'PreloadScene' });
  }

  public preload(): void {
    this.load.maxParallelDownloads = 4;

    this.load.image('title_keyart', [
      '/assets/atlases/title_keyart.png',
      '/assets/atlases/title_keyart_n.png',
    ]);
    this.load.multiatlas('hero_atlas', '/assets/atlases/hero_atlas.json', '/assets/atlases');
    this.load.multiatlas('sanctum_hub_atlas', '/assets/atlases/sanctum_hub_atlas.json', '/assets/atlases');
    this.load.multiatlas('locomotion_fx_atlas', '/assets/atlases/locomotion_fx_atlas.json', '/assets/atlases');
    this.load.multiatlas('world_props_atlas', '/assets/atlases/world_props_atlas.json', '/assets/atlases');
    this.load.multiatlas('weapons_fx_atlas', '/assets/atlases/weapons_fx_atlas.json', '/assets/atlases');
    this.load.multiatlas('synergy_fx_atlas', '/assets/atlases/synergy_fx_atlas.json', '/assets/atlases');
    this.load.multiatlas('enemies_roster_atlas', '/assets/atlases/enemies_roster_atlas.json', '/assets/atlases');
    this.load.multiatlas('enemy_fx_atlas', '/assets/atlases/enemy_fx_atlas.json', '/assets/atlases');
    this.load.multiatlas('bosses_atlas', '/assets/atlases/bosses_atlas.json', '/assets/atlases');
    this.load.multiatlas('boss_fx_atlas', '/assets/atlases/boss_fx_atlas.json', '/assets/atlases');

    for (const biomeId of ALL_BIOME_IDS) {
      const spec = BIOME_CATALOG[biomeId];
      this.load.spritesheet({
        key: spec.tilesetKey,
        url: `/assets/tilemaps/${spec.tilesetKey}.png`,
        normalMap: `/assets/tilemaps/${spec.tilesetKey}_n.png`,
        frameConfig: { frameWidth: 16, frameHeight: 16 },
      });
      for (let i = 0; i < 5; i++) {
        this.load.image(`${spec.parallaxPrefix}${i}`, [
          `/assets/tilemaps/${spec.parallaxPrefix}${i}.png`,
          `/assets/tilemaps/${spec.parallaxPrefix}${i}_n.png`,
        ]);
      }
    }
  }

  public create(): void {
    registerCruciblePipelines(this.game);
    registerHeroAnimations(this);

    const validatedChunks: RoomChunkTemplate[] = [];
    for (const raw of BUNDLED_ROOM_CHUNKS) {
      validatedChunks.push(validateRoomChunkTemplate(raw));
    }
    this.registry.set('all_biome_chunks', validatedChunks);
    this.registry.set(
      'biome01_chunks',
      validatedChunks.filter((c) => c.biomePool.includes('biome_01_slag_retort'))
    );

    void CloudSync.waitUntilBootReady().then((resumeSnapshot) => {
      const activeSnap = resumeSnapshot && resumeSnapshot.lifecycleState === 'ACTIVE' ? resumeSnapshot : null;
      this.scene.start('TitleScene', { resumeSnapshot: activeSnap });
    });
  }
}
