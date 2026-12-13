import * as Phaser from 'phaser';
import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaMenuSource } from './ContextMenus.js';
import type { VentanaStyleRole, VentanaTheme, VentanaWindowAnimations } from './Theme.js';
import { mergeWindowImages, paintWindowFrame, paintWindowImage, type VentanaButtonImage, type VentanaWindowImages } from './WindowArtwork.js';
import { WINDOW_MOTION } from './WindowMotion.js';
import { burnRemaining, burnRevealProgress, NO_WINDOW_BURN, paintWindowBurn, WINDOW_BURN_DURATION, windowBurnFront } from './WindowBurn.js';
import { WINDOW_REVEAL_DURATION, windowIrisRadius, windowRevealMask } from './WindowReveal.js';
import type { WindowWobble } from './WindowWobble.js';
import type { VentanaTooltip } from './Tooltips.js';
import type { VentanaIcon, VentanaIcons } from './WindowIcons.js';
import { COMMAND_STRIDE, LayoutCommand, packLayout, type ClayLayout, type LayoutNode } from './clayLayout.js';
import { placeViewportAnchor, type VentanaViewportAnchor, type VentanaWindowAnchor } from './WindowAnchors.js';

export const VENTANA_HEADER_HEIGHT = 34;
const HEADER_HEIGHT = VENTANA_HEADER_HEIGHT;
const RESIZE_EDGE = 6;
const RESIZE_CORNER = 12;
const HEADER_PADDING = 10;
const BUTTON_SIZE = 26;
const BUTTON_GAP = 2;
const decoder = new TextDecoder();

export { VENTANA_GLASS_THEME, type VentanaTheme } from './Theme.js';

export interface VentanaPointer {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly clientX: number;
    readonly clientY: number;
}

export type VentanaPointerPhase = 'down' | 'move' | 'up' | 'cancel';
export interface VentanaGesturePointer extends VentanaPointer {
    readonly id: number;
    readonly type: string;
}

export interface VentanaControl {
    readonly disabled?: boolean;
    readonly focusable?: boolean;
    readonly cursor?: 'text';
    readonly tooltip?: string | VentanaTooltip;
    readonly contextMenu?: VentanaMenuSource;
    readonly onActivate?: (pointer: VentanaPointer) => void;
    readonly onDrag?: (pointer: VentanaPointer) => void;
    readonly concurrentTouch?: boolean;
    readonly onPointer?: (phase: VentanaPointerPhase, pointer: VentanaGesturePointer) => void;
    readonly onContextMenu?: (pointer: VentanaPointer) => void;
    readonly onHover?: (pointer: VentanaPointer | null) => void;
    readonly onWheel?: (pointer: VentanaPointer, delta: number) => void;
    readonly onKey?: (event: KeyboardEvent) => boolean;
}

interface VentanaHitRegion {
    readonly bounds: Bounds;
    readonly clip: Phaser.Geom.Rectangle;
    control: VentanaControl;
}

export interface VentanaPaintContext {
    readonly hovered: boolean;
    readonly theme: VentanaTheme;
    control(bounds: Bounds, control: VentanaControl, clip?: Bounds): void;
    isControlHovered(control: VentanaControl): boolean;
    paintMaterial(batch: VentanaBatch, bounds: Bounds, clip: Bounds, background: number, radius: number, region?: 'header' | 'body'): void;
}

export interface VentanaWindowAppearance {
    readonly opacity?: number;
    readonly backdrop?: boolean;
    readonly bodyBackground?: boolean;
}

export interface VentanaHeaderButton {
    readonly label: string;
    readonly icon?: VentanaIcon;
    readonly image?: VentanaButtonImage | null;
    readonly onActivate: () => void;
    readonly disabled?: boolean;
}

export interface VentanaWindowOptions extends Partial<Bounds> {
    readonly id?: string;
    readonly title: string;
    readonly content: readonly LayoutNode[];
    readonly minWidth?: number;
    readonly minHeight?: number;
    readonly maxWidth?: number;
    readonly maxHeight?: number;
    readonly radius?: number;
    readonly scrollContent?: boolean;
    readonly scrollbar?: boolean | { readonly width: number; readonly color: number; readonly radius: number; readonly showOnHover?: boolean };
    readonly bodyPadding?: number;
    readonly frameless?: boolean;
    readonly transparent?: boolean;
    readonly styleRole?: Extract<VentanaStyleRole, 'panel' | 'menu' | 'toast' | 'taskbar'>;
    readonly images?: VentanaWindowImages | null;
    readonly clickThrough?: boolean;
    readonly persistent?: boolean;
    readonly rememberLayout?: boolean;
    readonly snap?: boolean;
    readonly keyboardNavigation?: boolean;
    readonly draggable?: boolean;
    readonly resizable?: boolean;
    readonly closable?: boolean;
    readonly minimizable?: boolean;
    readonly maximizable?: boolean;
    readonly touchGestures?: boolean;
    readonly smartAnchor?: VentanaViewportAnchor;
    readonly anchorMargin?: number;
    readonly windowAnchor?: VentanaWindowAnchor;
    readonly transition?: 'default' | 'fade' | 'slide-down' | 'none';
    readonly fadeTiming?: { readonly enter: number; readonly exit: number; readonly delay?: number };
    readonly layer?: 'background' | 'overlay';
    readonly scrim?: number;
    readonly dismissOnOutside?: boolean;
    readonly contextMenu?: VentanaMenuSource;
    readonly backdrop?: boolean | 'viewport' | 'popup';
    readonly backdropElements?: Readonly<Record<string, number>>;
    readonly appearance?: () => VentanaWindowAppearance | undefined;
    readonly chartIcon?: boolean;
    readonly icon?: VentanaIcon;
    readonly headerActions?: readonly VentanaHeaderButton[];
    readonly onMinimize?: () => void;
    readonly onMinimizedChange?: (minimized: boolean) => void;
    readonly onClose?: () => void;
    readonly onKey?: (event: KeyboardEvent) => boolean;
    readonly refresh?: () => boolean;
    readonly animate?: () => boolean;
    readonly paintContent?: (batch: VentanaBatch, bounds: Bounds) => void;
    readonly paintElement?: (id: string, batch: VentanaBatch, bounds: Bounds, clip: Bounds, context: VentanaPaintContext) => void;
}

export type VentanaWindowUpdate = Partial<Pick<VentanaWindowOptions,
    'title' | 'content' | 'x' | 'y' | 'width' | 'height' | 'minWidth' | 'minHeight' | 'maxWidth' | 'maxHeight'
    | 'draggable' | 'resizable' | 'frameless' | 'bodyPadding' | 'scrollContent' | 'transparent' | 'clickThrough'
    | 'appearance' | 'radius' | 'icon' | 'headerActions' | 'windowAnchor' | 'smartAnchor' | 'anchorMargin' | 'transition' | 'backdropElements'
    | 'styleRole' | 'images'>>;

export const enum WindowArea {
    None,
    Body,
    Header,
    North = 4,
    East = 8,
    South = 16,
    West = 32,
}

