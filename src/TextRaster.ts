import type { Bounds, VentanaBatch } from './Batch.js';

export function createTextRaster(font = '14px "Courier New", Courier, monospace') {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    let revision = 0, currentScale = 0;
    return {
        context,
        draw(bounds: Bounds, scale: number, repaint: boolean, paint: (context: CanvasRenderingContext2D) => void) {
            const width = Math.max(1, Math.round(bounds.width * scale)), height = Math.max(1, Math.round(bounds.height * scale));
            if (!repaint && currentScale === scale && width === canvas.width && height === canvas.height) return;
            if (width !== canvas.width) canvas.width = width;
            if (height !== canvas.height) canvas.height = height;
            currentScale = scale;
            context.setTransform(scale, 0, 0, scale, 0, 0);
            context.clearRect(0, 0, bounds.width, bounds.height);
            context.font = font;
            context.textBaseline = 'middle';
            paint(context);
            revision++;
        },
        paint(batch: VentanaBatch, bounds: Bounds, clip: Bounds) { batch.image(canvas, revision, bounds, { clip, smooth: true, text: true }); },
    };
}
