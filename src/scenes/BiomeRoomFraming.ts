/**
 * 房间与过渡走廊镜头边界计算及调试遥测组装器（src/scenes/BiomeRoomFraming.ts）。
 */

import Phaser from 'phaser';
import { TILE_SIZE_PX } from '../core/Constants';
import { EventBus } from '../core/EventBus';
import { unionCameraBounds } from '../render/CameraDirectorMath';
import type { CameraRig, WorldCameraBounds } from '../render/CameraRig';
import type { ActiveCameraPostFXBundle } from '../render/pipelines/PipelineRegistry';
import type { GeneratedBiomeDag } from '../world/DagBiomeGenerator';
import type { PlacedRoomNode, StitchedCorridorBridge } from '../world/DoorSocketStitcher';
import type { TeleporterNetwork } from '../world/TeleporterNetwork';
import type { ShowcaseShaderController } from './ShowcaseShaderController';

export interface BiomeDagDebugTelemetry {
  readonly biomeId: string;
  readonly seed: number;
  readonly currentRoomId: string;
  readonly activatedSteleIds: readonly string[];
  readonly unlockedRunes: readonly string[];
  readonly nodes: readonly {
    readonly nodeId: string;
    readonly role: string;
    readonly chunkId: string;
    readonly centerPx: { readonly x: number; readonly y: number };
    readonly stelePx: { readonly x: number; readonly y: number } | null;
  }[];
}

export function computeRoomBoundsPx(node: PlacedRoomNode): WorldCameraBounds {
  return {
    minX: node.worldTileX * TILE_SIZE_PX,
    minY: node.worldTileY * TILE_SIZE_PX,
    maxX: (node.worldTileX + node.chunk.widthTiles) * TILE_SIZE_PX,
    maxY: (node.worldTileY + node.chunk.heightTiles) * TILE_SIZE_PX,
  };
}

function computeBridgeUnionBounds(
  br: StitchedCorridorBridge,
  dag: GeneratedBiomeDag
): WorldCameraBounds {
  const bx0 = br.worldTileX * TILE_SIZE_PX;
  const by0 = br.worldTileY * TILE_SIZE_PX;
  const bx1 = (br.worldTileX + br.widthTiles) * TILE_SIZE_PX;
  const by1 = (br.worldTileY + br.heightTiles) * TILE_SIZE_PX;
  let merged: WorldCameraBounds = { minX: bx0, minY: by0, maxX: bx1, maxY: by1 };
  const fromNode = dag.nodes.find((n) => n.nodeId === br.fromNodeId);
  const toNode = dag.nodes.find((n) => n.nodeId === br.toNodeId);
  if (fromNode) merged = unionCameraBounds(merged, computeRoomBoundsPx(fromNode));
  if (toNode) merged = unionCameraBounds(merged, computeRoomBoundsPx(toNode));
  return merged;
}

