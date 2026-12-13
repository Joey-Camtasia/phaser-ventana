import type { Bounds } from './Batch.js';
import { GLYPH_HEIGHT, GLYPH_WIDTH } from './clayLayout.js';
import { createContextMenuMedia, MENU_ICON_SIZE, type VentanaMenuImage, type VentanaMenuLabelSpan } from './ContextMenuMedia.js';
import type { VentanaControl, VentanaPointer, VentanaWindowOptions } from './Window.js';

interface MenuEntry {
    readonly label: string | readonly VentanaMenuLabelSpan[];
    readonly color?: number;
    readonly icon?: string | VentanaMenuImage;
    readonly shortcut?: string;
    readonly disabled?: boolean;
}

export type VentanaMenuItem =
    | (MenuEntry & { readonly type?: 'item'; readonly onSelect: () => void; readonly items?: never })
    | (MenuEntry & { readonly type?: 'item'; readonly disabled: true; readonly onSelect?: never; readonly items?: never })
    | (MenuEntry & { readonly type?: 'submenu'; readonly items: readonly VentanaMenuItem[]; readonly onSelect?: () => void })
    | (MenuEntry & { readonly type: 'label'; readonly items?: never; readonly onSelect?: never })
    | { readonly type: 'separator' };

export type VentanaMenuSource = readonly VentanaMenuItem[] | ((pointer: VentanaPointer) => readonly VentanaMenuItem[] | null);

interface MenuPanelHandle {
    readonly isOpen: boolean;
    close(): void;
    invalidate(): void;
    scrollTo(scroll: number): void;
    diagnostics(): Bounds & { scroll: number };
}

interface MenuRow {
    item: VentanaMenuItem;
    icon?: string;
    picture?: ReturnType<MenuMedia['icon']>;
    text?: ReturnType<MenuMedia['text']>;
    themedText?: { color: number; picture: ReturnType<MenuMedia['text']> };
    y: number;
    height: number;
}

interface MenuPanel<Handle> {
    rows: MenuRow[];
    iconCenter: number;
    labelInset: number;
    width: number;
    height: number;
    contentHeight: number;
    level: number;
    parentRow: number;
    selected: number;
    aimFrom?: { x: number; y: number };
    handle?: Handle;
}

const PADDING = 4;
const ROW_HEIGHT = 24;
const SEPARATOR_HEIGHT = 9;
const SUBMENU_DELAY = 150;
const SUBMENU_AIM_DELAY = 280;
const ICON_INSET = 5;
const ICON_GAP = 3;
const TEXT_INSET = 7;
const TEXT_SCALE = 0.84;
const CHAR_WIDTH = GLYPH_WIDTH * TEXT_SCALE;
const TEXT_HEIGHT = GLYPH_HEIGHT * TEXT_SCALE;
type MenuMedia = ReturnType<typeof createContextMenuMedia>;

function enabled(item: VentanaMenuItem | undefined): item is Exclude<VentanaMenuItem, { type: 'label' | 'separator' }> {
    return !!item && item.type !== 'separator' && item.type !== 'label' && !item.disabled
        && (!!item.onSelect || !!item.items?.length);
}

function rowColor(item: Exclude<VentanaMenuItem, { type: 'separator' }>, fallback = 0xeaf1fcff): number {
    const color = item.color ?? fallback;
    return item.disabled ? (color & 0xffffff00) | 0x65 : color;
}

function adjacentRow(rows: readonly MenuRow[], selected: number, direction: 1 | -1): number {
    let index = selected >= 0 ? selected : direction > 0 ? -1 : 0;
    for (let i = 0; i < rows.length; i++) {
        index = (index + direction + rows.length) % rows.length;
        if (enabled(rows[index]?.item)) return index;
    }
    return -1;
}

