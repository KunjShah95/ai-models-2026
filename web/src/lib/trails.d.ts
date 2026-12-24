export interface TrailsOptions {
  /** fourteen hex colours, in lane order */
  colors: string[];
  /** light only this lane; -1 or absent lights them all */
  focus?: number;
  /** where the horizon sits, 0 top to 1 bottom */
  horizon?: number;
  yaw?: number;
  /** where along the line to start, in seconds of travel */
  start?: number;
}
export interface Trails {
  leave(near: () => void, done: () => void): void;
  dispose(): void;
}
export function trails(canvas: HTMLCanvasElement, opts: TrailsOptions): Trails | null;
