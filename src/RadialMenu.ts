import type { VentanaBatch } from './Batch.js';

export const RADIAL_MENU_SIZE = 224;
const CENTER = RADIAL_MENU_SIZE / 2;
const ITEM_DISTANCE = 69;
const ITEM_WIDTH = 76;
const ITEM_HEIGHT = 56;
const MAX_CANCEL_DISTANCE_SQUARED = 16 ** 2;
const TEXTURE_SCALE = 2;
const ITEM_STRIDE = ITEM_WIDTH * TEXTURE_SCALE + 4;
const ITEM_ROW = RADIAL_MENU_SIZE * TEXTURE_SCALE + 4;
const ROW_STRIDE = ITEM_HEIGHT * TEXTURE_SCALE + 4;
const DIRECTION_X = [0, 1, 0, -1] as const;
const DIRECTION_Y = [-1, 0, 1, 0] as const;

export interface RadialMenuItem {
    readonly label: string;
    readonly color: string;
    readonly glyph: string;
}

export type RadialMenuItems = readonly [RadialMenuItem, RadialMenuItem, RadialMenuItem, RadialMenuItem];

export function radialMenuDirection(x: number, y: number): number {
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
}

export function radialMenuHit(x: number, y: number): number {
    x -= CENTER;
    y -= CENTER;
    if (x * x + y * y <= MAX_CANCEL_DISTANCE_SQUARED) return -2;
    const index = radialMenuDirection(x, y);
    return Math.abs(x - DIRECTION_X[index]! * ITEM_DISTANCE) <= ITEM_WIDTH / 2
        && Math.abs(y - DIRECTION_Y[index]! * ITEM_DISTANCE) <= ITEM_HEIGHT / 2 ? index : -1;
}

export function createRadialMenu(batch: VentanaBatch) {
    const { context, region } = batch;
    const panelRegion = region(0, 0, ITEM_ROW - 4, ITEM_ROW - 4);
    const cancelRegion = region(ITEM_ROW, 0, 64, 64);
    const frames = DIRECTION_X.map((_, index) => region(index * ITEM_STRIDE, ITEM_ROW, ITEM_WIDTH * TEXTURE_SCALE, ITEM_HEIGHT * TEXTURE_SCALE));
    const selectedFrames = DIRECTION_X.map((_, index) => region(index * ITEM_STRIDE, ITEM_ROW + ROW_STRIDE, ITEM_WIDTH * TEXTURE_SCALE, ITEM_HEIGHT * TEXTURE_SCALE));

    context.save();
    context.scale(TEXTURE_SCALE, TEXTURE_SCALE);
    const panel = context.createRadialGradient(CENTER, CENTER - 30, 12, CENTER, CENTER, 104);
    panel.addColorStop(0, 'rgba(36, 49, 68, .95)');
    panel.addColorStop(1, 'rgba(13, 19, 29, .86)');
    context.beginPath();
    context.arc(CENTER, CENTER, 102, 0, Math.PI * 2);
    context.fillStyle = panel;
    context.fill();
    context.strokeStyle = '#91a6ba60';
    context.stroke();

    context.beginPath();
    const cancelX = ITEM_ROW / TEXTURE_SCALE + 16;
    context.arc(cancelX, 16, 15, 0, Math.PI * 2);
    context.fillStyle = '#101826';
    context.fill();
    context.strokeStyle = '#8193aa90';
    context.stroke();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#eef4ff';
    context.font = '19px system-ui, sans-serif';
    context.fillText('×', cancelX, 15);

    context.restore();
    batch.invalidateAtlas();
    let currentItems: RadialMenuItems | null = null;

    function paintItem(item: RadialMenuItem, index: number, active: boolean): void {
        const x = index * ITEM_STRIDE / TEXTURE_SCALE;
        const y = (ITEM_ROW + (active ? ROW_STRIDE : 0)) / TEXTURE_SCALE;
        context.beginPath();
        context.roundRect(x + 1, y + 1, ITEM_WIDTH - 2, ITEM_HEIGHT - 2, 11);
        context.fillStyle = active ? '#26384c' : 'rgba(15, 23, 36, .94)';
        context.fill();
        context.strokeStyle = active ? item.color : '#8193aa68';
        context.stroke();
        context.fillStyle = item.color;
        context.font = '700 19px system-ui, sans-serif';
        context.fillText(item.glyph, x + ITEM_WIDTH / 2, y + 19);
        context.font = '600 10px system-ui, sans-serif';
        context.fillStyle = '#eef4ff';
        context.fillText(item.label, x + ITEM_WIDTH / 2, y + 38, ITEM_WIDTH - 8);
    }

    return {
        setItems(items: RadialMenuItems) {
            if (items === currentItems) return;
            currentItems = items;
            context.save();
            context.scale(TEXTURE_SCALE, TEXTURE_SCALE);
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.clearRect(0, ITEM_ROW / TEXTURE_SCALE, ITEM_STRIDE * 4 / TEXTURE_SCALE, ROW_STRIDE * 2 / TEXTURE_SCALE);
            for (let index = 0; index < items.length; index++) {
                paintItem(items[index]!, index, false);
                paintItem(items[index]!, index, true);
            }
            context.restore();
            batch.invalidateAtlas();
        },
        draw(x: number, y: number, scale: number, selected: number) {
            batch.quad(x, y, RADIAL_MENU_SIZE * scale, RADIAL_MENU_SIZE * scale, panelRegion);
            for (let index = 0; index < frames.length; index++) {
                batch.quad(x + (CENTER + DIRECTION_X[index]! * ITEM_DISTANCE - ITEM_WIDTH / 2) * scale,
                    y + (CENTER + DIRECTION_Y[index]! * ITEM_DISTANCE - ITEM_HEIGHT / 2) * scale,
                    ITEM_WIDTH * scale, ITEM_HEIGHT * scale, (index === selected ? selectedFrames[index] : frames[index])!);
            }
            batch.quad(x + (CENTER - 16) * scale, y + (CENTER - 16) * scale, 32 * scale, 32 * scale, cancelRegion);
        },
    };
}
