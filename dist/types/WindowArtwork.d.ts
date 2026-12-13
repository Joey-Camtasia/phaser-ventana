import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaIcons } from './WindowIcons.js';
export interface VentanaThemeImage {
    readonly url: string;
    readonly source?: Readonly<Bounds>;
    readonly fit?: 'stretch' | 'contain' | 'cover';
    readonly opacity?: number;
}
export interface VentanaButtonImage extends VentanaThemeImage {
    readonly replaceGlyph?: boolean;
}
export interface VentanaArtworkClip {
    readonly clip?: Bounds;
    readonly radius?: number;
}
type ImageSlot = VentanaThemeImage | null;
type ButtonSlot = VentanaButtonImage | null;
export interface VentanaFrameImages {
    readonly size?: number;
    readonly topLeft?: ImageSlot;
    readonly top?: ImageSlot;
    readonly topRight?: ImageSlot;
    readonly left?: ImageSlot;
    readonly right?: ImageSlot;
    readonly bottomLeft?: ImageSlot;
    readonly bottom?: ImageSlot;
    readonly bottomRight?: ImageSlot;
}
export interface VentanaWindowImages {
    readonly window?: ImageSlot;
    readonly header?: ImageSlot;
    readonly title?: ImageSlot;
    readonly body?: ImageSlot;
    readonly content?: ImageSlot;
    readonly close?: ButtonSlot;
    readonly minimize?: ButtonSlot;
    readonly maximize?: ButtonSlot;
    readonly restore?: ButtonSlot;
    readonly headerAction?: ButtonSlot;
    readonly frame?: VentanaFrameImages | null;
}
export declare function mergeWindowImages(base?: VentanaWindowImages | null, patch?: VentanaWindowImages | null): VentanaWindowImages | null | undefined;
export declare function paintWindowImage(batch: VentanaBatch, icons: VentanaIcons, image: ImageSlot | undefined, bounds: Bounds, fit?: VentanaThemeImage['fit'], clipping?: VentanaArtworkClip): boolean;
export declare function paintWindowFrame(batch: VentanaBatch, icons: VentanaIcons, frame: VentanaFrameImages, bounds: Bounds): void;
export {};
