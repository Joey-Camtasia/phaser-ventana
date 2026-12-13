import type { VentanaTextFormatter } from './TextFormatter.js';
import { UI_TEXT } from './PaintPrimitives.js';

export function wrapVentanaText(segments: ReturnType<VentanaTextFormatter['segments']>, width: number, fallback = UI_TEXT) {
    const lines: { text: string; color: number }[][] = [[]];
    let length = 0;
    for (const segment of segments) {
        const color = segment.color && /^#[\da-f]{6}$/i.test(segment.color) ? parseInt(segment.color.slice(1), 16) * 256 + 255 : fallback;
        for (const word of segment.text.split(/(\n|[^\S\n]+)/)) {
            if (word === '\n' || (length && length + Array.from(word).length > width)) {
                lines.push([]);
                length = 0;
            }
            if (word === '\n' || !length && !word.trim()) continue;
            for (const char of word) {
                if (length === width) {
                    lines.push([]);
                    length = 0;
                }
                const line = lines[lines.length - 1]!;
                const previous = line.at(-1);
                if (previous?.color === color) previous.text += char;
                else line.push({ text: char, color });
                length++;
            }
        }
    }
    return lines;
}
