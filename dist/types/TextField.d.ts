import type { Bounds, VentanaBatch } from './Batch.js';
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
    clientPoint(x: number, y: number): {
        x: number;
        y: number;
    };
    outputPixelScale(): {
        x: number;
        y: number;
    } | undefined;
    animationsEnabled(): boolean;
    invalidate(): void;
}
export type VentanaTextField = ReturnType<typeof createVentanaTextField>;
export declare function createVentanaTextField(host: TextFieldHost, options: VentanaTextFieldOptions): {
    control: VentanaControl;
    focus: (pointer?: VentanaPointer) => void;
    paint: (batch: VentanaBatch, area: Bounds, clip: Bounds, scale?: number, themeColor?: number) => void;
    readonly focused: boolean;
    readonly selectionStart: number;
    readonly selectionEnd: number;
    select: (start: number, end: number, direction?: 'forward' | 'backward') => void;
    sync(): void;
    blur: () => void;
    destroy(): void;
};
export {};
