import { h, render } from 'preact';
import './styles/global.css';
import { AudioDirector } from './audio/AudioDirector';
import { GameApp } from './core/GameApp';
import {
  requestHighEntropyDeviceHints,
  sampleBrowserViewport,
} from './render/BrowserViewportSampler';
import {
  applyStagePresentation,
  tryLockNativeLandscape,
} from './render/StagePresentationController';
import { buildViewportSnapshot } from './render/ViewportScaler';
import { BiomeRunScene } from './scenes/BiomeRunScene';
import { BootScene } from './scenes/BootScene';
import { BossArenaScene } from './scenes/BossArenaScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SanctumHubScene } from './scenes/SanctumHubScene';
import { TitleScene } from './scenes/TitleScene';
import { CloudSync } from './storage/CloudSyncCoordinator';
import { UiOverlayRoot } from './ui/UiOverlayRoot';

function registerPwaServiceWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (reg.active) CloudSync.setPwaSwReady(true);
        void navigator.serviceWorker.ready.then(() => CloudSync.setPwaSwReady(true));
      })
      .catch(() => {
        /* 非 HTTPS 或开发模式下优雅跳过 */
      });
  });
}

function bootstrapCrucibleApp(): void {
  const stageContainer = document.getElementById('app-stage');
  const uiContainer = document.getElementById('ui-root');
  const gameContainer = document.getElementById('game-root');

  if (!uiContainer || !gameContainer) {
    throw new Error('Missing #game-root or #ui-root mount container in index.html');
  }

  let deviceHints: { readonly uaModel?: string; readonly uaPlatform?: string } = {};
  const sampleViewport = () => {
    const sample = sampleBrowserViewport(window, deviceHints);
    return buildViewportSnapshot(
      sample.physicalWidth,
      sample.physicalHeight,
      sample.dpr,
      sample.env
    );
  };

  // 首帧挂载前立刻同步舞台旋转与硬件避让安全区，杜绝竖屏开屏闪烁
  const initialViewport = sampleViewport();
  applyStagePresentation(stageContainer, initialViewport);
  tryLockNativeLandscape();

  const audioDirector = new AudioDirector();
  audioDirector.mount(window);

  // 先挂载独立 Preact UI 覆盖层，确保零延迟接收双轨云存档与场景广播
  render(
    h(UiOverlayRoot, {
      initialViewport,
    }),
    uiContainer
  );

  void CloudSync.bootstrap(window);
  registerPwaServiceWorker();

  const app = new GameApp({
    parentId: 'game-root',
    stageElementId: 'app-stage',
    scenes: [BootScene, PreloadScene, TitleScene, SanctumHubScene, BiomeRunScene, BossArenaScene],
    sampleViewportSnapshot: sampleViewport,
    applyStagePresentation,
    tryLockNativeLandscape,
  });

  // 异步拉取 Android Chrome 高熵 Client Hints 型号（突破 UA-Reduction 冻结），精准细化挖空摄像头避让
  requestHighEntropyDeviceHints((hints) => {
    deviceHints = hints;
    app.refreshViewport();
  });
}

bootstrapCrucibleApp();
