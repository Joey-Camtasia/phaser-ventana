export interface TextInputOptions {
    label: string;
    element?: HTMLInputElement;
    maxLength?: number;
    enterKeyHint?: string;
    read(): string;
    write(value: string): void;
    encode?(value: string): string;
    decode?(value: string): string;
    commitDuringComposition?: boolean;
    onKey(event: KeyboardEvent): void;
    invalidate(): void;
    onFocusChange?(focused: boolean): void;
}
export declare function createVentanaTextInput(options: TextInputOptions): {
    readonly focused: boolean;
    readonly value: string;
    readonly composition: {
        start: number;
        end: number;
    } | undefined;
    readonly selectionStart: number;
    readonly selectionEnd: number;
    readonly selectionDirection: SelectionDirection | null;
    sync: () => boolean;
    place: (x: number, y: number) => void;
    focus(x: number, y: number, index?: number): void;
    select(start: number, end: number, direction?: 'forward' | 'backward'): void;
    blur(): void;
    destroy(): void;
};
