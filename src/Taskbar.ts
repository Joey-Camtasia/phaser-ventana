import type { VentanaTextFormatter } from './TextFormatter.js';
import type { LayoutBox } from './clayLayout.js';
import type { VentanaControl, VentanaWindowOptions } from './Window.js';
import type { VentanaViewportAnchor } from './WindowAnchors.js';
import type { VentanaIcon, VentanaIcons } from './WindowIcons.js';
import type { VentanaWindowHandle } from './phaser.ventana.js';

export interface VentanaTaskbarOptions {
    readonly anchor?: VentanaViewportAnchor;
    readonly offset?: number | (() => number);
}

export interface VentanaTaskbarAction {
    readonly id: string;
    readonly title: string;
    readonly icon?: VentanaIcon;
    readonly action: () => void;
    readonly disabled?: () => boolean;
}

export interface VentanaTaskbarWindow extends Omit<VentanaTaskbarAction, 'id'> {
    readonly attention: boolean;
}

const GAP = 4;
const PADDING = 4;
const HEIGHT = 26;

export function createVentanaTaskbar(options: VentanaTaskbarOptions, icons: VentanaIcons,
    open: (options: VentanaWindowOptions) => Promise<VentanaWindowHandle | null>, viewportWidth: () => number,
    { plain }: VentanaTextFormatter) {
    const actions = new Map<string, VentanaTaskbarAction>();
    let windows: readonly VentanaTaskbarWindow[] = [];
    let handle: VentanaWindowHandle | null = null;
    let pending = false;
    let version = 0;
    let stopped = false;
    let appliedOffset = 12;
    let hovered: VentanaControl | undefined;
    let entries: { action: VentanaTaskbarAction | VentanaTaskbarWindow; control: VentanaControl; disabled: boolean }[] = [];

    function readOffset(): number {
        const offset = typeof options.offset === 'function' ? options.offset() : options.offset;
        return typeof offset === 'number' && Number.isFinite(offset) ? Math.max(0, offset) : 12;
    }

    function sync(): void {
        if (stopped) return;
        version++;
        entries = [...actions.values(), ...windows].map(action => {
            icons.prepare(action.icon);
            const control: VentanaControl = {
                tooltip: plain(action.title), onActivate() { if (!action.disabled?.()) action.action(); },
                onHover(pointer) {
                    const next = pointer ? control : undefined;
                    if (hovered === next) return;
                    hovered = next;
                    handle?.invalidate();
                },
            };
            return { action, control, disabled: action.disabled?.() ?? false };
        });
        if (!entries.length) {
            handle?.close();
            handle = null;
            return;
        }
        const anchor = options.anchor ?? 'bottom-center';
        appliedOffset = readOffset();
        const dynamicCenter = typeof options.offset === 'function' && anchor.endsWith('-center');
        const horizontalInset = dynamicCenter ? 12 : appliedOffset;
        const available = Math.max(1, viewportWidth() - 2 * (horizontalInset + PADDING));
        const rows: LayoutBox[] = [];
        let row: LayoutBox[] = [];
        let rowWidth = 0, widest = 0;
        for (const [index, { action }] of entries.entries()) {
            const width = Math.min(available, 16 + (action.icon ? 20 : 0) + Math.min(140, plain(action.title).length * 7));
            if (row.length && rowWidth + GAP + width > available) {
                rows.push({ direction: 'row', height: HEIGHT, gap: GAP, children: row });
                row = [];
                rowWidth = 0;
            }
            rowWidth += (row.length ? GAP : 0) + width;
            widest = Math.max(widest, rowWidth);
            row.push({ id: `chip-${index}`, width, height: HEIGHT, background: 0x00000001 });
        }
        rows.push({ direction: 'row', height: HEIGHT, gap: GAP, children: row });
        const width = widest + 2 * PADDING;
        const height = rows.length * (HEIGHT + GAP) - GAP + 2 * PADDING;
        const content: readonly LayoutBox[] = [{ width: 'grow', height: 'grow', padding: PADDING, gap: GAP, scroll: true, children: rows }];
        if (handle?.isOpen) {
            handle.update({ width, height, content, anchorMargin: appliedOffset });
            return;
        }
        if (pending) return;
        pending = true;
        const openedVersion = version;
        void open({
            title: 'Taskbar', width, height, minWidth: 1, minHeight: 1, content,
            smartAnchor: anchor, anchorMargin: appliedOffset,
            frameless: true, styleRole: 'taskbar', closable: false, draggable: false, resizable: false, transition: 'none',
            refresh() {
                let changed = false;
                const offset = readOffset();
                if (offset !== appliedOffset) {
                    if (!dynamicCenter) {
                        sync();
                        return true;
                    }
                    appliedOffset = offset;
                    handle?.update({ anchorMargin: offset });
                    changed = true;
                }
                for (const entry of entries) {
                    const disabled = entry.action.disabled?.() ?? false;
                    changed ||= entry.disabled !== disabled;
                    entry.disabled = disabled;
                }
                return changed;
            },
            paintElement(id, batch, bounds, clip, context) {
                const entry = entries[Number(id.slice(5))];
                if (!entry) return;
                const { action, control, disabled } = entry;
                const style = context.theme.styles?.taskbar;
                const button = context.theme.styles?.button;
                batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, button?.background ?? 0x263449ee, clip);
                if ('attention' in action && action.attention) {
                    batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, 0xb5762fbb, clip);
                } else if (hovered === control && !disabled) {
                    batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, style?.hoverBackground ?? button?.hoverBackground ?? 0x83acdb40, clip);
                }
                if (action.icon) icons.paint(batch, action.icon, bounds.x + 13, bounds.y + bounds.height / 2, disabled ? 0xeaf1fc65 : 0xeaf1fcff, clip);
                const inset = action.icon ? 25 : 7;
                if (disabled) batch.text(plain(action.title), bounds.x + inset, bounds.y + 6, 0xeaf1fc65, bounds, 0.8);
                else batch.title(action.title, bounds.x + inset, bounds.y + 1, bounds.width - inset - 6, style?.color);
                context.control(bounds, control, clip);
            },
        }).then(result => {
            pending = false;
            if (stopped || !entries.length) { result?.close(); return; }
            handle = result;
            if (result && version !== openedVersion) sync();
        }).catch(error => {
            pending = false;
            console.error('Could not open the Ventana taskbar', error);
        });
    }

    return {
        update(entries: readonly VentanaTaskbarWindow[]) { windows = entries; sync(); },
        register(action: VentanaTaskbarAction) {
            actions.set(action.id, action);
            sync();
            return () => {
                if (actions.get(action.id) !== action) return;
                actions.delete(action.id);
                sync();
            };
        },
        destroy() { stopped = true; actions.clear(); handle?.close(); },
    };
}