export const enum HeaderAction {
    None,
    Close,
    Minimize,
    Maximize,
    Custom,
}

export function createVentanaWindow(options: VentanaWindowOptions, clay: ClayLayout, theme: VentanaTheme, icons: VentanaIcons) {
    const bounds: Bounds = { x: options.x ?? 24, y: options.y ?? 36, width: options.width ?? 440, height: options.height ?? 310 };
    const visualBounds = { ...bounds };
    const backdropBounds = { ...bounds };
    const elementBackdrops: Array<{ bounds: Bounds; radius: number }> = [];
    const closable = options.closable !== false;
    const showMinimize = options.minimizable ?? !!options.onMinimize;
    const maximizable = options.maximizable === true;
    let maximizedFrom: Bounds | undefined;
    let smartAnchor = options.smartAnchor;
    let anchorVisible = options.windowAnchor === undefined;

    const closeOffset = HEADER_PADDING + BUTTON_SIZE;
    const maximizeOffset = closeOffset + (closable ? BUTTON_SIZE + BUTTON_GAP : 0);
    const minimizeOffset = maximizeOffset + (maximizable ? BUTTON_SIZE + BUTTON_GAP : 0);
    const customOffset = minimizeOffset + (showMinimize ? BUTTON_SIZE + BUTTON_GAP : 0);
    const buttonY = (HEADER_HEIGHT - BUTTON_SIZE) / 2;
    let hoveredAction = HeaderAction.None;
    let pressedAction = HeaderAction.None;
    let state: 'open' | 'minimized' | 'closing' = 'open';
    let transitionStart: number | undefined;
    let transitionComplete = false;
    let transitionOpacity = 1;
    let appearance = options.appearance?.();
    let transitionScale = 1;
    let transitionScaleY = 1;
    let fromOpacity = 0;
    let fromScale = 0.92;
    let fromScaleY = 0.92;
    let flyOffset = 0;
    let slide = 0;
    let fromSlide = 0;
    let fromFly = 42;
    let offsetY = 0;
    let fromOffsetY: number | undefined;
    let boundsMotion: { from: Bounds; to: Bounds; start: number; fromRadius: number } | undefined;
    let animatedRadius: number | undefined;
    let restoredMinimized = false;
    let minimizedRestoreBounds: Bounds | undefined;

    function transition() { return state === 'minimized' || restoredMinimized ? 'default' : options.transition ?? 'default'; }
    function flyDirection() { return transition() === 'default' ? options.windowAnchor?.side : undefined; }
    let motionX = 0;
    let motionY = 0;
    let dragWobble: WindowWobble | undefined;
    const layoutPosition = { x: 0, y: 0 };
    let burnFront = NO_WINDOW_BURN;
    let burnPhase = 0;
    let burnRevealing = false;
    let restoreBurnPhase = 0;
    let revealMask = NO_WINDOW_BURN;
    let revealVisibility = 1;
    let fromReveal = 0;
    let aimOpacity = 1;
    let baseImages: VentanaWindowImages | null | undefined;
    let localImages: VentanaWindowImages | null | undefined;
    let artwork: VentanaWindowImages | null | undefined;
    function windowImages() {
        const base = options.transparent || (options.styleRole && options.styleRole !== 'panel') ? undefined : theme.images;
        if (base !== baseImages || options.images !== localImages) {
            baseImages = base;
            localImages = options.images;
            artwork = mergeWindowImages(base, localImages);
        }
        return artwork;
    }

    function pack(config: VentanaWindowOptions) {
        return packLayout({ width: 'grow', height: 'grow', children: config.frameless ? config.content : [
            { width: 'grow', height: HEADER_HEIGHT },
            { width: 'grow', height: 'grow', padding: config.bodyPadding ?? 12, gap: 12, scroll: config.scrollContent, children: config.content },
        ] });
    }
    let layout = pack(options);
    const elementNames = new Map<number, string>();
    function indexElements(): void {
        elementNames.clear();
        for (const [name, id] of layout.ids) elementNames.set(id, name);
    }
    function prepareIcons(): void {
        icons.prepare(options.icon);
        for (const action of options.headerActions ?? []) icons.prepare(action.icon);
    }
    indexElements();
    prepareIcons();
    const elementBounds: Bounds = { x: 0, y: 0, width: 0, height: 0 };
    const headerClip: Bounds = { x: 0, y: 0, width: 0, height: HEADER_HEIGHT };
    const clip: Bounds = { x: 0, y: 0, width: 0, height: 0 };
    const clips: Bounds[] = [clip];
    let scroll = 0, scrollRange = 0, scrollTop = 0, scrollBottom = 0;
    let layoutWidth = -1, layoutHeight = -1, layoutScroll = -1;
    let count = 0;
    let cache = new DataView(new ArrayBuffer(64 * COMMAND_STRIDE));
    let cacheBytes = new Uint8Array(cache.buffer);
    let layoutPasses = 0;
    let layoutMs = 0;
    let normalBounds: Bounds | null = null;
    let debugWidth = 0;
    let debugDirty = false;
    let pointerX = -1, pointerY = -1, pointerPressed = false, pressQueued = false, wheelDelta = 0;
    const hitRegions: VentanaHitRegion[] = [];
    let hitCount = 0;
    let hovered = false;
    let hoveredControl: VentanaControl | undefined;
    let keyboardControl: VentanaControl | undefined;
    let keyboardRegion: VentanaHitRegion | undefined;
    let paintedMaterial = false;
    const paintContext: VentanaPaintContext = {
        theme,
        get hovered() { return hovered; },
        isControlHovered(control) { return hoveredControl === control; },
        paintMaterial(batch, area, clip, background, radius, region = 'body') {
            const { x, y, width, height } = area;
            const material = theme.material;
            if (material) {
                paintedMaterial = true;
                batch.material(area, radius, background, material.grain, material.effect, clip);
            } else if (background) {
                batch.rounded(x, y, width, height, radius, background, clip);
            }
            const local = options.images?.[region];
            const image = options.images === null ? null : local === undefined ? theme.images?.[region] : local;
            if (image) paintWindowImage(batch, icons, image, area, 'cover', { clip, radius });
            if (radius && material) batch.rim(area, radius, material.rim, material.effect, 0.55, clip);
        },
        control(area, control, clip = bounds) {
            const x = Math.max(area.x, clip.x);
            const y = Math.max(area.y, clip.y);
            const width = Math.min(area.x + area.width, clip.x + clip.width) - x;
            const height = Math.min(area.y + area.height, clip.y + clip.height) - y;
            if (width <= 0 || height <= 0 || control.disabled) return;
            const index = hitCount++;
            const hit = hitRegions[index] ?? (hitRegions[index] = { bounds: { ...area }, clip: new Phaser.Geom.Rectangle(), control });
            Object.assign(hit.bounds, area);
            hit.clip.setTo(x, y, width, height);
            hit.control = control;
            if (keyboardControl === control) keyboardRegion = hit;
        },
    };

    function inspectorWidth(): number { return Math.min(debugWidth, Math.max(0, Math.floor(bounds.width - (options.minWidth ?? 220)))); }

    function windowRadius(size: Bounds): number {
        if (maximizedFrom) return 0;
        return Math.max(0, Math.min(options.radius ?? (options.frameless ? theme.framelessRadius : theme.radius), size.width / 2, size.height / 2));
    }

    function cornerRadius(): number { return animatedRadius ?? windowRadius(bounds); }

    function setBurn(phase: number, revealing: boolean) {
        burnPhase = phase;
        burnRevealing = revealing;
        burnFront = windowBurnFront(bounds.height, burnRemaining(phase, revealing));
    }

    function advanceMotion(now: number, animations: VentanaWindowAnimations): boolean {
        const flySide = flyDirection();
        const reducedMotion = animations === 'off';
        const burn = animations === 'burn';
        const reveal = animations === 'iris' || animations === 'dissolve' ? animations : undefined;
        const revealDuration = reveal ? WINDOW_REVEAL_DURATION[reveal] : 0;
        if (options.appearance) appearance = options.appearance();
        const { Cubic, Back, Quintic, Sine } = Phaser.Math.Easing;
        burnFront = NO_WINDOW_BURN;
        let visibility = 1;
        if (boundsMotion) {
            const { from, to, start, fromRadius } = boundsMotion;
            const duration = burn ? WINDOW_BURN_DURATION : revealDuration || 300;
            const progress = reducedMotion ? 1 : Phaser.Math.Clamp((now - start) / duration, 0, 1);
            const ignitionEnd = 0.48;
            const expansion = burn ? Math.max(0, (progress - ignitionEnd) / (1 - ignitionEnd)) : progress;
            const eased = animations === 'spring' ? Quintic.Out(expansion) : Cubic.Out(expansion);
            for (const axis of ['x', 'y', 'width', 'height'] as const) bounds[axis] = Phaser.Math.Linear(from[axis], to[axis], eased);
            animatedRadius = Phaser.Math.Linear(fromRadius, windowRadius(to), eased);
            if (progress === 1) {
                boundsMotion = undefined;
                animatedRadius = undefined;
            } else if (burn) {
                if (progress < ignitionEnd) setBurn(progress / ignitionEnd, false);
                else setBurn(expansion, true);
            } else if (reveal) {
                visibility = 1 - (reveal === 'iris' ? 0.65 : 0.72) * Math.sin(progress * Math.PI) ** 2;
            }
        }
        const motion = transition();
        const fade = motion === 'fade';
        const slidesDown = motion === 'slide-down';
        const exiting = state !== 'open';
        const profile = motion === 'default' && !flySide ? WINDOW_MOTION[animations] : undefined;
        const revealsWindow = reveal && motion === 'default' && !flySide;
        const burningMinimize = state === 'minimized' && burn;
        const burningRestore = restoredMinimized && burn;
        const fadeTiming = fade ? options.fadeTiming : undefined;
        const duration = reducedMotion || motion === 'none' ? 0 : fadeTiming ? exiting ? fadeTiming.exit : fadeTiming.enter
            : burningMinimize || burningRestore ? WINDOW_BURN_DURATION : profile ? exiting ? profile.closeMs : profile.openMs
            : revealsWindow ? revealDuration : slidesDown ? 200 : flySide ? exiting ? 190 : 280 : exiting || fade ? 180 : 250;
        transitionStart ??= now;
        const delay = !exiting && fromOpacity === 0 ? fadeTiming?.delay ?? 0 : 0;
        const progress = duration && !transitionComplete ? Phaser.Math.Clamp((now - transitionStart - delay) / duration, 0, 1) : 1;
        const eased = fadeTiming ? progress : exiting || fade || flySide ? Cubic.Out(progress) : Back.Out(progress);
        if (slidesDown) {
            const slideEase = exiting ? 1 - Cubic.Out(1 - progress) : Cubic.Out(progress);
            slide = Phaser.Math.Linear(fromSlide, exiting ? 0 : 1, slideEase);
        }
        transitionOpacity = slidesDown ? 1 : Math.min(1, Phaser.Math.Linear(fromOpacity, exiting ? 0 : 1, eased));
        transitionScale = fade || flySide || slidesDown ? 1 : Phaser.Math.Linear(fromScale, exiting ? 0.95 : 1, eased);
        transitionScaleY = transitionScale;
        flyOffset = flySide ? Phaser.Math.Linear(fromFly, exiting ? 42 : 0, eased) : 0;
        if (profile) {
            const minimized = state === 'minimized' || restoredMinimized;
            const scaleX = minimized ? profile.minimizedX : profile.scaleX;
            const scaleY = minimized ? profile.minimizedY : profile.scaleY;
            const travel = minimized ? profile.minimizedDrift : profile.drift;
            const scaleEase = exiting ? Cubic.In(progress) : profile.overshoot ? Back.Out(progress, profile.overshoot) : Sine.Out(progress);
            const fresh = fromOffsetY === undefined && !exiting;
            const startOffset = fromOffsetY ?? (exiting ? 0 : travel);
            const opacity = exiting ? 1 - Cubic.In(progress) : Cubic.Out(progress);
            transitionOpacity = exiting ? fromOpacity * opacity : Phaser.Math.Linear(fromOpacity, 1, opacity);
            transitionScale = Phaser.Math.Linear(fresh ? scaleX : fromScale, exiting ? scaleX : 1, scaleEase);
            transitionScaleY = Phaser.Math.Linear(fresh ? scaleY : fromScaleY, exiting ? scaleY : 1, scaleEase);
            offsetY = Phaser.Math.Linear(startOffset, exiting ? travel : 0, scaleEase);
        } else offsetY = 0;
        if (progress < 1 && (burningMinimize || burningRestore)) {
            setBurn(burningRestore ? Phaser.Math.Linear(restoreBurnPhase, 1, progress) : progress, burningRestore);
            transitionScale = transitionScaleY = 1;
            transitionOpacity = burningRestore ? 1 : fromOpacity;
        }
        if (revealsWindow && progress < 1) {
            const ease = reveal === 'iris' ? Cubic.InOut(progress) : Sine.InOut(progress);
            visibility = Phaser.Math.Linear(fromReveal, exiting ? 0 : 1, ease);
            transitionScale = transitionScaleY = 1;
            transitionOpacity = 1;
        }
        revealVisibility = visibility;
        revealMask = reveal && visibility < 1 ? windowRevealMask(reveal, visibility, bounds) : NO_WINDOW_BURN;
        syncVisualBounds();
        if (progress === 1) {
            restoredMinimized = false;
            transitionComplete = true;
        }
        return progress < 1 || !!boundsMotion;
    }

    function syncVisualBounds(): void {
        const flySide = flyDirection();
        motionX = (bounds.x + bounds.width / 2) * (1 - transitionScale) + (flySide === 'left' ? flyOffset : flySide === 'right' ? -flyOffset : 0);
        motionY = (bounds.y + bounds.height / 2) * (1 - transitionScaleY) + (flySide === 'top' ? flyOffset : flySide === 'bottom' ? -flyOffset : 0) + offsetY;
        if (transition() === 'slide-down') motionY -= (1 - slide) * bounds.height;
        backdropBounds.x = bounds.x * transitionScale + motionX;
        backdropBounds.y = bounds.y * transitionScaleY + motionY;
        backdropBounds.width = bounds.width * transitionScale;
        backdropBounds.height = bounds.height * transitionScaleY;
        const extent = dragWobble?.extent;
        visualBounds.x = backdropBounds.x + (extent?.left ?? 0) * transitionScale;
        visualBounds.y = backdropBounds.y + (extent?.top ?? 0) * transitionScaleY;
        visualBounds.width = backdropBounds.width + (extent ? extent.right - extent.left : 0) * transitionScale;
        visualBounds.height = backdropBounds.height + (extent ? extent.bottom - extent.top : 0) * transitionScaleY;
    }

    function undoWobble(x: number, y: number): { x: number; y: number } {
        const baseX = (x - motionX) / transitionScale, baseY = (y - motionY) / transitionScaleY;
        let flatX = baseX, flatY = baseY;
        if (dragWobble) for (let iteration = 0; iteration < 8; iteration++) {
            const u = (flatX - bounds.x) / bounds.width;
            const v = (flatY - bounds.y) / bounds.height;
            flatX = baseX - dragWobble.offsetX(u, v);
            flatY = baseY - dragWobble.offsetY(u, v);
        }
        layoutPosition.x = flatX;
        layoutPosition.y = flatY;
        return layoutPosition;
    }

    function layoutX(x: number, y: number): number {
        return dragWobble ? undoWobble(x, y).x : (x - motionX) / transitionScale;
    }

    function layoutY(x: number, y: number): number {
        return dragWobble ? undoWobble(x, y).y : (y - motionY) / transitionScaleY;
    }

    function actionAt(x: number, y: number): HeaderAction {
        if (options.frameless || y < buttonY || y >= buttonY + BUTTON_SIZE) return HeaderAction.None;
        const offset = bounds.width - inspectorWidth() - x;
        if (closable && offset <= closeOffset && offset > closeOffset - BUTTON_SIZE) return HeaderAction.Close;
        if (maximizable && offset <= maximizeOffset && offset > maximizeOffset - BUTTON_SIZE) return HeaderAction.Maximize;
        if (showMinimize && offset <= minimizeOffset && offset > minimizeOffset - BUTTON_SIZE) return HeaderAction.Minimize;
        for (let i = 0; i < (options.headerActions?.length ?? 0); i++) {
            const right = customOffset + i * (BUTTON_SIZE + BUTTON_GAP);
            if (offset <= right && offset > right - BUTTON_SIZE) return HeaderAction.Custom + i;
        }
        return HeaderAction.None;
    }

    function scrollTo(value: number): boolean {
        scroll = Math.max(0, Math.min(scrollRange, value));
        return scroll !== layoutScroll;
    }

    function paintHeaderAction(batch: VentanaBatch, action: HeaderAction, x: number, y: number, images?: VentanaWindowImages | null): void {
        const highlighted = hoveredAction === action && (pressedAction === HeaderAction.None || pressedAction === action);
        const close = action === HeaderAction.Close;
        const maximize = action === HeaderAction.Maximize;
        const image = close ? images?.close : maximize ? (maximizedFrom && images?.restore !== undefined ? images.restore : images?.maximize) : images?.minimize;
        const painted = image && paintWindowImage(batch, icons, image, { x, y, width: BUTTON_SIZE, height: BUTTON_SIZE }, 'contain');
        const chrome = theme.styles?.chrome;
        const color = chrome?.color ?? (highlighted ? close ? 0xef4444ff : maximize ? 0x86efacff : 0xffc832ff : 0xffffff73);
        if (highlighted) batch.rounded(x, y, BUTTON_SIZE, BUTTON_SIZE, 6,
            chrome?.hoverBackground ?? (close ? 0xef44444d : maximize ? 0x86efac33 : 0xffc83233), headerClip);
        if (painted && image?.replaceGlyph) return;
        const cx = x + BUTTON_SIZE / 2, cy = y + BUTTON_SIZE / 2;
        if (close) {
            batch.line(cx - 3, cy - 3, cx + 3, cy + 3, 1.3, color, headerClip);
            batch.line(cx + 3, cy - 3, cx - 3, cy + 3, 1.3, color, headerClip);
        } else if (maximize) {
            if (maximizedFrom) batch.rounded(cx - 2, cy - 5, 7, 7, 0, color, headerClip, 1);
            batch.rounded(cx - 4, cy - (maximizedFrom ? 2 : 4), maximizedFrom ? 7 : 8, maximizedFrom ? 7 : 8, 0, color, headerClip, 1);
        } else {
            batch.line(cx - 4, cy + 1, cx + 4, cy + 1, 1.2, color, headerClip);
        }
    }

    function restoreWindowBounds(): void {
        if (normalBounds) Object.assign(bounds, normalBounds);
        normalBounds = null;
        debugWidth = 0;
    }

    function clampToViewport(viewWidth: number, viewHeight: number): void {
        if (maximizedFrom) {
            Object.assign(bounds, { x: 0, y: 0, width: viewWidth, height: viewHeight });
            return;
        }
        clampSize(bounds, viewWidth, viewHeight);
        if (smartAnchor && !options.windowAnchor) placeViewportAnchor(bounds, smartAnchor, options.anchorMargin ?? 10, viewWidth, viewHeight);
        bounds.x = Math.round(Math.max(0, Math.min(viewWidth - bounds.width, bounds.x)));
        bounds.y = Math.round(Math.max(0, Math.min(viewHeight - bounds.height, bounds.y)));
    }

    function clampSize(target: Bounds, viewWidth: number, viewHeight: number): void {
        target.width = Math.min(viewWidth, Math.max(options.minWidth ?? 220, Math.min(options.maxWidth ?? Infinity, target.width)));
        target.height = Math.min(viewHeight, Math.max(options.minHeight ?? 120, Math.min(options.maxHeight ?? Infinity, target.height)));
    }

    function update(patch: VentanaWindowUpdate, width: number, height: number): boolean {
        const next = { ...options, ...patch };
        const relayout = next.content !== options.content || next.frameless !== options.frameless
            || next.scrollContent !== options.scrollContent || next.bodyPadding !== options.bodyPadding;
        if (relayout) {
            layout = pack(next);
            indexElements();
            lines.clear();
            layoutWidth = -1;
            hitCount = 0;
        }
        const changesBounds = patch.x !== undefined || patch.y !== undefined || patch.width !== undefined || patch.height !== undefined
            || next.minWidth !== options.minWidth || next.minHeight !== options.minHeight
            || next.maxWidth !== options.maxWidth || next.maxHeight !== options.maxHeight
            || 'smartAnchor' in patch || next.anchorMargin !== options.anchorMargin;
        const changesInteraction = relayout || changesBounds || next.draggable !== options.draggable
            || next.resizable !== options.resizable || next.clickThrough !== options.clickThrough || next.headerActions !== options.headerActions
            || next.windowAnchor !== options.windowAnchor;
        if (next.windowAnchor !== options.windowAnchor) anchorVisible = next.windowAnchor === undefined;
        options = next;
        if (changesBounds) {
            const target = maximizedFrom ?? bounds;
            if (boundsMotion && !maximizedFrom) Object.assign(target, boundsMotion.to);
            boundsMotion = undefined;
            animatedRadius = undefined;
            const { x = target.x, y = target.y, width: w = target.width, height: h = target.height } = patch;
            if (patch.x !== undefined || patch.y !== undefined) smartAnchor = undefined;
            if ('smartAnchor' in patch) smartAnchor = patch.smartAnchor;
            Object.assign(target, { x, y, width: w, height: h });
            clampToViewport(width, height);
        }
        appearance = options.appearance?.();
        prepareIcons();
        return changesInteraction;
    }

    function setMaximized(value: boolean, width: number, height: number, start?: number): boolean {
        if (!maximizable || !!maximizedFrom === value) return false;
        const from = { ...bounds };
        const fromRadius = cornerRadius();
        const normal = boundsMotion?.to;
        restoreWindowBounds();
        if (value) maximizedFrom = { ...(normal ?? bounds) };
        else {
            Object.assign(bounds, maximizedFrom);
            maximizedFrom = undefined;
        }
        clampToViewport(width, height);
        boundsMotion = undefined;
        animatedRadius = undefined;
        if (start !== undefined) {
            boundsMotion = { from, to: { ...bounds }, start, fromRadius };
            animatedRadius = fromRadius;
            Object.assign(bounds, from);
        }
        return true;
    }

    function resizeFrom(start: Bounds, area: WindowArea, dx: number, dy: number, viewWidth: number, viewHeight: number): void {
        const { minWidth = 220, minHeight = 120, maxWidth = Infinity, maxHeight = Infinity } = options;
        const west = area & WindowArea.West, north = area & WindowArea.North;
        const right = start.x + start.width, bottom = start.y + start.height;
        if (area & (WindowArea.West | WindowArea.East)) {
            const limit = Math.max(0, Math.min(maxWidth, west ? right : viewWidth - start.x));
            bounds.width = Phaser.Math.Clamp(start.width + (west ? -dx : dx), Math.min(minWidth, limit), limit);
            if (west) bounds.x = right - bounds.width;
        }
        if (area & (WindowArea.North | WindowArea.South)) {
            const limit = Math.max(0, Math.min(maxHeight, north ? bottom : viewHeight - start.y));
            bounds.height = Phaser.Math.Clamp(start.height + (north ? -dy : dy), Math.min(minHeight, limit), limit);
            if (north) bounds.y = bottom - bounds.height;
        }
        if (smartAnchor && !options.windowAnchor) clampToViewport(viewWidth, viewHeight);
    }

    function reflow(): void {
        if (!debugDirty && bounds.width === layoutWidth && bounds.height === layoutHeight && scroll === layoutScroll) return;
        const start = performance.now();
        const debug = inspectorWidth();
        const released = pressQueued && !pointerPressed;
        count = clay.run(layout, bounds.width, bounds.height, scroll, debug, pointerX, pointerY, pointerPressed || pressQueued, wheelDelta);
        pressQueued = false;
        wheelDelta = 0;
        debugDirty = released;
        if (debug && !clay.inspectorOpen()) {
            restoreWindowBounds();
            count = clay.run(layout, bounds.width, bounds.height, scroll);
        }
        scrollRange = clay.scrollRange(layout.scrollId);
        if (scroll > scrollRange) {
            scroll = scrollRange;
            count = clay.run(layout, bounds.width, bounds.height, scroll, debugWidth ? debug : 0, pointerX, pointerY, pointerPressed);
            layoutPasses++;
        }
        layoutPasses++;
        const byteCount = count * COMMAND_STRIDE;
        if (cache.byteLength < byteCount) {
            cache = new DataView(new ArrayBuffer(byteCount * 2));
            cacheBytes = new Uint8Array(cache.buffer);
        }
        cacheBytes.set(clay.commandBytes.subarray(0, byteCount));
        layoutWidth = bounds.width;
        layoutHeight = bounds.height;
        layoutScroll = scroll;
        layoutMs = performance.now() - start;
    }

    const lines = new Map<number, Map<number, string>>();
    function textLine(start: number, length: number): string {
        if (inspectorWidth()) return decoder.decode(clay.debugText.subarray(start, start + length));
        let byLength = lines.get(start);
        if (!byLength) lines.set(start, byLength = new Map());
        let line = byLength.get(length);
        if (line === undefined) {
            line = decoder.decode(layout.text.subarray(start, start + length));
            byLength.set(length, line);
        }
        return line;
    }

    function paint(batch: VentanaBatch, focused: boolean): void {
        reflow();
        hitCount = 0;
        keyboardRegion = undefined;
        paintedMaterial = false;
        elementBackdrops.length = 0;
        batch.prepareFont();
        const { x, y, width, height } = bounds;
        const chromeRight = x + width - inspectorWidth();
        const radius = cornerRadius();
        const shell = options.styleRole && theme.styles?.[options.styleRole];
        const chrome = theme.styles?.chrome;
        const images = windowImages();
        const bodyVisible = appearance?.bodyBackground !== false;
        headerClip.x = x;
        headerClip.y = y;
        headerClip.width = chromeRight - x;
        batch.setWindowMotion(transitionScale, motionX, motionY, windowOpacity(), transitionScaleY);
        if (dragWobble) batch.setWindowWobble(bounds, dragWobble);
        const burning = burnFront !== NO_WINDOW_BURN;
        const revealing = revealMask !== NO_WINDOW_BURN;
        const iris = windowIrisRadius(revealMask) !== undefined;
        if (burning || revealing) batch.setWindowMask(burning ? burnFront : revealMask, x + (iris ? width / 2 : 0), y + (iris ? height / 2 : 0));
        if (!options.transparent) {
            batch.clipToWindow(bounds, radius, true);
            batch.rounded(x, y + 8, width, height, radius, focused ? theme.focusedShadow : theme.shadow, undefined, 0, 13);
            batch.clipToWindow();
            const background = shell?.background ?? theme.background;
            if (bodyVisible) {
                if (theme.material) batch.material(bounds, radius, background, theme.material.grain, theme.material.effect);
                else batch.rounded(x, y, width, height, radius, background);
            } else if (!options.frameless) batch.rounded(x, y, width, height, radius, background, headerClip);
        }
        batch.clipToWindow(bounds, radius);
        if (images) {
            if (bodyVisible) paintWindowImage(batch, icons, images.window, bounds, 'cover');
            const header = options.frameless ? 0 : HEADER_HEIGHT;
            const body = { x, y: y + header, width, height: height - header };
            const padding = options.frameless ? 0 : options.bodyPadding ?? 12;
            if (bodyVisible) {
                paintWindowImage(batch, icons, images.body, body, 'cover');
                paintWindowImage(batch, icons, images.content, { x: x + padding, y: body.y + padding,
                    width: width - 2 * padding, height: body.height - 2 * padding }, 'cover');
            }
        }
        if (!options.frameless) {
            if (!options.transparent) {
                const header = chrome?.background ?? theme.header;
                if (theme.material) batch.material(headerClip, 0, header, theme.material.grain * 0.65, theme.material.effect);
                else batch.quad(x, y, width, HEADER_HEIGHT, batch.white, header, headerClip);
            }
            paintWindowImage(batch, icons, images?.header, headerClip, 'cover');
            const titleX = x + (options.icon || options.chartIcon ? 33 : HEADER_PADDING);
            const custom = options.headerActions?.length ?? 0;
            const titleRight = chromeRight - (custom ? customOffset + (custom - 1) * (BUTTON_SIZE + BUTTON_GAP) + BUTTON_GAP
                : showMinimize ? minimizeOffset + BUTTON_GAP : maximizable ? maximizeOffset + BUTTON_GAP : closable ? closeOffset + BUTTON_GAP : HEADER_PADDING);
            if (images?.title) paintWindowImage(batch, icons, images.title, { ...headerClip, width: titleRight - x }, 'cover');
            if (!options.transparent) batch.quad(x + 1, y + HEADER_HEIGHT - 1, headerClip.width - 2, 1, batch.white, chrome?.border ?? 0xffffff0f);
            if (images?.frame) paintWindowFrame(batch, icons, images.frame, bounds);
            if (options.icon) icons.paint(batch, options.icon, x + 20, y + 17, chrome?.color ?? 0xeaf1fcff, headerClip);
            else if (options.chartIcon) {
                batch.line(x + 12, y + 12, x + 12, y + 22, 1, 0xffffff99);
                batch.line(x + 12, y + 22, x + 24, y + 22, 1, 0xffffff99);
                batch.line(x + 14, y + 19, x + 17, y + 16, 1.3, 0xffffff99);
                batch.line(x + 17, y + 16, x + 20, y + 18, 1.3, 0xffffff99);
                batch.line(x + 20, y + 18, x + 24, y + 13, 1.3, 0xffffff99);
            }
            batch.title(options.title, titleX, y + 5, titleRight - titleX, chrome?.color);
        } else if (images?.frame) paintWindowFrame(batch, icons, images.frame, bounds);
        clip.x = bounds.x;
        clip.y = bounds.y;
        clip.width = bounds.width;
        clip.height = bounds.height;
        let depth = 0;
        for (let index = 0; index < count; index++) {
            const offset = index * COMMAND_STRIDE;
            const type = cache.getUint32(offset, true);
            if (type === LayoutCommand.ClipEnd) {
                depth--;
                continue;
            }
            const x = bounds.x + cache.getFloat32(offset + 8, true);
            const y = bounds.y + cache.getFloat32(offset + 12, true);
            const width = cache.getFloat32(offset + 16, true);
            const height = cache.getFloat32(offset + 20, true);
            const parent = clips[depth]!;
            if (type === LayoutCommand.ClipStart) {
                if (cache.getUint32(offset + 4, true) === layout.scrollId) {
                    scrollTop = y - bounds.y;
                    scrollBottom = scrollTop + height;
                }
                const clipped = clips[++depth] ?? (clips[depth] = { x: 0, y: 0, width: 0, height: 0 });
                clipped.x = Math.max(x, parent.x);
                clipped.y = Math.max(y, parent.y);
                clipped.width = Math.max(0, Math.min(x + width, parent.x + parent.width) - clipped.x);
                clipped.height = Math.max(0, Math.min(y + height, parent.y + parent.height) - clipped.y);
                continue;
            }
            const color = cache.getUint32(offset + 24, true);
            if (type === LayoutCommand.Rectangle) {
                const radius = cache.getFloat32(offset + 36, true);
                if (radius) batch.rounded(x, y, width, height, radius, color, parent);
                else batch.quad(x, y, width, height, batch.white, color, parent);
                const name = elementNames.get(cache.getUint32(offset + 4, true));
                const glassRadius = name === undefined ? undefined : options.backdropElements?.[name];
                if (glassRadius !== undefined) {
                    const left = Math.max(x, parent.x), top = Math.max(y, parent.y);
                    const w = Math.min(x + width, parent.x + parent.width) - left;
                    const h = Math.min(y + height, parent.y + parent.height) - top;
                    if (w > 0 && h > 0) elementBackdrops.push({
                        bounds: { x: left * transitionScale + motionX, y: top * transitionScaleY + motionY,
                            width: w * transitionScale, height: h * transitionScaleY },
                        radius: Math.min(glassRadius, w / 2, h / 2) * Math.min(transitionScale, transitionScaleY),
                    });
                }
                if (name && options.paintElement) {
                    elementBounds.x = x;
                    elementBounds.y = y;
                    elementBounds.width = width;
                    elementBounds.height = height;
                    options.paintElement(name, batch, elementBounds, parent, paintContext);
                }
            } else if (type === LayoutCommand.Border) {
                const widths = cache.getUint32(offset + 40, true);
                const left = widths & 255, right = (widths >>> 8) & 255, top = (widths >>> 16) & 255, bottom = widths >>> 24;
                if (left === right && left === top && left === bottom) {
                    batch.rounded(x, y, width, height, cache.getFloat32(offset + 36, true), color, parent, left);
                } else {
                    if (left) batch.quad(x, y, left, height, batch.white, color, parent);
                    if (right) batch.quad(x + width - right, y, right, height, batch.white, color, parent);
                    if (top) batch.quad(x, y, width, top, batch.white, color, parent);
                    if (bottom) batch.quad(x, y + height - bottom, width, bottom, batch.white, color, parent);
                }
            } else if (type === LayoutCommand.Text && (color & 255) && y + height > parent.y && y < parent.y + parent.height) {
                batch.text(textLine(cache.getUint32(offset + 28, true), cache.getUint32(offset + 32, true)), x, y, color, parent);
            }
        }
        options.paintContent?.(batch, bounds);
        paintKeyboardFocus(batch);
        if (!options.frameless) {
            if (closable) paintHeaderAction(batch, HeaderAction.Close, chromeRight - closeOffset, y + buttonY, images);
            if (maximizable) paintHeaderAction(batch, HeaderAction.Maximize, chromeRight - maximizeOffset, y + buttonY, images);
            if (showMinimize) paintHeaderAction(batch, HeaderAction.Minimize, chromeRight - minimizeOffset, y + buttonY, images);
            options.headerActions?.forEach((action, index) => {
                const left = chromeRight - customOffset - index * (BUTTON_SIZE + BUTTON_GAP);
                const image = action.image === undefined ? images?.headerAction : action.image;
                const painted = image && paintWindowImage(batch, icons, image, { x: left, y: y + buttonY, width: BUTTON_SIZE, height: BUTTON_SIZE }, 'contain');
                if (!action.disabled && hoveredAction === HeaderAction.Custom + index) {
                    batch.rounded(left, y + buttonY, BUTTON_SIZE, BUTTON_SIZE, 6, chrome?.hoverBackground ?? 0x83acdb40, headerClip);
                }
                if (!painted || !image?.replaceGlyph) {
                    const color = chrome?.color ?? 0xeaf1fcff;
                    icons.paint(batch, action.icon ?? action.label.slice(0, 1), left + BUTTON_SIZE / 2, y + HEADER_HEIGHT / 2,
                        action.disabled ? (color & 0xffffff00) | 0x65 : color, headerClip);
                }
            });
        }
        if (scrollRange > 0 && options.scrollbar !== false) {
            const track = scrollBottom - scrollTop;
            const height = Math.min(track, Math.max(12, track * track / (track + scrollRange)));
            const top = y + scrollTop + (track - height) * scroll / scrollRange;
            if (typeof options.scrollbar === 'object') {
                const { width, color, radius, showOnHover } = options.scrollbar;
                if (!showOnHover || hovered) batch.rounded(chromeRight - width - 1, top, width, height, radius, color);
            } else batch.quad(chromeRight - 7, top, 3, height, batch.white, 0xffffff33);
        }
        batch.clipToWindow();
        if (!options.transparent) {
            if (theme.material && (focused || theme.material.effect)) {
                batch.rim(bounds, radius, shell?.border ?? theme.material.rim, theme.material.effect, focused ? 1 : 0.62);
            }
            else batch.rounded(x, y, width, height, radius,
                focused ? shell?.focusBorder ?? shell?.border ?? theme.focusedBorder : shell?.border ?? theme.border, undefined, 1);
        }
        if (burning) paintWindowBurn(batch, bounds, burnFront, burnPhase, burnRevealing);
        if (revealing) {
            batch.clipToWindow(bounds, radius);
            const accent = (theme.material?.rim ?? (iris ? 0xbfe8ff00 : 0x8cdcff00)) & 0xffffff00;
            batch.revealEdge(bounds, accent | (iris ? 0x9f : 0x95));
            batch.clipToWindow();
        }
        if (burning || revealing) batch.setWindowMask();
        batch.setWindowMotion(1, 0, 0, 1);
        if (dragWobble) batch.setWindowWobble();
    }

    function windowOpacity(): number { return transitionOpacity * (appearance?.opacity ?? 1) * aimOpacity; }

    function paintKeyboardFocus(batch: VentanaBatch): void {
        if (!keyboardRegion || keyboardRegion.control.disabled) return;
        const { clip } = keyboardRegion;
        batch.rounded(clip.x, clip.y, clip.width, clip.height, 4, theme.styles?.input?.focusBorder ?? 0xa5d4ffff, clip, 2);
    }

    return {
        id: options.id,
        persistent: options.persistent === true,
        get canRememberLayout() { return !!options.id && options.rememberLayout !== false && options.layer !== 'background'
            && options.layer !== 'overlay' && !options.transparent && !options.dismissOnOutside && !options.windowAnchor
            && (options.draggable !== false || options.resizable !== false); },
        get canSnap() { return options.snap !== false && options.layer !== 'background' && options.layer !== 'overlay'
            && !options.dismissOnOutside && !options.windowAnchor; },
        get keyboardNavigation() { return options.keyboardNavigation; },
        get title() { return options.title; },
        get icon() { return options.icon; },
        get clickThrough() { return options.clickThrough === true; },
        closable,
        layer: options.layer,
        scrim: options.scrim,
        viewportBackdrop: options.backdrop === 'viewport',
        popupBackdrop: options.backdrop === 'popup',
        setAimOpacity(value: number) { aimOpacity = value; },
        update,
        get windowAnchor() { return options.windowAnchor; },
        touchGestures: options.touchGestures === true,
        maximizable,
        get isMaximized() { return !!maximizedFrom; },
        get animatingBounds() { return !!boundsMotion; },
        stopBoundsMotion() {
            if (!boundsMotion) return;
            Object.assign(bounds, boundsMotion.to);
            boundsMotion = undefined;
            animatedRadius = undefined;
        },
        get anchorVisible() { return anchorVisible; },
        setAnchorVisible(value: boolean) { anchorVisible = value; },
        detachViewportAnchor() { smartAnchor = undefined; },
        setMaximized,
        bounds,
        visualBounds,
        backdropBounds,
        elementBackdrops,
        get dragWobble() { return dragWobble; },
        get burnFront() { return burnFront; },
        get transitionMask() { return burnFront === NO_WINDOW_BURN ? revealMask : burnFront; },
        get revealVisibility() { return revealVisibility; },
        setDragWobble(wobble?: WindowWobble) {
            if (dragWobble === wobble) return;
            dragWobble = wobble;
            syncVisualBounds();
        },
        get scalesOnOpen() { return !options.windowAnchor && transition() === 'default'; },
        get radius() { return cornerRadius() * Math.min(transitionScale, transitionScaleY); },
        get opacity() { return windowOpacity(); },
        get state() { return state; },
        startExit(next: 'minimized' | 'closing', now: number) {
            if (state === 'open') {
                fromOpacity = transitionStart === undefined ? 0 : transitionOpacity;
                fromReveal = transitionStart === undefined ? 0 : revealVisibility;
                fromScale = transitionScale;
                fromScaleY = transitionScaleY;
                fromFly = flyOffset;
                fromOffsetY = offsetY;
                fromSlide = slide;
                if (next === 'minimized' && !maximizedFrom) minimizedRestoreBounds = boundsMotion?.to;
                restoredMinimized = false;
                boundsMotion = undefined;
                animatedRadius = undefined;
                transitionStart = now;
                transitionComplete = false;
            }
            state = next;
            return fromOpacity > 0;
        },
        restore(wasVisible: boolean) {
            restoredMinimized = state === 'minimized';
            restoreBurnPhase = wasVisible && restoredMinimized && burnFront !== NO_WINDOW_BURN ? burnRevealProgress(bounds.height, burnFront) : 0;
            if (minimizedRestoreBounds) Object.assign(bounds, minimizedRestoreBounds);
            minimizedRestoreBounds = undefined;
            state = 'open';
            fromOpacity = wasVisible ? transitionOpacity : 0;
            fromReveal = wasVisible ? revealVisibility : 0;
            fromSlide = wasVisible ? slide : 0;
            fromScale = wasVisible ? transitionScale : 0.92;
            fromScaleY = wasVisible ? transitionScaleY : 0.92;
            fromFly = wasVisible ? flyOffset : 42;
            fromOffsetY = wasVisible ? offsetY : undefined;
            transitionStart = undefined;
            transitionComplete = false;
        },
        advanceMotion,
        syncVisualBounds,
        get canDrawBackdrop() { return options.backdrop !== false && (!options.transparent || !!options.backdropElements); },
        get hasMaterialSurface() { return !options.transparent || paintedMaterial; },
        get backdrop() { return options.backdrop !== false && !options.transparent && appearance?.backdrop !== false; },
        paint,
        setHovered(value: boolean): boolean {
            if (hovered === value) return false;
            hovered = value;
            return true;
        },
        setHoveredControl(control?: VentanaControl) {
            if (hoveredControl === control) return false;
            hoveredControl = control;
            return true;
        },
        stepKeyboardFocus(direction: number) {
            const choices = hitRegions.slice(0, hitCount).filter(({ control }) =>
                !control.disabled && control.focusable !== false && (control.onActivate || control.onKey || control.focusable));
            if (!choices.length) return false;
            const index = choices.findIndex(({ control }) => control === keyboardControl);
            keyboardRegion = choices[(index < 0 ? direction > 0 ? 0 : choices.length - 1 : (index + direction + choices.length) % choices.length)]!;
            keyboardControl = keyboardRegion.control;
            return true;
        },
        get keyboardRegion() {
            return keyboardRegion?.control === keyboardControl && !keyboardRegion?.control.disabled ? keyboardRegion : undefined;
        },
        clearKeyboardFocus() {
            if (!keyboardControl) return false;
            keyboardControl = keyboardRegion = undefined;
            return true;
        },
        controlAt(x: number, y: number): VentanaHitRegion | undefined {
            const localX = layoutX(x, y);
            const localY = layoutY(x, y);
            for (let i = hitCount - 1; i >= 0; i--) {
                const region = hitRegions[i]!;
                if (region.clip.contains(localX, localY)) return region;
            }
            return undefined;
        },
        dismissedOnOutside: options.dismissOnOutside,
        contextMenu: options.contextMenu,
        key: options.onKey,
        closed: options.onClose,
        minimizable: options.minimizable === true,
        minimizedChanged: options.onMinimizedChange,
        legacyMinimize: options.onMinimize,
        get layoutPending() { return debugDirty; },
        get inspectorOpen() { return debugWidth > 0; },
        get hasRefresh() { return !!(options.refresh || options.appearance); },
        get animatingContent() { return state === 'open' && !!options.animate?.(); },
        refresh() {
            const next = options.appearance?.();
            const changed = next?.opacity !== appearance?.opacity || next?.backdrop !== appearance?.backdrop
                || next?.bodyBackground !== appearance?.bodyBackground;
            appearance = next;
            return options.refresh?.() || changed;
        },
        actionAt(x: number, y: number) { return actionAt(layoutX(x, y) - bounds.x, layoutY(x, y) - bounds.y); },
        headerAction(action: HeaderAction) { return options.headerActions?.[action - HeaderAction.Custom]; },
        titleBarAt(x: number, y: number): boolean {
            const localX = layoutX(x, y) - bounds.x;
            const localY = layoutY(x, y) - bounds.y;
            return !options.frameless && localX >= 0 && localX < bounds.width - inspectorWidth()
                && localY >= 0 && localY < HEADER_HEIGHT && !actionAt(localX, localY);
        },
        setHeaderState(hovered: HeaderAction, pressed = pressedAction): boolean {
            if (hoveredAction === hovered && pressedAction === pressed) return false;
            hoveredAction = hovered;
            pressedAction = pressed;
            return true;
        },
        layoutX,
        layoutY,
        clampToViewport,
        resizeFrom,
        toggleInspector(viewWidth: number, viewHeight: number): void {
            if (debugWidth) {
                restoreWindowBounds();
            } else if (maximizedFrom) {
                debugWidth = 400;
            } else {
                normalBounds = { ...bounds };
                debugWidth = 400;
                const expandedWidth = Math.min(viewWidth, options.maxWidth ?? Infinity, bounds.width + debugWidth);
                bounds.x -= (expandedWidth - bounds.width) / 2;
                bounds.width = expandedWidth;
                bounds.height = Math.max(bounds.height, Math.min(600, viewHeight - 24));
                bounds.y = Math.min(bounds.y, Math.max(0, (viewHeight - bounds.height) / 2));
            }
            debugDirty = true;
            clampToViewport(viewWidth, viewHeight);
        },
        inspect(x: number, y: number, pressed = pointerPressed, delta = 0): boolean {
            if (!debugWidth) return false;
            const localX = layoutX(x, y) - bounds.x;
            const localY = layoutY(x, y) - bounds.y;
            const panelX = bounds.width - inspectorWidth();
            const over = localX >= panelX && localX < bounds.width && localY >= 0 && localY < bounds.height;
            if (!over && pointerX < 0 && !pointerPressed) return false;
            pointerX = over ? localX : -1;
            pointerY = over ? localY : -1;
            if (over && pressed && !pointerPressed) pressQueued = true;
            pointerPressed = over && pressed;
            wheelDelta -= delta / 30;
            debugDirty = true;
            return over || delta === 0;
        },
        area(x: number, y: number): WindowArea {
            if (state !== 'open' || !anchorVisible || options.clickThrough
                || options.layer === 'background' && transitionOpacity <= 0) return WindowArea.None;
            const localX = layoutX(x, y) - bounds.x;
            y = layoutY(x, y) - bounds.y;
            x = localX;
            if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return WindowArea.None;
            const radius = cornerRadius();
            const cornerX = Math.max(0, radius - Math.min(x, bounds.width - x));
            const cornerY = Math.max(0, radius - Math.min(y, bounds.height - y));
            if (cornerX * cornerX + cornerY * cornerY > radius * radius) return WindowArea.None;
            if (!maximizedFrom && options.resizable !== false) {
                const horizontal = x < RESIZE_CORNER ? WindowArea.West : x >= bounds.width - RESIZE_CORNER ? WindowArea.East : 0;
                const vertical = y < RESIZE_CORNER ? WindowArea.North : y >= bounds.height - RESIZE_CORNER ? WindowArea.South : 0;
                if (horizontal && vertical) return horizontal | vertical;
                if (x < RESIZE_EDGE) return WindowArea.West;
                if (x >= bounds.width - RESIZE_EDGE) return WindowArea.East;
                if (y < RESIZE_EDGE) return WindowArea.North;
                if (y >= bounds.height - RESIZE_EDGE) return WindowArea.South;
            }
            if (!options.frameless && y < HEADER_HEIGHT) {
                const chromeWidth = bounds.width - inspectorWidth();
                if (x >= chromeWidth) return WindowArea.Body;
                if (actionAt(x, y)) return WindowArea.Body;
                return options.draggable !== false && !maximizedFrom && !options.windowAnchor ? WindowArea.Header : WindowArea.Body;
            }
            if (options.frameless && options.draggable !== false && !maximizedFrom && !options.windowAnchor
                && x < bounds.width - inspectorWidth()) return WindowArea.Header;
            return WindowArea.Body;
        },
        scrollBy(x: number, y: number, delta: number): boolean {
            const localY = layoutY(x, y) - bounds.y;
            if (localY < scrollTop || localY >= scrollBottom || scrollRange <= 0) return false;
            return scrollTo(scroll + delta);
        },
        scrollTo,
        diagnostics: () => ({
            ...bounds, visualBounds: { ...visualBounds }, opacity: windowOpacity(),
            layoutPasses, layoutMs, commandCount: count, scroll, scrollRange, inspector: debugWidth > 0,
        }),
    };
}

export type VentanaWindow = ReturnType<typeof createVentanaWindow>;