export function stepRoomAndCorridorFraming(
  px: number,
  py: number,
  dag: GeneratedBiomeDag,
  cameraRig: CameraRig,
  teleporters: TeleporterNetwork,
  crossedBridges: Set<string>,
  onSafeCheckpoint: (x: number, y: number) => void
): boolean {
  const checkY = py - 8;

  // 先检测走廊与门廊 56px 过渡缓冲区：进入任意已连接桥段或门洞时，无缝使用 A ∪ Bridge ∪ B 联合边界，彻底根治过门镜头鞭打！
  for (const br of dag.bridges) {
    const bx0 = br.worldTileX * TILE_SIZE_PX;
    const by0 = br.worldTileY * TILE_SIZE_PX;
    const bx1 = (br.worldTileX + br.widthTiles) * TILE_SIZE_PX;
    const by1 = (br.worldTileY + br.heightTiles) * TILE_SIZE_PX;
    const padX = br.direction === 'EAST' || br.direction === 'WEST' ? 56 : 16;
    const padY = br.direction === 'NORTH' || br.direction === 'SOUTH' ? 56 : 16;
    if (px >= bx0 - padX && px <= bx1 + padX && checkY >= by0 - padY && checkY <= by1 + padY) {
      cameraRig.transitionWorldBounds(computeBridgeUnionBounds(br, dag), false);
      if (px >= bx0 - 8 && px <= bx1 + 8 && checkY >= by0 - 8 && checkY <= by1 + 8 && !crossedBridges.has(br.bridgeId)) {
        crossedBridges.add(br.bridgeId);
        onSafeCheckpoint(br.checkpointWorldX, br.checkpointWorldY);
        EventBus.emit('world:checkpoint_reached', {
          roomId: br.toNodeId,
          checkpointId: br.bridgeId,
        });
      }
      // 依然触发房间进入事件（用于小地图与存档点更新）
      for (const node of dag.nodes) {
        const b = computeRoomBoundsPx(node);
        if (px >= b.minX && px <= b.maxX && checkY >= b.minY && checkY <= b.maxY) {
          if (teleporters.markRoomEntered(node)) {
            onSafeCheckpoint(px, py);
            EventBus.emit('world:room_entered', { biomeId: dag.biomeId, roomId: node.nodeId, role: node.chunk.role });
            return true;
          }
          break;
        }
      }
      return false;
    }
  }

  for (const node of dag.nodes) {
    const b = computeRoomBoundsPx(node);
    if (px >= b.minX && px <= b.maxX && checkY >= b.minY && checkY <= b.maxY) {
      cameraRig.transitionWorldBounds(b, false);
      if (teleporters.markRoomEntered(node)) {
        onSafeCheckpoint(px, py);
        EventBus.emit('world:room_entered', {
          biomeId: dag.biomeId,
          roomId: node.nodeId,
          role: node.chunk.role,
        });
        return true;
      }
      return false;
    }
  }
  return false;
}

export function stepTeleporterWarpFraming(
  dtSec: number,
  px: number,
  py: number,
  dag: GeneratedBiomeDag,
  teleporters: TeleporterNetwork,
  heroSprite: Phaser.GameObjects.Sprite,
  shaderCtrl: ShowcaseShaderController,
  cameraRig: CameraRig,
  postFx: ActiveCameraPostFXBundle,
  snapPlayerTo: (nx: number, ny: number) => void,
  onCheckpoint: (sx: number, sy: number) => void
): boolean {
  return teleporters.stepFixed(dtSec, px, py, (nodeId, wx, wy, t) => {
    heroSprite.setAlpha(t < 0.52 ? 0.2 : 1.0);
    shaderCtrl.setPlayerParryShield(t < 0.85);
    cameraRig.setFocus(wx, wy - 30, t >= 0.52 && t < 0.58);
    if (t >= 0.52) {
      snapPlayerTo(wx, wy);
      const node = dag.nodes.find((n) => n.nodeId === nodeId);
      if (node) {
        cameraRig.transitionWorldBounds(computeRoomBoundsPx(node), true);
        onCheckpoint(wx, wy);
      }
      if (t >= 0.96) {
        shaderCtrl.setPlayerParryShield(false);
        heroSprite.setAlpha(1.0);
        cameraRig.triggerZoomPunch(0.05);
        postFx.chromaticImpact.triggerPulse(0.32, wx, wy - 18, cameraRig.worldMainCam);
      }
    }
  });
}

export function buildBiomeDagDebugTelemetry(
  dag: GeneratedBiomeDag,
  currentRoomId: string,
  activatedSteleIds: readonly string[],
  unlockedRunes: readonly string[]
): BiomeDagDebugTelemetry {
  return {
    biomeId: dag.biomeId,
    seed: dag.seed,
    currentRoomId,
    activatedSteleIds,
    unlockedRunes,
    nodes: dag.nodes.map((n) => ({
      nodeId: n.nodeId,
      role: n.chunk.role,
      chunkId: n.chunk.chunkId,
      centerPx: {
        x: (n.worldTileX + n.chunk.widthTiles * 0.5) * TILE_SIZE_PX,
        y: (n.worldTileY + n.chunk.heightTiles - 4) * TILE_SIZE_PX,
      },
      stelePx: n.chunk.teleporterTilePos
        ? {
            x: (n.worldTileX + n.chunk.teleporterTilePos.tileX) * TILE_SIZE_PX + 8,
            y: (n.worldTileY + n.chunk.teleporterTilePos.tileY + 1) * TILE_SIZE_PX,
          }
        : null,
    })),
  };
}
