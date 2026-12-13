import type { Bounds, VentanaBatch } from './Batch.js';
import { VENTANA_HEADER_HEIGHT, type VentanaPaintContext } from './Window.js';
import { createTextRaster } from './TextRaster.js';
import { createVentanaSlider, createVentanaToggle, paintSlider, paintToggle, type VentanaSliderBinding, type VentanaToggleBinding } from './FormControls.js';
import { uiBox } from './LayoutElements.js';
import { createPageArt, type PageArt } from './PageArt.js';
import type { VentanaStyleRole } from './Theme.js';
import type { VentanaTextField } from './TextField.js';
import type { LayoutBox, LayoutSize, VentanaControl, VentanaMenuSource, VentanaWindowHandle, VentanaWindowOptions, createPhaserVentana } from './phaser.ventana.js';

export type PageUi = ReturnType<typeof createPhaserVentana>;
export const DEFAULT_PAGE_FADE = { enter: 400, exit: 300, delay: 100 };
export type PageView = { width: number; height: number; scale: number; viewportWidth?: number; portrait?: boolean };

type TextSpan = { text: string; color?: string; weight?: number };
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
    shadow?: { color: number; blur: number; y?: number };
    offsetY?: number;
    zoom?: number;
    image?: { url: string; size: number; pixelArt?: boolean; rounded?: boolean; cornerRadius?: number; opacity?: number; fallback?: string; inline?: boolean };
    art?: PageArt;
    scrollLayers?: { height: number; key?: string };
    badge?: string;
    layers?: readonly PageLayer[];
    control?: VentanaControl;
    field?: VentanaTextField;
    paint?(batch: VentanaBatch, bounds: Bounds, clip: Bounds, scale: number, context: VentanaPaintContext): void;
};

type PaintedElement = PageElement & { fitText?: true };

export type PageLayer = Bounds & { id: string; style: PageElement };

export type PageLayout = {
    box(id: string, width: LayoutSize, height: LayoutSize, visual?: PageElement, layout?: Partial<LayoutBox>): LayoutBox;
    row(children: readonly LayoutBox[], layout?: Partial<LayoutBox>): LayoutBox;
    column(children: readonly LayoutBox[], layout?: Partial<LayoutBox>): LayoutBox;
    text(id: string, value: string, height: number | 'fit', visual?: Omit<PageElement, 'text'>, width?: LayoutSize): LayoutBox;
    button(id: string, title: string, action: (() => void) | undefined, width?: LayoutSize, visual?: PageElement, height?: number): LayoutBox;
    toggle(id: string, title: string, binding: VentanaToggleBinding, width?: LayoutSize): LayoutBox;
    slider(id: string, title: string, binding: VentanaSliderBinding, width?: LayoutSize): LayoutBox;
    tabs(id: string, items: readonly { id: string; label: string; disabled?: boolean }[], selected: string,
        select: (id: string) => void, width?: LayoutSize): LayoutBox;
    measure(value: string | readonly TextSpan[], visual?: PageText): number;
    lines(value: string, width: number, visual?: PageText): string[];
};

