import { mergeWindowImages, type VentanaWindowImages } from './WindowArtwork.js';

export type VentanaWindowAnimations = keyof typeof VENTANA_ANIMATIONS;
export type VentanaDragAnimation = keyof typeof VENTANA_DRAG_ANIMATIONS;
export type VentanaMaterialEffect = 'fire' | 'glow' | 'prism' | 'aurora' | 'storm' | 'blueprint' | 'papyrus' | 'deepsea'
    | 'arcane' | 'eclipse' | 'frost' | 'mercury';
export type VentanaStyleRole = 'chrome' | 'panel' | 'button' | 'primary' | 'input' | 'text' | 'menu' | 'tooltip' | 'toast' | 'taskbar';

export interface VentanaStyle {
    readonly background?: number;
    readonly border?: number;
    readonly color?: number;
    readonly hoverBackground?: number;
    readonly focusBorder?: number;
}

export type VentanaStyles = Readonly<Partial<Record<VentanaStyleRole, VentanaStyle>>>;

export interface VentanaTheme {
    readonly radius: number;
    readonly framelessRadius: number;
    readonly background: number;
    readonly header: number;
    readonly border: number;
    readonly focusedBorder: number;
    readonly shadow: number;
    readonly focusedShadow: number;
    readonly blur: number;
    readonly saturation: number;
    readonly styles?: VentanaStyles;
    readonly images?: VentanaWindowImages | null;
    readonly material?: {
        readonly grain: number;
        readonly rim: number;
        readonly tooltipBackground: number;
        readonly effect?: VentanaMaterialEffect;
    };
}

export const VENTANA_GLASS_THEME: VentanaTheme = Object.freeze({
    radius: 10,
    framelessRadius: 8,
    background: 0x0f0f14bf,
    header: 0x00000040,
    border: 0xffffff14,
    focusedBorder: 0xffffff26,
    shadow: 0x00000066,
    focusedShadow: 0x00000080,
    blur: 10,
    saturation: 1.4,
});

export const VENTANA_SMOKE_THEME: Readonly<Partial<VentanaTheme>> = Object.freeze(themed({
    background: 0x12222cb8,
    header: 0x172f3bbf,
    border: 0x8bbbc34b,
    focusedBorder: 0x91d4e4b8,
    shadow: 0x0108107a,
    focusedShadow: 0x01081098,
    saturation: 1.1,
    material: { grain: 0.14, rim: 0x90e9ffed, tooltipBackground: 0x11242ef5 },
}));

export const VENTANA_FIRE_THEME = themed({
    background: 0x1b1013b8,
    header: 0x2d1416ae,
    border: 0xff6a414a,
    focusedBorder: 0xffb46dcb,
    shadow: 0x20030086,
    focusedShadow: 0x2c04008f,
    material: { effect: 'fire', grain: 0.1, rim: 0xff743deb, tooltipBackground: 0x251214ea },
});

export const VENTANA_GLOW_THEME = themed({
    background: 0x0c1929ba,
    header: 0x102443b4,
    border: 0x70deff4e,
    focusedBorder: 0x9beaffce,
    material: { effect: 'glow', grain: 0.055, rim: 0x66dfffed, tooltipBackground: 0x0b1a2bee },
});

export const VENTANA_PRISM_THEME = themed({
    background: 0x10162793,
    header: 0x17203986,
    border: 0xb4c8ff5e,
    focusedBorder: 0xe1d8ffd2,
    blur: 13,
    saturation: 1.55,
    material: { effect: 'prism', grain: 0.075, rim: 0xd2e0ffed, tooltipBackground: 0x171d35ed },
});

export const VENTANA_AURORA_THEME = themed({
    background: 0x071b25b3,
    header: 0x0b2437ad,
    border: 0x6dfcce61,
    focusedBorder: 0x8affd7c6,
    blur: 14,
    material: { effect: 'aurora', grain: 0.055, rim: 0x75fbd9f0, tooltipBackground: 0x102636ed },
});

