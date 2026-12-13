import type { Bounds } from './Batch.js';

export interface PageArt {
    url: string;
    treatment?: 'vignette' | 'shade';
    zoom?: number;
}

export function createPageArt(invalidate: () => void) {
    const images = new Map<string, HTMLImageElement>();
    const mask = document.createElement('canvas');
    const maskContext = mask.getContext('2d')!;

    function image(url: string): HTMLImageElement {
        const existing = images.get(url);
        if (existing) return existing;
        const next = new Image();
        next.crossOrigin = 'anonymous';
        next.addEventListener('load', invalidate, { once: true });
        next.addEventListener('error', invalidate, { once: true });
        images.set(url, next);
        next.src = url;
        return next;
    }

    function cover(context: CanvasRenderingContext2D, source: HTMLImageElement, bounds: Bounds, zoom: number) {
        const { x, y, width, height } = bounds;
        const scale = zoom * Math.max(width / source.naturalWidth, height / source.naturalHeight);
        const w = source.naturalWidth * scale, h = source.naturalHeight * scale;
        context.drawImage(source, x + (width - w) / 2, y + (height - h) / 2, w, h);
    }

    return {
        image,
        paint(context: CanvasRenderingContext2D, source: HTMLImageElement, bounds: Bounds, clip: Bounds, art: PageArt, radius: number) {
            if (!source.complete || !source.naturalWidth) return;
            const { x, y, width, height } = bounds;
            context.save();
            context.beginPath();
            context.rect(clip.x, clip.y, clip.width, clip.height);
            context.clip();
            context.beginPath();
            context.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
            context.clip();
            const zoom = art.zoom ?? 1.02;
            if (art.treatment === 'vignette') {
                const density = context.getTransform();
                mask.width = Math.ceil(width * density.a);
                mask.height = Math.ceil(height * density.d);
                maskContext.filter = 'saturate(1.08) contrast(1.04)';
                cover(maskContext, source, { x: 0, y: 0, width: mask.width, height: mask.height }, zoom);
                maskContext.filter = 'none';
                maskContext.save();
                maskContext.scale(mask.width, mask.height);
                maskContext.globalCompositeOperation = 'destination-in';
                const fade = maskContext.createRadialGradient(0.5, 0.5, 0.125, 0.5, 0.5, 0.5);
                fade.addColorStop(0, 'rgba(0,0,0,0.6)');
                fade.addColorStop(1, 'transparent');
                maskContext.fillStyle = fade;
                maskContext.fillRect(0, 0, 1, 1);
                maskContext.restore();
                context.drawImage(mask, x, y, width, height);
            } else {
                cover(context, source, bounds, zoom);
                if (art.treatment === 'shade') {
                    const vertical = context.createLinearGradient(x, y, x, y + height);
                    vertical.addColorStop(0, '#00000014');
                    vertical.addColorStop(1, '#000000c7');
                    context.fillStyle = vertical;
                    context.fillRect(x, y, width, height);
                    const horizontal = context.createLinearGradient(x, y, x + width, y);
                    horizontal.addColorStop(0, '#0000002e');
                    horizontal.addColorStop(1, 'transparent');
                    context.fillStyle = horizontal;
                    context.fillRect(x, y, width, height);
                }
            }
            context.restore();
        },
    };
}
