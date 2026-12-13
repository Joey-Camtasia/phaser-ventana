import * as Phaser from 'phaser';
import { createForegroundBackdrops, createVentanaBackdrop } from './Backdrop.js';
import { createVentanaBatch, type Bounds, type VentanaBatch } from './Batch.js';
import { createContextMenus, type VentanaMenuItem } from './ContextMenus.js';
import { createClayLayout, type ClayLayout } from './clayLayout.js';
import { createVentanaCounters, createVentanaFrameTiming } from './Diagnostics.js';
import { createRadialMenu, radialMenuDirection, radialMenuHit, RADIAL_MENU_SIZE, type RadialMenuItems } from './RadialMenu.js';
import { createVentanaTaskbar, type VentanaTaskbarAction, type VentanaTaskbarOptions } from './Taskbar.js';
import { createVentanaTextField, type VentanaTextFieldOptions } from './TextField.js';
import { plainTextFormatter, type VentanaTextFormatter } from './TextFormatter.js';
import { createVentanaTooltips, type VentanaTooltip } from './Tooltips.js';
import { clampWindowGroup, placeWindowAnchors } from './WindowAnchors.js';
import { NO_WINDOW_BURN, WINDOW_BURN_MARGIN } from './WindowBurn.js';
import { createWindowDragEffects } from './WindowDragEffects.js';
import { createWindowGestures } from './WindowGestures.js';
import { createWindowIcons, type VentanaImage } from './WindowIcons.js';
import { snapWindowToViewport, type VentanaLayoutStorage } from './WindowWorkspace.js';
import type { VentanaMenuImage, VentanaMenuLabelSpan } from './ContextMenuMedia.js';
import { resolveVentanaTheme, VENTANA_GLASS_THEME, type VentanaDragAnimation, type VentanaThemePreset, type VentanaWindowAnimations } from './Theme.js';
import { createVentanaWindow, HeaderAction, WindowArea, type VentanaControl, type VentanaPointer, type VentanaWindow, type VentanaWindowOptions, type VentanaWindowUpdate } from './Window.js';

export type { RadialMenuItem, RadialMenuItems } from './RadialMenu.js';
export type { LayoutBox, LayoutNode, LayoutSize, LayoutText } from './clayLayout.js';
export type { VentanaMenuImage, VentanaMenuLabelSpan } from './ContextMenuMedia.js';
export type { VentanaMenuItem, VentanaMenuSource } from './ContextMenus.js';
export {
    VENTANA_ANIMATIONS, VENTANA_DRAG_ANIMATIONS, VENTANA_ARCANE_THEME, VENTANA_AURORA_THEME, VENTANA_BLUEPRINT_THEME,
    VENTANA_DEEPSEA_THEME, VENTANA_ECLIPSE_THEME,
    VENTANA_FIRE_THEME, VENTANA_FROST_THEME, VENTANA_GLASS_THEME, VENTANA_GLOW_THEME, VENTANA_MERCURY_THEME, VENTANA_PAPYRUS_THEME,
    VENTANA_PRISM_THEME, VENTANA_SMOKE_THEME, VENTANA_STORM_THEME, VENTANA_THEMES,
    type VentanaDragAnimation, type VentanaMaterialEffect, type VentanaStyle, type VentanaStyleRole, type VentanaStyles,
    type VentanaTheme, type VentanaThemeName, type VentanaThemePreset, type VentanaWindowAnimations,
} from './Theme.js';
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
export { createVentanaSlider, createVentanaToggle, paintButton, paintSlider, paintToggle,
    type VentanaSliderBinding, type VentanaToggleBinding } from './FormControls.js';
export { openVentanaDiagnostics, type VentanaCounters } from './Diagnostics.js';

export interface RadialMenuOptions {
    anchor: { x: number; y: number };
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
    controlAt(clientX: number, clientY: number): { bounds: Bounds; control: VentanaControl; pointer: VentanaPointer } | undefined;
    toggleInspector(): void;
}

const ARROW_KEYS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const GESTURE_DEAD_ZONE_SQUARED = 14 ** 2;

const WINDOW_SHADOW_MARGIN = 22;
const WINDOW_INTRO_MAX_SCALE = 1.01;
const MAX_PIXEL_RATIO = 2;
const CONTENT_REFRESH_MS = 150;
const RESIZE_CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const;
const gameWindowHitTests = new WeakMap<HTMLCanvasElement, (x: number, y: number, space: 'client' | 'game') => boolean>();
type DrawSharedUi = (output: Phaser.Renderer.WebGL.DrawingContext) => void;
type SharedVentanaSurface = {
    draw?: DrawSharedUi;
    outgoing: Set<DrawSharedUi>;
    viewport?: () => { width: number; height: number };
    viewportBlocker?: DrawSharedUi;
    resetInput?(blocked: boolean): void;
};
const sharedSurfaces = new WeakMap<Phaser.Game, SharedVentanaSurface>();

export function enableSharedPhaserVentana(game: Phaser.Game, viewport?: SharedVentanaSurface['viewport']): DrawSharedUi {
    const surface: SharedVentanaSurface = { outgoing: new Set(), viewport };
    sharedSurfaces.set(game, surface);
    return output => {
        if (surface.outgoing.size) for (const draw of surface.outgoing) draw(output);
        surface.draw?.(output);
        surface.viewportBlocker?.(output);
    };
}

export function setSharedVentanaViewportBlocker(game: Phaser.Game, draw?: DrawSharedUi): void {
    const surface = sharedSurfaces.get(game);
    if (!surface || surface.viewportBlocker === draw) return;
    surface.viewportBlocker = draw;
    surface.resetInput?.(Boolean(draw));
}

export function usesSharedPhaserVentana(game: Phaser.Game | null): boolean {
    return !!game && sharedSurfaces.has(game);
}

export function isPhaserVentanaWindowAt(canvas: HTMLCanvasElement, x: number, y: number, space: 'client' | 'game' = 'client'): boolean {
    return gameWindowHitTests.get(canvas)?.(x, y, space) ?? false;
}

export type PhaserVentana = ReturnType<typeof createVentanaManager>;

export function createPhaserVentana(hostOrOptions?: PhaserVentanaOptions | (() => Phaser.Game | null), themeOptions?: VentanaThemePreset): PhaserVentana {
    const options: PhaserVentanaOptions = typeof hostOrOptions === 'function' ? { host: hostOrOptions } : hostOrOptions ?? {};
    return createVentanaManager(options, false, themeOptions);
}

const installations = new WeakMap<Phaser.Game, PhaserVentana>();

export function installVentana(game: Phaser.Game, options: Omit<PhaserVentanaOptions, 'host'> = {}): PhaserVentana {
    const existing = installations.get(game);
    if (existing) return existing;
    if (game.renderer?.type !== Phaser.WEBGL || !game.scene.scenes.length) {
        throw new Error('Install Ventana from the create() method of a Phaser WebGL scene.');
    }
    if (sharedSurfaces.has(game)) throw new Error('This game already has a Ventana render hook.');

    const renderer = game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const draw = enableSharedPhaserVentana(game);
    let installed = true;
    const ui = createVentanaManager({ ...options, host: () => installed ? game : null }, true);
    const destroy = ui.destroy;
    const textField = ui.textField;
    const fields = new Set<ReturnType<typeof textField>>();
    const present = () => draw(renderer.baseDrawingContext);
    ui.textField = options => {
        if (!installed) throw new Error('This Ventana installation has been destroyed.');
        const field = textField(options);
        const destroy = field.destroy;
        field.destroy = () => { fields.delete(field); destroy(); };
        fields.add(field);
        return field;
    };
    ui.destroy = () => {
        if (!installed) return;
        installed = false;
        installations.delete(game);
        renderer.off(Phaser.Renderer.Events.POST_RENDER, present);
        game.events.off(Phaser.Core.Events.DESTROY, ui.destroy);
        sharedSurfaces.delete(game);
        for (const field of fields) field.destroy();
        destroy();
    };
    installations.set(game, ui);
    renderer.on(Phaser.Renderer.Events.POST_RENDER, present);
    game.events.once(Phaser.Core.Events.DESTROY, ui.destroy);
    return ui;
}

