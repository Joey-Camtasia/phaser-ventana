import type { Bounds } from './Batch.js';
import type { VentanaWindow } from './Window.js';
export type VentanaViewportAnchor = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;
export interface VentanaWindowAnchor {
    readonly targetId: string;
    readonly side: 'top' | 'bottom' | 'left' | 'right';
    readonly align: 'start' | 'center' | 'end';
    readonly padding?: number;
    readonly offset?: number;
}
export declare function placeViewportAnchor(bounds: Bounds, anchor: VentanaViewportAnchor, margin: number, width: number, height: number): void;
export declare function placeWindowAnchors(windows: readonly VentanaWindow[], lookup: (id: string) => VentanaWindow | undefined, width: number, height: number): void;
export declare function clampWindowGroup(root: VentanaWindow, windows: readonly VentanaWindow[], width: number, height: number): void;
