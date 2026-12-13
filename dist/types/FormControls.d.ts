import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaTheme } from './Theme.js';
import type { VentanaControl, VentanaPaintContext } from './Window.js';
interface ControlBinding {
    disabled?(): boolean;
    tooltip?: VentanaControl['tooltip'];
    invalidate?(): void;
}
export interface VentanaToggleBinding extends ControlBinding {
    read(): boolean;
    write(value: boolean): void;
}
export interface VentanaSliderBinding extends ControlBinding {
    min: number;
    max: number;
    step: number;
    read(): number;
    write(value: number): void;
    commit?(value: number): void;
}
export declare function createVentanaToggle(options: VentanaToggleBinding): VentanaControl;
export declare function createVentanaSlider(options: VentanaSliderBinding): VentanaControl;
export declare function paintButton(batch: VentanaBatch, bounds: Bounds, clip: Bounds, context: VentanaPaintContext, label: string, control?: VentanaControl, style?: 'default' | 'selected' | 'danger', align?: 'left' | 'center'): void;
export declare function paintToggle(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: boolean, theme?: VentanaTheme, scale?: number): void;
export declare function paintSlider(batch: VentanaBatch, bounds: Bounds, clip: Bounds, value: number, min: number, max: number, theme?: VentanaTheme): void;
export {};
