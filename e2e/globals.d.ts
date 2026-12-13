// The game test hook, as exposed by frontend/src/game/test-hook.ts in test builds.
declare global {
  interface Window {
    __zappaloo?: {
      /** Opens the discovery log (GAME-59); set by the game page. */
      openDiscoveries?: () => void;
      game?: {
        activeScenes: () => string[];
        state: () =>
          | {
              mapId: string;
              x: number;
              y: number;
              direction: string;
              sparkles: number;
              walk: { marker: { x: number; y: number } | null; glow: number | null };
              glows: number;
              entries: number;
              view: { x: number; y: number; zoom: number; width: number; height: number };
              guests: {
                id: string;
                name: string;
                x: number;
                y: number;
                moving: boolean;
                bubble: boolean;
                talking: boolean;
              }[];
              npcs: {
                name: string;
                figure: string;
                x: number;
                y: number;
                moving: boolean;
                waving: boolean;
                tappable: boolean;
                bubble: boolean;
              }[];
              atmosphere: {
                banks: number;
                clouds: number;
                flyers: number;
                flight?: { x: number; y: number; path: "level" | "grid" };
              };
              tileAnimation: { objects: number; frames: number[]; sheetTiles: number };
              walls: number[];
              background: number;
              special: { rings: number; clouds: number; offsets: number[]; sparkles: number };
              sound: {
                on: boolean;
                audible: boolean;
                music: string | null;
                sounds: { name: string; gain: number; playing: boolean }[];
                loaded: string[];
                pickups: number;
                loadingSounds: number;
                flyer: { gain: number; playing: boolean };
              };
              drawOrder: {
                player: number;
                figureBase: number;
                faces: number[];
                objects: { id: number; depth: number }[];
                layers: number[];
              };
              silhouettes: { player: boolean; figures: number; marker: boolean };
            }
          | undefined;
        renderStack: () => { type: string; depth: number; width?: number }[];
        tallTiles: () => {
          x: number;
          y: number;
          top: number;
          bottom: number;
          cellBottom: number;
        }[];
        clickables: () => {
          name: string;
          x: number;
          y: number;
          ax: number;
          ay: number;
          hidden: boolean;
          reachable: boolean;
        }[];
        collectibles: () => {
          name: string;
          x: number;
          y: number;
          ax: number;
          ay: number;
          collected: boolean;
          /** Whether a quest hides it from the guest for now (QST-06). */
          hidden: boolean;
        }[];
        advance: (ms: number) => void;
        selectSpawn: (mapId: string, spawn: string) => void;
        setPaused: (paused: boolean) => void;
        setGuides: (guides: {
          collisions: boolean;
          borders: boolean;
          spawns: boolean;
          portals: boolean;
          grid: boolean;
          occlusion: boolean;
        }) => void;
        renderArtwork: (
          mapId: string,
          width: number,
          height: number,
          zoom?: number,
          nativeObjects?: boolean,
        ) => Promise<void>;
      };
    };
  }
}
export {};
