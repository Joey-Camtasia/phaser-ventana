import type { LayoutBox } from './clayLayout.js';

export function uiBox(id: string, width: LayoutBox['width'], height: LayoutBox['height'], background = 0x00000001): LayoutBox {
    return { id, width, height, background };
}
