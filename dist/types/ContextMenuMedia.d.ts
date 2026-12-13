import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaArtworkClip, VentanaThemeImage } from './WindowArtwork.js';
export interface VentanaMenuImage {
    readonly url: string;
    readonly source?: Bounds;
    readonly size?: number;
    readonly background?: number;
    readonly rounded?: boolean;
    readonly cornerRadius?: number;
    readonly pixelArt?: boolean;
    readonly invert?: boolean;
}
export interface VentanaMenuLabelSpan {
    readonly text: string;
    readonly color?: number;
}
type Picture = {
    source: Bounds;
    width: number;
    height: number;
    ready: boolean;
};
export declare const MENU_ICON_SIZE = 16;
export declare function createContextMenuMedia(invalidate: () => void, sheetWidth?: number): {
    icon: (options: VentanaMenuImage) => Picture;
    text: (spans: readonly VentanaMenuLabelSpan[], color: number) => Picture;
    paintArtwork: (batch: VentanaBatch, options: VentanaThemeImage, bounds: Bounds, fit: VentanaThemeImage['fit'], clipping?: VentanaArtworkClip) => boolean;
    destroy(): void;
    paint(batch: VentanaBatch, picture: Picture, x: number, y: number, clip: Bounds, rounded?: boolean, opacity?: number, cornerRadius?: number, displaySize?: number): void;
};
export {};
