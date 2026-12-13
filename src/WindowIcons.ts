import type { Bounds, VentanaBatch } from './Batch.js';
import { GLYPH_WIDTH } from './clayLayout.js';
import { createContextMenuMedia, type VentanaMenuImage, type VentanaMenuLabelSpan } from './ContextMenuMedia.js';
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

export function createWindowIcons(invalidate: () => void) {
    let media: ReturnType<typeof createContextMenuMedia> | undefined;
    const getMedia = () => media ??= createContextMenuMedia(invalidate, 2048);
    const icons = new WeakMap<VentanaMenuImage, VentanaImage>();
    const pictures = new Map<string, VentanaImage>();
    const labels = new Map<string, VentanaLabel>();

    function prepareImage(image: VentanaMenuImage): VentanaImage {
        const { url, source, size = 16, background, rounded, cornerRadius, pixelArt, invert } = image;
        const key = JSON.stringify([url, source?.x, source?.y, source?.width, source?.height, size, background, rounded, cornerRadius, pixelArt, invert]);
        const existing = pictures.get(key);
        if (existing) return existing;
        const atlas = getMedia();
        const picture = atlas.icon(image);
        const prepared: VentanaImage = {
            get ready() { return picture.ready; },
            size: picture.width,
            paint(batch, x, y, clip, opacity, displaySize) { atlas.paint(batch, picture, x, y, clip, rounded, opacity, cornerRadius, displaySize); },
        };
        pictures.set(key, prepared);
        return prepared;
    }

    return {
        prepareImage,
        paintArtwork(batch: VentanaBatch, image: VentanaThemeImage, bounds: Bounds, fit: VentanaThemeImage['fit'], clipping?: VentanaArtworkClip) {
            return getMedia().paintArtwork(batch, image, bounds, fit, clipping);
        },
        prepareLabel(spans: readonly VentanaMenuLabelSpan[], color: number): VentanaLabel {
            const key = JSON.stringify([spans, color]);
            const existing = labels.get(key);
            if (existing) return existing;
            const atlas = getMedia();
            const picture = atlas.text(spans, color);
            const label = {
                height: picture.height,
                paint(batch: VentanaBatch, x: number, y: number, clip: Bounds) { atlas.paint(batch, picture, x, y, clip); },
            };
            labels.set(key, label);
            return label;
        },
        prepare(icon: VentanaIcon | undefined) {
            if (typeof icon !== 'object' || icons.has(icon)) return;
            icons.set(icon, prepareImage({ ...icon, size: 16 }));
        },
        paint(batch: VentanaBatch, icon: VentanaIcon, centerX: number, centerY: number, color: number, clip: Bounds) {
            if (typeof icon === 'string') batch.text(icon, centerX - [...icon].length * GLYPH_WIDTH / 2, centerY - 8, color, clip);
            else {
                icons.get(icon)?.paint(batch, centerX - 8, centerY - 8, clip, (color & 255) / 255);
            }
        },
        destroy() { media?.destroy(); },
    };
}

export type VentanaIcons = ReturnType<typeof createWindowIcons>;
