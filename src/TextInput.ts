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

export function createVentanaTextInput(options: TextInputOptions) {
    const element = options.element ?? document.createElement('input');
    element.type = 'text';
    element.autocomplete = 'off';
    if (options.maxLength !== undefined) element.maxLength = options.maxLength;
    element.enterKeyHint = options.enterKeyHint ?? 'done';
    element.setAttribute('aria-label', options.label);
    element.dataset['ventanaTextInput'] = '';
    Object.assign(element.style, {
        position: 'fixed', opacity: '0', pointerEvents: 'none', width: '1px', height: '1px',
        padding: '0', border: '0', fontSize: '16px',
    });
    const events = new AbortController();
    const { signal } = events;
    let composing = false;
    let compositionStart = 0, compositionLength = 0;
    let focused = false;
    let left: number | undefined;
    let top: number | undefined;

    function sync(): boolean {
        if (composing) return false;
        const model = options.read();
        const value = options.decode?.(model) ?? model;
        if (value === element.value) return false;
        element.value = value;
        element.setSelectionRange(value.length, value.length);
        return true;
    }

    function readInput(): void {
        const value = (!composing ? options.encode?.(element.value) : undefined) ?? element.value;
        if (!options.decode && value !== element.value) {
            const start = element.selectionStart, end = element.selectionEnd;
            element.value = value;
            if (start !== null && end !== null) element.setSelectionRange(start, end);
        }
        if ((!composing || options.commitDuringComposition !== false) && value !== options.read()) options.write(value);
        options.invalidate();
    }

    element.addEventListener('compositionstart', () => {
        composing = true;
        compositionStart = element.selectionStart ?? 0;
        compositionLength = 0;
        options.invalidate();
    }, { signal });
    element.addEventListener('compositionupdate', event => { compositionLength = event.data.length; }, { signal });
    element.addEventListener('compositionend', () => { composing = false; readInput(); }, { signal });
    element.addEventListener('input', readInput, { signal });
    element.addEventListener('focus', () => {
        sync();
        focused = true;
        options.onFocusChange?.(true);
        options.invalidate();
    }, { signal });
    element.addEventListener('blur', () => {
        focused = false;
        if (composing) { composing = false; readInput(); }
        options.onFocusChange?.(false);
        options.invalidate();
        if (!options.element) element.remove();
    }, { signal });
    element.addEventListener('keydown', event => {
        event.stopPropagation();
        if (!composing && !event.isComposing && event.keyCode !== 229) options.onKey(event);
        if (sync()) options.invalidate();
    }, { signal });
    document.addEventListener('selectionchange', () => { if (focused) options.invalidate(); }, { signal });

    function place(x: number, y: number): void {
        x = Math.round(x);
        y = Math.round(y);
        if (x !== left) element.style.left = `${left = x}px`;
        if (y !== top) element.style.top = `${top = y}px`;
    }

    return {
        get focused() { return focused; },
        get value() { return element.value; },
        get composition() { return composing ? { start: compositionStart, end: compositionStart + compositionLength } : undefined; },
        get selectionStart() { return element.selectionStart ?? 0; },
        get selectionEnd() { return element.selectionEnd ?? 0; },
        get selectionDirection() { return element.selectionDirection; },
        sync,
        place,
        focus(x: number, y: number, index?: number) {
            sync();
            place(x, y);
            if (!element.isConnected && !options.element) document.body.append(element);
            element.focus({ preventScroll: true });
            if (index !== undefined) element.setSelectionRange(index, index);
            options.invalidate();
        },
        select(start: number, end: number, direction: 'forward' | 'backward' = 'forward') {
            element.setSelectionRange(start, end, direction);
            options.invalidate();
        },
        blur() { element.blur(); },
        destroy() {
            element.blur();
            events.abort();
            if (!options.element) element.remove();
        },
    };
}
