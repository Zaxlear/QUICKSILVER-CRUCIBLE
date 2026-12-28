/**
 * 5 层景深视差卷轴与动态光照合成器（src/world/ParallaxComposer.ts）。
 *
 * 严格遵循单向依赖铁律：通过轻量 IWorldDisplayRegistrar 接口注册渲染对象，
 * 零反向依赖 src/render、src/scenes 或 src/ui。
 */

import Phaser from 'phaser';
import { DepthLayer, LOGICAL_MAX_HEIGHT, LOGICAL_MAX_WIDTH } from '../core/Constants';
import { BIOME_01_SLAG_LIGHTING, type LightPresetId } from '../data/palette.data';

export interface IWorldDisplayRegistrar {
  registerWorldLit<T extends Phaser.GameObjects.GameObject>(obj: T): T;
  registerCrispOverlay<T extends Phaser.GameObjects.GameObject>(obj: T): T;
  unregister(obj: Phaser.GameObjects.GameObject): void;
  registerAmbientLight(cfg: {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly preset: LightPresetId;
    readonly radiusPx: number;
    readonly flickerAmplitude: number;
    readonly baseIntensity?: number;
  }): void;
  spawnLightFlash(
    worldX: number,
    worldY: number,
    colorNum: number,
    radiusPx: number,
    peakIntensity: number,
    durationMs: number
  ): void;
}

const PARALLAX_DEPTHS = [
  DepthLayer.PARALLAX_FAR,
  DepthLayer.PARALLAX_MID_FAR,
  DepthLayer.PARALLAX_MID,
  DepthLayer.PARALLAX_NEAR,
  DepthLayer.PARALLAX_FOREGROUND,
] as const;

export class ParallaxComposer {
  private readonly layers: Phaser.GameObjects.TileSprite[] = [];
  private readonly scrollFactors: readonly number[];
  private readonly registrar: IWorldDisplayRegistrar;
  private lastCamScrollX = NaN;
  private lastCamScrollY = NaN;
  private lastCamZoom = NaN;
  private viewW = 640;
  private viewH = 360;

  public constructor(
    scene: Phaser.Scene,
    registrar: IWorldDisplayRegistrar,
    texturePrefix = 'biome01_parallax_L',
    scrollFactors: readonly number[] = BIOME_01_SLAG_LIGHTING.parallaxScrollFactors
  ) {
    this.registrar = registrar;
    this.scrollFactors = scrollFactors;
    const initW = Math.min(LOGICAL_MAX_WIDTH, Math.max(320, Math.ceil(scene.scale.width)));
    const initH = Math.min(LOGICAL_MAX_HEIGHT, Math.max(240, Math.ceil(scene.scale.height)));

    for (let i = 0; i < 5; i++) {
      const layer = scene.add
        .tileSprite(initW * 0.5, initH * 0.5, initW, initH, `${texturePrefix}${i}`)
        .setScrollFactor(0)
        .setOrigin(0.5, 0.5)
        .setDepth(PARALLAX_DEPTHS[i]!);

      // Dead Cells 视觉前景/背景分层：背景层保持克制暗调与透明度，让 Light2D 实心瓦片与角色轮廓一目了然
      if (i === 0) {
        layer.setTint(0xa0aac4);
      } else if (i === 1) {
        layer.setAlpha(0.72).setTint(0x8a94b0);
      } else if (i === 2) {
        layer.setPipeline('Light2D').setAlpha(0.58);
      } else if (i === 3) {
        layer.setPipeline('Light2D').setAlpha(0.5);
      } else if (i === 4) {
        layer.setAlpha(0.32);
      }

      registrar.registerWorldLit(layer);
      this.layers.push(layer);
    }
    this.fitLayersToViewport(initW, initH, 1);
  }

  public syncWithCamera(camScrollX: number, camScrollY: number, camZoom = 1): void {
    const safeZoom = Math.max(0.75, camZoom || 1);
    if (
      Math.abs(camScrollX - this.lastCamScrollX) < 0.05 &&
      Math.abs(camScrollY - this.lastCamScrollY) < 0.05 &&
      Math.abs(safeZoom - this.lastCamZoom) < 0.002
    ) {
      return;
    }
    const zoomChanged = Math.abs(safeZoom - this.lastCamZoom) >= 0.002;
    this.lastCamScrollX = camScrollX;
    this.lastCamScrollY = camScrollY;
    this.lastCamZoom = safeZoom;
    const invZoom = 1 / safeZoom;
    for (let i = 0; i < this.layers.length; i++) {
      const factor = this.scrollFactors[i] ?? 0.2;
      const layer = this.layers[i]!;
      layer.tilePositionX = camScrollX * factor;
      // L0 不做纵向平铺滚动，杜绝平板/窄房出现“天空循环到地板下方”的穿帮
      layer.tilePositionY = i === 0 ? 0 : Math.max(-28, Math.min(28, camScrollY * factor * 0.1));
      if (zoomChanged) layer.setScale(invZoom);
    }
  }

  public resize(logicalWidth: number, logicalHeight: number): void {
    const w = Math.min(LOGICAL_MAX_WIDTH, Math.max(320, Math.ceil(logicalWidth)));
    const h = Math.min(LOGICAL_MAX_HEIGHT, Math.max(240, Math.ceil(logicalHeight)));
    this.fitLayersToViewport(w, h, Number.isFinite(this.lastCamZoom) ? this.lastCamZoom : 1);
  }

  private fitLayersToViewport(w: number, h: number, camZoom: number): void {
    this.viewW = w;
    this.viewH = h;
    const coverScale = h > 360 ? h / 360 : 1;
    const invZoom = 1 / Math.max(0.75, camZoom);
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i]!;
      layer.setPosition(this.viewW * 0.5, this.viewH * 0.5);
      layer.setSize(w, h);
      layer.setTileScale(coverScale, coverScale);
      layer.setScale(invZoom);
    }
  }

  public destroy(): void {
    for (const layer of this.layers) {
      this.registrar.unregister(layer);
      layer.destroy();
    }
    this.layers.length = 0;
  }
}
