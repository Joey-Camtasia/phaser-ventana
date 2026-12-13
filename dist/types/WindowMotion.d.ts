import type { VentanaWindowAnimations } from './Theme.js';
type MotionProfile = {
    readonly openMs: number;
    readonly closeMs: number;
    readonly scaleX: number;
    readonly scaleY: number;
    readonly minimizedX: number;
    readonly minimizedY: number;
    readonly drift: number;
    readonly minimizedDrift: number;
    readonly overshoot: number;
};
export declare const WINDOW_MOTION: Partial<Record<VentanaWindowAnimations, MotionProfile>>;
export {};
