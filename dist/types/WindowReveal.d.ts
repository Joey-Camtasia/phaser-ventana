import type { Bounds } from './Batch.js';
export declare const WINDOW_REVEAL_DURATION: {
    readonly iris: 360;
    readonly dissolve: 420;
};
export type WindowReveal = keyof typeof WINDOW_REVEAL_DURATION;
export declare function windowRevealMask(effect: WindowReveal, visibility: number, bounds: Bounds): number;
export declare function windowIrisRadius(mask: number): number | undefined;
export declare const WINDOW_MASK_SHADER: string;
