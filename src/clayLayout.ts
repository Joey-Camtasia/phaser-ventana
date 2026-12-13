import type { VentanaCounters } from './Diagnostics.js';

export type LayoutSize = number | 'grow' | 'fit';

export interface LayoutBox {
    readonly id?: string;
    readonly width?: LayoutSize;
    readonly height?: LayoutSize;
    readonly direction?: 'row' | 'column';
    readonly padding?: number;
    readonly gap?: number;
    readonly background?: number;
    readonly radius?: number;
    readonly scroll?: boolean;
    readonly measureHeight?: (width: number) => number;
    readonly children?: readonly LayoutNode[];
}

export interface LayoutText {
    readonly text: string;
    readonly color?: number;
}

export type LayoutNode = LayoutBox | LayoutText;

export const GLYPH_WIDTH = 8;
export const GLYPH_HEIGHT = 16;
const NODE_STRIDE = 44;
const COMMAND_STRIDE = 44;
const MAX_NODES = 1024;
const MAX_TEXT_BYTES = 32768;
const ELEMENT_ID_STRIDE = MAX_NODES;
const encoder = new TextEncoder();

interface LayoutExports {
    memory: WebAssembly.Memory;
    layout_abi(): number;
    layout_nodes(): number;
    layout_text(): number;
    layout_debug_text(): number;
    layout_debug_enabled(): number;
    layout_commands(): number;
    layout_run(count: number, width: number, height: number, scroll: number, inspectorWidth: number, x: number, y: number, pressed: number, wheel: number): number;
    layout_scroll_range(id: number): number;
}

function size(value: LayoutSize = 'fit'): number {
    return typeof value === 'number' ? Math.max(0, value) : value === 'grow' ? -1 : -2;
}

function mixHash(value: number): number {
    const mixed = (value + (value << 10)) >>> 0;
    return (mixed ^ (mixed >>> 6)) >>> 0;
}

function finishHash(value: number): number {
    const mixed = (value + (value << 3)) >>> 0;
    const shifted = mixed ^ (mixed >>> 11);
    return (shifted + (shifted << 15) + 1) >>> 0;
}

const CLAY_ROOT_ID = finishHash(mixHash([...'Clay__RootContainer'].reduce((hash, c) => mixHash(hash + c.charCodeAt(0)), 0)));

function elementBase(count: number, textParents: readonly { parent: number; offset: number }[]): number {
    for (let base = 0x10000; base < 0x20000; base++) {
        const reserved = (id: number) => id >= base && id < base + count * ELEMENT_ID_STRIDE && (id - base) % ELEMENT_ID_STRIDE === 0;
        if (!reserved(CLAY_ROOT_ID) && textParents.every(({ parent, offset }) => {
            const id = finishHash(mixHash(base + parent * ELEMENT_ID_STRIDE + offset + 48));
            return !!id && id !== CLAY_ROOT_ID && !reserved(id);
        })) return base;
    }
    throw new Error('Could not assign unique Clay layout IDs');
}

export function packLayout(root: LayoutBox) {
    const nodes = new DataView(new ArrayBuffer(MAX_NODES * NODE_STRIDE));
    const text = new Uint8Array(MAX_TEXT_BYTES);
    const ids = new Map<string, number>();
    const intrinsicHeights = new Map<number, (width: number) => number>();
    const textParents: { parent: number; offset: number }[] = [];
    let scrollIndex = -1;
    let count = 0;
    let textLength = 0;

    function visit(node: LayoutNode, depth: number, parent = 0, childOffset = 0): void {
        if (count >= MAX_NODES || depth > 64) throw new RangeError('Phaser Ventana layout exceeds its node or nesting limit');
        const index = count++;
        const offset = index * NODE_STRIDE;
        if ('text' in node) {
            textParents.push({ parent, offset: childOffset });
            const bytes = encoder.encode(node.text);
            if (textLength + bytes.length > MAX_TEXT_BYTES) throw new RangeError('Phaser Ventana layout exceeds its text limit');
            nodes.setUint32(offset + 8, 1, true);
            nodes.setUint32(offset + 28, node.color ?? 0xeaf1fcff, true);
            nodes.setUint32(offset + 32, textLength, true);
            nodes.setUint32(offset + 36, bytes.length, true);
            text.set(bytes, textLength);
            textLength += bytes.length;
            return;
        }
        if (node.id) {
            if (ids.has(node.id)) throw new Error('Duplicate Phaser Ventana layout ID ' + node.id);
            ids.set(node.id, index);
            const bytes = encoder.encode(node.id);
            if (textLength + bytes.length > MAX_TEXT_BYTES) throw new RangeError('Phaser Ventana layout exceeds its text limit');
            nodes.setUint32(offset + 32, textLength, true);
            nodes.setUint32(offset + 36, bytes.length, true);
            text.set(bytes, textLength);
            textLength += bytes.length;
        }
        if (node.scroll) {
            if (scrollIndex >= 0) throw new Error('A Phaser Ventana window supports one scroll panel');
            scrollIndex = index;
        }
        nodes.setUint32(offset + 4, node.children?.length ?? 0, true);
        if (node.measureHeight) intrinsicHeights.set(index, node.measureHeight);
        nodes.setUint32(offset + 8, (node.direction === 'row' ? 2 : 0) | (node.scroll ? 4 : 0) | (node.measureHeight ? 8 : 0), true);
        nodes.setFloat32(offset + 12, size(node.width), true);
        nodes.setFloat32(offset + 16, size(node.height), true);
        nodes.setUint32(offset + 20, node.padding ?? 0, true);
        nodes.setUint32(offset + 24, node.gap ?? 0, true);
        nodes.setUint32(offset + 28, node.background ?? 0, true);
        nodes.setFloat32(offset + 40, node.radius ?? 0, true);
        node.children?.forEach((child, indexWithinParent) => visit(child, depth + 1, index, indexWithinParent));
    }

    visit(root, 0);
    const base = elementBase(count, textParents);
    const idOf = (index: number) => base + index * ELEMENT_ID_STRIDE;
    for (let index = 0; index < count; index++) nodes.setUint32(index * NODE_STRIDE, idOf(index), true);
    for (const [name, index] of ids) ids.set(name, idOf(index));
    const scrollId = scrollIndex >= 0 ? idOf(scrollIndex) : 0;
    return { nodes: new Uint8Array(nodes.buffer.slice(0, count * NODE_STRIDE)), text: text.slice(0, textLength), ids, scrollId, count, intrinsicHeights };
}

