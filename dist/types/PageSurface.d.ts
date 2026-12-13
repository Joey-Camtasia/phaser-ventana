import type { Bounds, VentanaBatch } from './Batch.js';
import { type VentanaPaintContext } from './Window.js';
import { type VentanaSliderBinding, type VentanaToggleBinding } from './FormControls.js';
import { type PageArt } from './PageArt.js';
import type { VentanaStyleRole } from './Theme.js';
import type { VentanaTextField } from './TextField.js';
import type { LayoutBox, LayoutSize, VentanaControl, VentanaMenuSource, VentanaWindowHandle, VentanaWindowOptions, createPhaserVentana } from './phaser.ventana.js';
export type PageUi = ReturnType<typeof createPhaserVentana>;
export declare const DEFAULT_PAGE_FADE: {
    enter: number;
    exit: number;
    delay: number;
};
export type PageView = {
    width: number;
    height: number;
    scale: number;
    viewportWidth?: number;
    portrait?: boolean;
};
type TextSpan = {
    text: string;
    color?: string;
    weight?: number;
};
type PageText = {
    color?: string;
    gradient?: readonly [string, string];
    size?: number;
    weight?: number;
    align?: CanvasTextAlign;
    lineHeight?: number;
    letterSpacing?: number;
    font?: 'mono';
    wrap?: boolean;
    inset?: number;
    paddingY?: number;
};
export type PageElement = PageText & {
    themeRole?: VentanaStyleRole | false;
    text?: string;
    spans?: readonly TextSpan[];
    background?: number;
    hoverBackground?: number;
    border?: number;
    focusBorder?: number;
    bottomBorder?: number;
    topBorder?: number;
    rightBorder?: number;
    progress?: number;
    radius?: number;
    glass?: boolean;
    shadow?: {
        color: number;
        blur: number;
        y?: number;
    };
    offsetY?: number;
    zoom?: number;
    image?: {
        url: string;
        size: number;
        pixelArt?: boolean;
        rounded?: boolean;
        cornerRadius?: number;
        opacity?: number;
        fallback?: string;
        inline?: boolean;
    };
    art?: PageArt;
    scrollLayers?: {
        height: number;
        key?: string;
    };
    badge?: string;
    layers?: readonly PageLayer[];
    control?: VentanaControl;
    field?: VentanaTextField;
    paint?(batch: VentanaBatch, bounds: Bounds, clip: Bounds, scale: number, context: VentanaPaintContext): void;
};
export type PageLayer = Bounds & {
    id: string;
    style: PageElement;
};
export type PageLayout = {
    box(id: string, width: LayoutSize, height: LayoutSize, visual?: PageElement, layout?: Partial<LayoutBox>): LayoutBox;
    row(children: readonly LayoutBox[], layout?: Partial<LayoutBox>): LayoutBox;
    column(children: readonly LayoutBox[], layout?: Partial<LayoutBox>): LayoutBox;
    text(id: string, value: string, height: number | 'fit', visual?: Omit<PageElement, 'text'>, width?: LayoutSize): LayoutBox;
    button(id: string, title: string, action: (() => void) | undefined, width?: LayoutSize, visual?: PageElement, height?: number): LayoutBox;
    toggle(id: string, title: string, binding: VentanaToggleBinding, width?: LayoutSize): LayoutBox;
    slider(id: string, title: string, binding: VentanaSliderBinding, width?: LayoutSize): LayoutBox;
    tabs(id: string, items: readonly {
        id: string;
        label: string;
        disabled?: boolean;
    }[], selected: string, select: (id: string) => void, width?: LayoutSize): LayoutBox;
    measure(value: string | readonly TextSpan[], visual?: PageText): number;
    lines(value: string, width: number, visual?: PageText): string[];
};
export declare function openPageSurface(ui: PageUi, view: () => PageView, options: Pick<VentanaWindowOptions, 'id' | 'title' | 'onClose' | 'scrollbar'> & {
    window?: Partial<VentanaWindowOptions>;
    contextMenu?: VentanaMenuSource;
    onUserClose?: () => void;
    designWidth?: number;
    readTitle?(): string;
    fadeTiming?: VentanaWindowOptions['fadeTiming'];
    onPainted?(): void;
}, build: (layout: PageLayout, view: PageView) => readonly LayoutBox[]): {
    ready: Promise<VentanaWindowHandle | null>;
    sync: () => void;
    invalidate(): void;
    close(): void;
};
export declare const glassPanel: {
    background: number;
    border: number;
    radius: number;
    glass: boolean;
};
export declare const mutedText: {
    color: string;
};
export {};