export const VENTANA_STORM_THEME = themed({
    background: 0x101426c9,
    header: 0x1e2240bd,
    border: 0x9faaff55,
    focusedBorder: 0xc9c9ffcf,
    saturation: 0.85,
    material: { effect: 'storm', grain: 0.14, rim: 0xb6a9ffee, tooltipBackground: 0x181c35ed },
});

export const VENTANA_BLUEPRINT_THEME = themed({
    radius: 5,
    framelessRadius: 5,
    background: 0x061b35c6,
    header: 0x082747b9,
    border: 0x55c9f66e,
    focusedBorder: 0x92ddffda,
    material: { effect: 'blueprint', grain: 0.035, rim: 0x69dafff0, tooltipBackground: 0x092742ee },
});

const papyrus = { url: new URL('./papyrus.webp', import.meta.url).href };
const papyrusEdge = (x: number, y: number, width: number, height: number) =>
    ({ ...papyrus, opacity: 0.62, source: { x, y, width, height } });

export const VENTANA_PAPYRUS_THEME = themed({
    radius: 5,
    framelessRadius: 5,
    background: 0x372216ff,
    header: 0x5c341cf5,
    border: 0x9d682ad9,
    focusedBorder: 0xe9b86adf,
    shadow: 0x211208a8,
    focusedShadow: 0x211208cd,
    blur: 0,
    material: { effect: 'papyrus', grain: 0.08, rim: 0xfbc77ff0, tooltipBackground: 0x372314f7 },
    images: {
        header: { ...papyrus, opacity: 0.29, fit: 'cover' },
        body: { ...papyrus, opacity: 0.45, fit: 'cover' },
        frame: {
            size: 5,
            top: papyrusEdge(20, 0, 728, 20), right: papyrusEdge(748, 20, 20, 728),
            bottom: papyrusEdge(20, 748, 728, 20), left: papyrusEdge(0, 20, 20, 728),
            topLeft: papyrusEdge(0, 0, 20, 20), topRight: papyrusEdge(748, 0, 20, 20),
            bottomLeft: papyrusEdge(0, 748, 20, 20), bottomRight: papyrusEdge(748, 748, 20, 20),
        },
    },
});

export const VENTANA_DEEPSEA_THEME = themed({
    background: 0x031c28c6,
    header: 0x043448c9,
    border: 0x3acccb77,
    focusedBorder: 0x90ffe7db,
    shadow: 0x001019a6,
    focusedShadow: 0x001019c1,
    blur: 12,
    saturation: 1.12,
    material: { effect: 'deepsea', grain: 0.025, rim: 0x63fff1e8, tooltipBackground: 0x052431f6 },
});

export const VENTANA_ARCANE_THEME = themed({
    radius: 7,
    framelessRadius: 6,
    background: 0x190d29d0,
    header: 0x30154cbf,
    border: 0x9759e981,
    focusedBorder: 0xd1a0f8e3,
    shadow: 0x10041e99,
    focusedShadow: 0x10041eb7,
    blur: 11,
    material: { effect: 'arcane', grain: 0.04, rim: 0xd398fff3, tooltipBackground: 0x201134f6 },
});

export const VENTANA_ECLIPSE_THEME = themed({
    radius: 12,
    background: 0x110a15de,
    header: 0x25101bcc,
    border: 0xd7654c72,
    focusedBorder: 0xff946ae5,
    shadow: 0x140409a8,
    focusedShadow: 0x1c040bc8,
    saturation: 0.72,
    material: { effect: 'eclipse', grain: 0.045, rim: 0xffa77af6, tooltipBackground: 0x211019f5 },
});

export const VENTANA_FROST_THEME = themed({
    radius: 7,
    background: 0x0e2335b3,
    header: 0x1a3b52bd,
    border: 0x8cd2ff8b,
    focusedBorder: 0xc1ecffe5,
    blur: 16,
    saturation: 0.76,
    material: { effect: 'frost', grain: 0.075, rim: 0xc4eefff5, tooltipBackground: 0x143045f2 },
});