export enum LayoutCommand {
    Rectangle = 1,
    Border = 2,
    Text = 3,
    ClipStart = 5,
    ClipEnd = 6,
}

let compiledWasm: Promise<WebAssembly.Module> | undefined;

async function loadModule(): Promise<WebAssembly.Module> {
    const response = await fetch(new URL('./clay/layout.wasm', import.meta.url));
    if (!response.ok) throw new Error('Could not load Phaser Ventana layout WASM');
    return WebAssembly.compile(await response.arrayBuffer());
}

export async function createClayLayout(module?: WebAssembly.Module, counters?: VentanaCounters) {
    const loaded = module ?? await (compiledWasm ??= loadModule().catch(error => {
        compiledWasm = undefined;
        throw error;
    }));
    let current: ReturnType<typeof packLayout> | null = null;
    const measured = new Map<number, { width: number; height: number }>();
    const instance = await WebAssembly.instantiate(loaded, { ventana: {
        measure_height(index: number, width: number) {
            const previous = measured.get(index);
            if (previous?.width === width) return previous.height;
            if (counters) counters.intrinsicMeasurements++;
            const result = current?.intrinsicHeights.get(index)?.(width) ?? 0;
            const height = Number.isFinite(result) ? Math.max(0, result) : 0;
            measured.set(index, { width, height });
            return height;
        },
    } });
    const wasm = instance.exports as unknown as LayoutExports;
    if (wasm.layout_abi() !== 3) throw new Error('Unsupported Phaser Ventana layout ABI');
    const memory = wasm.memory.buffer;
    const commandBytes = new Uint8Array(memory, wasm.layout_commands(), MAX_NODES * 4 * COMMAND_STRIDE);
    const nodes = new Uint8Array(memory, wasm.layout_nodes(), MAX_NODES * NODE_STRIDE);
    const text = new Uint8Array(memory, wasm.layout_text(), MAX_TEXT_BYTES);
    const debugText = new Uint8Array(memory, wasm.layout_debug_text(), MAX_TEXT_BYTES);
    return {
        commandBytes,
        debugText,
        inspectorOpen: () => wasm.layout_debug_enabled() !== 0,
        run(layout: ReturnType<typeof packLayout>, width: number, height: number, scroll: number, inspectorWidth = 0,
            x = -1, y = -1, pressed = false, wheel = 0) {
            const started = counters ? performance.now() : 0;
            if (layout !== current) {
                nodes.set(layout.nodes);
                text.set(layout.text);
                current = layout;
                measured.clear();
            }
            const count = wasm.layout_run(layout.count, width, height, scroll, inspectorWidth, x, y, Number(pressed), wheel);
            if (counters) {
                counters.layoutPasses++;
                counters.layoutMs += performance.now() - started;
            }
            if (count < 0) throw new Error('Clay layout failed with code ' + count);
            return count;
        },
        scrollRange: (id: number) => id ? wasm.layout_scroll_range(id) : 0,
    };
}

export type ClayLayout = Awaited<ReturnType<typeof createClayLayout>>;
export { COMMAND_STRIDE };
