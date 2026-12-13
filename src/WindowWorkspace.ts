import type { Bounds } from './Batch.js';

export interface VentanaLayoutStorage {
    read(id: string): Bounds | undefined;
    write(id: string, bounds: Bounds): void;
    clear(): void;
}

type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function isPlacement(value: unknown): value is Bounds {
    if (typeof value !== 'object' || !value) return false;
    const { x, y, width, height } = value as Partial<Bounds>;
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(width) && Number.isFinite(height) && width! > 0 && height! > 0;
}

export function createVentanaLayoutStorage(key: string, storage: () => StorageAccess = () => window.localStorage): VentanaLayoutStorage {
    function readLayout(): Map<string, Bounds> {
        try {
            const data: unknown = JSON.parse(storage().getItem(key) ?? '[]');
            if (Array.isArray(data)) return new Map(data.filter((value): value is [string, Bounds] =>
                Array.isArray(value) && typeof value[0] === 'string' && isPlacement(value[1])));
        } catch {}
        return new Map();
    }

    return {
        read(id) { return readLayout().get(id); },
        write(id, bounds) {
            if (!isPlacement(bounds)) return;
            const layout = readLayout();
            layout.set(id, bounds);
            try { storage().setItem(key, JSON.stringify([...layout])); } catch {}
        },
        clear() { try { storage().removeItem(key); } catch {} },
    };
}

export function snapWindowToViewport(bounds: Bounds, width: number, height: number, distance: number): void {
    const right = width - bounds.x - bounds.width;
    const bottom = height - bounds.y - bounds.height;
    if (Math.min(Math.abs(bounds.x), Math.abs(right)) <= distance) bounds.x = Math.abs(bounds.x) <= Math.abs(right) ? 0 : width - bounds.width;
    if (Math.min(Math.abs(bounds.y), Math.abs(bottom)) <= distance) bounds.y = Math.abs(bounds.y) <= Math.abs(bottom) ? 0 : height - bounds.height;
}
