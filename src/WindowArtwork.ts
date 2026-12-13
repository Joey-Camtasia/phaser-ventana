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

export function mergeWindowImages(base?: VentanaWindowImages | null, patch?: VentanaWindowImages | null) {
    if (patch === undefined) return base;
    if (!base || !patch) return patch;
    return { ...base, ...patch, frame: patch.frame === undefined ? base.frame
        : patch.frame === null || !base.frame ? patch.frame : { ...base.frame, ...patch.frame } };
}

export function paintWindowImage(batch: VentanaBatch, icons: VentanaIcons, image: ImageSlot | undefined,
    bounds: Bounds, fit: VentanaThemeImage['fit'] = 'stretch', clipping?: VentanaArtworkClip): boolean {
    if (!image || bounds.width <= 0 || bounds.height <= 0 || (image.opacity ?? 1) <= 0) return false;
    return icons.paintArtwork(batch, image, bounds, image.fit ?? fit, clipping);
}

export function paintWindowFrame(batch: VentanaBatch, icons: VentanaIcons, frame: VentanaFrameImages, bounds: Bounds): void {
    const { x, y, width, height } = bounds;
    const size = Math.min(frame.size ?? 8, width / 2, height / 2);
    if (!(size > 0)) return;
    const innerWidth = width - 2 * size, innerHeight = height - 2 * size;
    const right = x + width - size, bottom = y + height - size;
    paintWindowImage(batch, icons, frame.topLeft, { x, y, width: size, height: size });
    paintWindowImage(batch, icons, frame.top, { x: x + size, y, width: innerWidth, height: size });
    paintWindowImage(batch, icons, frame.topRight, { x: right, y, width: size, height: size });
    paintWindowImage(batch, icons, frame.left, { x, y: y + size, width: size, height: innerHeight });
    paintWindowImage(batch, icons, frame.right, { x: right, y: y + size, width: size, height: innerHeight });
    paintWindowImage(batch, icons, frame.bottomLeft, { x, y: bottom, width: size, height: size });
    paintWindowImage(batch, icons, frame.bottom, { x: x + size, y: bottom, width: innerWidth, height: size });
    paintWindowImage(batch, icons, frame.bottomRight, { x: right, y: bottom, width: size, height: size });
}
