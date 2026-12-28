/// <reference types="vite/client" />

declare module 'virtual:qc-inline-assets' {
  export const INLINE_UI_ASSETS: {
    readonly seal: string;
    readonly weaponIcons: string;
    readonly npcPortraits: string;
    readonly minimapIcons: string;
    readonly touchHud: string;
  };
}

declare module 'virtual:qc-biome-chunks' {
  export const BUNDLED_ROOM_CHUNKS: readonly unknown[];
}
