import type { Bounds } from './Batch.js';
import { type VentanaMenuImage, type VentanaMenuLabelSpan } from './ContextMenuMedia.js';
import type { VentanaPointer, VentanaWindowOptions } from './Window.js';
interface MenuEntry {
    readonly label: string | readonly VentanaMenuLabelSpan[];
    readonly color?: number;
    readonly icon?: string | VentanaMenuImage;
    readonly shortcut?: string;
    readonly disabled?: boolean;
}
export type VentanaMenuItem = (MenuEntry & {
    readonly type?: 'item';
    readonly onSelect: () => void;
    readonly items?: never;
}) | (MenuEntry & {
    readonly type?: 'item';
    readonly disabled: true;
    readonly onSelect?: never;
    readonly items?: never;
}) | (MenuEntry & {
    readonly type?: 'submenu';
    readonly items: readonly VentanaMenuItem[];
    readonly onSelect?: () => void;
}) | (MenuEntry & {
    readonly type: 'label';
    readonly items?: never;
    readonly onSelect?: never;
}) | {
    readonly type: 'separator';
};
export type VentanaMenuSource = readonly VentanaMenuItem[] | ((pointer: VentanaPointer) => readonly VentanaMenuItem[] | null);
interface MenuPanelHandle {
    readonly isOpen: boolean;
    close(): void;
    invalidate(): void;
    scrollTo(scroll: number): void;
    diagnostics(): Bounds & {
        scroll: number;
    };
}
export declare function createContextMenus<Handle extends MenuPanelHandle>(openPanel: (options: VentanaWindowOptions) => Promise<Handle | null>, viewport: () => {
    width: number;
    height: number;
}): {
    readonly isOpen: boolean;
    openedAt(x: number, y: number): boolean;
    move(x: number, y: number): void;
    open(x: number, y: number, items: readonly VentanaMenuItem[], owner?: object): Promise<Handle | null>;
    close(): void;
    closeFor(owner: object): void;
    resize(width: number, height: number): void;
    scrolled(x: number, y: number): void;
    key(event: KeyboardEvent): boolean;
};
export {};