export const VENTANA_MERCURY_THEME = themed({
    radius: 12,
    background: 0x161b25d4,
    header: 0x272e3de3,
    border: 0x8f9fb795,
    focusedBorder: 0xe1ecffe8,
    blur: 5,
    saturation: 0.35,
    material: { effect: 'mercury', grain: 0.055, rim: 0xd5e9fff5, tooltipBackground: 0x1c2636f5 },
});

function themed<T extends Partial<VentanaTheme>>(preset: T): T & { styles: VentanaStyles } {
    const background = preset.background ?? VENTANA_GLASS_THEME.background;
    const header = preset.header ?? VENTANA_GLASS_THEME.header;
    const border = preset.border ?? VENTANA_GLASS_THEME.border;
    const accent = (preset.focusedBorder ?? VENTANA_GLASS_THEME.focusedBorder) & 0xffffff00;
    const focusBorder = accent | 0xc0;
    return {
        ...preset,
        styles: {
            chrome: { background: header, border },
            panel: { background, border },
            button: { background: header, border, hoverBackground: accent | 0x56 },
            primary: { background: accent | 0x50, border: focusBorder, hoverBackground: accent | 0x79 },
            input: { background, border, hoverBackground: background, focusBorder },
            menu: { border, hoverBackground: accent | 0x3b },
            tooltip: { border },
            toast: { border },
            taskbar: { border },
        },
    };
}

export const VENTANA_THEMES = {
    glass: { label: 'Glass', theme: VENTANA_GLASS_THEME },
    smoke: { label: 'Smoke', theme: VENTANA_SMOKE_THEME },
    fire: { label: 'Fire', theme: VENTANA_FIRE_THEME },
    glow: { label: 'Glow', theme: VENTANA_GLOW_THEME },
    prism: { label: 'Prism', theme: VENTANA_PRISM_THEME },
    aurora: { label: 'Aurora', theme: VENTANA_AURORA_THEME },
    storm: { label: 'Storm', theme: VENTANA_STORM_THEME },
    blueprint: { label: 'Blueprint', theme: VENTANA_BLUEPRINT_THEME },
    papyrus: { label: 'Papyrus', theme: VENTANA_PAPYRUS_THEME },
    deepsea: { label: 'Deep Sea', theme: VENTANA_DEEPSEA_THEME },
    arcane: { label: 'Arcane', theme: VENTANA_ARCANE_THEME },
    eclipse: { label: 'Eclipse', theme: VENTANA_ECLIPSE_THEME },
    frost: { label: 'Frost', theme: VENTANA_FROST_THEME },
    mercury: { label: 'Mercury', theme: VENTANA_MERCURY_THEME },
};

export type VentanaThemeName = keyof typeof VENTANA_THEMES;
export type VentanaThemePreset = VentanaThemeName | Partial<VentanaTheme>;

export function resolveVentanaTheme(base: VentanaTheme, preset?: VentanaThemePreset): VentanaTheme {
    if (preset === undefined) return base;
    if (typeof preset === 'string') base = VENTANA_GLASS_THEME;
    const patch: Partial<VentanaTheme> = typeof preset === 'string' ? VENTANA_THEMES[preset].theme : preset;
    let styles = base.styles;
    if (patch.styles) {
        const merged = { ...styles };
        for (const role of Object.keys(patch.styles) as VentanaStyleRole[]) {
            merged[role] = { ...styles?.[role], ...patch.styles[role] };
        }
        styles = merged;
    }
    return { ...base, ...patch, styles, images: mergeWindowImages(base.images, patch.images) };
}

export const VENTANA_ANIMATIONS = {
    classic: 'Classic', spring: 'Spring', warp: 'Warp', float: 'Float', burn: 'Burn',
    iris: 'Iris', dissolve: 'Dissolve', off: 'Off',
} as const;

export const VENTANA_DRAG_ANIMATIONS = {
    wobble: 'Wobble', trail: 'Trail', sparks: 'Sparks', off: 'Off',
} as const;
