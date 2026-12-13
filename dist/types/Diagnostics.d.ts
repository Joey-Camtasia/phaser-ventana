import type { createPhaserVentana } from './phaser.ventana.js';
export declare function createVentanaCounters(): {
    layoutPasses: number;
    layoutMs: number;
    intrinsicMeasurements: number;
    builds: number;
    buildMs: number;
    lastBuildMs: number;
    draws: number;
    quads: number;
    blurPasses: number;
    textureUploads: number;
    textUploads: number;
    uploadedPixels: number;
};
export type VentanaCounters = ReturnType<typeof createVentanaCounters>;
export declare function createVentanaFrameTiming(): {
    sample(now: number): void;
    pause(): void;
    snapshot(): {
        samples: number;
        p95Ms: number;
        p99Ms: number;
        over33Ms: number;
    };
};
export declare function openVentanaDiagnostics(ui: ReturnType<typeof createPhaserVentana>): Promise<import("./phaser.ventana.js").VentanaWindowHandle | null>;
