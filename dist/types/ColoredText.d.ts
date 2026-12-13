import type { VentanaTextFormatter } from './TextFormatter.js';
export declare function wrapVentanaText(segments: ReturnType<VentanaTextFormatter['segments']>, width: number, fallback?: number): {
    text: string;
    color: number;
}[][];
