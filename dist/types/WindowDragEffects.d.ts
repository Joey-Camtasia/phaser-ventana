import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaDragAnimation, VentanaTheme } from './Theme.js';
import type { VentanaWindow } from './Window.js';
export declare function createWindowDragEffects(): {
    move: (entry: VentanaWindow, previousX: number, previousY: number, grab: {
        x: number;
        y: number;
    }, now: number, animation: Exclude<VentanaDragAnimation, 'off'>) => void;
    release: (entry: VentanaWindow, now: number, commit: boolean) => boolean;
    advance: (now: number, enabled: boolean) => boolean;
    paint: (entry: VentanaWindow, batch: VentanaBatch, theme: VentanaTheme, now: number) => void;
    clear: () => void;
    includeBounds(include: (bounds: Bounds, margin: number, scale: number) => void): void;
};
