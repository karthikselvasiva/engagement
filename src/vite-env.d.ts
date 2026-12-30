/// <reference types="vite/client" />

declare module 'virtual:local-music' {
  export interface LocalMusicTrack {
    title: string;
    url: string;
    fileName: string;
  }
  export const LOCAL_MUSIC_PLAYLIST: LocalMusicTrack[];
}
