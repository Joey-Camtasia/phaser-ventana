import type { Bounds } from './Batch.js';
import type { VentanaControl, VentanaGesturePointer, VentanaPointer, VentanaPointerPhase, VentanaWindow } from './Window.js';

interface Capture {
    entry: VentanaWindow;
    control: VentanaControl;
    bounds: Bounds;
    pointer: VentanaGesturePointer;
    element?: Element;
}

export function createWindowGestures(pointAt: (entry: VentanaWindow, bounds: Bounds, x: number, y: number) => VentanaPointer) {
    const captures = new Map<number, Capture>();

    function finish(id: number, phase: VentanaPointerPhase): void {
        const capture = captures.get(id);
        if (!capture) return;
        captures.delete(id);
        if (capture.element?.hasPointerCapture(id)) capture.element.releasePointerCapture(id);
        capture.control.onPointer?.(phase, capture.pointer);
    }

    return {
        get active() { return captures.size > 0; },
        start(entry: VentanaWindow, hit: { bounds: Bounds; control: VentanaControl; pointer: VentanaPointer }, event: PointerEvent) {
            if (!hit.control.onPointer || captures.has(event.pointerId)) return false;
            const current = captures.values().next().value;
            if (current && (event.pointerType !== 'touch' || current.pointer.type !== 'touch'
                || (current.entry !== entry || current.control !== hit.control)
                    && !(current.control.concurrentTouch && hit.control.concurrentTouch))) return false;
            const element = event.isTrusted && event.target instanceof Element ? event.target : undefined;
            const pointer = { ...hit.pointer, id: event.pointerId, type: event.pointerType };
            captures.set(pointer.id, { entry, control: hit.control, bounds: { ...hit.bounds }, pointer, element });
            element?.setPointerCapture(pointer.id);
            hit.control.onPointer('down', pointer);
            return true;
        },
        dispatch(event: PointerEvent, phase: VentanaPointerPhase): boolean {
            const capture = captures.get(event.pointerId);
            if (!capture) return false;
            if (phase === 'move' || phase === 'up') {
                capture.pointer = { ...capture.pointer, ...pointAt(capture.entry, capture.bounds, event.clientX, event.clientY) };
            }
            if (phase === 'move') capture.control.onPointer?.(phase, capture.pointer);
            else finish(event.pointerId, phase);
            return true;
        },
        cancel(entry?: VentanaWindow) {
            for (const [id, capture] of captures) if (!entry || capture.entry === entry) finish(id, 'cancel');
        },
        cancelHidden() {
            for (const [id, capture] of captures) if (!capture.entry.anchorVisible) finish(id, 'cancel');
        },
    };
}
