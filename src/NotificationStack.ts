import { wrapVentanaText } from './ColoredText.js';
import type { Bounds } from './Batch.js';
import { GLYPH_HEIGHT, GLYPH_WIDTH } from './clayLayout.js';
import type { VentanaMenuImage } from './ContextMenuMedia.js';
import { uiBox } from './LayoutElements.js';
import { paintButton } from './FormControls.js';
import type { VentanaWindowHandle, createPhaserVentana } from './phaser.ventana.js';

const DISMISS_SIZE = 27;
const MESSAGE_SCALE = 0.85;
const MESSAGE_LINE_HEIGHT = 15;
const TITLE_SCALE = 0.9;
const TITLE_LINE_HEIGHT = 18;

export interface NotificationCard {
    id: string;
    title: string;
    message: string;
    accent: number;
    images?: readonly (VentanaMenuImage & { load?(): Promise<VentanaMenuImage | undefined> })[];
    dismiss?(): void;
}

export function createNotificationStack(ui: ReturnType<typeof createPhaserVentana>, id: string, placement: 'top' | 'bottom') {
    interface MountedCard {
        handle?: VentanaWindowHandle;
        bounds: Bounds;
        lines: ReturnType<typeof wrapVentanaText>;
        lineWidth: number;
        textColor?: number;
    }
    const cards = new Map<string, MountedCard>();
    function sync(items: readonly NotificationCard[], view: { width: number; height: number }, avoid: readonly Bounds[] = []) {
        const width = Math.min(placement === 'top' ? 544 : 320, view.width - 24);
        if (!items.length || width < 130) {
            clear();
            return;
        }
        const wanted = new Set<string>();
        let y = placement === 'top' ? Math.round(view.height * 0.14) : view.height - 16;
        const center = (view.width - width) / 2;
        let x = placement === 'top' ? center : view.width - width - 16;
        function aboveWindows(left: number, bottom: number, height: number): number {
            for (const box of avoid) {
                if (left < box.x + box.width && left + width > box.x && bottom > box.y && bottom - height < box.y + box.height) {
                    bottom = box.y - 8;
                }
            }
            return bottom;
        }
        for (const item of placement === 'top' ? items : [...items].reverse()) {
            const images = item.images ?? [];
            const messageWidth = Math.max(60, width - 24 - images.length * 46 - (item.dismiss ? 30 : 0));
            const lineWidth = Math.max(1, Math.floor(messageWidth / 7.5));
            const textColor = ui.theme.styles?.toast?.color;
            const lines = wrapVentanaText(ui.textFormatter.segments(item.message), lineWidth, textColor);
            const height = Math.max(placement === 'top' ? 65 : 48,
                lines.length * MESSAGE_LINE_HEIGHT + (item.title ? TITLE_LINE_HEIGHT + 17 : 18));
            if (placement === 'bottom') {
                let bottom = aboveWindows(x, y, height);
                if (!wanted.size && bottom < y) {
                    for (const left of [center, 16]) {
                        const available = aboveWindows(left, y, height);
                        if (available > bottom) { x = left; bottom = available; }
                    }
                }
                y = bottom;
            }
            if (placement === 'top' ? y + height > view.height - 12 : y - height < 12) break;
            const bounds = { x, y: placement === 'top' ? y : y - height, width, height };
            wanted.add(item.id);
            y += (height + 8) * (placement === 'top' ? 1 : -1);
            const existing = cards.get(item.id);
            if (existing) {
                const before = existing.bounds;
                if (before.x !== bounds.x || before.y !== bounds.y || before.width !== bounds.width || before.height !== bounds.height) {
                    existing.bounds = bounds;
                    existing.lines = lines;
                    existing.lineWidth = lineWidth;
                    existing.textColor = textColor;
                    existing.handle?.update(bounds);
                }
                continue;
            }
            const entry: MountedCard = { bounds, lines, lineWidth, textColor };
            cards.set(item.id, entry);
            const media = images.map(image => ui.prepareImage(image));
            images.forEach((image, index) => {
                void image.load?.().then(loaded => {
                    if (!loaded || cards.get(item.id) !== entry) return;
                    media[index] = ui.prepareImage(loaded);
                    entry.handle?.invalidate();
                }).catch(() => {});
            });
            const dismiss = item.dismiss ? { onActivate: item.dismiss } : undefined;
            void ui.openWindow({
                id: `${id}:${item.id}`, title: '', ...bounds, minWidth: 120, minHeight: 40, bodyPadding: 0,
                frameless: true, styleRole: 'toast', draggable: false, resizable: false, closable: false, clickThrough: !dismiss,
                transition: 'fade', backdrop: 'popup', layer: 'overlay', scrollContent: false,
                content: [{ width: 'grow', height: 'grow', direction: 'row', gap: 5, padding: 7, children: [
                    ...media.map((_, index) => uiBox(`image:${index}`, 41, 'grow')),
                    uiBox('copy', 'grow', 'grow'),
                    ...(dismiss ? [uiBox('dismiss', DISMISS_SIZE, 'grow')] : []),
                ] }],
                paintElement(part, batch, area, clip, context) {
                    if (part === 'dismiss') {
                        const button = { ...area, y: area.y + (area.height - DISMISS_SIZE) / 2, height: DISMISS_SIZE };
                        paintButton(batch, button, clip, context, '×', dismiss, 'default', 'center');
                    } else if (part.startsWith('image:')) {
                        batch.rounded(area.x, area.y, area.width, area.height, 5, 0x00000066, clip);
                        const icon = media[Number(part.slice(6))];
                        icon?.paint(batch, area.x + (area.width - icon.size) / 2, area.y + (area.height - icon.size) / 2, clip);
                    } else {
                        const color = context.theme.styles?.toast?.color;
                        if (color !== entry.textColor) {
                            entry.textColor = color;
                            entry.lines = wrapVentanaText(ui.textFormatter.segments(item.message), entry.lineWidth, color);
                        }
                        batch.rounded(area.x, area.y, 2, area.height, 1, item.accent, clip);
                        const left = area.x + 7;
                        const copyHeight = (entry.lines.length - 1) * MESSAGE_LINE_HEIGHT + GLYPH_HEIGHT * MESSAGE_SCALE;
                        const titleHeight = item.title ? TITLE_LINE_HEIGHT : 0;
                        let lineY = area.y + (area.height - copyHeight - titleHeight) / 2;
                        if (item.title) {
                            batch.text(item.title.toUpperCase(), left, lineY, item.accent, clip, TITLE_SCALE);
                            lineY += titleHeight;
                        }
                        for (const line of entry.lines) {
                            let lineX = left;
                            for (const run of line) {
                                batch.text(run.text, lineX, lineY, run.color, clip, MESSAGE_SCALE);
                                lineX += Array.from(run.text).length * GLYPH_WIDTH * MESSAGE_SCALE;
                            }
                            lineY += MESSAGE_LINE_HEIGHT;
                        }
                    }
                },
            }).then(handle => {
                if (!handle) {
                    if (cards.get(item.id) === entry) cards.delete(item.id);
                } else if (cards.get(item.id) !== entry) {
                    if (!cards.has(item.id)) handle.close();
                } else {
                    entry.handle = handle;
                    if (entry.bounds !== bounds) handle.update(entry.bounds);
                }
            }).catch(error => {
                if (cards.get(item.id) === entry) cards.delete(item.id);
                console.error('Could not open Clay notification', error);
            });
        }
        for (const [key, entry] of cards) {
            if (wanted.has(key)) continue;
            entry.handle?.close();
            cards.delete(key);
        }
    }
    function clear() {
        for (const entry of cards.values()) entry.handle?.close();
        cards.clear();
    }
    return { sync, clear };
}