export function openPageSurface(ui: PageUi, view: () => PageView, options: Pick<VentanaWindowOptions, 'id' | 'title' | 'onClose' | 'scrollbar'> & {
    window?: Partial<VentanaWindowOptions>;
    contextMenu?: VentanaMenuSource;
    onUserClose?: () => void;
    designWidth?: number;
    readTitle?(): string;
    fadeTiming?: VentanaWindowOptions['fadeTiming'];
    onPainted?(): void;
}, build: (layout: PageLayout, view: PageView) => readonly LayoutBox[]) {
    let handle: VentanaWindowHandle | null = null, disposed = false;
    let frame = readFrame();
    let content: readonly LayoutBox[];
    let layoutKey = "";
    let backdropElements: Record<string, number> = {};
    let painting = new Map<string, PaintedElement>();
    let fittedText: unknown[] = [];
    type ScrollArea = { top: number; limit: number; scale: number };
    const scrollAreas = new Map<string, ScrollArea>();
    const controlsById = new Map<string, { source: VentanaControl; bound: VentanaControl; scroll?: ScrollArea }>();
    const raster = createTextRaster();
    const measureContext = document.createElement('canvas').getContext('2d')!;
    let art: ReturnType<typeof createPageArt> | undefined;
    let textKey = '';
    const labels: { visual: PaintedElement; bounds: Bounds; clip: Bounds; scale: number; source?: HTMLImageElement }[] = [];
    let hover = '';
    let notifyPainted = options.onPainted;
    let gesture: { pointerId: number; controlId: string; y: number; previousY: number; moved: boolean } | undefined;

    function readFrame(): PageView {
        const viewport = view();
        const designWidth = options.designWidth;
        const window = options.window;
        if (!designWidth || !window) return viewport;
        const bounds = handle?.diagnostics() ?? window;
        const width = Math.min(bounds.width ?? viewport.width, designWidth * viewport.scale);
        const height = (bounds.height ?? viewport.height) - (window.frameless ? 0 : VENTANA_HEADER_HEIGHT) - (window.bodyPadding ?? 12) * 2;
        return { ...viewport, width, height: Math.max(1, height), scale: width / designWidth };
    }
    const measure = (value: string | readonly TextSpan[], visual: PageText = {}) =>
        measureText(measureContext, value, visual, 1);
    const lines = (value: string, width: number, visual: PageText = {}) =>
        wrapText(value, width, line => measure(line, visual));
    const px = (value: number) => Math.max(0, Math.round(value * frame.scale));
    const size = (value: LayoutSize | undefined) => typeof value === 'number' ? px(value) : value;
    const box: PageLayout['box'] = (id, width, height, visual, layout) => {
        if (visual) {
            painting.set(id, visual);
            const register = (layers: readonly PageLayer[]) => {
                for (const layer of layers) {
                    painting.set(layer.id, layer.style);
                    if (layer.style.layers) register(layer.style.layers);
                }
            };
            if (visual.layers) register(visual.layers);
            if (visual.glass) backdropElements[id] = (visual.radius ?? 0) * frame.scale;
        }
        return {
            ...(visual ? uiBox(id, size(width), size(height)) : { width: size(width), height: size(height) }),
            ...layout, padding: layout?.padding === undefined ? undefined : px(layout.padding), gap: layout?.gap === undefined ? undefined : px(layout.gap),
        };
    };
    const group = (direction: 'row' | 'column', children: readonly LayoutBox[], layout?: Partial<LayoutBox>): LayoutBox =>
        box('', layout?.width ?? 'grow', layout?.height ?? 'fit', undefined,
            { direction, children, padding: layout?.padding, gap: layout?.gap });
    const layout: PageLayout = {
        box,
        row: (children, options) => group('row', children, options),
        column: (children, options) => group('column', children, options),
        text: (id, text, height, visual, width = 'grow') => {
            if (height !== 'fit') return box(id, width, height, { ...visual, text });
            const style: PaintedElement = { ...visual, text, fitText: true, wrap: visual?.wrap ?? true };
            const scale = frame.scale;
            const natural = width === 'fit' ? Math.ceil(text.split('\n').reduce((widest, line) => Math.max(widest, measure(line, style)), 0)
                + labelInset(style, 1) * 2) : width;
            const element = box(id, natural, 'fit', style);
            fittedText.push([id, text, style.size, style.font, style.weight, style.letterSpacing, style.lineHeight, style.inset,
                style.image?.size, style.paddingY, style.wrap, !!style.background, !!style.spans?.length]);
            return { ...element, measureHeight(width) {
                const lines = style.spans?.length ? 1 : labelLines(measureContext, style, width, scale).length;
                return Math.ceil(lines * labelLineHeight(style, scale) + 2 * (style.paddingY ?? 0) * scale);
            } };
        },
        measure, lines,
        button: (id, text, action, width = 'grow', visual, height = 38) => {
            const control = action ? { onActivate: action, ...visual?.control } : visual?.control;
            const enabled = !!control?.onActivate && !control.disabled;
            return box(id, width, height, {
                text, size: 14, weight: 600, align: 'center', radius: 6, background: 0xffffff0d, border: 0xffffff26,
                color: enabled ? '#fff' : '#94a3b8', ...visual,
                themeRole: enabled ? visual?.themeRole ?? (visual?.background === undefined ? 'button' : false) : false,
                control,
            });
        },
        toggle: (id, title, binding, width = 'grow') => box(id, width, 32, {
            control: createVentanaToggle({ ...binding, invalidate() { binding.invalidate?.(); handle?.invalidate(); } }),
        }, { direction: 'row', children: [
            layout.text(id + '/label', title, 32),
            box(id + '/track', 40, 32, { paint(batch, bounds, clip, scale, context) {
                paintToggle(batch, bounds, clip, binding.read(), context.theme, scale);
            } }),
        ] }),
        slider: (id, title, binding, width = 'grow') => layout.column([
            layout.text(id + '/label', title, 20),
            box(id, 'grow', 23, {
                control: createVentanaSlider({ ...binding, invalidate() { binding.invalidate?.(); handle?.invalidate(); } }),
                paint(batch, bounds, clip, scale, context) {
                    paintSlider(batch, { ...bounds, y: bounds.y + 7 * scale, height: 9 * scale }, clip,
                        binding.read(), binding.min, binding.max, context.theme);
                },
            }),
        ], { width }),
        tabs: (id, items, selected, select, width = 'grow') => layout.row(items.map(item =>
            layout.button(`${id}/${item.id}`, item.label, item.disabled ? undefined : () => select(item.id), 'grow', item.id === selected
                ? { themeRole: 'primary', background: 0x5266a674 } : undefined, 32)), { width, gap: 4 }),
    };

    function rebuild() {
        painting = new Map();
        fittedText = [];
        backdropElements = {};
        content = build(layout, frame);
        for (const [id, entry] of controlsById) {
            const visual = painting.get(id);
            if (visual?.control || visual?.scrollLayers) entry.source = visual.control ?? {};
            else controlsById.delete(id);
        }
    }

    function sync() {
        if (disposed) return;
        frame = readFrame();
        rebuild();
        const title = options.readTitle?.() ?? options.title;
        const key = JSON.stringify([frame.width, frame.height, frame.scale, content, backdropElements, fittedText, title]);
        if (key !== layoutKey) {
            layoutKey = key;
            handle?.update({ ...(options.window ? {} : { width: frame.width, height: frame.height }), content, backdropElements, title });
        } else handle?.invalidate();
    }

    function refresh() {
        const current = readFrame();
        if (frame.width === current.width && frame.height === current.height && frame.scale === current.scale
            && frame.viewportWidth === current.viewportWidth && frame.portrait === current.portrait) return false;
        sync();
        return true;
    }

    function scrollBy(area: ScrollArea, delta: number) {
        area.top = Math.max(0, Math.min(area.limit, area.top + delta / area.scale));
        handle?.invalidate();
    }

    function paint(id: string, batch: VentanaBatch, bounds: Bounds, clip: Bounds, controls: VentanaPaintContext,
        inheritedScale = frame.scale, parentScroll?: ScrollArea) {
        const visual = painting.get(id);
        if (!visual) return;
        const zoom = visual.zoom ?? 1;
        const offsetY = (visual.offsetY ?? 0) * inheritedScale;
        if (zoom !== 1 || offsetY) bounds = {
            x: bounds.x + bounds.width * (1 - zoom) / 2, y: bounds.y + bounds.height * (1 - zoom) / 2 + offsetY,
            width: bounds.width * zoom, height: bounds.height * zoom,
        };
        const { x, y, width, height } = bounds;
        if (width < 1 || height < 1 || x >= clip.x + clip.width || y >= clip.y + clip.height
            || x + width <= clip.x || y + height <= clip.y) return;
        const scale = inheritedScale * zoom;
        const scrollStyle = visual.scrollLayers;
        let scroll = parentScroll;
        if (scrollStyle) {
            const key = scrollStyle.key === undefined ? id : id + '/' + scrollStyle.key;
            scroll = scrollAreas.get(key);
            const limit = Math.max(0, scrollStyle.height - height / scale);
            if (!scroll) scrollAreas.set(key, scroll = { top: 0, limit, scale });
            scroll.scale = scale;
            scroll.limit = limit;
            scroll.top = Math.min(scroll.top, limit);
        }
        const radius = (visual.radius ?? 0) * scale;
        const role = visual.themeRole ?? (visual.field ? 'input' : visual.glass ? 'panel'
            : visual.color === undefined && (visual.text || visual.spans?.length) ? 'text' : false);
        const style = role ? controls.theme.styles?.[role] : undefined;
        if (visual.shadow) {
            const shadow = visual.shadow;
            batch.roundedShadow(bounds, radius, (shadow.y ?? 0) * scale, shadow.blur * scale, shadow.color, clip);
        }
        const fill = style?.background ?? visual.background;
        const hoverFill = style?.hoverBackground ?? visual.hoverBackground;
        const background = hover === id ? hoverFill ?? fill : fill;
        if (visual.glass) controls.paintMaterial(batch, bounds, clip, background ?? 0, radius, role === 'chrome' ? 'header' : 'body');
        else if (background) batch.rounded(x, y, width, height, radius, background, clip);
        if (visual.progress && visual.progress > 0) batch.rounded(x, y, width * visual.progress, height, radius, 0x66d9b8ff, clip);
        const border = style?.border ?? visual.border;
        const stroke = visual.field?.focused ? style?.focusBorder ?? visual.focusBorder ?? border : border;
        if (stroke) batch.rounded(x, y, width, height, radius, stroke, clip, scale);
        if (visual.topBorder) batch.quad(x, y, width, scale, batch.white, style?.border ?? visual.topBorder, clip);
        if (visual.bottomBorder) batch.quad(x, y + height - scale, width, scale, batch.white, style?.border ?? visual.bottomBorder, clip);
        if (visual.rightBorder) batch.quad(x + width - scale, y, scale, height, batch.white, style?.border ?? visual.rightBorder, clip);
        if (visual.control || scrollStyle) {
            if (hover === id && fill && hoverFill === undefined) batch.rounded(x, y, width, height, radius, 0xffffff12, clip);
            let entry = controlsById.get(id);
            if (!entry) {
                const source = visual.control ?? {};
                const routing: VentanaControl['onPointer'] = (phase, pointer) => {
                    const target = controlsById.get(id);
                    if (!target?.scroll) return;
                    if (phase === 'down') {
                        gesture = { pointerId: pointer.id, controlId: id, y: pointer.y, previousY: pointer.y, moved: false };
                        return;
                    }
                    if (!gesture || gesture.pointerId !== pointer.id || gesture.controlId !== id) return;
                    if (phase === 'move') {
                        if (pointer.type === 'touch' && Math.abs(pointer.y - gesture.y) > 4 * target.scroll.scale) gesture.moved = true;
                        if (gesture.moved) scrollBy(target.scroll, gesture.previousY - pointer.y);
                        gesture.previousY = pointer.y;
                    } else {
                        if (phase === 'up' && !gesture.moved && pointer.x >= 0 && pointer.x < pointer.width && pointer.y >= 0 && pointer.y < pointer.height) {
                            target.source.onActivate?.(pointer);
                        }
                        gesture = undefined;
                    }
                };
                const bound: VentanaControl = {
                    ...source,
                    get disabled() { return controlsById.get(id)?.source.disabled; },
                    get focusable() { return controlsById.get(id)?.source.focusable; },
                    get onKey() { return controlsById.get(id)?.source.onKey; },
                    get onDrag() { return controlsById.get(id)?.source.onDrag; },
                    get cursor() { return controlsById.get(id)?.source.cursor; },
                    get tooltip() { return controlsById.get(id)?.source.tooltip; },
                    get contextMenu() { return controlsById.get(id)?.source.contextMenu; },
                    get onWheel() {
                        const target = controlsById.get(id);
                        const scroll = target?.scroll;
                        return target?.source.onWheel ?? (scroll ? (_pointer, delta) => scrollBy(scroll, delta) : undefined);
                    },
                    get onActivate() { return controlsById.get(id)?.source.onActivate; },
                    get onPointer() {
                        const target = controlsById.get(id);
                        return target?.source.onPointer ?? (target?.scroll?.limit ? routing : undefined);
                    },
                    onHover(pointer) {
                        const next = pointer ? id : hover === id ? '' : hover;
                        if (hover !== next) { hover = next; handle?.invalidate(); }
                        controlsById.get(id)?.source.onHover?.(pointer);
                    },
                };
                controlsById.set(id, entry = { source, bound });
            }
            entry.scroll = scroll;
            controls.control(bounds, entry.bound, clip);
        }
        visual.field?.paint(batch, bounds, clip, scale, style?.color);
        visual.paint?.(batch, bounds, clip, scale, controls);
        const pic = visual.image;
        if (pic) {
            const size = Math.min(width, height, pic.size * scale);
            const copy = visual.text ?? visual.spans;
            const left = copy && pic.inline ? x + (width - size - 6 * scale - measure(copy, visual) * scale) / 2
                : copy ? x + 8 * scale : x + (width - size) / 2;
            const media = { ...pic, size: Math.round(size), cornerRadius: pic.cornerRadius === undefined ? undefined : pic.cornerRadius * scale };
            const image = ui.prepareImage(media);
            const draw = !image.ready && pic.fallback ? ui.prepareImage({ ...media, url: pic.fallback }) : image;
            draw.paint(batch, left, y + (height - size) / 2, clip, pic.opacity);
        }
        if (visual.badge) {
            const badge = { x: x + 2 * scale, y: y + 2 * scale, width: 13 * scale, height: 9 * scale };
            batch.rounded(badge.x, badge.y, badge.width, badge.height, 2 * scale, 0x000000cc, clip);
            labels.push({ visual: { text: visual.badge, color: '#fff', size: 8, lineHeight: 8, align: 'center' }, bounds: badge, clip: { ...clip }, scale });
        }
        if (visual.art) art ??= createPageArt(() => handle?.invalidate());
        if (visual.text || visual.spans?.length || visual.art) {
            const color = style?.color;
            const label = color === undefined || visual.gradient ? visual
                : { ...visual, color: `#${(color >>> 0).toString(16).padStart(8, '0')}` };
            labels.push({ visual: label, bounds: { ...bounds }, clip: { ...clip }, scale,
                source: visual.art ? art?.image(visual.art.url) : undefined });
        }
        if (!visual.layers?.length) return;
        const innerX = Math.max(x, clip.x), innerY = Math.max(y, clip.y);
        const innerClip = { x: innerX, y: innerY, width: Math.min(x + width, clip.x + clip.width) - innerX,
            height: Math.min(y + height, clip.y + clip.height) - innerY };
        for (const layer of visual.layers) {
            paint(layer.id, batch, { x: x + layer.x * scale, y: y + (layer.y - (scrollStyle ? scroll?.top ?? 0 : 0)) * scale,
                width: layer.width * scale, height: layer.height * scale }, innerClip, controls, scale, scroll);
        }
        if (scrollStyle && scroll?.limit) {
            const track = scrollStyle.height * scale;
            const thumb = Math.max(12 * scale, height * height / track);
            batch.rounded(x + width - 4 * scale, y + (height - thumb) * scroll.top / scroll.limit, 3 * scale, thumb, 2 * scale, 0xffffff33, innerClip);
        }
    }

    rebuild();
    const ready = ui.openWindow({
        x: 0, y: 0, width: frame.width, height: frame.height, minWidth: 1, minHeight: 1, radius: 0,
        bodyPadding: 0, frameless: true, transparent: true, closable: false, resizable: false, draggable: false,
        ...(options.window ? { transition: 'none' as const } : { transition: 'fade' as const, fadeTiming: options.fadeTiming ?? DEFAULT_PAGE_FADE }),
        touchGestures: true, layer: 'background',
        ...options.window, id: options.id, title: options.readTitle?.() ?? options.title,
        onClose() {
            options.onClose?.();
            if (!disposed) options.onUserClose?.();
        },
        contextMenu: options.contextMenu, scrollbar: options.scrollbar, content: content!, backdropElements, refresh,
        paintElement: paint,
        paintContent(batch, bounds) {
            if (!labels.length) return;
            const key = frame.scale + JSON.stringify(labels.map(({ visual, bounds: label, clip, scale, source }) => [
                scale,
                visual.text, visual.spans, visual.color, visual.gradient, visual.align, visual.size, visual.weight, visual.wrap, visual.inset,
                visual.image?.size, visual.image?.inline, visual.lineHeight, visual.letterSpacing, visual.font,
                visual.paddingY, visual.fitText,
                visual.art, source?.naturalWidth, visual.art ? visual.radius : undefined,
                label.x - bounds.x, label.y - bounds.y, label.width, label.height,
                clip.x - bounds.x, clip.y - bounds.y, clip.width, clip.height, !!visual.background,
            ]));
            const resolution = Math.min(2, ui.outputPixelScale()?.x ?? window.devicePixelRatio * 1.25);
            raster.draw(bounds, resolution, textKey !== key, context => {
                const local = (rect: Bounds) => ({ ...rect, x: rect.x - bounds.x, y: rect.y - bounds.y });
                for (const label of labels) {
                    if (label.source && label.visual.art) art?.paint(context, label.source, local(label.bounds), local(label.clip), label.visual.art, (label.visual.radius ?? 0) * label.scale);
                    if (label.visual.text || label.visual.spans?.length) paintLabel(context, bounds, label.bounds, label.clip, label.visual, label.scale);
                }
            });
            labels.length = 0;
            textKey = key;
            raster.paint(batch, bounds, bounds);
            notifyPainted?.();
            notifyPainted = undefined;
        },
    }).then(opened => {
        if (disposed) opened?.close();
        else {
            handle = opened;
            layoutKey = '';
            sync();
            if (document.fonts.status === 'loading') void document.fonts.ready.then(() => {
                if (!disposed) { textKey = ''; if (fittedText.length) layoutKey = ''; sync(); }
            });
        }
        return disposed ? null : opened;
    }).catch(error => {
        console.error(`Could not open ${options.title}`, error);
        return null;
    });

    return { ready, sync, invalidate() { if (!disposed) handle?.invalidate(); },
        close() { disposed = true; handle?.close(); labels.length = 0; controlsById.clear(); } };
}

