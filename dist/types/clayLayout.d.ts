import type { VentanaCounters } from './Diagnostics.js';
export type LayoutSize = number | 'grow' | 'fit';
export interface LayoutBox {
    readonly id?: string;
    readonly width?: LayoutSize;
    readonly height?: LayoutSize;
    readonly direction?: 'row' | 'column';
    readonly padding?: number;
    readonly gap?: number;
    readonly background?: number;
    readonly radius?: number;
    readonly scroll?: boolean;
    readonly measureHeight?: (width: number) => number;
    readonly children?: readonly LayoutNode[];
}
export interface LayoutText {
    readonly text: string;
    readonly color?: number;
}
export type LayoutNode = LayoutBox | LayoutText;
export declare const GLYPH_WIDTH = 8;
export declare const GLYPH_HEIGHT = 16;
declare const COMMAND_STRIDE = 44;
export declare function packLayout(root: LayoutBox): {
    nodes: Uint8Array<ArrayBuffer>;
    text: Uint8Array<ArrayBuffer>;
    ids: Map<string, number>;
    scrollId: number;
    count: number;
    intrinsicHeights: Map<number, (width: number) => number>;
};
export declare enum LayoutCommand {
    Rectangle = 1,
    Border = 2,
    Text = 3,
    ClipStart = 5,
    ClipEnd = 6
}
export declare function createClayLayout(module?: WebAssembly.Module, counters?: VentanaCounters): Promise<{
    commandBytes: Uint8Array<ArrayBuffer>;
    debugText: Uint8Array<ArrayBuffer>;
    inspectorOpen: () => boolean;
    run(layout: ReturnType<typeof packLayout>, width: number, height: number, scroll: number, inspectorWidth?: number, x?: number, y?: number, pressed?: boolean, wheel?: number): number;
    scrollRange: (id: number) => number;
}>;
export type ClayLayout = Awaited<ReturnType<typeof createClayLayout>>;
export { COMMAND_STRIDE };
