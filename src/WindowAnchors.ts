import type { Bounds } from './Batch.js';
import type { VentanaWindow } from './Window.js';

export type VentanaViewportAnchor = `${'top' | 'bottom'}-${'left' | 'center' | 'right'}`;

export interface VentanaWindowAnchor {
    readonly targetId: string;
    readonly side: 'top' | 'bottom' | 'left' | 'right';
    readonly align: 'start' | 'center' | 'end';
    readonly padding?: number;
    readonly offset?: number;
}

export function placeViewportAnchor(bounds: Bounds, anchor: VentanaViewportAnchor, margin: number,
    width: number, height: number): void {
    bounds.x = anchor.endsWith('left') ? margin : anchor.endsWith('right') ? width - bounds.width - margin : (width - bounds.width) / 2;
    bounds.y = anchor.startsWith('bottom') ? height - bounds.height - margin : margin + (anchor === 'top-center' ? 35 : 0);
}

function placeWindowAnchor(bounds: Bounds, target: Bounds, anchor: VentanaWindowAnchor): void {
    const { side, align, padding = 0, offset = 0 } = anchor;
    const alignment = align === 'start' ? 0 : align === 'center' ? 0.5 : 1;
    if (side === 'top' || side === 'bottom') {
        bounds.x = target.x + (target.width - bounds.width) * alignment + offset;
        bounds.y = side === 'top' ? target.y - bounds.height - padding : target.y + target.height + padding;
    } else {
        bounds.x = side === 'left' ? target.x - bounds.width - padding : target.x + target.width + padding;
        bounds.y = target.y + (target.height - bounds.height) * alignment + offset;
    }
}

export function placeWindowAnchors(windows: readonly VentanaWindow[], lookup: (id: string) => VentanaWindow | undefined,
    width: number, height: number): void {
    const visible = new Map<VentanaWindow, boolean>();
    function place(entry: VentanaWindow): boolean {
        if (entry.state !== 'open') return false;
        const placed = visible.get(entry);
        if (placed !== undefined) return placed;
        visible.set(entry, false);
        if (entry.windowAnchor) {
            const target = lookup(entry.windowAnchor.targetId);
            if (!target || !place(target)) {
                entry.setAnchorVisible(false);
                return false;
            }
            if (!entry.isMaximized) {
                placeWindowAnchor(entry.bounds, target.bounds, entry.windowAnchor);
                entry.clampToViewport(width, height);
            }
        }
        entry.setAnchorVisible(true);
        visible.set(entry, true);
        return true;
    }
    for (const entry of windows) if (entry.windowAnchor) place(entry);
}

export function clampWindowGroup(root: VentanaWindow, windows: readonly VentanaWindow[], width: number, height: number): void {
    if (!root.id || root.isMaximized) return;
    let left = root.bounds.x, right = left + root.bounds.width;
    let top = root.bounds.y, bottom = top + root.bounds.height;
    function include(id: string, parent: Bounds): void {
        for (const entry of windows) {
            const anchor = entry.windowAnchor;
            if (anchor?.targetId !== id || !entry.anchorVisible || entry.state !== 'open' || entry.isMaximized || entry === root) continue;
            const bounds = { ...entry.bounds };
            placeWindowAnchor(bounds, parent, anchor);
            left = Math.min(left, bounds.x);
            top = Math.min(top, bounds.y);
            right = Math.max(right, bounds.x + bounds.width);
            bottom = Math.max(bottom, bounds.y + bounds.height);
            if (entry.id) include(entry.id, bounds);
        }
    }
    include(root.id, root.bounds);
    if (right - left <= width) root.bounds.x += Math.max(-left, Math.min(0, width - right));
    if (bottom - top <= height) root.bounds.y += Math.max(-top, Math.min(0, height - bottom));
}