function createVentanaManager(options: PhaserVentanaOptions, sharedOnly: boolean, themeOptions?: VentanaThemePreset) {
    const { host, tooltipDelay } = options;
    const textFormatter = options.textFormatter ?? plainTextFormatter;
    const counters = createVentanaCounters();
    const hostFrames = createVentanaFrameTiming();
    const initialTheme = resolveVentanaTheme(VENTANA_GLASS_THEME, options.theme ?? themeOptions);
    const theme = { ...initialTheme };
    let windowAnimations = options.animations ?? 'classic';
    let dragAnimation = options.dragAnimation ?? (options.dragEffects === false ? 'off' : 'wobble');
    let snapDistance = snapThreshold(options.windowSnapping ?? false);
    let rememberWindowLayout = options.rememberWindowLayout === true;
    const defaultPlacement = new WeakMap<VentanaWindow, VentanaWindowUpdate>();
    let keyboardWindow: VentanaWindow | undefined;
    const dragEffects = createWindowDragEffects();
    let game: Phaser.Game | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let batch: ReturnType<typeof createVentanaBatch> | null = null;
    let sharedSurface: SharedVentanaSurface | undefined;
    let sharedAtlasKey = 'phaser.ventana';
    let backdrop: ReturnType<typeof createVentanaBackdrop> | undefined;
    let popupBackdrop: ReturnType<typeof createVentanaBackdrop> | undefined;
    let popupBatch: VentanaBatch | undefined;
    let popupWindows: readonly VentanaWindow[] = [];
    const foregroundBackdrops = host ? undefined : createForegroundBackdrops(theme);
    let backdropRenderer: Phaser.Renderer.WebGL.WebGLRenderer | undefined;
    let sharedDirty = true;
    let outputWidth = 0, outputHeight = 0;
    let menu: ReturnType<typeof createRadialMenu> | null = null;
    let radialMenuBatch: VentanaBatch | undefined;
    let active: RadialMenuOptions | null = null;
    let listeners: AbortController | null = null;
    let windowListeners: AbortController | null = null;
    let clay: ReturnType<typeof createClayLayout> | undefined;
    let tooltips: ReturnType<typeof createVentanaTooltips> | undefined;
    const externalTooltipOwner = {};
    let externalTooltip: { content: VentanaTooltip; clientX: number; clientY: number } | null = null;
    let externalTooltipBoot: Promise<void> | undefined;
    let tooltipClientX = Number.NaN, tooltipClientY = Number.NaN;
    let sharedOverlay: { view: VentanaOverlay; layout: ClayLayout } | undefined;
    const windows: VentanaWindow[] = [];
    let lowerWindows: readonly VentanaWindow[] = windows;
    const minimizedWindows = new Set<VentanaWindow>();
    const namedWindows = new Map<string, { options: VentanaWindowOptions; ready: Promise<VentanaWindowHandle | null>; entry?: VentanaWindow; handle?: VentanaWindowHandle }>();
    const pendingWindows = new Set<{ options: VentanaWindowOptions; cancelled: boolean }>();
    const contextMenuWindows = new WeakSet<VentanaWindow>();
    const taskbarWindows = new WeakSet<VentanaWindow>();
    const attention = new WeakSet<VentanaWindow>();
    let icons = createWindowIcons(requestDraw);
    function makeTaskbar() {
        return createVentanaTaskbar(options.taskbar ?? {}, icons, options => mountWindow(options, false, true), viewWidth, textFormatter);
    }
    let taskbar: ReturnType<typeof makeTaskbar> | undefined = makeTaskbar();
    let crosshair: { x: number; y: number; opacity: number } | null = null;
    let pointerPreview: { image?: VentanaImage; text: string; x: number; y: number; size: number }
        | { paint: (batch: VentanaBatch, view: Bounds, time: number) => 'active' | 'finished' | void } | null = null;
    const windowGestures = createWindowGestures(controlPointer);
    const contextMenus = createContextMenus<VentanaWindowHandle>(
        options => mountWindow(options, true), () => ({ width: viewWidth(), height: viewHeight() }),
    );
    let drag: {
        entry: VentanaWindow;
        pointer: number;
        area: WindowArea;
        action: HeaderAction;
        control?: VentanaControl;
        controlBounds?: Bounds;
        capture?: Element;
        x: number;
        y: number;
        grab?: { x: number; y: number };
        start: Bounds;
    } | null = null;
    let cursorTarget: HTMLElement | SVGElement | undefined;
    let previousCursor = '';
    let previousCursorPriority = '';
    let previousTouchAction: { value: string; priority: string } | undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function animationStyle(): VentanaWindowAnimations { return reducedMotion.matches ? 'off' : windowAnimations; }
    let hoveredWindow: VentanaWindow | undefined;
    let hoveredControl: VentanaControl | undefined;
    let generation = 0;
    let selected = 0;
    let surfaceReady = false;
    let camera: Phaser.Cameras.Scene2D.Camera | null = null;
    let worldCanvas: HTMLCanvasElement | null = null;
    let surfaceListeners: AbortController | null = null;
    let refreshTimer = 0;
    let maxBackingSize = Infinity;
    let gameToClient = new DOMMatrix();
    let clientToGame = gameToClient;
    let viewportDirty = false;
    let frame = 0;
    let left = 0;
    let top = 0;
    let menuSize = RADIAL_MENU_SIZE;
    let inputScale = 1;
    let pressedPointer = -1;
    let pressedItem = -1;

    let sharedViewport: { width: number; height: number } | undefined;

    function viewWidth(): number { return sharedViewport?.width ?? host?.()?.scale.gameSize.width ?? window.innerWidth; }
    function viewHeight(): number { return sharedViewport?.height ?? host?.()?.scale.gameSize.height ?? window.innerHeight; }

    function snapThreshold(value: boolean | number): number {
        return value === true ? 12 : typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
    }

    function restoreSavedPlacement(entry: VentanaWindow): void {
        if (!entry.id || !entry.canRememberLayout) return;
        const placement = options.layoutStorage?.read(entry.id);
        if (placement) entry.update(placement, viewWidth(), viewHeight());
    }
    function xAt(x: number, y: number): number { return clientToGame.a * x + clientToGame.c * y + clientToGame.e; }
    function yAt(x: number, y: number): number { return clientToGame.b * x + clientToGame.d * y + clientToGame.f; }

    function syncWorldBounds(): void {
        if (!worldCanvas) return;
        sharedViewport = sharedSurface?.viewport?.();
        const width = worldCanvas.clientWidth;
        const height = worldCanvas.clientHeight;
        if (!width || !height) return;
        const rect = worldCanvas.getBoundingClientRect();
        const transform = getComputedStyle(worldCanvas).transform;
        const matrix = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
        const scaleX = width / viewWidth();
        const scaleY = height / viewHeight();
        const x = rect.left - Math.min(0, matrix.a * width) - Math.min(0, matrix.c * height);
        const y = rect.top - Math.min(0, matrix.b * width) - Math.min(0, matrix.d * height);
        gameToClient = new DOMMatrix([matrix.a * scaleX, matrix.b * scaleX, matrix.c * scaleY, matrix.d * scaleY, x, y]);
        clientToGame = gameToClient.inverse();
    }

    function placeMenu(): void {
        if (!active) return;
        const viewport = sharedSurface && worldCanvas?.getBoundingClientRect();
        const minX = Math.max(0, Math.ceil(viewport?.left ?? 0));
        const minY = Math.max(0, Math.ceil(viewport?.top ?? 0));
        const maxX = Math.min(window.innerWidth, Math.floor(viewport?.right ?? window.innerWidth));
        const maxY = Math.min(window.innerHeight, Math.floor(viewport?.bottom ?? window.innerHeight));
        menuSize = Math.max(1, Math.min(RADIAL_MENU_SIZE, maxX - minX, maxY - minY));
        left = Math.max(minX, Math.min(maxX - menuSize, Math.round(active.anchor.x - menuSize / 2)));
        top = Math.max(minY, Math.min(maxY - menuSize, Math.round(active.anchor.y - menuSize / 2)));
        inputScale = RADIAL_MENU_SIZE / menuSize;
    }

    function placeCanvas(): void {
        if (!canvas || !game || !camera || !batch) return;
        foregroundBackdrops?.sync(windows);
        let minX = active ? left : Infinity;
        let minY = active ? top : Infinity;
        let maxX = active ? left + menuSize : -Infinity;
        let maxY = active ? top + menuSize : -Infinity;
        const { a, b, c, d, e, f } = gameToClient;
        function includeBounds(bounds: Bounds, margin: number, scale: number): void {
            const centerX = bounds.x + bounds.width / 2;
            const centerY = bounds.y + bounds.height / 2;
            const screenX = a * centerX + c * centerY + e;
            const screenY = b * centerX + d * centerY + f;
            const halfWidth = (bounds.width / 2 + margin) * scale;
            const halfHeight = (bounds.height / 2 + margin) * scale;
            const extentX = Math.abs(a) * halfWidth + Math.abs(c) * halfHeight;
            const extentY = Math.abs(b) * halfWidth + Math.abs(d) * halfHeight;
            minX = Math.min(minX, screenX - extentX);
            minY = Math.min(minY, screenY - extentY);
            maxX = Math.max(maxX, screenX + extentX);
            maxY = Math.max(maxY, screenY + extentY);
        }
        for (const { bounds, visualBounds, windowAnchor, scalesOnOpen, anchorVisible, scrim, burnFront } of windows) {
            if (!anchorVisible) continue;
            if (scrim) {
                includeBounds({ x: 0, y: 0, width: viewWidth(), height: viewHeight() }, 0, 1);
                break;
            }
            const scale = scalesOnOpen && animationStyle() !== 'off' ? WINDOW_INTRO_MAX_SCALE : 1;
            includeBounds(bounds, WINDOW_SHADOW_MARGIN, scale);
            if (burnFront !== NO_WINDOW_BURN) includeBounds(visualBounds, WINDOW_BURN_MARGIN, 1);
            else if (windowAnchor || (windowAnimations !== 'classic' && windowAnimations !== 'off')) includeBounds(visualBounds, WINDOW_SHADOW_MARGIN, 1);
        }
        dragEffects.includeBounds(includeBounds);
        const tooltipBounds = tooltips?.bounds;
        if (tooltipBounds) includeBounds(tooltipBounds, 0, 1);
        if (pointerPreview && 'paint' in pointerPreview) {
            includeBounds({ x: 0, y: 0, width: viewWidth(), height: viewHeight() }, 0, 1);
        } else if (pointerPreview) {
            const { x, y, size } = pointerPreview;
            includeBounds({ x: xAt(x, y) - size / 2, y: yAt(x, y) - size / 2, width: size, height: size }, 0, 1);
        }
        if (!Number.isFinite(minX)) {
            canvas.style.display = 'none';
            return;
        }
        const x = Math.floor(Math.max(0, minX));
        const y = Math.floor(Math.max(0, minY));
        const width = Math.max(1, Math.ceil(Math.min(window.innerWidth, maxX)) - x);
        const height = Math.max(1, Math.ceil(Math.min(window.innerHeight, maxY)) - y);
        const density = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, maxBackingSize / Math.max(width, height));
        const pixelWidth = Math.max(1, Math.round(width * density));
        const pixelHeight = Math.max(1, Math.round(height * density));
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) game.scale.resize(pixelWidth, pixelHeight);
        camera.setZoom(pixelWidth / width, pixelHeight / height);
        batch.setProjection(x, y, gameToClient);
        canvas.style.left = `${x}px`;
        canvas.style.top = `${y}px`;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        canvas.style.pointerEvents = active && !windows.length ? 'auto' : 'none';
        canvas.style.zIndex = !host || active ? '10000' : '5';
        canvas.style.display = 'block';
    }

    function paint(time: number): void {
        if (!batch) return;
        const buildStart = performance.now();
        if (viewportDirty) {
            viewportDirty = false;
            syncWorldBounds();
        }
        let animating = false;
        let movingBounds = false;
        const animations = animationStyle();
        const dragAnimating = dragEffects.advance(time, dragAnimation !== 'off' && !reducedMotion.matches);
        for (let index = windows.length - 1; index >= 0; index--) {
            const entry = windows[index];
            if (!entry) continue;
            movingBounds ||= entry.animatingBounds;
            if (entry.advanceMotion(time, animations)) animating = true;
            else if (entry.state !== 'open') finishExit(entry);
        }
        if (movingBounds) {
            placeAnchoredWindows();
            for (const entry of windows) entry.syncVisualBounds();
        }
        if (!batch || !hasContent()) return;
        const focused = windows.findLast(entry => entry.state === 'open' && entry.anchorVisible && !entry.clickThrough && !taskbarWindows.has(entry));
        const aimX = crosshair ? xAt(crosshair.x, crosshair.y) : NaN;
        const aimY = crosshair ? yAt(crosshair.x, crosshair.y) : NaN;
        let layoutPending = false;
        let sharedLayerPainted = false;
        const popupStart = sharedSurface && theme.blur > 0
            ? windows.findIndex(entry => entry.popupBackdrop && entry.backdrop && entry.anchorVisible) : -1;
        if (popupStart >= 0) {
            popupBatch ??= createVentanaBatch(game!.scene.scenes[0]!, false, `${sharedAtlasKey}.popups`, counters, textFormatter);
            lowerWindows = windows.slice(0, popupStart);
            popupWindows = windows.slice(popupStart);
        } else {
            lowerWindows = windows;
            clearPopupBatch();
        }
        let drawing = batch;
        drawing.begin();
        drawing.useWindowCoordinates(true);
        for (const [index, entry] of windows.entries()) {
            if (!entry.anchorVisible) continue;
            if (!sharedLayerPainted && windowLayer(entry) >= 2) {
                paintSharedLayer(drawing);
                sharedLayerPainted = true;
            }
            if (index === popupStart) {
                drawing.finish();
                drawing = popupBatch!;
                drawing.begin();
                drawing.setProjection(0, 0, gameToClient);
                drawing.useWindowCoordinates(true);
            }
            const { x, y, width, height } = entry.visualBounds;
            entry.setAimOpacity(entry.layer !== 'overlay' && crosshair
                && aimX >= x && aimY >= y && aimX < x + width && aimY < y + height ? crosshair.opacity : 1);
            if (entry.scrim) {
                drawing.clipToWindow();
                drawing.setWindowMotion(1, 0, 0, entry.opacity * entry.revealVisibility);
                drawing.quad(0, 0, viewWidth(), viewHeight(), drawing.white, entry.scrim);
            }
            dragEffects.paint(entry, drawing, theme, time);
            entry.paint(drawing, entry === focused);
            animating ||= entry.animatingContent;
            layoutPending ||= entry.layoutPending;
        }
        if (!sharedLayerPainted) paintSharedLayer(drawing);
        if (Number.isFinite(tooltipClientX)) {
            const x = xAt(tooltipClientX, tooltipClientY), y = yAt(tooltipClientX, tooltipClientY);
            const target = tooltipWindowAt(x, y);
            if (target && target === hoveredWindow && target.controlAt(x, y)?.control !== hoveredControl) {
                updateHover(target, tooltipClientX, tooltipClientY);
            }
            trackTooltip(target, x, y);
        } else if (externalTooltip && !pointerPreview && !active && !contextMenus.isOpen && !sharedOverlay?.view.visible) {
            const { clientX, clientY, content } = externalTooltip;
            tooltips?.track(externalTooltipOwner, 0, content, xAt(clientX, clientY), yAt(clientX, clientY), true);
        } else {
            tooltips?.clear();
        }
        tooltips?.paint(drawing, viewWidth(), viewHeight());
        if (active) {
            if (!menu || radialMenuBatch !== drawing) {
                radialMenuBatch = drawing;
                menu = createRadialMenu(drawing);
            }
            drawing.useWindowCoordinates(false);
            menu.setItems(active.items);
            menu.draw(left, top, 1 / inputScale, selected);
        }
        let previewAnimating = false;
        if (pointerPreview) {
            drawing.useWindowCoordinates(true);
            drawing.setWindowMotion(1, 0, 0, 'paint' in pointerPreview ? 1 : 0.85);
            drawing.clipToWindow();
            if ('paint' in pointerPreview) {
                const state = pointerPreview.paint(drawing, { x: 0, y: 0, width: viewWidth(), height: viewHeight() }, time);
                previewAnimating = state === 'active';
                if (state === 'finished') pointerPreview = null;
            } else {
                const { image, text, size } = pointerPreview;
                const x = xAt(pointerPreview.x, pointerPreview.y) - size / 2;
                const y = yAt(pointerPreview.x, pointerPreview.y) - size / 2;
                const bounds = { x, y, width: size, height: size };
                drawing.rounded(x, y, size, size, 5, 0x1e293bee);
                drawing.rounded(x, y, size, size, 5, 0x93c5fdcc, undefined, 1);
                if (image?.ready) image.paint(drawing, x, y, bounds);
                else drawing.text(text, x + 4, y + 10, 0xffffffff, bounds, 0.8);
            }
        }
        const animateRim = animations !== 'off' && !!theme.material && (theme.material.effect
            ? windows.some(entry => entry.anchorVisible && entry.hasMaterialSurface)
            : !!focused?.hasMaterialSurface && !contextMenuWindows.has(focused));
        batch.setRimMotion(animateRim);
        if (drawing !== batch) drawing.setRimMotion(animateRim);
        drawing.finish();
        placeCanvas();
        counters.builds++;
        counters.lastBuildMs = performance.now() - buildStart;
        counters.buildMs += counters.lastBuildMs;
        if (animating || dragAnimating || previewAnimating || layoutPending || (animateRim && !sharedSurface)) requestDraw();
    }

    function clearPopupBatch(): void {
        if (!popupWindows.length) return;
        popupWindows = [];
        popupBatch?.begin();
        popupBatch?.finish();
    }

    function paintSharedLayer(batch: VentanaBatch): void {
        if (!sharedOverlay?.view.visible || !worldCanvas) return;
        batch.useWindowCoordinates(false);
        batch.clipToWindow();
        batch.setWindowMotion(1, 0, 0, 1);
        sharedOverlay.view.paint(batch, sharedOverlay.layout, worldCanvas.getBoundingClientRect());
        batch.useWindowCoordinates(true);
    }

    function requestDraw(): void {
        sharedDirty = true;
        if (!hasContent()) {
            lowerWindows = windows;
            clearPopupBatch();
            foregroundBackdrops?.clear();
            if (frame) window.cancelAnimationFrame(frame);
            frame = 0;
            if (canvas) canvas.style.display = 'none';
            batch?.begin();
            batch?.finish();
            surfaceListeners?.abort();
            surfaceListeners = null;
            return;
        }
        if (sharedSurface || !surfaceReady || frame) return;
        frame = window.requestAnimationFrame(time => {
            frame = 0;
            if (!hasContent() || !game || !canvas) return;
            paint(time);
            if (!game || !canvas || !hasContent()) return;
            game.step(time, 0);
            canvas.style.visibility = 'visible';
        });
    }

    function hasContent(): boolean {
        return !!(active || windows.length || sharedOverlay?.view.visible || externalTooltip || pointerPreview);
    }

    function watchSurface(): void {
        if (surfaceListeners) return;
        const controller = new AbortController();
        surfaceListeners = controller;
        const { signal } = controller;
        window.addEventListener('resize', resizeViewport, { signal });
        reducedMotion.addEventListener('change', requestDraw, { signal });
        window.visualViewport?.addEventListener('resize', resizeViewport, { signal });
        const observeDensity = () => {
            const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
            query.addEventListener('change', () => {
                resizeViewport();
                observeDensity();
            }, { once: true, signal });
        };
        observeDensity();
        if (worldCanvas) {
            const observer = new ResizeObserver(resizeViewport);
            observer.observe(worldCanvas);
            signal.addEventListener('abort', () => observer.disconnect(), { once: true });
        }
    }

    function drawBackdrop(output: Phaser.Renderer.WebGL.DrawingContext, entries = lowerWindows, popups = false): void {
        if (!worldCanvas || theme.blur <= 0 || !entries.some(entry => entry.backdrop || entry.elementBackdrops.length)) return;
        const renderer = output.renderer;
        const effect = popups
            ? popupBackdrop ??= createVentanaBackdrop(renderer, theme, counters)
            : backdrop ??= createVentanaBackdrop(renderer, theme, counters);
        effect?.draw(output, entries, viewWidth(), viewHeight(), worldCanvas.clientWidth, worldCanvas.clientHeight);
    }

    function drawHostedBackdrop(): void {
        if (backdropRenderer) drawBackdrop(backdropRenderer.baseDrawingContext);
    }

    function updateBackdropListener(): void {
        const renderer = host?.()?.renderer;
        const next = !sharedSurface && theme.blur > 0 && renderer?.type === Phaser.WEBGL && windows.some(entry => entry.canDrawBackdrop)
            ? renderer as Phaser.Renderer.WebGL.WebGLRenderer : undefined;
        if (next === backdropRenderer) return;
        backdropRenderer?.off(Phaser.Renderer.Events.POST_RENDER, drawHostedBackdrop);
        backdropRenderer = next;
        backdropRenderer?.on(Phaser.Renderer.Events.POST_RENDER, drawHostedBackdrop);
    }

    function drawShared(output: Phaser.Renderer.WebGL.DrawingContext): void {
        if (!camera || !batch) return;
        if (sharedOverlay?.view.update(performance.now())) {
            if (sharedOverlay.view.visible) watchSurface();
            requestDraw();
        }
        if (!hasContent() || document.hidden) {
            hostFrames.pause();
            if (!hasContent()) return;
        } else hostFrames.sample(performance.now());
        if (sharedDirty || output.width !== outputWidth || output.height !== outputHeight) {
            sharedDirty = false;
            outputWidth = output.width;
            outputHeight = output.height;
            viewportDirty = false;
            syncWorldBounds();
            placeMenu();
            const sx = output.width / viewWidth(), sy = output.height / viewHeight();
            const { a, b, c, d, e, f } = clientToGame;
            camera.matrixCombined.setTransform(a * sx, b * sy, c * sx, d * sy, e * sx, f * sy);
            batch.setProjection(0, 0, gameToClient);
            paint(performance.now());
        }
        if (!camera || !batch || !hasContent()) return;
        drawBackdrop(output);
        const previousCamera = output.camera;
        output.setCamera(camera);
        batch.draw(output);
        if (popupWindows.length && popupBatch) {
            drawBackdrop(output, popupWindows, true);
            popupBatch.draw(output);
        }
        output.setCamera(previousCamera!);
    }

    function trackWorldCanvas(currentGame: Phaser.Game): void {
        worldCanvas = currentGame.canvas;
        syncWorldBounds();
        gameWindowHitTests.set(worldCanvas, windowHitTest);
    }

    const windowHitTest = (x: number, y: number, space: 'client' | 'game') => {
        if (space === 'game') {
            if (!sharedViewport || !game) return windowAt(x, y) >= 0;
            const { canvasBounds, displayScale } = game.scale;
            x = canvasBounds.x - window.scrollX + x / displayScale.x;
            y = canvasBounds.y - window.scrollY + y / displayScale.y;
        }
        return windowAt(xAt(x, y), yAt(x, y)) >= 0;
    };

    function bootSurface(): boolean {
        const currentGame = host?.();
        const shared = currentGame && sharedSurfaces.get(currentGame);
        if (shared) {
            const scene = currentGame.scene.scenes[0];
            if (!scene) return false;
            game = currentGame;
            sharedSurface = shared;
            trackWorldCanvas(currentGame);
            sharedAtlasKey = 'phaser.ventana';
            for (let suffix = 1; scene.textures.exists(sharedAtlasKey); suffix++) sharedAtlasKey = `phaser.ventana.${suffix}`;
            batch = createVentanaBatch(scene, false, sharedAtlasKey, counters, textFormatter);
            camera = new Phaser.Cameras.Scene2D.Camera(0, 0, 1, 1).setScene(scene, false);
            shared.draw = drawShared;
            shared.resetInput = resetViewportInput;
            return true;
        }
        if (sharedOnly) return false;
        const element = document.createElement('canvas');
        const attributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: true, preserveDrawingBuffer: true };
        const context = (element.getContext('webgl2', attributes) ?? element.getContext('webgl', attributes)) as
            WebGL2RenderingContext | WebGLRenderingContext | null;
        if (!context) return false;
        const [maxWidth, maxHeight] = context.getParameter(context.MAX_VIEWPORT_DIMS) as Int32Array;
        maxBackingSize = Math.min(context.getParameter(context.MAX_TEXTURE_SIZE), maxWidth!, maxHeight!);
        if (currentGame) trackWorldCanvas(currentGame);
        canvas = element;
        canvas.dataset['phaserVentana'] = '';
        Object.assign(canvas.style, { position: 'fixed', display: 'none', visibility: 'hidden', touchAction: 'none', imageRendering: 'auto' });
        canvas.addEventListener('webglcontextlost', closeRadialMenu);
        const config: Phaser.Types.Core.GameConfig = {
            type: Phaser.WEBGL,
            width: 1,
            height: 1,
            canvas,
            context: context as unknown as CanvasRenderingContext2D,
            parent: document.body,
            transparent: true,
            banner: false,
            input: { keyboard: false, mouse: false, touch: false, gamepad: false },
            audio: { noAudio: true },
            scene: {
                create(this: Phaser.Scene) {
                    batch = createVentanaBatch(this, true, undefined, counters, textFormatter);
                    camera = this.cameras.main.setOrigin(0, 0);
                    this.renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, requestDraw);
                    surfaceReady = true;
                    if (hasContent()) paint(performance.now());
                    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
                        this.game.loop.sleep();
                        if (canvas && hasContent()) canvas.style.visibility = 'visible';
                    });
                },
            },
        };
        game = new Phaser.Game(config);
        return true;
    }

    function select(index: number): void {
        if (index === selected) return;
        selected = index;
        requestDraw();
    }

    function commit(index: number): void {
        const onSelect = active?.onSelect;
        closeRadialMenu();
        onSelect?.(index);
    }

    function consume(event: Event): void {
        event.preventDefault();
        event.stopImmediatePropagation();
    }

    function consumePointerRelease(event: PointerEvent): void {
        consume(event);
        const controller = new AbortController();
        window.addEventListener('click', click => {
            if (click.pointerId === event.pointerId) consume(click);
        }, { capture: true, signal: controller.signal });
        window.setTimeout(() => controller.abort(), 0);
    }

    function pointerItem(event: PointerEvent): number {
        return radialMenuHit((event.clientX - left) * inputScale, (event.clientY - top) * inputScale);
    }

    function overRadial(event: PointerEvent): boolean {
        return event.clientX >= left && event.clientX < left + menuSize && event.clientY >= top && event.clientY < top + menuSize;
    }

    function onPointerMove(event: PointerEvent): void {
        if (!active || !event.isPrimary) return;
        if (active.holdKey) {
            const dx = event.clientX - active.anchor.x;
            const dy = event.clientY - active.anchor.y;
            if (dx * dx + dy * dy >= GESTURE_DEAD_ZONE_SQUARED) select(radialMenuDirection(dx, dy));
            return;
        }
        if (overRadial(event)) {
            const item = pointerItem(event);
            if (item >= 0) select(item);
        }
    }

    function onPointerDown(event: PointerEvent): void {
        if (!event.isPrimary || event.button !== 0) return;
        if (!overRadial(event)) {
            if (!active?.holdKey) closeRadialMenu();
            return;
        }
        consume(event);
        pressedPointer = event.pointerId;
        pressedItem = pointerItem(event);
    }

    function onPointerUp(event: PointerEvent): void {
        if (event.pointerId !== pressedPointer) return;
        pressedPointer = -1;
        consumePointerRelease(event);
        const item = pointerItem(event);
        if (item !== pressedItem || item === -1) return;
        if (item === -2) closeRadialMenu();
        else commit(item);
    }

    function onPointerCancel(event: PointerEvent): void {
        if (event.pointerId === pressedPointer) pressedPointer = -1;
    }

    function onKeyDown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            consume(event);
            closeRadialMenu();
            return;
        }
        const direction = ARROW_KEYS.indexOf(event.key);
        if (direction >= 0 || event.key === 'Tab') {
            consume(event);
            select(direction >= 0 ? direction : (selected + (event.shiftKey ? 3 : 1)) % 4);
        } else if (event.key === 'Enter' || event.key === ' ') {
            consume(event);
            if (!event.repeat) commit(selected);
        }
    }

    function onKeyUp(event: KeyboardEvent): void {
        if (event.code !== active?.holdKey) return;
        consume(event);
        commit(selected);
    }

    function listen(): void {
        listeners = new AbortController();
        const { signal } = listeners;
        const capture = { signal, capture: true };
        window.addEventListener('pointermove', onPointerMove, capture);
        window.addEventListener('pointerdown', onPointerDown, capture);
        window.addEventListener('pointerup', onPointerUp, capture);
        window.addEventListener('pointercancel', onPointerCancel, capture);
        window.addEventListener('keydown', onKeyDown, capture);
        window.addEventListener('keyup', onKeyUp, capture);
        window.addEventListener('blur', closeRadialMenu, { signal });
    }

    function resizeViewport(): void {
        viewportDirty = true;
        if (sharedSurface?.viewport) syncWorldBounds();
        dragEffects.clear();
        windowGestures.cancel();
        placeMenu();
        const width = viewWidth(), height = viewHeight();
        contextMenus.resize(width, height);
        for (const entry of windows) if (entry.state === 'open') {
            entry.stopBoundsMotion();
            entry.clampToViewport(width, height);
        }
        placeAnchoredWindows();
        syncTaskbar();
        requestDraw();
    }

    function resetViewportInput(blocked: boolean): void {
        if (blocked) {
            contextMenus.close();
            closeRadialMenu();
            windowGestures.cancel();
            releaseDrag();
            dragEffects.clear();
            pointerPreview = null;
            externalTooltip = null;
            clearTooltip();
            updateHover(undefined);
            setCursor();
        }
        syncWorldBounds();
        resizeViewport();
    }

    function placeAnchoredWindows(): void {
        placeWindowAnchors(windows, id => namedWindows.get(id)?.entry, viewWidth(), viewHeight());
        if (windowGestures.active) windowGestures.cancelHidden();
        if (drag && !drag.entry.anchorVisible) releaseDrag();
        if (hoveredWindow && !hoveredWindow.anchorVisible) updateHover(undefined);
        syncTouchAction();
    }

    function syncTouchAction(): void {
        if (!worldCanvas) return;
        const style = worldCanvas.style;
        const needsTouchAction = windows.some(entry => entry.state === 'open' && entry.anchorVisible && entry.touchGestures && !entry.clickThrough);
        if (needsTouchAction && !previousTouchAction) {
            previousTouchAction = { value: style.getPropertyValue('touch-action'), priority: style.getPropertyPriority('touch-action') };
            style.setProperty('touch-action', 'none');
        } else if (!needsTouchAction && previousTouchAction) {
            style.setProperty('touch-action', previousTouchAction.value, previousTouchAction.priority);
            previousTouchAction = undefined;
        }
    }

    function windowAt(x: number, y: number): number {
        for (let index = windows.length - 1; index >= 0; index--) {
            if (windows[index]!.area(x, y) !== WindowArea.None) return index;
        }
        return -1;
    }

    function tooltipWindowAt(x: number, y: number): VentanaWindow | undefined {
        for (let index = windows.length - 1; index >= 0; index--) {
            const entry = windows[index]!;
            if (entry.area(x, y) !== WindowArea.None) return entry;
            if (entry.clickThrough && entry.state === 'open' && entry.anchorVisible && entry.controlAt(x, y)?.control.tooltip) return entry;
        }
        return undefined;
    }

    function focusWindow(entry: VentanaWindow): void {
        const index = windows.indexOf(entry);
        if (entry.state !== 'open' || !entry.anchorVisible || entry.clickThrough || taskbarWindows.has(entry) || index < 0) return;
        const layer = windowLayer(entry);
        const top = windows.findLastIndex(window => windowLayer(window) === layer);
        if (index === top) return;
        windows.splice(index, 1);
        windows.splice(top, 0, entry);
        requestDraw();
    }

    function hitControl(entry: VentanaWindow | undefined, clientX: number, clientY: number) {
        const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
        const hit = entry?.controlAt(x, y);
        if (!entry || !hit) return;
        const { bounds, control } = hit;
        return { control, bounds, pointer: controlPointer(entry, bounds, clientX, clientY) };
    }

    function controlPointer(entry: VentanaWindow, bounds: Bounds, clientX: number, clientY: number): VentanaPointer {
        const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
        return { x: entry.layoutX(x, y) - bounds.x, y: entry.layoutY(x, y) - bounds.y,
            width: bounds.width, height: bounds.height, clientX, clientY };
    }

    function clearTooltip(): void {
        const owned = Number.isFinite(tooltipClientX);
        tooltipClientX = tooltipClientY = Number.NaN;
        if (owned || !externalTooltip) tooltips?.clear();
    }

    function setExternalTooltip(next: typeof externalTooltip): void {
        if (!next && !externalTooltip) return;
        externalTooltip = next;
        if (!next) {
            if (!Number.isFinite(tooltipClientX)) tooltips?.clear();
            requestDraw();
            return;
        }
        if (tooltips) { requestDraw(); return; }
        if (externalTooltipBoot) return;
        const start = generation;
        externalTooltipBoot = getClayLayout().then(layout => {
            if (start !== generation || !externalTooltip) return;
            if (!game && !bootSurface()) return;
            tooltips ??= createVentanaTooltips(layout, requestDraw, tooltipDelay, theme);
            watchSurface();
            requestDraw();
        }).catch(error => console.error('Could not open the Phaser tooltip surface', error))
            .finally(() => { if (start === generation) externalTooltipBoot = undefined; });
    }

    function trackTooltip(entry: VentanaWindow | undefined, x: number, y: number): void {
        if (!tooltips) return;
        if (!entry || active || sharedOverlay?.view.visible && entry.layer !== 'overlay'
            || windows.some(window => window.state === 'open' && window.dismissedOnOutside)) {
            tooltips.clear();
            return;
        }
        const area = entry.area(x, y);
        const action = area === WindowArea.Body ? entry.actionAt(x, y) : HeaderAction.None;
        if (action) {
            const label = entry.headerAction(action)?.label ?? (action === HeaderAction.Close ? 'Close'
                : action === HeaderAction.Minimize ? 'Minimize' : entry.isMaximized ? 'Restore' : 'Maximize');
            tooltips.track(entry, action, label, x, y);
            return;
        }
        const region = area < WindowArea.North ? entry.controlAt(x, y) : undefined;
        if (region?.control.tooltip) tooltips.track(entry, region, region.control.tooltip, x, y);
        else tooltips.clear();
    }

    function updateHover(entry: VentanaWindow | undefined, clientX = NaN, clientY = NaN): void {
        if (!entry && !Number.isFinite(clientX)) clearTooltip();
        if (entry !== hoveredWindow) {
            hoveredWindow?.setHovered(false);
            hoveredWindow?.setHoveredControl();
            hoveredWindow?.setHeaderState(HeaderAction.None);
            entry?.setHovered(true);
            hoveredWindow = entry;
            requestDraw();
        }
        const hit = hitControl(entry, clientX, clientY);
        if (entry?.setHoveredControl(hit?.control)) requestDraw();
        if (hoveredControl !== hit?.control) {
            hoveredControl?.onHover?.(null);
            hoveredControl = hit?.control;
        }
        hit?.control.onHover?.(hit.pointer);
    }

    function exitWindow(entry: VentanaWindow, state: 'minimized' | 'closing'): void {
        if (entry.state === 'closing' || entry.state === state) return;
        if (state === 'minimized' && !entry.minimizable) return;
        if (entry === keyboardWindow) clearKeyboardFocus();
        contextMenus.closeFor(entry);
        windowGestures.cancel(entry);
        if (minimizedWindows.delete(entry)) {
            entry.startExit('closing', performance.now());
            forgetWindow(entry);
            closeAnchoredChildren(entry);
            syncTaskbar();
            entry.closed?.();
            return;
        }
        if (!windows.includes(entry)) return;
        const wasMinimized = entry.state === 'minimized';
        const now = performance.now();
        const visible = entry.startExit(state, now);
        if (state === 'closing') closeAnchoredChildren(entry);
        placeAnchoredWindows();
        if (entry === hoveredWindow) {
            updateHover(undefined);
            setCursor();
        }
        if (drag?.entry === entry) {
            releaseDrag();
            entry.inspect(-1, -1, false);
            setCursor();
        }
        if (wasMinimized || !visible || !entry.advanceMotion(now, animationStyle())) finishExit(entry);
        else {
            updateRefreshTimer();
            requestDraw();
        }
        if (state === 'minimized' && entry.state === 'minimized') entry.minimizedChanged?.(true);
        if (!taskbarWindows.has(entry)) syncTaskbar();
    }

    function closeWindow(entry: VentanaWindow): void {
        exitWindow(entry, 'closing');
    }

    function forgetWindow(entry: VentanaWindow): void {
        if (entry.id && namedWindows.get(entry.id)?.entry === entry) namedWindows.delete(entry.id);
        attention.delete(entry);
    }

    function syncTaskbar(): void {
        if (!taskbar) return;
        const minimized = [...windows.filter(entry => entry.state === 'minimized'), ...minimizedWindows];
        taskbar.update(minimized.map(entry => ({ title: entry.title, icon: entry.icon, attention: attention.has(entry),
            action: () => restoreWindow(entry) })));
    }

    function closeAnchoredChildren(entry: VentanaWindow): void {
        if (!entry.id) return;
        for (const child of [...windows, ...minimizedWindows]) {
            if (child.windowAnchor?.targetId === entry.id) closeWindow(child);
        }
    }

    function finishExit(entry: VentanaWindow): void {
        const index = windows.indexOf(entry);
        if (index < 0) return;
        windows.splice(index, 1);
        if (entry.state === 'minimized') minimizedWindows.add(entry);
        updateBackdropListener();
        updateRefreshTimer();
        if (windows.length === 0) {
            windowListeners?.abort();
            windowListeners = null;
        }
        requestDraw();
        if (entry.state === 'closing') {
            forgetWindow(entry);
            entry.closed?.();
        }
    }

    function restoreWindow(entry: VentanaWindow): void {
        if (entry.state === 'open') {
            setMaximized(entry, false);
            return;
        }
        if (entry.state !== 'minimized') return;
        const wasHidden = minimizedWindows.delete(entry);
        if (!wasHidden && !windows.includes(entry)) return;
        const width = viewWidth(), height = viewHeight();
        attention.delete(entry);
        entry.restore(!wasHidden);
        entry.setMaximized(false, width, height);
        entry.clampToViewport(width, height);
        if (wasHidden) insertWindow(entry);
        placeAnchoredWindows();
        if (entry.inspectorOpen) closeOtherInspectors(entry, width, height);
        focusWindow(entry);
        syncWorldBounds();
        updateBackdropListener();
        entry.refresh();
        updateRefreshTimer();
        watchSurface();
        listenForWindows();
        requestDraw();
        entry.minimizedChanged?.(false);
        syncTaskbar();
    }

    function reopenWindow(entry: VentanaWindow): void {
        if (!windows.includes(entry)) return;
        entry.restore(true);
        placeAnchoredWindows();
        updateBackdropListener();
        updateRefreshTimer();
        focusWindow(entry);
        requestDraw();
    }

    function setMaximized(entry: VentanaWindow, value: boolean): void {
        if (entry.state !== 'open' || !entry.anchorVisible
            || !entry.setMaximized(value, viewWidth(), viewHeight(), animationStyle() === 'off' ? undefined : performance.now())) return;
        windowGestures.cancel(entry);
        if (drag?.entry === entry) releaseDrag();
        placeAnchoredWindows();
        focusWindow(entry);
        clearTooltip();
        requestDraw();
    }

    function updateRefreshTimer(): void {
        if (windows.some(entry => entry.state === 'open' && entry.hasRefresh)) {
            if (!refreshTimer) refreshTimer = window.setInterval(() => {
                let changed = false;
                for (const entry of windows) if (entry.state === 'open' && entry.refresh()) changed = true;
                if (changed) requestDraw();
            }, CONTENT_REFRESH_MS);
        } else if (refreshTimer) {
            window.clearInterval(refreshTimer);
            refreshTimer = 0;
        }
    }

    function setCursor(target?: EventTarget | null, cursor?: string): void {
        const next = cursor && (target instanceof HTMLElement || target instanceof SVGElement) ? target : undefined;
        if (next !== cursorTarget) {
            cursorTarget?.style.setProperty('cursor', previousCursor, previousCursorPriority);
            cursorTarget = next;
            previousCursor = next?.style.getPropertyValue('cursor') ?? '';
            previousCursorPriority = next?.style.getPropertyPriority('cursor') ?? '';
        }
        if (next && cursor && next.style.cursor !== cursor) next.style.cursor = cursor;
    }

    function windowCursor(area: WindowArea, action: HeaderAction, dragging: boolean): string | undefined {
        if (area >= WindowArea.North) {
            const x = area & WindowArea.West ? -1 : area & WindowArea.East ? 1 : 0;
            const y = area & WindowArea.North ? -1 : area & WindowArea.South ? 1 : 0;
            const { a, b, c, d } = gameToClient;
            const angle = Math.atan2(b * x + d * y, a * x + c * y);
            return RESIZE_CURSORS[(Math.round(angle / (Math.PI / 4)) + 4) % 4];
        }
        if (action) return 'pointer';
        if (area === WindowArea.Header) return dragging ? 'grabbing' : 'grab';
        return undefined;
    }

    function updateWindowPointer(event: PointerEvent, entry?: VentanaWindow): void {
        const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
        const area = entry?.area(x, y) ?? WindowArea.None;
        const action = area === WindowArea.Body && entry ? entry.actionAt(x, y) : HeaderAction.None;
        if (entry?.setHeaderState(action)) requestDraw();
        if (event.pointerType !== 'touch') {
            const gesture = drag && (drag.capture || drag.action) ? drag : null;
            const control = entry && entry === hoveredWindow ? hoveredControl : undefined;
            const cursor = gesture ? windowCursor(gesture.area, gesture.action, true) :
                area < WindowArea.North && control?.cursor ? control.cursor :
                area < WindowArea.North && control?.onActivate ? 'pointer' :
                area === WindowArea.Body && control?.contextMenu && !control.onDrag ? 'context-menu' :
                area < WindowArea.North && control?.onPointer ? 'grab' :
                area === WindowArea.Header && control?.onDrag ? undefined : windowCursor(area, action, false);
            setCursor(event.target, cursor);
        }
    }

    function releaseDrag(commit = false) {
        const gesture = drag;
        drag = null;
        if (gesture?.capture?.hasPointerCapture(gesture.pointer)) gesture.capture.releasePointerCapture(gesture.pointer);
        if (gesture) {
            const effectChanged = dragEffects.release(gesture.entry, performance.now(), commit);
            if (gesture.entry.setHeaderState(HeaderAction.None, HeaderAction.None) || effectChanged) requestDraw();
        }
        return gesture;
    }

    function onWindowDown(event: PointerEvent): void {
        if (event.isPrimary) clearTooltip();
        if ((active && overRadial(event)) || event.button !== 0 || drag) return;
        const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
        const entry = !worldCanvas || event.target === worldCanvas ? windows[windowAt(x, y)] : undefined;
        if (windowGestures.active) {
            const hit = hitControl(entry, event.clientX, event.clientY);
            if (entry && hit) windowGestures.start(entry, hit, event);
            consume(event);
            return;
        }
        if (!event.isPrimary) return;
        clearKeyboardFocus();
        const inMenu = !!entry && contextMenuWindows.has(entry);
        if (!inMenu) contextMenus.close();
        const index = entry ? windows.indexOf(entry) : -1;
        for (let i = windows.length - 1; i > index; i--) {
            const above = windows[i]!;
            if (!contextMenuWindows.has(above) && above.state === 'open' && above.dismissedOnOutside) closeWindow(above);
        }
        if (!entry || index < 0) return;
        if (!inMenu) focusWindow(entry);
        const hit = entry.area(x, y);
        const action = hit === WindowArea.Body ? entry.actionAt(x, y) : HeaderAction.None;
        const target = action || hit >= WindowArea.North ? undefined : hitControl(entry, event.clientX, event.clientY);
        if (target && windowGestures.start(entry, target, event)) {
            if (event.pointerType !== 'touch') setCursor(event.target, target.control.cursor ?? 'grabbing');
            consume(event);
            requestDraw();
            return;
        }
        const control = target?.control.disabled ? undefined : target?.control;
        const activate = control?.onActivate || control?.onDrag;
        const area = activate || (!action && hit < WindowArea.North && entry.inspect(x, y, true)) ? WindowArea.Body : hit;
        const capture = (area >= WindowArea.North || area === WindowArea.Header) && event.isTrusted && event.target instanceof Element ? event.target : undefined;
        capture?.setPointerCapture(event.pointerId);
        drag = { entry, pointer: event.pointerId, area, action, control: activate ? control : undefined,
            controlBounds: target ? { ...target.bounds } : undefined, capture, x, y,
            grab: area === WindowArea.Header ? { x: entry.layoutX(x, y) - entry.bounds.x, y: entry.layoutY(x, y) - entry.bounds.y } : undefined,
            start: { ...entry.bounds } };
        entry.setHeaderState(action, action);
        updateWindowPointer(event, entry);
        if (activate && target) control?.onDrag?.(target.pointer);
        consume(event);
        requestDraw();
    }

    function onWindowMove(event: PointerEvent): void {
        if (windowGestures.dispatch(event, 'move')) {
            consume(event);
            requestDraw();
            return;
        }
        const pointerX = xAt(event.clientX, event.clientY), pointerY = yAt(event.clientX, event.clientY);
        if (event.isPrimary) {
            if (event.pointerType === 'mouse') contextMenus.move(pointerX, pointerY);
            const onSurface = !active && (!worldCanvas || event.target === worldCanvas);
            const entry = onSurface ? windows[windowAt(pointerX, pointerY)] : undefined;
            updateHover(event.pointerType === 'touch' ? undefined : entry, event.clientX, event.clientY);
            updateWindowPointer(event, entry);
            const target = onSurface && !drag && !event.buttons && event.pointerType !== 'touch'
                ? tooltipWindowAt(pointerX, pointerY) : undefined;
            if (target) {
                tooltipClientX = event.clientX;
                tooltipClientY = event.clientY;
                trackTooltip(target, pointerX, pointerY);
            } else {
                clearTooltip();
            }
            for (const window of windows) if (window.state === 'open' && window.inspect(pointerX, pointerY)) requestDraw();
        }
        if (drag?.pointer !== event.pointerId) return;
        const { entry, area, action, control, controlBounds, x, y, grab, start } = drag;
        if (control?.onDrag && controlBounds) {
            control.onDrag(controlPointer(entry, controlBounds, event.clientX, event.clientY));
        } else if (area >= WindowArea.North) {
            entry.resizeFrom(start, area, pointerX - x, pointerY - y, viewWidth(), viewHeight());
            placeAnchoredWindows();
        } else if (area === WindowArea.Header) {
            if (pointerX === x && pointerY === y && entry.bounds.x === start.x && entry.bounds.y === start.y) return;
            const previousX = entry.bounds.x, previousY = entry.bounds.y;
            entry.detachViewportAnchor();
            entry.bounds.x = start.x + pointerX - x;
            entry.bounds.y = start.y + pointerY - y;
            if (snapDistance && entry.canSnap) snapWindowToViewport(entry.bounds, viewWidth(), viewHeight(), snapDistance);
            entry.clampToViewport(viewWidth(), viewHeight());
            clampWindowGroup(entry, windows, viewWidth(), viewHeight());
            placeAnchoredWindows();
            if (grab && dragAnimation !== 'off' && !reducedMotion.matches) {
                dragEffects.move(entry, previousX, previousY, grab, performance.now(), dragAnimation);
            }
        } else if (area === WindowArea.Body && !drag.control && !action && event.pointerType === 'touch') {
            entry.scrollBy(x, y, y - pointerY);
            drag.y = pointerY;
        } else return;
        consume(event);
        requestDraw();
    }

    function onWindowUp(event: PointerEvent): void {
        if (windowGestures.dispatch(event, event.type === 'pointerup' ? 'up' : 'cancel')) {
            if (event.type === 'pointerup') consumePointerRelease(event);
            else consume(event);
            updateHover(undefined);
            setCursor();
            requestDraw();
            return;
        }
        if (drag?.pointer !== event.pointerId) return;
        const { entry, action, area, start, control, controlBounds } = releaseDrag(event.type === 'pointerup')!;
        const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
        if (entry.inspect(x, y, false)) requestDraw();
        if (event.type !== 'pointerup') {
            updateHover(undefined);
            setCursor();
            if (event.type === 'pointercancel') consume(event);
            return;
        }
        consumePointerRelease(event);
        if (rememberWindowLayout && entry.id && entry.canRememberLayout && (area === WindowArea.Header || area >= WindowArea.North)) {
            const { x, y, width, height } = entry.bounds;
            if (x !== start.x || y !== start.y || width !== start.width || height !== start.height) {
                options.layoutStorage?.write(entry.id, { x, y, width, height });
            }
        }
        const target = document.elementFromPoint(event.clientX, event.clientY);
        const top = !worldCanvas || target === worldCanvas ? windows[windowAt(x, y)] : undefined;
        const overEntry = top === entry;
        if (control) {
            const hit = hitControl(entry, event.clientX, event.clientY);
            if (control.onDrag && controlBounds) {
                control.onDrag(controlPointer(entry, controlBounds, event.clientX, event.clientY));
            } else if (hit?.control === control && overEntry && !control.disabled) {
                control.onActivate?.(hit.pointer);
            }
            requestDraw();
        } else if (action && overEntry && entry.area(x, y) === WindowArea.Body && entry.actionAt(x, y) === action) {
            if (action === HeaderAction.Close) closeWindow(entry);
            else if (action === HeaderAction.Maximize) setMaximized(entry, !entry.isMaximized);
            else if (action >= HeaderAction.Custom) {
                const custom = entry.headerAction(action);
                if (!custom?.disabled) custom?.onActivate();
            }
            else if (entry.minimizable) exitWindow(entry, 'minimized');
            else entry.legacyMinimize?.();
        }
        if (event.pointerType === 'touch') {
            updateHover(undefined);
        } else {
            const hovered = top?.state === 'open' ? top : undefined;
            updateHover(hovered, event.clientX, event.clientY);
            updateWindowPointer(event, hovered);
        }
    }

    function onWindowWheel(event: WheelEvent): void {
        if (active || (worldCanvas && event.target !== worldCanvas)) return;
        const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
        const entry = windows[windowAt(x, y)];
        if (!entry) return;
        const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? entry.bounds.height : 1);
        const hit = hitControl(entry, event.clientX, event.clientY);
        if (hit?.control.onWheel) {
            hit.control.onWheel(hit.pointer, delta);
            requestDraw();
        } else if (entry.inspect(x, y, false, delta) || entry.scrollBy(x, y, delta)) {
            if (contextMenuWindows.has(entry)) contextMenus.scrolled(x, y);
            requestDraw();
        }
        consume(event);
    }

    function onWindowContext(event: MouseEvent): void {
        if (event instanceof PointerEvent && event.pointerType && event.pointerType !== 'mouse') return;
        if (active) return;
        if (worldCanvas && event.target !== worldCanvas) {
            contextMenus.close();
            return;
        }
        const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
        const entry = windows[windowAt(x, y)];
        if (contextMenus.openedAt(x, y) || entry && contextMenuWindows.has(entry)) {
            consume(event);
            return;
        }
        contextMenus.close();
        if (!entry) return;
        const hit = hitControl(entry, event.clientX, event.clientY);
        if (hit?.control.onContextMenu && !hit.control.contextMenu) {
            consume(event);
            hit.control.onContextMenu(hit.pointer);
            return;
        }
        const source = hit?.control.contextMenu ?? entry.contextMenu;
        if (!source) return;
        const pointer = hit?.control.contextMenu ? hit.pointer : controlPointer(entry, entry.bounds, event.clientX, event.clientY);
        const items = typeof source === 'function' ? source(pointer) : source;
        if (!items?.length) return;
        focusWindow(entry);
        consume(event);
        void openMenu(event.clientX, event.clientY, items).catch(error => console.error('Could not open the Ventana context menu', error));
    }

    function listenForWindows(): void {
        if (windowListeners) return;
        windowListeners = new AbortController();
        const { signal } = windowListeners;
        const capture = { signal, capture: true };
        window.addEventListener('pointerdown', onWindowDown, capture);
        window.addEventListener('pointermove', onWindowMove, capture);
        window.addEventListener('pointerup', onWindowUp, capture);
        window.addEventListener('pointercancel', onWindowUp, capture);
        window.addEventListener('lostpointercapture', onWindowUp, capture);
        window.addEventListener('pointerout', event => {
            if (event.relatedTarget || drag || windowGestures.active) return;
            updateHover(undefined);
            setCursor();
        }, capture);
        window.addEventListener('wheel', onWindowWheel, { ...capture, passive: false });
        window.addEventListener('contextmenu', onWindowContext, capture);
        window.addEventListener('dblclick', event => {
            if (active || worldCanvas && event.target !== worldCanvas) return;
            const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
            const entry = windows[windowAt(x, y)];
            if (entry?.maximizable && entry.titleBarAt(x, y)) {
                setMaximized(entry, !entry.isMaximized);
                consume(event);
            }
        }, capture);
        window.addEventListener('keydown', event => {
            const top = windows.findLast(entry => entry.state === 'open' && entry.anchorVisible && !entry.clickThrough && !taskbarWindows.has(entry));
            const target = event.target;
            if (active || !top || (target instanceof HTMLElement && (
                target.isContentEditable || target.matches('input, textarea, select')
            ))) return;
            if (contextMenus.key(event) || top.key?.(event) || keyboardControlKey(top, event)) consume(event);
            else if (event.key === 'Escape' && top.dismissedOnOutside) {
                consume(event);
                closeWindow(top);
            }
        }, capture);
        window.addEventListener('blur', () => {
            clearKeyboardFocus();
            contextMenus.close();
            windowGestures.cancel();
            releaseDrag();
            updateHover(undefined);
            setCursor();
        }, { signal });
    }

    function clearKeyboardFocus(): void {
        if (keyboardWindow?.clearKeyboardFocus()) requestDraw();
        keyboardWindow = undefined;
    }

    function keyboardControlKey(entry: VentanaWindow, event: KeyboardEvent): boolean {
        if (!(entry.keyboardNavigation ?? options.keyboardNavigation)) return false;
        if (event.target instanceof Element && event.target.closest('button, a[href], [tabindex]:not(canvas)')) return false;
        if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
            if (entry !== keyboardWindow) clearKeyboardFocus();
            if (!entry.stepKeyboardFocus(event.shiftKey ? -1 : 1)) return false;
            keyboardWindow = entry;
            requestDraw();
            return true;
        }
        if (entry !== keyboardWindow) return false;
        if (event.key === 'Escape' && entry.keyboardRegion) {
            clearKeyboardFocus();
            return true;
        }
        const hit = entry.keyboardRegion;
        if (!hit) return false;
        if (hit.control.onKey?.(event)) {
            requestDraw();
            return true;
        }
        if (!hit.control.onActivate || (event.key !== 'Enter' && event.key !== ' ')) return false;
        if (!event.repeat) {
            const { x, y } = clientPoint(hit.clip.centerX, hit.clip.centerY);
            hit.control.onActivate(controlPointer(entry, hit.bounds, x, y));
        }
        requestDraw();
        return true;
    }

    function closeRadialMenu(): void {
        if (!active) return;
        active = null;
        pressedPointer = -1;
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        listeners?.abort();
        listeners = null;
        requestDraw();
    }

    function closeOtherInspectors(entry: VentanaWindow, width: number, height: number): void {
        for (const other of windows) {
            if (other !== entry && other.state === 'open' && other.inspectorOpen) other.toggleInspector(width, height);
        }
    }

    function toggleWindowInspector(entry: VentanaWindow): void {
        const width = viewWidth(), height = viewHeight();
        closeOtherInspectors(entry, width, height);
        entry.toggleInspector(width, height);
        placeAnchoredWindows();
        requestDraw();
    }

    function getClayLayout(): Promise<ClayLayout> {
        return clay ??= createClayLayout(undefined, counters).catch(error => { clay = undefined; throw error; });
    }

    async function attachSharedOverlay(view: VentanaOverlay): Promise<void> {
        const start = generation;
        if (!usesSharedPhaserVentana(host?.() ?? null)) throw new Error('Shared Phaser Ventana is unavailable');
        const layout = await getClayLayout();
        if (start !== generation) return;
        if (!game && !bootSurface()) throw new Error('Could not attach the Phaser Ventana overlay');
        sharedOverlay = { view, layout };
        sharedDirty = true;
    }

    function windowLayer(entry: VentanaWindow): number {
        return contextMenuWindows.has(entry) ? 3 : entry.layer === 'overlay' ? 2 : taskbarWindows.has(entry) ? 1 : entry.layer === 'background' ? -1 : 0;
    }

    function insertWindow(entry: VentanaWindow): void {
        const layer = windowLayer(entry);
        const index = windows.findIndex(window => windowLayer(window) > layer);
        if (index < 0) windows.push(entry);
        else windows.splice(index, 0, entry);
    }

    async function mountWindow(options: VentanaWindowOptions, menuPanel: boolean, taskbarPanel = false): Promise<VentanaWindowHandle | null> {
        const start = generation;
        const pending = { options, cancelled: false };
        if (!menuPanel && !taskbarPanel) pendingWindows.add(pending);
        let layout: ClayLayout;
        try { layout = await getClayLayout(); }
        finally { pendingWindows.delete(pending); }
        if (start !== generation || pending.cancelled) return null;
        const named = !menuPanel && !taskbarPanel && options.id ? namedWindows.get(options.id) : undefined;
        if (!menuPanel && !taskbarPanel && options.id && named?.options !== options) return null;
        if (!game && !bootSurface()) return null;
        const entry = createVentanaWindow(options, layout, theme, icons);
        if (named) named.entry = entry;
        if (menuPanel) contextMenuWindows.add(entry);
        else if (taskbarPanel) taskbarWindows.add(entry);
        else {
            contextMenus.close();
            windowGestures.cancel();
        }
        tooltips ??= createVentanaTooltips(layout, requestDraw, tooltipDelay, theme);
        entry.clampToViewport(viewWidth(), viewHeight());
        if (!menuPanel && !taskbarPanel && entry.canRememberLayout) {
            defaultPlacement.set(entry, { ...entry.bounds, smartAnchor: options.smartAnchor });
            if (rememberWindowLayout) restoreSavedPlacement(entry);
        }
        insertWindow(entry);
        placeAnchoredWindows();
        updateBackdropListener();
        syncWorldBounds();
        updateRefreshTimer();
        watchSurface();
        listenForWindows();
        requestDraw();
        const handle: VentanaWindowHandle = {
            id: entry.id,
            get isOpen() { return entry.state !== 'closing' && (minimizedWindows.has(entry) || windows.includes(entry)); },
            get isMinimized() { return entry.state === 'minimized' && handle.isOpen; },
            get isMaximized() { return entry.isMaximized && handle.isOpen; },
            close: () => closeWindow(entry),
            minimize: () => exitWindow(entry, 'minimized'),
            maximize: () => setMaximized(entry, true),
            restore: () => restoreWindow(entry),
            focus() {
                if (entry.state === 'minimized') restoreWindow(entry);
                else if (entry.state === 'closing') reopenWindow(entry);
                else focusWindow(entry);
            },
            update(patch) {
                if (!handle.isOpen) return;
                if (entry.update(patch, viewWidth(), viewHeight())) {
                    if (drag?.entry === entry) releaseDrag();
                    windowGestures.cancel(entry);
                    contextMenus.closeFor(entry);
                    if (hoveredWindow === entry) updateHover(undefined);
                    placeAnchoredWindows();
                }
                updateBackdropListener();
                updateRefreshTimer();
                if (entry.state === 'minimized') syncTaskbar();
                requestDraw();
            },
            signalAttention() {
                if (!handle.isMinimized || attention.has(entry)) return;
                attention.add(entry);
                syncTaskbar();
            },
            diagnostics: entry.diagnostics,
            invalidate() { if (entry.state === 'open' && windows.includes(entry)) requestDraw(); },
            scrollTo(scroll: number) {
                if (entry.state === 'open' && windows.includes(entry) && entry.scrollTo(scroll)) requestDraw();
            },
            controlAt(clientX: number, clientY: number) {
                if (worldCanvas && document.elementFromPoint(clientX, clientY) !== worldCanvas) return;
                if (entry !== windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))]) return;
                return hitControl(entry, clientX, clientY);
            },
            toggleInspector() {
                if (entry.state === 'open' && windows.includes(entry)) toggleWindowInspector(entry);
            },
        };
        if (named) named.handle = handle;
        return handle;
    }

    function openWindow(options: VentanaWindowOptions): Promise<VentanaWindowHandle | null> {
        const id = options.id;
        if (!id) return mountWindow(options, false);
        const existing = namedWindows.get(id);
        if (existing && options.layer !== 'background') {
            if (existing.entry?.state === 'closing') existing.handle?.focus();
            return existing.ready.then(handle => { handle?.focus(); return handle; });
        }
        existing?.handle?.close();
        const request = { ...options };
        const ready = mountWindow(request, false);
        const entry = { options: request, ready };
        namedWindows.set(id, entry);
        const forget = () => { if (namedWindows.get(id) === entry) namedWindows.delete(id); };
        void ready.then(handle => { if (!handle) forget(); }, forget);
        return ready;
    }

    function openMenu(clientX: number, clientY: number, items: readonly VentanaMenuItem[]) {
        const current = game ?? host?.();
        if (!items.length || (current && sharedSurfaces.get(current)?.viewportBlocker) || !game && !bootSurface()) return Promise.resolve(null);
        clearTooltip();
        closeRadialMenu();
        contextMenus.close();
        for (const entry of windows.slice()) {
            if (entry.state === 'open' && entry.dismissedOnOutside) closeWindow(entry);
        }
        syncWorldBounds();
        const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
        const owner = windows[windowAt(x, y)];
        return contextMenus.open(x, y, items, owner);
    }

    function setDragAnimation(animation: VentanaDragAnimation): void {
        if (dragAnimation === animation) return;
        dragAnimation = animation;
        dragEffects.clear();
        requestDraw();
    }

    function drawOutgoing(output: Phaser.Renderer.WebGL.DrawingContext): void {
        drawShared(output);
        if (!windows.length) destroy();
    }

    function finishPageTransitions(): void {
        const surface = sharedSurface;
        if (!surface || animationStyle() === 'off' || !windows.some(entry => entry.layer === 'background')) {
            destroy();
            return;
        }
        generation++;
        contextMenus.close();
        closeRadialMenu();
        taskbar?.destroy();
        taskbar = undefined;
        for (const entry of [...windows, ...minimizedWindows]) {
            closeWindow(entry);
            if (entry.layer !== 'background') finishExit(entry);
        }
        if (!windows.length) { destroy(); return; }
        if (worldCanvas && gameWindowHitTests.get(worldCanvas) === windowHitTest) gameWindowHitTests.delete(worldCanvas);
        windowListeners?.abort();
        windowListeners = null;
        if (surface.draw === drawShared) delete surface.draw;
        if (surface.resetInput === resetViewportInput) delete surface.resetInput;
        surface.outgoing.add(drawOutgoing);
    }

    function destroy(): void {
        generation++;
        hostFrames.pause();
        clearKeyboardFocus();
        taskbar?.destroy();
        taskbar = undefined;
        icons.destroy();
        crosshair = null;
        pointerPreview = null;
        externalTooltip = null;
        externalTooltipBoot = undefined;
        pendingWindows.clear();
        contextMenus.close();
        clay = undefined;
        clearTooltip();
        tooltips = undefined;
        sharedOverlay = undefined;
        windowGestures.cancel();
        releaseDrag();
        dragEffects.clear();
        const entries = windows.splice(0);
        entries.push(...minimizedWindows);
        minimizedWindows.clear();
        namedWindows.clear();
        icons = createWindowIcons(requestDraw);
        taskbar = makeTaskbar();
        syncTouchAction();
        for (const entry of entries) entry.closed?.();
        updateBackdropListener();
        backdrop?.destroy();
        backdrop = undefined;
        popupBackdrop?.destroy();
        popupBackdrop = undefined;
        popupBatch?.destroy();
        popupBatch = undefined;
        popupWindows = [];
        lowerWindows = windows;
        foregroundBackdrops?.clear();
        updateHover(undefined);
        setCursor();
        updateRefreshTimer();
        windowListeners?.abort();
        windowListeners = null;
        closeRadialMenu();
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        if (!game) return;
        surfaceListeners?.abort();
        surfaceListeners = null;
        if (worldCanvas && gameWindowHitTests.get(worldCanvas) === windowHitTest) gameWindowHitTests.delete(worldCanvas);
        worldCanvas = null;
        gameToClient = clientToGame = new DOMMatrix();
        sharedViewport = undefined;
        canvas?.removeEventListener('webglcontextlost', closeRadialMenu);
        batch?.destroy();
        if (sharedSurface) {
            if (sharedSurface.draw === drawShared) delete sharedSurface.draw;
            if (sharedSurface.resetInput === resetViewportInput) delete sharedSurface.resetInput;
            sharedSurface.outgoing.delete(drawOutgoing);
            sharedSurface = undefined;
            camera?.destroy();
        } else {
            game.destroy(true);
            if (game.isRunning) game.loop.wake();
        }
        game = null;
        canvas = null;
        batch = null;
        camera = null;
        menu = null;
        radialMenuBatch = undefined;
        surfaceReady = false;
    }

    function clientPoint(x: number, y: number) { return gameToClient.transformPoint({ x, y }); }

    function outputPixelScale() {
        if (!sharedSurface || !outputWidth || !outputHeight) return;
        return { x: outputWidth / viewWidth(), y: outputHeight / viewHeight() };
    }

    return {
        textFormatter,
        get radialMenuOpen() { return active !== null; },
        get contextMenuOpen() { return contextMenus.isOpen; },
        closeContextMenu: () => contextMenus.close(),
        isContextMenuAt(clientX: number, clientY: number): boolean {
            const entry = windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))];
            return !!entry && contextMenuWindows.has(entry);
        },
        openRadialMenu(options: RadialMenuOptions): boolean {
            closeRadialMenu();
            if (!game && !bootSurface()) return false;
            if (sharedSurface?.viewportBlocker) return false;
            contextMenus.close();
            windowGestures.cancel();
            active = options;
            updateHover(undefined);
            setCursor();
            selected = 0;
            placeMenu();
            watchSurface();
            listen();
            requestDraw();
            return true;
        },
        closeRadialMenu,
        diagnostics() {
            let openWindows = 0, minimized = minimizedWindows.size;
            for (const entry of windows) {
                if (entry.state === 'minimized') minimized++;
                else if (entry.state === 'open') openWindows++;
            }
            return { ...counters, openWindows, minimizedWindows: minimized, hostFrames: hostFrames.snapshot() };
        },
        attachSharedOverlay,
        openWindow,
        setAnimations(next: VentanaWindowAnimations): void {
            if (windowAnimations === next) return;
            windowAnimations = next;
            requestDraw();
        },
        animationsEnabled: () => animationStyle() !== 'off',
        setDragAnimation,
        setDragEffects(enabled: boolean): void { setDragAnimation(enabled ? 'wobble' : 'off'); },
        setWindowSnapping(value: boolean | number) { snapDistance = snapThreshold(value); },
        setLayoutPersistence(enabled: boolean) {
            if (enabled === rememberWindowLayout) return;
            rememberWindowLayout = enabled;
            if (enabled) {
                for (const entry of [...windows, ...minimizedWindows]) restoreSavedPlacement(entry);
                placeAnchoredWindows();
                requestDraw();
            }
        },
        resetWindowLayout() {
            options.layoutStorage?.clear();
            for (const entry of [...windows, ...minimizedWindows]) {
                const placement = defaultPlacement.get(entry);
                if (placement) entry.update(placement, viewWidth(), viewHeight());
            }
            placeAnchoredWindows();
            requestDraw();
        },
        get theme() { return theme as Readonly<typeof theme>; },
        setTheme(preset?: VentanaThemePreset): void {
            const next = resolveVentanaTheme(initialTheme, preset);
            Object.assign(theme, next, { material: next.material, styles: next.styles, images: next.images });
            backdrop?.setSaturation(theme.saturation);
            popupBackdrop?.setSaturation(theme.saturation);
            updateBackdropListener();
            requestDraw();
        },
        prepareImage: (image: VentanaMenuImage) => icons.prepareImage(image),
        prepareLabel: (label: readonly VentanaMenuLabelSpan[], color: number) => icons.prepareLabel(label, color),
        clientPoint,
        gamePoint(x: number, y: number) {
            return clientToGame.transformPoint({ x, y });
        },
        outputPixelScale,
        async prepareLayout(): Promise<void> { await getClayLayout(); },
        textField: (options: VentanaTextFieldOptions) => createVentanaTextField({ clientPoint, outputPixelScale,
            animationsEnabled: () => animationStyle() !== 'off', invalidate: requestDraw }, options),
        setExternalTooltip,
        get tooltipTitle() { return tooltips?.bounds ? tooltips.title : undefined; },
        isTooltipAt(clientX: number, clientY: number) {
            const bounds = tooltips?.bounds;
            if (!bounds) return false;
            const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
            return x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height;
        },
        controlAt(clientX: number, clientY: number) {
            if (worldCanvas && document.elementFromPoint(clientX, clientY) !== worldCanvas) return undefined;
            return hitControl(windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))], clientX, clientY);
        },
        isWindowAt(clientX: number, clientY: number) { return windowAt(xAt(clientX, clientY), yAt(clientX, clientY)) >= 0; },
        setPointerPreview(preview: typeof pointerPreview) { pointerPreview = preview; requestDraw(); },
        registerTaskbarAction: (action: VentanaTaskbarAction) => {
            taskbar ??= makeTaskbar();
            const unregister = taskbar.register(action);
            syncTaskbar();
            return unregister;
        },
        clearTransientWindows(clearAll = false) {
            for (const pending of pendingWindows) if (!pending.cancelled && (clearAll || !pending.options.persistent)) {
                pending.cancelled = true;
                const id = pending.options.id;
                if (id && !namedWindows.get(id)?.entry) namedWindows.delete(id);
            }
            for (const entry of [...windows, ...minimizedWindows]) {
                if (!taskbarWindows.has(entry) && (clearAll || !entry.persistent)) closeWindow(entry);
            }
        },
        setCrosshair(next: typeof crosshair) {
            if (next?.x === crosshair?.x && next?.y === crosshair?.y && next?.opacity === crosshair?.opacity) return;
            crosshair = next;
            if (windows.length) requestDraw();
        },
        getWindow: (id: string) => namedWindows.get(id)?.handle,
        closeTopWindow(exclude: readonly string[] = []): boolean {
            const entry = windows.findLast(window => window.state === 'open' && window.anchorVisible && window.closable
                && !window.clickThrough && !taskbarWindows.has(window) && !contextMenuWindows.has(window)
                && (window.id === undefined || !exclude.includes(window.id)));
            if (!entry) return false;
            closeWindow(entry);
            return true;
        },
        openMenu,
        toggleInspector(): boolean {
            const entry = windows.findLast(window => window.state === 'open' && !window.dismissedOnOutside && !taskbarWindows.has(window));
            if (!entry) return false;
            toggleWindowInspector(entry);
            return true;
        },
        destroy,
        finishPageTransitions,
    };
}
