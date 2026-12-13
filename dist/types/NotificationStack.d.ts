import type { Bounds } from './Batch.js';
import type { VentanaMenuImage } from './ContextMenuMedia.js';
import type { createPhaserVentana } from './phaser.ventana.js';
export interface NotificationCard {
    id: string;
    title: string;
    message: string;
    accent: number;
    images?: readonly (VentanaMenuImage & {
        load?(): Promise<VentanaMenuImage | undefined>;
    })[];
    dismiss?(): void;
}
export declare function createNotificationStack(ui: ReturnType<typeof createPhaserVentana>, id: string, placement: 'top' | 'bottom'): {
    sync: (items: readonly NotificationCard[], view: {
        width: number;
        height: number;
    }, avoid?: readonly Bounds[]) => void;
    clear: () => void;
};
