import * as Phaser from 'phaser';
import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaMenuSource } from './ContextMenus.js';
import type { VentanaStyleRole, VentanaTheme, VentanaWindowAnimations } from './Theme.js';
import { type VentanaButtonImage, type VentanaWindowImages } from './WindowArtwork.js';
import type { WindowWobble } from './WindowWobble.js';
import type { VentanaTooltip } from './Tooltips.js';
import type { VentanaIcon, VentanaIcons } from './WindowIcons.js';
import { type ClayLayout, type LayoutNode } from './clayLayout.js';
import { type VentanaViewportAnchor, type VentanaWindowAnchor } from './WindowAnchors.js';
export declare const VENTANA_HEADER_HEIGHT = 34;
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
    readonly scrollbar?: boolean | {
        readonly width: number;
        readonly color: number;
        readonly radius: number;
        readonly showOnHover?: boolean;
    };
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
    readonly fadeTiming?: {
        readonly enter: number;
        readonly exit: number;
        readonly delay?: number;
    };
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
export type VentanaWindowUpdate = Partial<Pick<VentanaWindowOptions, 'title' | 'content' | 'x' | 'y' | 'width' | 'height' | 'minWidth' | 'minHeight' | 'maxWidth' | 'maxHeight' | 'draggable' | 'resizable' | 'frameless' | 'bodyPadding' | 'scrollContent' | 'transparent' | 'clickThrough' | 'appearance' | 'radius' | 'icon' | 'headerActions' | 'windowAnchor' | 'smartAnchor' | 'anchorMargin' | 'transition' | 'backdropElements' | 'styleRole' | 'images'>>;
export declare const enum WindowArea {
    None = 0,
    Body = 1,
    Header = 2,
    North = 4,
    East = 8,
    South = 16,
    West = 32
}
export declare const enum HeaderAction {
    None = 0,
    Close = 1,
    Minimize = 2,
    Maximize = 3,
    Custom = 4
}
export declare function createVentanaWindow(options: VentanaWindowOptions, clay: ClayLayout, theme: VentanaTheme, icons: VentanaIcons): {
    id: string | undefined;
    persistent: boolean;
    readonly canRememberLayout: boolean;
    readonly canSnap: boolean;
    readonly keyboardNavigation: boolean | undefined;
    readonly title: string;
    readonly icon: VentanaIcon | undefined;
    readonly clickThrough: boolean;
    closable: boolean;
    layer: "background" | "overlay" | undefined;
    scrim: number | undefined;
    viewportBackdrop: boolean;
    popupBackdrop: boolean;
    setAimOpacity(value: number): void;
    update: (patch: VentanaWindowUpdate, width: number, height: number) => boolean;
    readonly windowAnchor: VentanaWindowAnchor | undefined;
    touchGestures: boolean;
    maximizable: boolean;
    readonly isMaximized: boolean;
    readonly animatingBounds: boolean;
    stopBoundsMotion(): void;
    readonly anchorVisible: boolean;
    setAnchorVisible(value: boolean): void;
    detachViewportAnchor(): void;
    setMaximized: (value: boolean, width: number, height: number, start?: number) => boolean;
    bounds: Bounds;
    visualBounds: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    backdropBounds: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    elementBackdrops: {
        bounds: Bounds;
        radius: number;
    }[];
    readonly dragWobble: {
        points: Float32Array<ArrayBuffer>;
        extent: {
            left: number;
            top: number;
            right: number;
            bottom: number;
        };
        displace: (dx: number, dy: number) => void;
        advance: (now: number) => boolean;
        release(): void;
        offsetX(u: number, v: number): number;
        offsetY(u: number, v: number): number;
    } | undefined;
    readonly burnFront: number;
    readonly transitionMask: number;
    readonly revealVisibility: number;
    setDragWobble(wobble?: WindowWobble): void;
    readonly scalesOnOpen: boolean;
    readonly radius: number;
    readonly opacity: number;
    readonly state: "closing" | "minimized" | "open";
    startExit(next: 'minimized' | 'closing', now: number): boolean;
    restore(wasVisible: boolean): void;
    advanceMotion: (now: number, animations: VentanaWindowAnimations) => boolean;
    syncVisualBounds: () => void;
    readonly canDrawBackdrop: boolean;
    readonly hasMaterialSurface: boolean;
    readonly backdrop: boolean;
    paint: (batch: VentanaBatch, focused: boolean) => void;
    setHovered(value: boolean): boolean;
    setHoveredControl(control?: VentanaControl): boolean;
    stepKeyboardFocus(direction: number): boolean;
    readonly keyboardRegion: VentanaHitRegion | undefined;
    clearKeyboardFocus(): boolean;
    controlAt(x: number, y: number): VentanaHitRegion | undefined;
    dismissedOnOutside: boolean | undefined;
    contextMenu: VentanaMenuSource | undefined;
    key: ((event: KeyboardEvent) => boolean) | undefined;
    closed: (() => void) | undefined;
    minimizable: boolean;
    minimizedChanged: ((minimized: boolean) => void) | undefined;
    legacyMinimize: (() => void) | undefined;
    readonly layoutPending: boolean;
    readonly inspectorOpen: boolean;
    readonly hasRefresh: boolean;
    readonly animatingContent: boolean;
    refresh(): boolean;
    actionAt(x: number, y: number): HeaderAction;
    headerAction(action: HeaderAction): VentanaHeaderButton | undefined;
    titleBarAt(x: number, y: number): boolean;
    setHeaderState(hovered: HeaderAction, pressed?: HeaderAction): boolean;
    layoutX: (x: number, y: number) => number;
    layoutY: (x: number, y: number) => number;
    clampToViewport: (viewWidth: number, viewHeight: number) => void;
    resizeFrom: (start: Bounds, area: WindowArea, dx: number, dy: number, viewWidth: number, viewHeight: number) => void;
    toggleInspector(viewWidth: number, viewHeight: number): void;
    inspect(x: number, y: number, pressed?: boolean, delta?: number): boolean;
    area(x: number, y: number): WindowArea;
    scrollBy(x: number, y: number, delta: number): boolean;
    scrollTo: (value: number) => boolean;
    diagnostics: () => {
        visualBounds: {
            x: number;
            y: number;
            width: number;
            height: number;
        };
        opacity: number;
        layoutPasses: number;
        layoutMs: number;
        commandCount: number;
        scroll: number;
        scrollRange: number;
        inspector: boolean;
        x: number;
        y: number;
        width: number;
        height: number;
    };
};
export type VentanaWindow = ReturnType<typeof createVentanaWindow>;