function setFont(context: CanvasRenderingContext2D, visual: PageText, scale: number, weight?: number) {
    const family = visual.font === 'mono'
        ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
        : 'Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    context.font = `${weight ?? visual.weight ?? 400} ${(visual.size ?? 14) * scale}px ${family}`;
    context.letterSpacing = `${(visual.letterSpacing ?? 0) * scale}px`;
}

function measureText(context: CanvasRenderingContext2D, value: string | readonly TextSpan[], visual: PageText, scale: number) {
    if (typeof value === 'string') {
        setFont(context, visual, scale);
        return context.measureText(value).width;
    }
    return value.reduce((width, span) => {
        setFont(context, visual, scale, span.weight);
        return width + context.measureText(span.text).width;
    }, 0);
}

function wrapText(value: string, width: number, measure: (line: string) => number, breakLongWords = false): string[] {
    return value.split('\n').flatMap(paragraph => {
        const result: string[] = [];
        let line = '';
        for (const word of paragraph.split(' ')) {
            const next = line ? `${line} ${word}` : word;
            if (line && measure(next) > width) { result.push(line); line = word; }
            else line = next;
            if (breakLongWords && line && measure(line) > width) {
                const chars = Array.from(line);
                let start = 0;
                while (start < chars.length) {
                    let low = start + 1, high = Math.min(chars.length, start + 2);
                    while (high < chars.length && measure(chars.slice(start, high).join('')) <= width) {
                        low = high;
                        high = Math.min(chars.length, start + (high - start) * 2);
                    }
                    while (low < high) {
                        const middle = Math.ceil((low + high) / 2);
                        if (measure(chars.slice(start, middle).join('')) <= width) low = middle;
                        else high = middle - 1;
                    }
                    line = chars.slice(start, low).join('');
                    start = low;
                    if (start < chars.length) result.push(line);
                }
            }
        }
        result.push(line);
        return result;
    });
}

