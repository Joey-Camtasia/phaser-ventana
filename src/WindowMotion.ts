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

export const WINDOW_MOTION: Partial<Record<VentanaWindowAnimations, MotionProfile>> = {
    spring: { openMs: 340, closeMs: 220, scaleX: 0.85, scaleY: 0.85, minimizedX: 0.72, minimizedY: 0.72,
        drift: 23, minimizedDrift: 58, overshoot: 1.05 },
    warp: { openMs: 390, closeMs: 250, scaleX: 1.10, scaleY: 0.08, minimizedX: 0.84, minimizedY: 0.08,
        drift: 0, minimizedDrift: 46, overshoot: 0.48 },
    float: { openMs: 410, closeMs: 290, scaleX: 0.96, scaleY: 0.91, minimizedX: 0.85, minimizedY: 0.82,
        drift: 46, minimizedDrift: 82, overshoot: 0 },
};
