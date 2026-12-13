import type { Bounds, VentanaBatch } from './Batch.js';
import { type VentanaMenuImage, type VentanaMenuLabelSpan } from './ContextMenuMedia.js';
import type { VentanaArtworkClip, VentanaThemeImage } from './WindowArtwork.js';
export type VentanaIcon = string | VentanaMenuImage;
export interface VentanaImage {
    readonly ready: boolean;
    readonly size: number;
    paint(batch: VentanaBatch, x: number, y: number, clip: Bounds, opacity?: number, displaySize?: number): void;
}
export interface VentanaLabel {
    readonly height: number;
    paint(batch: VentanaBatch, x: number, y: number, clip: Bounds): void;
}
export declare function createWindowIcons(invalidate: () => void): {
    prepareImage: (image: VentanaMenuImage) => VentanaImage;
    paintArtwork(batch: VentanaBatch, image: VentanaThemeImage, bounds: Bounds, fit: VentanaThemeImage['fit'], clipping?: VentanaArtworkClip): boolean;
    prepareLabel(spans: readonly VentanaMenuLabelSpan[], color: number): VentanaLabel;
    prepare(icon: VentanaIcon | undefined): void;
    paint(batch: VentanaBatch, icon: VentanaIcon, centerX: number, centerY: number, color: number, clip: Bounds): void;
    destroy(): void;
};
export type VentanaIcons = ReturnType<typeof createWindowIcons>;