function labelInset(visual: PageElement, scale: number): number {
    return (visual.inset ?? (visual.background ? 10 : 0)) * scale + (visual.image ? (visual.image.size + 6) * scale : 0);
}

function labelLineHeight(visual: PageText, scale: number): number {
    return (visual.lineHeight ?? (visual.size ?? 14) * 1.28) * scale;
}

function labelTextWidth(visual: PaintedElement, width: number, scale: number): number {
    return Math.max(1, width - labelInset(visual, scale) * (visual.fitText || visual.align === 'center' ? 2 : 1));
}

function labelLines(context: CanvasRenderingContext2D, visual: PaintedElement, width: number, scale: number): string[] {
    const value = visual.text ?? '';
    if (!visual.wrap) return value.split('\n');
    setFont(context, visual, scale);
    return wrapText(value, labelTextWidth(visual, width, scale), line => context.measureText(line).width, visual.fitText);
}

function paintLabel(context: CanvasRenderingContext2D, window: Bounds, bounds: Bounds, clip: Bounds,
    visual: PaintedElement, scale: number): void {
    const { width, height } = bounds;
    const x = bounds.x - window.x, y = bounds.y - window.y;
    const inset = labelInset(visual, scale);
    const lineHeight = labelLineHeight(visual, scale);
    const textWidth = labelTextWidth(visual, width, scale);
    context.save();
    context.beginPath();
    const leftClip = Math.max(bounds.x, clip.x), topClip = Math.max(bounds.y, clip.y);
    context.rect(leftClip - window.x, topClip - window.y, Math.min(bounds.x + width, clip.x + clip.width) - leftClip,
        Math.min(bounds.y + height, clip.y + clip.height) - topClip);
    context.clip();
    setFont(context, visual, scale);
    context.textAlign = 'left';
    context.fillStyle = visual.color ?? '#e2e8f0';
    if (visual.gradient) {
        const gradient = context.createLinearGradient(x, y, x + width, y);
        gradient.addColorStop(0, visual.gradient[0]);
        gradient.addColorStop(1, visual.gradient[1]);
        context.fillStyle = gradient;
    }
    const inline = visual.image?.inline ? Math.min(width, height, visual.image.size * scale) + 6 * scale : 0;
    const offset = (lineWidth: number) => x + (visual.align === 'center' ? (width + inline - lineWidth) / 2
        : visual.align === 'right' ? width - inset - lineWidth : inset);
    if (visual.spans?.length) {
        let left = Math.max(x + inset, offset(measureText(context, visual.spans, visual, scale)));
        for (const span of visual.spans) {
            setFont(context, visual, scale, span.weight);
            context.fillStyle = span.color ?? visual.color ?? '#e2e8f0';
            context.fillText(span.text, left, y + height / 2);
            left += context.measureText(span.text).width;
        }
        context.restore();
        return;
    }
    const lines = labelLines(context, visual, width, scale);
    const maxLines = Math.max(1, Math.floor((height - 2 * (visual.paddingY ?? 0) * scale + 0.001) / lineHeight));
    const top = y + (height - Math.min(lines.length, maxLines) * lineHeight) / 2 + lineHeight / 2;
    for (let i = 0; i < Math.min(lines.length, maxLines); i++) {
        let line = lines[i]!;
        if (i === maxLines - 1 && lines.length > maxLines) line += '…';
        if (!visual.fitText && context.measureText(line).width > textWidth) {
            let low = 0, high = line.length;
            while (low < high) {
                const mid = Math.ceil((low + high) / 2);
                if (context.measureText(line.slice(0, mid) + '…').width <= textWidth) low = mid;
                else high = mid - 1;
            }
            line = line.slice(0, low) + '…';
        }
        context.fillText(line, offset(context.measureText(line).width), top + i * lineHeight);
    }
    context.restore();
}

export const glassPanel = { background: 0x0f0f14bf, border: 0xffffff1a, radius: 12, glass: true };
export const mutedText = { color: '#9ca3af' };
