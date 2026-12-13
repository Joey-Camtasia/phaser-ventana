import type { Bounds, VentanaBatch } from './Batch.js';
export declare function createWindowDragSparks(): {
    move(bounds: Bounds, dx: number, dy: number, speed: number, now: number): void;
    advance(now: number): boolean;
    paint(batch: VentanaBatch, rgb: number, now: number): void;
    includeBounds(include: (bounds: Bounds, margin: number, scale: number) => void): void;
    clear(): void;
};
