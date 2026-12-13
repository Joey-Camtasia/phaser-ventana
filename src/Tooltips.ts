import type { Bounds, VentanaBatch } from './Batch.js';
import { COMMAND_STRIDE, GLYPH_HEIGHT, GLYPH_WIDTH, LayoutCommand, packLayout, type ClayLayout, type LayoutBox, type LayoutNode } from './clayLayout.js';
import type { VentanaTheme } from './Theme.js';
import type { VentanaImage } from './WindowIcons.js';

export interface VentanaTooltipGroup {
    readonly color?: number;
    readonly heading?: string;
    readonly columns?: 1 | 2;
    readonly icons?: boolean;
    readonly rows: readonly { label: string; description?: string; icon?: VentanaImage }[];
    readonly footer?: { text: string; color?: number };
}

export interface VentanaTooltipContent {
    readonly title: string;
    readonly color?: number;
    readonly icon?: VentanaImage;
    readonly iconSize?: number;
    readonly value?: string;
    readonly lines: readonly { text: string; color?: number }[];
    readonly groups?: readonly VentanaTooltipGroup[];
}

export interface VentanaTooltip {
    readonly key: string;
    read(): VentanaTooltipContent | null;
}

const PADDING = 8;
const EDGE_MARGIN = 8;
const POINTER_GAP = 12;
const MAX_WIDTH = 280;
const MAX_LABEL_LENGTH = 1024;
const BACKGROUND = 0x111318f5;
const DIVIDER = 0xffffff1a;
const ICON_BACKGROUND = 0x00000066;
const EFFECT_ICON_SIZE = 24;
const MAIN_ICON_SIZE = 48;
const RICH_PADDING = 10;
const BODY_SCALE = 0.72;
const decoder = new TextDecoder();

type Detail =
    | { kind: 'divider' }
    | { kind: 'icon'; group?: number; row?: number; inset?: number }
    | { kind: 'text'; lines: readonly string[]; color?: number; scale: number; badge?: boolean };

function wrapText(text: string, width: number, scale: number): string[] {
    const capacity = Math.max(1, Math.floor(width / (GLYPH_WIDTH * scale)));
    return text.split('\n').flatMap(paragraph => {
        const lines: string[] = [];
        let line = '';
        for (const word of paragraph.trim().split(/\s+/)) {
            const characters = [...word];
            if (line && [...line].length + 1 + characters.length > capacity) {
                lines.push(line);
                line = '';
            }
            for (let index = 0; index + capacity < characters.length; index += capacity) {
                lines.push(characters.slice(index, index + capacity).join(''));
            }
            const tail = characters.slice(Math.max(0, Math.ceil(characters.length / capacity) - 1) * capacity).join('');
            line += line ? ' ' + tail : tail;
        }
        lines.push(line);
        return lines;
    });
}

