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

type Picture = { source: Bounds; width: number; height: number; ready: boolean };
type Artwork = { picture?: Picture; scaleX: number; scaleY: number; width: number; height: number };

const SCALE = 2;
const SHEET_WIDTH = 1024;
export const MENU_ICON_SIZE = 16;
const TEXT_HEIGHT = 20;

function colorString(color: number): string {
    return `#${(color >>> 0).toString(16).padStart(8, '0')}`;
}

export function createContextMenuMedia(invalidate: () => void, sheetWidth = SHEET_WIDTH) {
    const canvas = document.createElement('canvas');
    canvas.width = sheetWidth;
    canvas.height = 64;
    const context = canvas.getContext('2d')!;
    const images = new Map<string, HTMLImageElement>();
    const loads = new AbortController();
    let nextX = 1, nextY = 1, rowHeight = 0;
    let revision = 0;
    const artwork = new Map<string, Artwork>();

    function reserve(width: number, height: number): Picture {
        if (nextX + width + 1 > canvas.width) {
            nextX = 1;
            nextY += rowHeight + 2;
            rowHeight = 0;
        }
        if (nextY + height + 1 > canvas.height) {
            const old = context.getImageData(0, 0, canvas.width, canvas.height);
            canvas.height = Math.max(canvas.height * 2, nextY + height + 1);
            context.putImageData(old, 0, 0);
        }
        const picture = { source: { x: nextX, y: nextY, width, height }, width: width / SCALE, height: height / SCALE, ready: false };
        nextX += width + 2;
        rowHeight = Math.max(rowHeight, height);
        return picture;
    }

    function text(spans: readonly VentanaMenuLabelSpan[], color: number): Picture {
        const font = '600 26px Inter, system-ui, sans-serif';
        context.font = font;
        const widths = spans.map(span => context.measureText(span.text).width);
        const width = Math.min(SHEET_WIDTH - 2, 2 + Math.ceil(widths.reduce((sum, span) => sum + span, 0)));
        const picture = reserve(width, TEXT_HEIGHT * SCALE);
        const source = picture.source;
        context.save();
        context.beginPath();
        context.rect(source.x, source.y, source.width, source.height);
        context.clip();
        context.font = font;
        context.textBaseline = 'middle';
        let x = source.x;
        spans.forEach((span, index) => {
            context.fillStyle = colorString(span.color ?? color);
            context.fillText(span.text, x, source.y + source.height / 2);
            x += widths[index]!;
        });
        context.restore();
        picture.ready = true;
        revision++;
        return picture;
    }

    function loadImage(url: string, draw: (image: HTMLImageElement) => void): void {
        const existing = images.get(url);
        const image = existing ?? new Image();
        if (!existing) {
            image.crossOrigin = 'anonymous';
            images.set(url, image);
            image.src = url;
        }
        const onLoad = () => { if (image.naturalWidth) draw(image); };
        if (image.complete) onLoad();
        else image.addEventListener('load', onLoad, { once: true, signal: loads.signal });
    }

    function icon(options: VentanaMenuImage): Picture {
        const size = Math.round((options.size ?? MENU_ICON_SIZE) * SCALE);
        const picture = reserve(size, size);
        loadImage(options.url, image => {
            const source = options.source ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
            if (source.width <= 0 || source.height <= 0) return;
            const scale = (options.rounded ? Math.max : Math.min)(size / source.width, size / source.height);
            const width = source.width * scale, height = source.height * scale;
            const { x, y } = picture.source;
            context.save();
            context.beginPath();
            context.rect(x, y, size, size);
            context.clip();
            if (options.background !== undefined) {
                context.fillStyle = colorString(options.background);
                context.fillRect(x, y, size, size);
            }
            context.imageSmoothingEnabled = !options.pixelArt;
            if (options.invert) context.filter = 'invert(1)';
            const left = x + (size - width) / 2, top = y + (size - height) / 2;
            if (options.source) context.drawImage(image, source.x, source.y, source.width, source.height, left, top, width, height);
            else context.drawImage(image, left, top, width, height);
            context.restore();
            picture.ready = true;
            revision++;
            invalidate();
        });
        return picture;
    }

    function paintArtwork(batch: VentanaBatch, options: VentanaThemeImage, bounds: Bounds, fit: VentanaThemeImage['fit'],
        clipping?: VentanaArtworkClip): boolean {
        let entry = artwork.get(options.url);
        if (!entry) {
            const pending: Artwork = { scaleX: 1, scaleY: 1, width: 0, height: 0 };
            artwork.set(options.url, pending);
            entry = pending;
            loadImage(options.url, image => {
                const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
                const width = Math.max(1, Math.round(image.naturalWidth * scale));
                const height = Math.max(1, Math.round(image.naturalHeight * scale));
                const picture = reserve(width, height);
                context.drawImage(image, picture.source.x, picture.source.y, width, height);
                pending.picture = picture;
                pending.width = image.naturalWidth;
                pending.height = image.naturalHeight;
                pending.scaleX = width / pending.width;
                pending.scaleY = height / pending.height;
                revision++;
                invalidate();
            });
        }
        if (!entry.picture) return false;
        const crop = options.source ?? { x: 0, y: 0, width: entry.width, height: entry.height };
        const left = Math.max(0, crop.x), top = Math.max(0, crop.y);
        const width = Math.min(crop.x + crop.width, entry.width) - left;
        const height = Math.min(crop.y + crop.height, entry.height) - top;
        if (!(width > 0 && height > 0)) return false;
        const source = { x: entry.picture.source.x + left * entry.scaleX, y: entry.picture.source.y + top * entry.scaleY,
            width: width * entry.scaleX, height: height * entry.scaleY };
        const minX = source.x + Math.min(0.5, source.width / 2);
        const minY = source.y + Math.min(0.5, source.height / 2);
        const maxX = source.x + source.width - Math.min(0.5, source.width / 2);
        const maxY = source.y + source.height - Math.min(0.5, source.height / 2);
        let target = bounds;
        if (fit === 'contain') {
            const scale = Math.min(bounds.width / width, bounds.height / height);
            const w = width * scale, h = height * scale;
            target = { x: bounds.x + (bounds.width - w) / 2, y: bounds.y + (bounds.height - h) / 2, width: w, height: h };
        } else if (fit === 'cover') {
            const scale = Math.max(bounds.width / width, bounds.height / height);
            const w = bounds.width / scale * entry.scaleX, h = bounds.height / scale * entry.scaleY;
            source.x += (source.width - w) / 2;
            source.y += (source.height - h) / 2;
            source.width = w;
            source.height = h;
        }
        const right = Math.min(maxX, source.x + source.width), bottom = Math.min(maxY, source.y + source.height);
        source.x = Math.max(minX, source.x);
        source.y = Math.max(minY, source.y);
        source.width = right - source.x;
        source.height = bottom - source.y;
        batch.image(canvas, revision, target, { source, smooth: true, opacity: Math.min(1, options.opacity ?? 1),
            clip: clipping?.clip, radius: clipping?.radius });
        return true;
    }

    return {
        icon,
        text,
        paintArtwork,
        destroy() { loads.abort(); },
        paint(batch: VentanaBatch, picture: Picture, x: number, y: number, clip: Bounds, rounded = false, opacity = 1,
            cornerRadius?: number, displaySize?: number) {
            if (!picture.ready) return;
            const { source } = picture;
            const width = displaySize ?? picture.width, height = displaySize ?? picture.height;
            batch.image(canvas, revision, { x, y, width, height },
                { clip, source, opacity, smooth: true, radius: cornerRadius ?? (rounded ? Math.min(width, height) / 2 : 0) });
        },
    };
}
