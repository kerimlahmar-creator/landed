import type { Object3D, PerspectiveCamera, WebGLRenderer } from "three";
import type { Part, Shoe3D } from "./shoe.js";

export interface Stage {
  renderer: WebGLRenderer;
  camera: PerspectiveCamera;
  view: {
    yaw: number;
    apart: number;
    w: number;
    h: number;
    place: ((apart: number) => { scale: number; lean: number; tall: number; x: number; ground: number; lid: { wide: number; deep: number; x: number } }) | null;
  };
  put(shoe: Shoe3D): void;
  draw(): void;
  size(w: number, h: number, ratio?: number): void;
  where(part: Part, point: number[]): { x: number; y: number };
  resting(): boolean;
  onRest?: () => void;
  dispose(): void;
}
export function makeStage(canvas: HTMLCanvasElement, options?: { onFrame?: (stage: Stage) => void }): Stage;
export type { Object3D };
