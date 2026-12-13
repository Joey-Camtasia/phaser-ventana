import type { VentanaTextFormatter } from './TextFormatter.js';
import type { VentanaWindowOptions } from './Window.js';
import type { VentanaViewportAnchor } from './WindowAnchors.js';
import type { VentanaIcon, VentanaIcons } from './WindowIcons.js';
import type { VentanaWindowHandle } from './phaser.ventana.js';
export interface VentanaTaskbarOptions {
    readonly anchor?: VentanaViewportAnchor;
    readonly offset?: number | (() => number);
}
export interface VentanaTaskbarAction {
    readonly id: string;
    readonly title: string;
    readonly icon?: VentanaIcon;
    readonly action: () => void;
    readonly disabled?: () => boolean;
}
export interface VentanaTaskbarWindow extends Omit<VentanaTaskbarAction, 'id'> {
    readonly attention: boolean;
}
export declare function createVentanaTaskbar(options: VentanaTaskbarOptions, icons: VentanaIcons, open: (options: VentanaWindowOptions) => Promise<VentanaWindowHandle | null>, viewportWidth: () => number, { plain }: VentanaTextFormatter): {
    update(entries: readonly VentanaTaskbarWindow[]): void;
    register(action: VentanaTaskbarAction): () => void;
    destroy(): void;
};
