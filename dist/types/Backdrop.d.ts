import * as Phaser from 'phaser';
import type { VentanaTheme } from './Theme.js';
import type { VentanaCounters } from './Diagnostics.js';
import type { VentanaWindow } from './Window.js';
type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;
type DrawingContext = Phaser.Renderer.WebGL.DrawingContext;
export declare function createVentanaBackdrop(renderer: Renderer, theme: VentanaTheme, counters?: VentanaCounters): {
    draw: (output: DrawingContext, windows: readonly VentanaWindow[], viewWidth: number, viewHeight: number, cssWidth: number, cssHeight: number, coverViewport?: boolean) => void;
    drawViewport(output: DrawingContext, cssWidth: number, cssHeight: number): void;
    setSaturation(saturation: number): void;
    destroy(): void;
} | null;
export declare function createForegroundBackdrops(theme: VentanaTheme): {
    sync(windows: readonly VentanaWindow[]): void;
    clear: () => void;
};
export {};
