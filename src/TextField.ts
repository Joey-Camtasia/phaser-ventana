import type { Bounds, VentanaBatch } from './Batch.js';
import { createVentanaTextInput } from './TextInput.js';
import type { VentanaControl, VentanaPointer } from './Window.js';

export interface VentanaTextRun {
    text: string;
    start: number;
    color?: string | null;
}

export interface VentanaTextFieldOptions {
    label: string;
    value(): string;
    onChange(value: string): void;
    onSubmit?(): void;
    onKey?(event: KeyboardEvent): void;
    onFocusChange?(focused: boolean): void;
    onPointerFocus?(): void;
    element?: HTMLInputElement;
    placeholder?: string;
    maxLength?: number;
    enterKeyHint?: string;
    encode?(value: string): string;
    decode?(value: string): string;
    runs?(value: string): readonly VentanaTextRun[];
    style?: {
        font?: string;
        color?: string;
        placeholderColor?: string;
        caret?: number;
        selection?: number;
        inset?: number;
        caretHeight?: number;
        baseline?: CanvasTextBaseline;
        offsetY?: number;
    };
}

interface TextFieldHost {
    clientPoint(x: number, y: number): { x: number; y: number };
    outputPixelScale(): { x: number; y: number } | undefined;
    animationsEnabled(): boolean;
    invalidate(): void;
}

type PositionedRun = VentanaTextRun & { x: number; width: number; stops?: number[] };
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export type VentanaTextField = ReturnType<typeof createVentanaTextField>;