function richLayout(content: VentanaTooltipContent, width: number, details: Map<string, Detail>): LayoutBox {
    const innerWidth = Math.max(1, width - 2 * RICH_PADDING);
    let textBudget = 8000;
    function detail(feature: Detail, width: LayoutBox['width'], height: number): LayoutBox {
        const id = `detail-${details.size}`;
        details.set(id, feature);
        return { id, width, height, background: 0x00000001 };
    }
    function text(value: string, width: number, color?: number, scale = BODY_SCALE, badge = false): LayoutBox {
        const clipped = value.slice(0, Math.min(384, textBudget));
        textBudget -= clipped.length;
        const lines = wrapText(clipped, width - (badge ? 8 : 0), scale);
        return detail({ kind: 'text', lines, color, scale, badge },
            width, Math.ceil(lines.length * GLYPH_HEIGHT * scale) + (badge ? 4 : 0));
    }

    const imageSize = content.iconSize ?? MAIN_ICON_SIZE;
    const hasPortrait = !!content.icon && innerWidth >= imageSize + 70;
    const infoWidth = innerWidth - (hasPortrait ? imageSize + 12 : 0);
    const valueWidth = content.value && infoWidth >= 52
        ? Math.min(Math.floor(infoWidth / 2), Math.ceil(content.value.length * GLYPH_WIDTH * BODY_SCALE) + 8) : 0;
    const heading = valueWidth ? { direction: 'row' as const, gap: 8, children: [
        text(content.title, infoWidth - valueWidth - 8, content.color, 0.89),
        text(content.value!, valueWidth, 0xf8fafcff, BODY_SCALE, true),
    ] } : text(content.title, infoWidth, content.color, 0.89);
    const sections: LayoutNode[] = [{ width: infoWidth, gap: 3, children: [
        heading, ...content.lines.slice(0, 48).map(line => text(line.text, infoWidth, line.color)),
    ] }];
    let remainingRows = 32;
    for (const [groupIndex, group] of (content.groups ?? []).entries()) {
        if (!remainingRows || !textBudget) break;
        const rows = group.rows.slice(0, remainingRows);
        if (!rows.length && !group.footer) continue;
        remainingRows -= rows.length;
        const columns = group.columns === 2 && infoWidth >= 165 ? 2 : 1;
        const cellWidth = (infoWidth - 8 * (columns - 1)) / columns;
        const withIcon = cellWidth >= EFFECT_ICON_SIZE + 26 && (group.icons ?? rows.some(row => !!row.icon));
        const bodyWidth = cellWidth - (withIcon ? EFFECT_ICON_SIZE + 8 : 0);
        const section: LayoutBox[] = [detail({ kind: 'divider' }, 'grow', 1)];
        if (group.heading) section.push(text(group.heading, infoWidth, 0xa2aec3ff, 0.67));
        for (let index = 0; index < rows.length; index += columns) {
            const cells = rows.slice(index, index + columns).map((row, offset): LayoutBox => {
                const blocks = { width: bodyWidth, gap: 2, children: [
                    text(row.label, bodyWidth, group.color),
                    ...(row.description ? [text(row.description, bodyWidth, 0xa2aec3ff)] : []),
                ] };
                return withIcon ? { width: cellWidth, direction: 'row', gap: 8, children: [
                    detail({ kind: 'icon', group: groupIndex, row: index + offset }, EFFECT_ICON_SIZE, EFFECT_ICON_SIZE), blocks,
                ] } : blocks;
            });
            section.push({ direction: 'row', gap: 8, children: cells });
        }
        if (group.footer) section.push(text(group.footer.text, infoWidth, group.footer.color));
        sections.push({ width: 'grow', gap: 4, children: section });
    }
    const info: LayoutBox = { width: infoWidth, gap: 7, children: sections };
    const children: LayoutNode[] = [hasPortrait ? { width: 'grow', direction: 'row', gap: 12, children: [
        detail({ kind: 'icon', inset: 2 }, imageSize, imageSize), info,
    ] } : info];
    return { id: 'tooltip', width: 'grow', padding: RICH_PADDING, gap: 7, background: BACKGROUND, children };
}

