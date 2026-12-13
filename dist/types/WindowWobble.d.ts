export declare const WOBBLE_DIVISIONS = 9;
type Point = {
    x: number;
    y: number;
};
export declare function createWindowWobble(width: number, height: number, grab: Point): {
    points: Float32Array<ArrayBuffer>;
    extent: {
        left: number;
        top: number;
        right: number;
        bottom: number;
    };
    displace: (dx: number, dy: number) => void;
    advance: (now: number) => boolean;
    release(): void;
    offsetX(u: number, v: number): number;
    offsetY(u: number, v: number): number;
};
export type WindowWobble = ReturnType<typeof createWindowWobble>;
export declare const WINDOW_WOBBLE_SHADER: string;
export {};