export function createContextMenus<Handle extends MenuPanelHandle>(
    openPanel: (options: VentanaWindowOptions) => Promise<Handle | null>,
    viewport: () => { width: number; height: number },
) {
    type Panel = MenuPanel<Handle>;
    type RowMedia = Pick<MenuRow, 'picture' | 'text'>;
    type Session = {
        owner?: object; width: number; height: number; panels: Panel[];
        originX: number; originY: number;
        media?: MenuMedia; rowMedia: WeakMap<VentanaMenuItem, RowMedia>;
    };
    let session: Session | undefined;
    let pendingHover: { panel: Panel; index: number; timer: number } | undefined;
    let mouse: { x: number; y: number } | undefined;
    let previousMouse: typeof mouse;

    function clearHover(): void {
        if (pendingHover) window.clearTimeout(pendingHover.timer);
        pendingHover = undefined;
    }

    function closeFrom(level: number): void {
        if (!session) return;
        clearHover();
        const panels = session.panels.splice(level);
        if (level === 0) {
            session.media?.destroy();
            session = undefined;
        }
        for (const panel of panels.reverse()) panel.handle?.close();
    }

    function makePanel(items: readonly VentanaMenuItem[], view: Session, level: number, parentRow: number): Panel {
        let contentWidth = 0;
        let iconColumnWidth = 0;
        let y = PADDING;
        const media = () => view.media ??= createContextMenuMedia(() => {
            if (session !== view) return;
            for (const panel of view.panels) panel.handle?.invalidate();
        });
        const rows = items.map((item): MenuRow => {
            const row: MenuRow = { item, y, height: item.type === 'separator' ? SEPARATOR_HEIGHT : ROW_HEIGHT };
            if (item.type !== 'separator') {
                if (typeof item.icon === 'string') {
                    const code = item.icon.codePointAt(0);
                    if (code !== undefined) row.icon = String.fromCodePoint(code);
                }
                if (typeof item.icon === 'object' || typeof item.label !== 'string') {
                    let pictures = view.rowMedia.get(item);
                    if (!pictures) {
                        pictures = {
                            picture: typeof item.icon === 'object' ? media().icon(item.icon) : undefined,
                            text: typeof item.label !== 'string' ? media().text(item.label, rowColor(item)) : undefined,
                        };
                        view.rowMedia.set(item, pictures);
                    }
                    Object.assign(row, pictures);
                }
                const iconSize = row.picture?.width ?? (row.icon ? MENU_ICON_SIZE : 0);
                row.height = Math.max(ROW_HEIGHT, iconSize + PADDING * 2);
                iconColumnWidth = Math.max(iconColumnWidth, iconSize);
                const trailing = item.items?.length ? 15 : TEXT_INSET;
                const shortcut = item.shortcut ? 12 + item.shortcut.length * CHAR_WIDTH : 0;
                const labelWidth = row.text?.width ?? item.label.length * CHAR_WIDTH;
                contentWidth = Math.max(contentWidth, labelWidth + shortcut + trailing);
            }
            y += row.height;
            return row;
        });
        const iconCenter = ICON_INSET + iconColumnWidth / 2;
        const labelInset = iconColumnWidth ? ICON_INSET + iconColumnWidth + ICON_GAP : TEXT_INSET;
        const width = Math.max(110, Math.ceil(PADDING * 2 + labelInset + contentWidth));
        const contentHeight = y + PADDING;
        return { rows, level, parentRow, iconCenter, labelInset, width: Math.min(view.width, width),
            height: Math.min(view.height, contentHeight), contentHeight, selected: -1 };
    }

    function select(panel: Panel, index: number): void {
        if (panel.selected === index) return;
        panel.selected = index;
        closeFrom(panel.level + 1);
        panel.handle?.invalidate();
    }

    function aimingAtSubmenu(panel: Panel, child: Panel): boolean {
        const origin = panel.aimFrom;
        const parent = panel.handle?.diagnostics();
        const bounds = child.handle?.diagnostics();
        if (!origin || !mouse || !previousMouse || !parent || !bounds) return false;
        const opensRight = bounds.x >= parent.x + parent.width;
        const edge = opensRight ? bounds.x : bounds.x + bounds.width;
        if ((opensRight ? mouse.x - previousMouse.x : previousMouse.x - mouse.x) <= 0 || edge === origin.x) return false;
        const progress = (mouse.x - origin.x) / (edge - origin.x);
        if (progress <= 0 || progress > 1) return false;
        const top = origin.y + (bounds.y - 8 - origin.y) * progress;
        const bottom = origin.y + (bounds.y + bounds.height + 8 - origin.y) * progress;
        return mouse.y >= top && mouse.y <= bottom;
    }

    function scrollToSelected(panel: Panel): void {
        const row = panel.rows[panel.selected];
        const handle = panel.handle;
        if (!row || !handle || panel.height >= panel.contentHeight) return;
        const { scroll, height } = handle.diagnostics();
        if (row.y < scroll + PADDING) handle.scrollTo(row.y - PADDING);
        else if (row.y + row.height > scroll + height - PADDING) handle.scrollTo(row.y + row.height + PADDING - height);
    }

    async function openSubmenu(panel: Panel, index: number): Promise<void> {
        const menu = session;
        const item = panel.rows[index]?.item;
        if (!menu || menu.panels[panel.level] !== panel || !panel.handle || !enabled(item) || !item.items?.length) return;
        const level = panel.level + 1;
        if (menu.panels[level]?.parentRow === index) return;
        closeFrom(level);
        const child = makePanel(item.items, menu, level, index);
        const origin = panel.handle.diagnostics();
        const right = origin.x + origin.width;
        const x = right + child.width <= menu.width || menu.width - right >= origin.x ? right : origin.x - child.width;
        const y = origin.y + panel.rows[index]!.y - origin.scroll - PADDING;
        await mount(menu, child, x, y);
    }

    function requestSubmenu(panel: Panel, index: number): void {
        void openSubmenu(panel, index).catch(error => console.error('Could not open the Ventana submenu', error));
    }

    function activate(panel: Panel, index: number): void {
        if (session?.panels[panel.level] !== panel) return;
        const item = panel.rows[index]?.item;
        if (!enabled(item)) return;
        clearHover();
        select(panel, index);
        if (item.onSelect) {
            closeFrom(0);
            item.onSelect();
        } else requestSubmenu(panel, index);
    }

    function hoverRow(panel: Panel, index: number): void {
        if (session?.panels[panel.level] !== panel) return;
        const item = panel.rows[index]!.item;
        if (!enabled(item)) {
            select(panel, -1);
            return;
        }
        select(panel, index);
        if (!item.items?.length || session.panels[panel.level + 1]?.parentRow === index
            || pendingHover?.panel === panel && pendingHover.index === index) return;
        const timer = window.setTimeout(() => {
            pendingHover = undefined;
            requestSubmenu(panel, index);
        }, SUBMENU_DELAY);
        pendingHover = { panel, index, timer };
    }

    function hover(panel: Panel, index: number, pointer: VentanaPointer | null): void {
        if (!pointer) {
            if (pendingHover?.panel === panel && pendingHover.index === index) clearHover();
            return;
        }
        if (session?.panels[panel.level] !== panel) return;
        const child = session.panels[panel.level + 1];
        if (child?.parentRow === index) {
            panel.aimFrom = mouse;
        } else if (child && aimingAtSubmenu(panel, child)) {
            if (pendingHover?.panel === panel && pendingHover.index === index) return;
            clearHover();
            const timer = window.setTimeout(() => {
                pendingHover = undefined;
                hoverRow(panel, index);
            }, SUBMENU_AIM_DELAY);
            pendingHover = { panel, index, timer };
            return;
        }
        if (child && pendingHover?.panel === panel) clearHover();
        if (!child) panel.aimFrom = mouse;
        hoverRow(panel, index);
    }

    async function mount(menu: Session, panel: Panel, x: number, y: number): Promise<Handle | null> {
        menu.panels.push(panel);
        const controls = panel.rows.map(({ item }, index): VentanaControl => ({
            onActivate: enabled(item) ? () => activate(panel, index) : undefined,
            onHover: pointer => hover(panel, index, pointer),
        }));
        try {
            const handle = await openPanel({
                title: '', x, y, width: panel.width, height: panel.height,
                minWidth: panel.width, minHeight: panel.height, maxWidth: panel.width, maxHeight: panel.height,
                frameless: true, styleRole: 'menu', draggable: false, resizable: false, dismissOnOutside: true, backdrop: 'popup', transition: 'none',
                content: [{
                    width: 'grow', height: 'grow', padding: PADDING, scroll: true,
                    children: panel.rows.map(({ height }, index) => ({ id: String(index), width: 'grow', height, background: 0x00000001 })),
                }],
                paintElement(id, batch, bounds, clip, context) {
                    const index = Number(id);
                    const row = panel.rows[index]!;
                    const { item, icon, picture, text } = row;
                    const style = context.theme.styles?.menu;
                    context.control(bounds, controls[index]!, clip);
                    const { x, y, width, height } = bounds;
                    if (item.type === 'separator') {
                        batch.quad(x + 5, y + 4, width - 10, 1, batch.white, 0xffffff24, clip);
                        return;
                    }
                    if (panel.selected === index) batch.rounded(x, y, width, height, 4, style?.hoverBackground ?? 0x83acdb30, clip);
                    const selectable = enabled(item);
                    const color = rowColor(item, style?.color);
                    const centerY = y + height / 2;
                    const iconCenterX = x + panel.iconCenter;
                    const textY = centerY - TEXT_HEIGHT / 2;
                    const start = x + panel.labelInset;
                    const right = x + width - (item.items?.length ? 15 : TEXT_INSET);
                    const shortcutX = right - (item.shortcut?.length ?? 0) * CHAR_WIDTH;
                    const labelRight = item.shortcut ? shortcutX - 12 : right;
                    if (icon) batch.text(icon, iconCenterX - CHAR_WIDTH / 2, textY, color, clip, TEXT_SCALE);
                    if (picture) menu.media?.paint(batch, picture, iconCenterX - picture.width / 2, centerY - picture.height / 2, clip,
                        typeof item.icon === 'object' && item.icon.rounded);
                    const labelLeft = Math.max(start, clip.x);
                    const labelWidth = Math.min(labelRight, clip.x + clip.width) - labelLeft;
                    if (labelWidth > 0) {
                        const labelClip = { ...clip, x: labelLeft, width: labelWidth };
                        if (text && menu.media && typeof item.label !== 'string') {
                            if (color !== rowColor(item) && row.themedText?.color !== color) {
                                row.themedText = { color, picture: menu.media.text(item.label, color) };
                            }
                            const label = row.themedText?.color === color ? row.themedText.picture : text;
                            menu.media.paint(batch, label, start, centerY - label.height / 2, labelClip);
                        }
                        else if (typeof item.label === 'string') batch.text(item.label, start, textY, color, labelClip, TEXT_SCALE);
                    }
                    if (item.shortcut) batch.text(item.shortcut, shortcutX, textY, selectable ? 0xeaf1fca0 : color, clip, TEXT_SCALE);
                    if (item.items?.length) {
                        batch.line(right + 4, centerY - 3, right + 7, centerY, 1, color, clip);
                        batch.line(right + 7, centerY, right + 4, centerY + 3, 1, color, clip);
                    }
                },
                onClose() {
                    if (session === menu && menu.panels[panel.level] === panel) closeFrom(panel.level);
                },
            });
            if (handle && session === menu && menu.panels[panel.level] === panel) {
                panel.handle = handle;
                scrollToSelected(panel);
                return handle;
            }
            handle?.close();
        } catch (error) {
            if (session === menu && menu.panels[panel.level] === panel) closeFrom(panel.level);
            throw error;
        }
        if (session === menu && menu.panels[panel.level] === panel) closeFrom(panel.level);
        return null;
    }

    return {
        get isOpen() { return session !== undefined; },
        openedAt(x: number, y: number): boolean { return session?.originX === x && session.originY === y; },
        move(x: number, y: number) {
            if (!session) return;
            previousMouse = mouse;
            mouse = { x, y };
        },
        open(x: number, y: number, items: readonly VentanaMenuItem[], owner?: object): Promise<Handle | null> {
            if (!items.length) return Promise.resolve(null);
            closeFrom(0);
            mouse = { x, y };
            previousMouse = undefined;
            const menu: Session = { owner, originX: x, originY: y, ...viewport(), panels: [], rowMedia: new WeakMap() };
            session = menu;
            return mount(menu, makePanel(items, menu, 0, -1), x, y);
        },
        close() { closeFrom(0); },
        closeFor(owner: object) { if (session?.owner === owner) closeFrom(0); },
        resize(width: number, height: number) {
            if (session && (session.width !== width || session.height !== height)) closeFrom(0);
        },
        scrolled(x: number, y: number) {
            const panel = session?.panels.findLast(({ handle }) => {
                const bounds = handle?.diagnostics();
                return bounds && x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height;
            });
            if (panel) closeFrom(panel.level + 1);
        },
        key(event: KeyboardEvent): boolean {
            const panel = session?.panels.at(-1);
            if (!panel) return false;
            switch (event.key) {
                case 'Escape':
                    closeFrom(0);
                    return true;
                case 'ArrowLeft':
                    if (panel.level) closeFrom(panel.level);
                    return true;
                case 'ArrowRight':
                    clearHover();
                    requestSubmenu(panel, panel.selected);
                    return true;
                case 'Enter':
                case ' ':
                    if (!event.repeat) activate(panel, panel.selected >= 0 ? panel.selected : adjacentRow(panel.rows, -1, 1));
                    return true;
                case 'Home':
                case 'End':
                case 'Tab':
                case 'ArrowUp':
                case 'ArrowDown': {
                    clearHover();
                    const direction = event.key === 'ArrowUp' || event.key === 'End' || event.key === 'Tab' && event.shiftKey ? -1 : 1;
                    const selected = event.key === 'Home' || event.key === 'End' ? -1 : panel.selected;
                    select(panel, adjacentRow(panel.rows, selected, direction));
                    scrollToSelected(panel);
                    return true;
                }
                default: return false;
            }
        },
    };
}
