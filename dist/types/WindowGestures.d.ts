import type { Bounds } from './Batch.js';
import type { VentanaControl, VentanaPointer, VentanaPointerPhase, VentanaWindow } from './Window.js';
export declare function createWindowGestures(pointAt: (entry: VentanaWindow, bounds: Bounds, x: number, y: number) => VentanaPointer): {
    readonly active: boolean;
    start(entry: VentanaWindow, hit: {
        bounds: Bounds;
        control: VentanaControl;
        pointer: VentanaPointer;
    }, event: PointerEvent): boolean;
    dispatch(event: PointerEvent, phase: VentanaPointerPhase): boolean;
    cancel(entry?: VentanaWindow): void;
    cancelHidden(): void;
};
