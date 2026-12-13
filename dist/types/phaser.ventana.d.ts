import * as Phaser from 'phaser';
import { type Bounds, type VentanaBatch } from './Batch.js';
import { type VentanaMenuItem } from './ContextMenus.js';
import { type ClayLayout } from './clayLayout.js';
import { type RadialMenuItems } from './RadialMenu.js';
import { type VentanaTaskbarAction, type VentanaTaskbarOptions } from './Taskbar.js';
import { type VentanaTextFieldOptions } from './TextField.js';
import { type VentanaTextFormatter } from './TextFormatter.js';
import { type VentanaTooltip } from './Tooltips.js';
import { type VentanaImage } from './WindowIcons.js';
import { type VentanaLayoutStorage } from './WindowWorkspace.js';
import type { VentanaMenuImage, VentanaMenuLabelSpan } from './ContextMenuMedia.js';
import { type VentanaDragAnimation, type VentanaThemePreset, type VentanaWindowAnimations } from './Theme.js';
import { type VentanaControl, type VentanaPointer, type VentanaWindow, type VentanaWindowOptions, type VentanaWindowUpdate } from './Window.js';
export type { RadialMenuItem, RadialMenuItems } from './RadialMenu.js';
export type { LayoutBox, LayoutNode, LayoutSize, LayoutText } from './clayLayout.js';
export type { VentanaMenuImage, VentanaMenuLabelSpan } from './ContextMenuMedia.js';
export type { VentanaMenuItem, VentanaMenuSource } from './ContextMenus.js';
export { VENTANA_ANIMATIONS, VENTANA_DRAG_ANIMATIONS, VENTANA_ARCANE_THEME, VENTANA_AURORA_THEME, VENTANA_BLUEPRINT_THEME, VENTANA_DEEPSEA_THEME, VENTANA_ECLIPSE_THEME, VENTANA_FIRE_THEME, VENTANA_FROST_THEME, VENTANA_GLASS_THEME, VENTANA_GLOW_THEME, VENTANA_MERCURY_THEME, VENTANA_PAPYRUS_THEME, VENTANA_PRISM_THEME, VENTANA_SMOKE_THEME, VENTANA_STORM_THEME, VENTANA_THEMES, type VentanaDragAnimation, type VentanaMaterialEffect, type VentanaStyle, type VentanaStyleRole, type VentanaStyles, type VentanaTheme, type VentanaThemeName, type VentanaThemePreset, type VentanaWindowAnimations, } from './Theme.js';
export type { VentanaButtonImage, VentanaFrameImages, VentanaThemeImage, VentanaWindowImages } from './WindowArtwork.js';
export type { VentanaControl, VentanaHeaderButton, VentanaPaintContext, VentanaPointer, VentanaWindowAppearance, VentanaWindowOptions, VentanaWindowUpdate } from './Window.js';
export type { VentanaTaskbarAction, VentanaTaskbarOptions } from './Taskbar.js';
export type { VentanaTextField, VentanaTextFieldOptions, VentanaTextRun } from './TextField.js';
export type { VentanaIcon, VentanaImage, VentanaLabel } from './WindowIcons.js';
export type { VentanaTooltip, VentanaTooltipContent, VentanaTooltipGroup } from './Tooltips.js';
export type { VentanaGesturePointer, VentanaPointerPhase } from './Window.js';
export type { VentanaViewportAnchor, VentanaWindowAnchor } from './WindowAnchors.js';
export { openPageSurface, DEFAULT_PAGE_FADE, glassPanel, mutedText, type PageElement, type PageLayer, type PageLayout, type PageUi, type PageView } from './PageSurface.js';
export { createVentanaLayoutStorage, type VentanaLayoutStorage } from './WindowWorkspace.js';
export { createVentanaSlider, createVentanaToggle, paintButton, paintSlider, paintToggle, type VentanaSliderBinding, type VentanaToggleBinding } from './FormControls.js';
export { openVentanaDiagnostics, type VentanaCounters } from './Diagnostics.js';
export interface RadialMenuOptions {
    anchor: {
        x: number;
        y: number;
    };
    items: RadialMenuItems;
    holdKey?: string;
    onSelect: (index: number) => void;
}
export interface VentanaOverlay {
    readonly visible: boolean;
    update(now: number): boolean;
    paint(batch: VentanaBatch, clay: ClayLayout, viewport: Bounds): void;
}
export interface PhaserVentanaOptions {
    readonly host?: () => Phaser.Game | null;
    readonly theme?: VentanaThemePreset;
    readonly animations?: VentanaWindowAnimations;
    readonly dragAnimation?: VentanaDragAnimation;
    readonly dragEffects?: boolean;
    readonly tooltipDelay?: () => number;
    readonly taskbar?: VentanaTaskbarOptions;
    readonly windowSnapping?: boolean | number;
    readonly layoutStorage?: VentanaLayoutStorage;
    readonly rememberWindowLayout?: boolean;
    readonly keyboardNavigation?: boolean;
    readonly textFormatter?: VentanaTextFormatter;
}
export interface VentanaWindowHandle {
    readonly id: string | undefined;
    readonly isOpen: boolean;
    readonly isMinimized: boolean;
    readonly isMaximized: boolean;
    close(): void;
    minimize(): void;
    maximize(): void;
    restore(): void;
    focus(): void;
    update(patch: VentanaWindowUpdate): void;
    signalAttention(): void;
    invalidate(): void;
    scrollTo(scroll: number): void;
    diagnostics: VentanaWindow['diagnostics'];
    controlAt(clientX: number, clientY: number): {
        bounds: Bounds;
        control: VentanaControl;
        pointer: VentanaPointer;
    } | undefined;
    toggleInspector(): void;
}
type DrawSharedUi = (output: Phaser.Renderer.WebGL.DrawingContext) => void;
type SharedVentanaSurface = {
    draw?: DrawSharedUi;
    outgoing: Set<DrawSharedUi>;
    viewport?: () => {
        width: number;
        height: number;
    };
    viewportBlocker?: DrawSharedUi;
    resetInput?(blocked: boolean): void;
};
export declare function enableSharedPhaserVentana(game: Phaser.Game, viewport?: SharedVentanaSurface['viewport']): DrawSharedUi;
export declare function setSharedVentanaViewportBlocker(game: Phaser.Game, draw?: DrawSharedUi): void;
export declare function usesSharedPhaserVentana(game: Phaser.Game | null): boolean;
export declare function isPhaserVentanaWindowAt(canvas: HTMLCanvasElement, x: number, y: number, space?: 'client' | 'game'): boolean;
export type PhaserVentana = ReturnType<typeof createVentanaManager>;
export declare function createPhaserVentana(hostOrOptions?: PhaserVentanaOptions | (() => Phaser.Game | null), themeOptions?: VentanaThemePreset): PhaserVentana;
export declare function installVentana(game: Phaser.Game, options?: Omit<PhaserVentanaOptions, 'host'>): PhaserVentana;
declare function createVentanaManager(options: PhaserVentanaOptions, sharedOnly: boolean, themeOptions?: VentanaThemePreset): {
    textFormatter: VentanaTextFormatter;
    readonly radialMenuOpen: boolean;
    readonly contextMenuOpen: boolean;
    closeContextMenu: () => void;
    isContextMenuAt(clientX: number, clientY: number): boolean;
    openRadialMenu(options: RadialMenuOptions): boolean;
    closeRadialMenu: () => void;
    diagnostics(): {
        openWindows: number;
        minimizedWindows: number;
        hostFrames: {
            samples: number;
            p95Ms: number;
            p99Ms: number;
            over33Ms: number;
        };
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
    attachSharedOverlay: (view: VentanaOverlay) => Promise<void>;
    openWindow: (options: VentanaWindowOptions) => Promise<VentanaWindowHandle | null>;
    setAnimations(next: VentanaWindowAnimations): void;
    animationsEnabled: () => boolean;
    setDragAnimation: (animation: VentanaDragAnimation) => void;
    setDragEffects(enabled: boolean): void;
    setWindowSnapping(value: boolean | number): void;
    setLayoutPersistence(enabled: boolean): void;
    resetWindowLayout(): void;
    readonly theme: Readonly<{
        radius: number;
        framelessRadius: number;
        background: number;
        header: number;
        border: number;
        focusedBorder: number;
        shadow: number;
        focusedShadow: number;
        blur: number;
        saturation: number;
        styles?: import("./Theme.js").VentanaStyles;
        images?: import("./WindowArtwork.js").VentanaWindowImages | null;
        material?: {
            readonly grain: number;
            readonly rim: number;
            readonly tooltipBackground: number;
            readonly effect?: import("./Theme.js").VentanaMaterialEffect;
        };
    }>;
    setTheme(preset?: VentanaThemePreset): void;
    prepareImage: (image: VentanaMenuImage) => VentanaImage;
    prepareLabel: (label: readonly VentanaMenuLabelSpan[], color: number) => import("./WindowIcons.js").VentanaLabel;
    clientPoint: (x: number, y: number) => DOMPoint;
    gamePoint(x: number, y: number): DOMPoint;
    outputPixelScale: () => {
        x: number;
        y: number;
    } | undefined;
    prepareLayout(): Promise<void>;
    textField: (options: VentanaTextFieldOptions) => {
        control: VentanaControl;
        focus: (pointer?: VentanaPointer) => void;
        paint: (batch: VentanaBatch, area: Bounds, clip: Bounds, scale?: number, themeColor?: number) => void;
        readonly focused: boolean;
        readonly selectionStart: number;
        readonly selectionEnd: number;
        select: (start: number, end: number, direction?: 'forward' | 'backward') => void;
        sync(): void;
        blur: () => void;
        destroy(): void;
    };
    setExternalTooltip: (next: {
        content: VentanaTooltip;
        clientX: number;
        clientY: number;
    } | null) => void;
    readonly tooltipTitle: string | undefined;
    isTooltipAt(clientX: number, clientY: number): boolean;
    controlAt(clientX: number, clientY: number): {
        control: VentanaControl;
        bounds: Bounds;
        pointer: VentanaPointer;
    } | undefined;
    isWindowAt(clientX: number, clientY: number): boolean;
    setPointerPreview(preview: {
        image?: VentanaImage;
        text: string;
        x: number;
        y: number;
        size: number;
    } | {
        paint: (batch: VentanaBatch, view: Bounds, time: number) => 'active' | 'finished' | void;
    } | null): void;
    registerTaskbarAction: (action: VentanaTaskbarAction) => () => void;
    clearTransientWindows(clearAll?: boolean): void;
    setCrosshair(next: {
        x: number;
        y: number;
        opacity: number;
    } | null): void;
    getWindow: (id: string) => VentanaWindowHandle | undefined;
    closeTopWindow(exclude?: readonly string[]): boolean;
    openMenu: (clientX: number, clientY: number, items: readonly VentanaMenuItem[]) => Promise<VentanaWindowHandle | null>;
    toggleInspector(): boolean;
    destroy: () => void;
    finishPageTransitions: () => void;
};
