import type * as Three from "three";

export type Part = "laces" | "tongue" | "upper" | "lining" | "insole" | "midsole" | "outsole";
export const PARTS: Part[];
export interface Shoe3D {
  object: Three.Object3D;
  parts: Record<Part, Three.Object3D>;
  explode(apart: number): void;
  set(next: { upper?: "textile" | "plastic" | "leather"; builtFor?: "sport" | "casual"; band?: boolean }): void;
  edge(part: Part, yaw: number): number[];
  standOn(x: number, halfWide: number, halfDeep: number): void;
  dispose(): void;
}
export function makeShoe(three: typeof Three, options?: { url?: string }): Promise<Shoe3D>;