export function createVentanaTextField(host: TextFieldHost, options: VentanaTextFieldOptions) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    const style = options.style ?? {};
    const font = style.font ?? '14px Inter, system-ui, sans-serif';
    const inset = style.inset ?? 8;
    let bounds: Bounds | undefined;
    let layoutScale = 1, scroll = 0, textWidth = 0;
    let value: string | undefined, runs: PositionedRun[] = [];
    let rasterKey = '', revision = 0;
    let anchor: number | undefined, selectingPointer: number | undefined;
    const offsets = new Map<number, number>();
    let caretVisible = true, caretTimer: number | undefined;
    let destroyed = false;

    function resetCaret() {
        window.clearInterval(caretTimer);
        caretVisible = true;
        if (input.focused && !input.composition && host.animationsEnabled()) caretTimer = window.setInterval(() => {
            caretVisible = !caretVisible;
            host.invalidate();
        }, 530);
        host.invalidate();
    }

    const input = createVentanaTextInput({
        label: options.label, element: options.element, maxLength: options.maxLength, enterKeyHint: options.enterKeyHint,
        read: options.value, write: options.onChange, encode: options.encode, decode: options.decode, commitDuringComposition: false,
        onKey(event) {
            options.onKey?.(event);
            if (!event.defaultPrevented && event.key === 'Enter' && options.onSubmit) {
                event.preventDefault();
                options.onSubmit();
            }
        },
        invalidate: resetCaret,
        onFocusChange(focused) {
            if (!focused) selectingPointer = anchor = undefined;
            options.onFocusChange?.(focused);
        },
    });

    function updateLayout() {
        input.sync();
        const next = input.value;
        if (next === value) return;
        value = next;
        offsets.clear();
        context.font = font;
        textWidth = 0;
        runs = (options.runs?.(value) ?? [{ text: value, start: 0 }]).map(run => {
            const width = context.measureText(run.text).width;
            const positioned = { ...run, x: textWidth, width };
            textWidth += width;
            return positioned;
        });
    }

    function measureOffset(index: number): number {
        for (const run of runs) {
            if (index <= run.start) return run.x;
            if (index < run.start + run.text.length) return run.x + context.measureText(run.text.slice(0, index - run.start)).width;
        }
        return textWidth;
    }

    function offset(index: number): number {
        const cached = offsets.get(index);
        if (cached !== undefined) return cached;
        const position = measureOffset(index);
        offsets.set(index, position);
        return position;
    }

    function indexAt(x: number): number {
        const target = x / layoutScale + scroll - inset;
        if (target < 0) return 0;
        for (const run of runs) {
            if (target >= run.x + run.width) continue;
            const stops = run.stops ??= [...Array.from(graphemes.segment(run.text), part => part.index), run.text.length];
            let low = 0, high = stops.length - 1;
            while (low < high) {
                const mid = (low + high) >>> 1;
                const left = offset(run.start + stops[mid]!);
                const right = offset(run.start + stops[mid + 1]!);
                if (target < (left + right) / 2) high = mid;
                else low = mid + 1;
            }
            return run.start + stops[low]!;
        }
        return input.value.length;
    }

    function focus(pointer?: VentanaPointer) {
        if (destroyed) return;
        const point = bounds ? host.clientPoint(bounds.x + inset * layoutScale, bounds.y + bounds.height / 2) : host.clientPoint(0, 0);
        updateLayout();
        input.focus(point.x, point.y, pointer ? indexAt(pointer.x) : undefined);
    }

    const control: VentanaControl = {
        cursor: 'text',
        onActivate(pointer) {
            options.onPointerFocus?.();
            focus(pointer);
        },
        onPointer(phase, pointer) {
            if (phase === 'down') {
                if (selectingPointer !== undefined) return;
                options.onPointerFocus?.();
                focus(pointer);
                selectingPointer = pointer.id;
                anchor = pointer.type === 'touch' ? undefined : input.selectionStart;
            } else if (pointer.id !== selectingPointer) return;
            else if (phase === 'move' && anchor !== undefined) {
                const caret = indexAt(pointer.x);
                if (caret !== (input.selectionDirection === 'backward' ? input.selectionStart : input.selectionEnd)) {
                    input.select(Math.min(anchor, caret), Math.max(anchor, caret), caret < anchor ? 'backward' : 'forward');
                }
            } else if (phase === 'up' || phase === 'cancel') selectingPointer = anchor = undefined;
        },
    };

    function paint(batch: VentanaBatch, area: Bounds, clip: Bounds, scale = 1, themeColor?: number) {
        if (destroyed) return;
        bounds = area;
        layoutScale = scale;
        updateLayout();
        const density = host.outputPixelScale() ?? { x: devicePixelRatio || 1, y: devicePixelRatio || 1 };
        const visible = Math.max(0, area.width - inset * scale * 2);
        if (!visible) return;
        const start = offset(input.selectionStart), end = offset(input.selectionEnd);
        const caret = input.selectionDirection === 'backward' ? start : end;
        const caretWidth = 1 / density.x;
        const viewWidth = Math.max(0, (visible - caretWidth) / scale);
        scroll = input.focused ? Math.max(0, Math.min(caret, Math.max(caret - viewWidth, Math.min(scroll, textWidth - viewWidth)))) : 0;
        const left = Math.round((area.x + inset * scale) * density.x) / density.x;
        const top = Math.round(area.y * density.y) / density.y;
        const pixelWidth = Math.max(1, Math.round(visible * density.x));
        const pixelHeight = Math.max(1, Math.round(area.height * density.y));
        const viewport = { x: left, y: top, width: pixelWidth / density.x, height: pixelHeight / density.y };
        const fieldClip = { x: Math.max(clip.x, left), y: Math.max(clip.y, top), width: 0, height: 0 };
        fieldClip.width = Math.min(clip.x + clip.width, left + viewport.width) - fieldClip.x;
        fieldClip.height = Math.min(clip.y + clip.height, top + viewport.height) - fieldClip.y;
        if (fieldClip.width <= 0 || fieldClip.height <= 0) return;
        const xAt = (position: number) => Math.round((left + (position - scroll) * scale) * density.x) / density.x;
        const caretHeight = Math.min(area.height, (style.caretHeight ?? 18) * scale);
        const caretY = Math.round((area.y + (area.height - caretHeight) / 2 + (style.baseline === 'alphabetic' ? 0 : style.offsetY ?? 0) * scale) * density.y) / density.y;
        const caretColor = style.caret ?? themeColor ?? 0xe7eefaff;
        if (input.focused && end > start) batch.quad(xAt(start), caretY, xAt(end) - xAt(start), caretHeight, batch.white, style.selection ?? 0x416aaaff, fieldClip);
        const baseline = (area.height / 2) / scale + (style.offsetY ?? 0);
        const key = JSON.stringify([value, scroll, baseline, pixelWidth, pixelHeight, scale, density.x, density.y, themeColor]);
        if (value || options.placeholder) {
            if (key !== rasterKey) {
                if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
                if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
                context.setTransform(scale * density.x, 0, 0, scale * density.y, 0, 0);
                context.clearRect(0, 0, viewport.width / scale, viewport.height / scale);
                context.font = font;
                context.textBaseline = style.baseline ?? 'middle';
                const color = themeColor === undefined ? style.color ?? '#e7eefa' : `#${(themeColor >>> 0).toString(16).padStart(8, '0')}`;
                if (value) for (const run of runs) {
                    context.fillStyle = run.color ?? color;
                    context.fillText(run.text, run.x - scroll, baseline);
                }
                else if (options.placeholder) {
                    context.fillStyle = style.placeholderColor ?? '#8793a6';
                    context.fillText(options.placeholder, 0, baseline);
                }
                rasterKey = key;
                revision++;
            }
            batch.image(canvas, revision, viewport, { clip: fieldClip, smooth: true, text: true });
        }
        if (input.focused) {
            const caretX = xAt(caret);
            const point = host.clientPoint(caretX, caretY + caretHeight);
            input.place(point.x, point.y);
            const composition = input.composition;
            if (composition && composition.start < composition.end) {
                const from = xAt(offset(composition.start)), to = xAt(offset(composition.end));
                batch.quad(from, caretY + caretHeight, to - from, 1 / density.y, batch.white, caretColor, fieldClip);
            }
            if (start === end && (caretVisible || !host.animationsEnabled())) batch.quad(caretX, caretY, caretWidth, caretHeight, batch.white, caretColor, fieldClip);
        }
    }

    if (document.fonts.status === 'loading') void document.fonts.ready.then(() => {
        if (destroyed) return;
        value = undefined;
        rasterKey = '';
        host.invalidate();
    });

    return {
        control, focus, paint,
        get focused() { return input.focused; },
        get selectionStart() { return input.selectionStart; },
        get selectionEnd() { return input.selectionEnd; },
        select: input.select,
        sync() { if (input.sync()) host.invalidate(); },
        blur: input.blur,
        destroy() {
            if (destroyed) return;
            destroyed = true;
            input.destroy();
            window.clearInterval(caretTimer);
        },
    };
}
