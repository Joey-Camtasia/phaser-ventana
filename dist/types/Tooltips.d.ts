import type { Bounds, VentanaBatch } from './Batch.js';
import { type ClayLayout } from './clayLayout.js';
import type { VentanaTheme } from './Theme.js';
import type { VentanaImage } from './WindowIcons.js';
export interface VentanaTooltipGroup {
    readonly color?: number;
    readonly heading?: string;
    readonly columns?: 1 | 2;
    readonly icons?: boolean;
    readonly rows: readonly {
        label: string;
        description?: string;
        icon?: VentanaImage;
    }[];
    readonly footer?: {
        text: string;
        color?: number;
    };
}
export interface VentanaTooltipContent {
    readonly title: string;
    readonly color?: number;
    readonly icon?: VentanaImage;
    readonly iconSize?: number;
    readonly value?: string;
    readonly lines: readonly {
        text: string;
        color?: number;
    }[];
    readonly groups?: readonly VentanaTooltipGroup[];
}
export interface VentanaTooltip {
    readonly key: string;
    read(): VentanaTooltipContent | null;
}
export declare function createVentanaTooltips(clay: ClayLayout, invalidate: () => void, readDelay?: () => number, theme?: VentanaTheme): {
    readonly bounds: Bounds | undefined;
    readonly title: string | undefined;
    track: (nextOwner: object, nextTarget: object | number, text: string | VentanaTooltip, nextX: number, nextY: number, immediate?: boolean) => void;
    clear: () => void;
    paint: (batch: VentanaBatch, viewWidth: number, viewHeight: number) => void;
};
