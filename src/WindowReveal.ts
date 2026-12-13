import type { Bounds } from './Batch.js';
import { NO_WINDOW_BURN, WINDOW_BURN_SHADER } from './WindowBurn.js';

export const WINDOW_REVEAL_DURATION = { iris: 360, dissolve: 420 } as const;
export type WindowReveal = keyof typeof WINDOW_REVEAL_DURATION;

const IRIS_MASK = -128;
const DISSOLVE_MASK = -112;

export function windowRevealMask(effect: WindowReveal, visibility: number, bounds: Bounds): number {
    if (effect === 'dissolve') return DISSOLVE_MASK - visibility;
    return IRIS_MASK - visibility * (Math.hypot(bounds.width, bounds.height) * 0.5 + 10);
}

export function windowIrisRadius(mask: number): number | undefined {
    return mask <= IRIS_MASK ? IRIS_MASK - mask : undefined;
}

export const WINDOW_MASK_SHADER = `
${WINDOW_BURN_SHADER}
bool hasWindowMask(float mask) {
    return mask != ${NO_WINDOW_BURN.toFixed(1)};
}

bool isWindowIris(float mask) {
    return mask <= ${IRIS_MASK.toFixed(1)};
}

float irisDistance(vec2 position, float mask) {
    return ${IRIS_MASK.toFixed(1)} - mask - length(position);
}

float dissolveDistance(vec2 position, float mask) {
    vec2 cell = floor(position / 6.0);
    float rank = fract(52.9829189 * fract(dot(cell + 2.0, vec2(0.06711056, 0.00583715))));
    return ${DISSOLVE_MASK.toFixed(1)} - mask - rank;
}

float windowMaskCoverage(vec2 position, float mask) {
    if (isWindowIris(mask)) return smoothstep(-0.65, 0.65, irisDistance(position, mask));
    if (mask <= ${DISSOLVE_MASK.toFixed(1)}) return smoothstep(-0.018, 0.018, dissolveDistance(position, mask));
    return burnCoverage(position, mask);
}

float windowRevealEdge(vec2 position, float mask) {
    if (isWindowIris(mask)) {
        float edge = abs(irisDistance(position, mask));
        return (1.0 - smoothstep(0.2, 1.8, edge)) * 0.8 + exp(-edge * 0.45) * 0.20;
    }
    float edge = abs(dissolveDistance(position, mask));
    return (1.0 - smoothstep(0.007, 0.040, edge)) * 0.63;
}
`;
