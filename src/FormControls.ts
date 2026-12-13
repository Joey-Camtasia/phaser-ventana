import type { Bounds, VentanaBatch } from './Batch.js';
import { GLYPH_HEIGHT, GLYPH_WIDTH } from './clayLayout.js';
import { bar, UI_MUTED, UI_TEXT } from './PaintPrimitives.js';
import type { VentanaTheme } from './Theme.js';
import type { VentanaControl, VentanaPaintContext } from './Window.js';

interface ControlBinding {
    disabled?(): boolean;
    tooltip?: VentanaControl['tooltip'];
    invalidate?(): void;
}

export interface VentanaToggleBinding extends ControlBinding {
    read(): boolean;
    write(value: boolean): void;
}

export interface VentanaSliderBinding extends ControlBinding {
    min: number; max: number; step: number; read(): number; write(value: number): void; commit?(value: number): void;
}

export function createVentanaToggle(options: VentanaToggleBinding): VentanaControl {
    return {
        get disabled() { return options.disabled?.() ?? false; },
        tooltip: options.tooltip,
        onActivate() {
            if (options.disabled?.()) return;
            options.write(!options.read());
            options.invalidate?.();
        },
    };
}

export function createVentanaSlider(options: VentanaSliderBinding): VentanaControl {
    const { min, max, step } = options;
    function change(value: number) {
        const rounded = step > 0 && value !== max ? min + Math.round((value - min) / step) * step : value;
        options.write(Math.min(max, Math.max(min, Number(rounded.toFixed(12)))));
        options.invalidate?.();
    }
    return {
        get disabled() { return options.disabled?.() ?? false; },
        tooltip: options.tooltip,
        onPointer(phase, pointer) {
            if (options.disabled?.()) return;
            if (phase !== 'cancel') change(min + Math.max(0, Math.min(1, pointer.x / pointer.width)) * (max - min));
            if (phase === 'up' || phase === 'cancel') options.commit?.(options.read());
        },
        onKey(event) {
            const current = options.read();
            switch (event.key) {
                case 'ArrowLeft': case 'ArrowDown': change(current - step); break;
                case 'ArrowRight': case 'ArrowUp': change(current + step); break;
                case 'Home': change(min); break;
                case 'End': change(max); break;
                default: return false;
            }
            options.commit?.(options.read());
            return true;
        },
    };
}

export function paintButton(batch: VentanaBatch, bounds: Bounds, clip: Bounds, context: VentanaPaintContext,
    label: string, control?: VentanaControl, style: 'default' | 'selected' | 'danger' = 'default', align: 'left' | 'center' = 'left'): void {
    const { x, y, width, height } = bounds;
    const enabled = control && !control.disabled;
    const themed = style === 'danger' || !enabled ? undefined : context.theme.styles?.[style === 'selected' ? 'primary' : 'button'];
    const color = style === 'danger' ? 0x852f42dd : style === 'selected' ? 0x454685ee : 0x263649aa;
    batch.rounded(x, y, width, height, 5, enabled && context.isControlHovered(control) ? themed?.hoverBackground ?? 0x515f83ee : themed?.background ?? color, clip);
    batch.rounded(x, y, width, height, 5, themed?.border ?? 0xffffff29, clip, 1);
    const labelClip = { ...clip, width: Math.min(clip.width, Math.max(0, x + width - 8 - clip.x)) };
    const scale = 0.88;
    const labelX = align === 'center' ? x + (width - Array.from(label).length * GLYPH_WIDTH * scale) / 2 : x + 8;
    batch.text(label, labelX, y + (height - GLYPH_HEIGHT * scale) / 2, themed?.color ?? (enabled ? UI_TEXT : UI_MUTED), labelClip, scale);
    if (enabled) context.control(bounds, control, clip);
}

export function paintToggle(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: boolean, theme?: VentanaTheme, scale = 1): void {
    const x = bounds.x + bounds.width - 35 * scale, y = bounds.y + (bounds.height - 16 * scale) / 2;
    batch.rounded(x, y, 31 * scale, 16 * scale, 8 * scale, value ? theme?.styles?.primary?.border ?? 0x6366f1ff : theme?.styles?.input?.background ?? 0x475569ff, clip);
    batch.rounded(x + (value ? 17 : 3) * scale, y + 2 * scale, 12 * scale, 12 * scale, 6 * scale, UI_TEXT, clip);
}

export function paintSlider(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: number, min: number, max: number, theme?: VentanaTheme): void {
    bar(batch, bounds, clip, value - min, max - min, theme?.styles?.primary?.border ?? 0x818cf8ff);
}
