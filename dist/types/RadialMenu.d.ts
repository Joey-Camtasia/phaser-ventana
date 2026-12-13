import type { VentanaBatch } from './Batch.js';
export declare const RADIAL_MENU_SIZE = 224;
export interface RadialMenuItem {
    readonly label: string;
    readonly color: string;
    readonly glyph: string;
}
export type RadialMenuItems = readonly [RadialMenuItem, RadialMenuItem, RadialMenuItem, RadialMenuItem];
export declare function radialMenuDirection(x: number, y: number): number;
export declare function radialMenuHit(x: number, y: number): number;
export declare function createRadialMenu(batch: VentanaBatch): {
    setItems(items: RadialMenuItems): void;
    draw(x: number, y: number, scale: number, selected: number): void;
};