export function createVentanaTooltips(clay: ClayLayout, invalidate: () => void, readDelay?: () => number, theme?: VentanaTheme) {
    const bounds: Bounds = { x: 0, y: 0, width: 0, height: 0 };
    let owner: object | undefined;
    let target: object | number | undefined;
    let label: string | VentanaTooltip = '';
    let x = 0, y = 0;
    let timer = 0;
    let refreshTimer = 0;
    let visible = false;
    let layoutLabel = '';
    let rich: VentanaTooltipContent | null | undefined;
    let richKey = '';
    let layoutWidth = -1, layoutHeight = -1;
    let contentWidth = 0, contentHeight = 0;
    let lines: { text: string; x: number; y: number; color: number }[] = [];
    let details: { detail: Detail; bounds: Bounds }[] = [];

    function cancelTimer(): void {
        if (timer) window.clearTimeout(timer);
        if (refreshTimer) window.clearInterval(refreshTimer);
        timer = 0;
        refreshTimer = 0;
    }

    function clear(): void {
        cancelTimer();
        owner = target = undefined;
        label = '';
        rich = undefined;
        richKey = '';
        if (!visible) return;
        visible = false;
        invalidate();
    }

    function show(): void {
        timer = 0;
        visible = true;
        if (typeof label !== 'string') {
            refreshContent();
            refreshTimer = window.setInterval(refreshContent, 150);
        } else {
            rich = undefined;
            richKey = '';
        }
        invalidate();
    }

    function refreshContent(): void {
        if (typeof label === 'string') return;
        const next = label.read();
        const groups = next?.groups;
        const key = next ? JSON.stringify([next.title, next.color, !!next.icon, next.iconSize, next.value, next.lines,
            groups?.map(group => [group.color, group.columns, group.heading, group.icons ?? group.rows.some(row => !!row.icon),
                group.rows.map(row => [row.label, row.description]), group.footer])]) : '';
        if (key === richKey && next?.icon === rich?.icon
            && !groups?.some((group, i) => group.rows.some((row, j) => row.icon !== rich?.groups?.[i]?.rows[j]?.icon))) return;
        rich = next;
        richKey = key;
        invalidate();
    }

    function track(nextOwner: object, nextTarget: object | number, text: string | VentanaTooltip, nextX: number, nextY: number, immediate = false): void {
        const moved = nextX !== x || nextY !== y;
        x = nextX;
        y = nextY;
        const sameLabel = typeof label === 'string' || typeof text === 'string' ? label === text : label.key === text.key;
        if (owner === nextOwner && target === nextTarget && sameLabel) {
            label = text;
            if (visible && moved) invalidate();
            return;
        }
        if (typeof text === 'string' && !text.trim()) {
            clear();
            return;
        }
        cancelTimer();
        owner = nextOwner;
        target = nextTarget;
        label = text;
        const wasVisible = visible;
        visible = false;
        const delay = immediate ? 0 : readDelay?.() ?? 0;
        if (Number.isFinite(delay) && delay > 0 || typeof text !== 'string') {
            timer = window.setTimeout(show, Number.isFinite(delay) ? Math.max(0, delay) : 0);
            if (wasVisible) invalidate();
        } else {
            show();
        }
    }

    function measure(width: number, height: number): void {
        if (rich === null) {
            contentWidth = contentHeight = 0;
            layoutLabel = '';
            return;
        }
        const text = typeof label === 'string' ? label : '';
        const key = rich ? richKey : text;
        if (key === layoutLabel && width === layoutWidth && height === layoutHeight) return;
        const detailIds = new Map<string, Detail>();
        const layout = packLayout(rich ? richLayout(rich, width, detailIds) : {
            id: 'tooltip', padding: PADDING, background: BACKGROUND, children: [
                { text: text.length <= MAX_LABEL_LENGTH ? text : text.slice(0, MAX_LABEL_LENGTH - 3) + '...' },
            ],
        });
        const panelId = layout.ids.get('tooltip');
        const detailCommands = new Map(Array.from(detailIds, ([id, detail]) => [layout.ids.get(id), detail]));
        const count = clay.run(layout, width, height, 0);
        const commands = new DataView(clay.commandBytes.buffer, clay.commandBytes.byteOffset, clay.commandBytes.byteLength);
        const nextLines: typeof lines = [];
        const nextDetails: typeof details = [];
        contentWidth = contentHeight = 0;
        for (let index = 0; index < count; index++) {
            const offset = index * COMMAND_STRIDE;
            const kind = commands.getUint32(offset, true);
            if (kind === LayoutCommand.Rectangle) {
                const id = commands.getUint32(offset + 4, true);
                const rectangle = { x: commands.getFloat32(offset + 8, true), y: commands.getFloat32(offset + 12, true),
                    width: commands.getFloat32(offset + 16, true), height: commands.getFloat32(offset + 20, true) };
                if (id === panelId) {
                    contentWidth = rectangle.width;
                    contentHeight = rectangle.height;
                } else {
                    const detail = detailCommands.get(id);
                    if (detail) nextDetails.push({ detail, bounds: rectangle });
                }
            } else if (kind === LayoutCommand.Text) {
                const start = commands.getUint32(offset + 28, true);
                const length = commands.getUint32(offset + 32, true);
                nextLines.push({
                    text: decoder.decode(layout.text.subarray(start, start + length)),
                    x: commands.getFloat32(offset + 8, true),
                    y: commands.getFloat32(offset + 12, true),
                    color: commands.getUint32(offset + 24, true),
                });
            }
        }
        lines = nextLines;
        details = nextDetails;
        layoutLabel = key;
        layoutWidth = width;
        layoutHeight = height;
    }

    function place(pointer: number, size: number, extent: number, margin: number): number {
        const after = pointer + POINTER_GAP;
        const preferred = after + size <= extent - margin ? after : pointer - POINTER_GAP - size;
        return Math.max(margin, Math.min(extent - margin - size, preferred));
    }

    function paint(batch: VentanaBatch, viewWidth: number, viewHeight: number): void {
        bounds.width = 0;
        if (!visible) return;
        const marginX = Math.min(EDGE_MARGIN, viewWidth / 4);
        const marginY = Math.min(EDGE_MARGIN, viewHeight / 4);
        const width = Math.min(MAX_WIDTH, viewWidth - marginX * 2);
        const height = viewHeight - marginY * 2;
        if (width <= (rich ? RICH_PADDING : PADDING) * 2 || height <= PADDING * 2) return;
        batch.prepareFont();
        measure(width, height);
        if (!contentWidth || !contentHeight) return;
        bounds.width = Math.min(width, contentWidth);
        bounds.height = Math.min(height, contentHeight);
        bounds.x = place(x, bounds.width, viewWidth, marginX);
        bounds.y = place(y, bounds.height, viewHeight, marginY);
        const material = theme?.material;
        const style = theme?.styles?.tooltip;
        const background = style?.background ?? material?.tooltipBackground ?? BACKGROUND;
        if (material) batch.material(bounds, 6, background, material.grain, material.effect);
        else batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 6, background);
        batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 6, style?.border ?? (material ? theme!.border : 0xffffff40), undefined, 1);
        batch.clipToWindow(bounds, 6);
        for (const { detail, bounds: detailBounds } of details) {
            const { width, height } = detailBounds;
            const x = bounds.x + detailBounds.x, y = bounds.y + detailBounds.y;
            if (detail.kind === 'divider') batch.quad(x, y, width, height, batch.white, DIVIDER, bounds);
            else if (detail.kind === 'icon') {
                batch.rounded(x, y, width, height, 4, ICON_BACKGROUND, bounds);
                const image = detail.group === undefined ? rich?.icon : rich?.groups?.[detail.group]?.rows[detail.row!]?.icon;
                image?.paint(batch, x + (detail.inset ?? 0), y + (detail.inset ?? 0), bounds);
                batch.rounded(x, y, width, height, 4, DIVIDER, bounds, 1);
            } else {
                if (detail.badge) batch.rounded(x, y, width, height, 3, 0xffffff1a, bounds);
                const top = y + (detail.badge ? 2 : 0);
                const left = x + (detail.badge ? 4 : 0);
                detail.lines.forEach((line, index) =>
                    batch.text(line, left, top + index * GLYPH_HEIGHT * detail.scale, detail.color ?? style?.color ?? 0xe7eefaff, bounds, detail.scale));
            }
        }
        for (const line of lines) {
            if (line.y >= bounds.height) break;
            batch.text(line.text, bounds.x + line.x, bounds.y + line.y, style?.color ?? line.color, bounds);
        }
        batch.clipToWindow();
    }

    return {
        get bounds() { return visible && bounds.width > 0 ? bounds : undefined; },
        get title() { return visible ? rich?.title ?? (typeof label === 'string' ? label : undefined) : undefined; },
        track,
        clear,
        paint,
    };
}
