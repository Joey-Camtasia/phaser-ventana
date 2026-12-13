import type { Bounds, VentanaBatch } from "./Batch.js";

export const UI_TEXT = 0xe7eefaff;
export const UI_MUTED = 0xa2aec3ff;

export function uiColor(hex: string, fallback = UI_TEXT): number {
    return /^#[0-9a-f]{6}$/i.test(hex) ? (Number.parseInt(hex.slice(1), 16) << 8) | 255 : fallback;
}

export function bar(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: number, max: number,
    color: number, label?: string): void {
    const { x, y, width, height } = bounds;
    const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    batch.rounded(x, y, width, height, 3, 0x00000080, clip);
    if (ratio) batch.rounded(x, y, width * ratio, height, 3, color, clip);
    batch.rounded(x, y, width, height, 3, 0xffffff2b, clip, 1);
    if (label) {
        const scale = 0.75;
        const left = x + Math.max(2, (width - label.length * 8 * scale) / 2);
        batch.text(label, left + 1, y + (height - 12) / 2 + 1, 0x000000cc, clip, scale);
        batch.text(label, left, y + (height - 12) / 2, UI_TEXT, clip, scale);
    }
}
