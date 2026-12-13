import type { Bounds } from './Batch.js';
export interface PageArt {
    url: string;
    treatment?: 'vignette' | 'shade';
    zoom?: number;
}
export declare function createPageArt(invalidate: () => void): {
    image: (url: string) => HTMLImageElement;
    paint(context: CanvasRenderingContext2D, source: HTMLImageElement, bounds: Bounds, clip: Bounds, art: PageArt, radius: number): void;
};
