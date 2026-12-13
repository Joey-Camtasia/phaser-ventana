import type { Bounds } from './Batch.js';
export interface VentanaLayoutStorage {
    read(id: string): Bounds | undefined;
    write(id: string, bounds: Bounds): void;
    clear(): void;
}
type StorageAccess = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export declare function createVentanaLayoutStorage(key: string, storage?: () => StorageAccess): VentanaLayoutStorage;
export declare function snapWindowToViewport(bounds: Bounds, width: number, height: number, distance: number): void;
export {};
