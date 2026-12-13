import type { Bounds, VentanaBatch } from "./Batch.js";
export declare const UI_TEXT = 3891198719;
export declare const UI_MUTED = 2729362431;
export declare function uiColor(hex: string, fallback?: number): number;
export declare function bar(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: number, max: number, color: number, label?: string): void;
