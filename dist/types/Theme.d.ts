import { type VentanaWindowImages } from './WindowArtwork.js';
export type VentanaWindowAnimations = keyof typeof VENTANA_ANIMATIONS;
export type VentanaDragAnimation = keyof typeof VENTANA_DRAG_ANIMATIONS;
export type VentanaMaterialEffect = 'fire' | 'glow' | 'prism' | 'aurora' | 'storm' | 'blueprint' | 'papyrus' | 'deepsea' | 'arcane' | 'eclipse' | 'frost' | 'mercury';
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
export declare const VENTANA_GLASS_THEME: VentanaTheme;
export declare const VENTANA_SMOKE_THEME: Readonly<Partial<VentanaTheme>>;
export declare const VENTANA_FIRE_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    shadow: number;
    focusedShadow: number;
    material: {
        effect: "fire";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_GLOW_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    material: {
        effect: "glow";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_PRISM_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    blur: number;
    saturation: number;
    material: {
        effect: "prism";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_AURORA_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    blur: number;
    material: {
        effect: "aurora";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_STORM_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    saturation: number;
    material: {
        effect: "storm";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_BLUEPRINT_THEME: {
    radius: number;
    framelessRadius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    material: {
        effect: "blueprint";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_PAPYRUS_THEME: {
    radius: number;
    framelessRadius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    shadow: number;
    focusedShadow: number;
    blur: number;
    material: {
        effect: "papyrus";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
    images: {
        header: {
            url: string;
            opacity: number;
            fit: "cover";
        };
        body: {
            url: string;
            opacity: number;
            fit: "cover";
        };
        frame: {
            size: number;
            top: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            right: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            bottom: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            left: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            topLeft: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            topRight: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            bottomLeft: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
            bottomRight: {
                url: string;
                opacity: number;
                source: {
                    x: number;
                    y: number;
                    width: number;
                    height: number;
                };
            };
        };
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_DEEPSEA_THEME: {
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    shadow: number;
    focusedShadow: number;
    blur: number;
    saturation: number;
    material: {
        effect: "deepsea";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_ARCANE_THEME: {
    radius: number;
    framelessRadius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    shadow: number;
    focusedShadow: number;
    blur: number;
    material: {
        effect: "arcane";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_ECLIPSE_THEME: {
    radius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    shadow: number;
    focusedShadow: number;
    saturation: number;
    material: {
        effect: "eclipse";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_FROST_THEME: {
    radius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    blur: number;
    saturation: number;
    material: {
        effect: "frost";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_MERCURY_THEME: {
    radius: number;
    background: number;
    header: number;
    border: number;
    focusedBorder: number;
    blur: number;
    saturation: number;
    material: {
        effect: "mercury";
        grain: number;
        rim: number;
        tooltipBackground: number;
    };
} & {
    styles: VentanaStyles;
};
export declare const VENTANA_THEMES: {
    glass: {
        label: string;
        theme: VentanaTheme;
    };
    smoke: {
        label: string;
        theme: Readonly<Partial<VentanaTheme>>;
    };
    fire: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            shadow: number;
            focusedShadow: number;
            material: {
                effect: "fire";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    glow: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            material: {
                effect: "glow";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    prism: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            blur: number;
            saturation: number;
            material: {
                effect: "prism";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    aurora: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            blur: number;
            material: {
                effect: "aurora";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    storm: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            saturation: number;
            material: {
                effect: "storm";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    blueprint: {
        label: string;
        theme: {
            radius: number;
            framelessRadius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            material: {
                effect: "blueprint";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    papyrus: {
        label: string;
        theme: {
            radius: number;
            framelessRadius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            shadow: number;
            focusedShadow: number;
            blur: number;
            material: {
                effect: "papyrus";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
            images: {
                header: {
                    url: string;
                    opacity: number;
                    fit: "cover";
                };
                body: {
                    url: string;
                    opacity: number;
                    fit: "cover";
                };
                frame: {
                    size: number;
                    top: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    right: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    bottom: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    left: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    topLeft: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    topRight: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    bottomLeft: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                    bottomRight: {
                        url: string;
                        opacity: number;
                        source: {
                            x: number;
                            y: number;
                            width: number;
                            height: number;
                        };
                    };
                };
            };
        } & {
            styles: VentanaStyles;
        };
    };
    deepsea: {
        label: string;
        theme: {
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            shadow: number;
            focusedShadow: number;
            blur: number;
            saturation: number;
            material: {
                effect: "deepsea";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    arcane: {
        label: string;
        theme: {
            radius: number;
            framelessRadius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            shadow: number;
            focusedShadow: number;
            blur: number;
            material: {
                effect: "arcane";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    eclipse: {
        label: string;
        theme: {
            radius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            shadow: number;
            focusedShadow: number;
            saturation: number;
            material: {
                effect: "eclipse";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    frost: {
        label: string;
        theme: {
            radius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            blur: number;
            saturation: number;
            material: {
                effect: "frost";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
    mercury: {
        label: string;
        theme: {
            radius: number;
            background: number;
            header: number;
            border: number;
            focusedBorder: number;
            blur: number;
            saturation: number;
            material: {
                effect: "mercury";
                grain: number;
                rim: number;
                tooltipBackground: number;
            };
        } & {
            styles: VentanaStyles;
        };
    };
};
export type VentanaThemeName = keyof typeof VENTANA_THEMES;
export type VentanaThemePreset = VentanaThemeName | Partial<VentanaTheme>;
export declare function resolveVentanaTheme(base: VentanaTheme, preset?: VentanaThemePreset): VentanaTheme;
export declare const VENTANA_ANIMATIONS: {
    readonly classic: 'Classic';
    readonly spring: 'Spring';
    readonly warp: 'Warp';
    readonly float: 'Float';
    readonly burn: 'Burn';
    readonly iris: 'Iris';
    readonly dissolve: 'Dissolve';
    readonly off: 'Off';
};
export declare const VENTANA_DRAG_ANIMATIONS: {
    readonly wobble: 'Wobble';
    readonly trail: 'Trail';
    readonly sparks: 'Sparks';
    readonly off: 'Off';
};
