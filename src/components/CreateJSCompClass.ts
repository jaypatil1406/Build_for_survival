import type { ActivityState } from "../interface/storeInterface";
export interface CanvasModel {
  state: ActivityState;
  ready: boolean;
  error: boolean;
  fps: number;
  shutterMs: number;
  waterRange: { waterMin: number; waterMax: number };
  t: (key: string) => string;
}
export interface CanvasEngine {
  render(model: CanvasModel): void;
  destroy(): void;
}
declare global {
  interface Window {
    SurvivalPlantAssets: { ready: Promise<void> };
    BuildForSurvival: {
      create: (
        canvas: HTMLCanvasElement,
        onAction: (id: string, amount?: number) => void,
      ) => CanvasEngine;
    };
  }
}
export default class CreateJSCompClass {
  static create(
    canvas: HTMLCanvasElement,
    onAction: (id: string, amount?: number) => void,
  ) {
    return window.BuildForSurvival.create(canvas, onAction);
  }
}
