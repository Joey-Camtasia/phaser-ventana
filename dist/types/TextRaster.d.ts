import type { Bounds, VentanaBatch } from './Batch.js';
export declare function createTextRaster(font?: string): {
    context: CanvasRenderingContext2D;
    draw(bounds: Bounds, scale: number, repaint: boolean, paint: (context: CanvasRenderingContext2D) => void): void;
    paint(batch: VentanaBatch, bounds: Bounds, clip: Bounds): void;
};
