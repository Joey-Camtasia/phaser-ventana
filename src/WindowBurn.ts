import type { Bounds, VentanaBatch } from './Batch.js';

const BURN_OVERSCAN = 56;
export const NO_WINDOW_BURN = -100;
export const WINDOW_BURN_DURATION = 650;
export const WINDOW_BURN_MARGIN = 128;

const FIRE_SWEEP = 0.8;

export function windowBurnFront(height: number, remaining: number): number {
    return (height + 2 * BURN_OVERSCAN) * remaining - BURN_OVERSCAN;
}

export function windowBurnIntensity(height: number, front: number): number {
    return Math.min(1, (front + BURN_OVERSCAN) / 32, (height + BURN_OVERSCAN - front) / 32);
}

export function burnRemaining(progress: number, revealing: boolean): number {
    const sweep = Math.min(1, progress / FIRE_SWEEP);
    return revealing ? sweep : 1 - sweep;
}

export function burnRevealProgress(height: number, front: number): number {
    return (front + BURN_OVERSCAN) / (height + 2 * BURN_OVERSCAN) * FIRE_SWEEP;
}

function seed(index: number): number {
    const value = Math.sin(index * 78.233 + 12.9898) * 43758.5453;
    return value - Math.floor(value);
}

export function paintWindowBurn(batch: VentanaBatch, bounds: Bounds, front: number, progress: number, revealing: boolean): void {
    const { x, y, width, height } = bounds;
    const lanes = Math.min(112, Math.max(20, Math.ceil(width / 6)));
    const spawnInterval = 0.19;
    for (let i = 0; i < lanes; i++) {
        const phase = seed(i + 1) * spawnInterval;
        const birth = Math.floor((progress + phase) / spawnInterval) * spawnInterval - phase;
        if (birth < 0.035 || birth > FIRE_SWEEP - 0.025) continue;
        const cycle = i + 151 * Math.round((birth + phase) / spawnInterval);
        const age = (progress - birth) / spawnInterval;
        const source = windowBurnFront(height, burnRemaining(birth, revealing));
        const drift = seed(cycle + 21) - 0.5;
        const px = x + width * (i + seed(cycle + 7)) / lanes + drift * age * 32;
        const py = y + source - age * (28 + 71 * seed(cycle + 53));
        const fade = Math.min(1, age * 9) * (1 - age);
        if (i % 4 === 0) {
            const size = (12 + age * 25) * (0.65 + seed(cycle + 16) * 0.6);
            batch.burnParticle(px, py - 8, size, size * 0.88, 0x3c292200 | Math.round(110 * fade));
        }
        const spark = i % 5 === 0;
        const size = spark ? 1.1 + seed(cycle + 4) * 1.9 : 4 + seed(cycle + 4) * 10 * (1 - age * 0.55);
        const rgb = spark ? 0xffdf9300 : age < 0.36 ? 0xffb12e00 : 0xef4b1200;
        batch.burnParticle(px, py, size, size * (spark ? 1.9 : 1.4), rgb | Math.round((spark ? 255 : 215) * fade));
    }
    batch.burnEdge(bounds, front, progress);
}

export const WINDOW_BURN_SHADER = `
float burnGrain(float cell) {
    return fract(sin(cell * 127.1 + 17.3) * 43758.5453);
}

float burnNoise(float x) {
    float cell = floor(x), f = fract(x);
    return mix(burnGrain(cell), burnGrain(cell + 1.0), f * f * (3.0 - 2.0 * f));
}

float burnDistance(vec2 position, float front) {
    float ragged = (burnNoise(position.x * 0.039 + front * 0.034) - 0.5) * 26.0;
    ragged += (burnNoise(position.x * 0.17 - front * 0.054) - 0.5) * 12.0;
    return front + ragged - position.y;
}

float burnCoverage(vec2 position, float front) {
    return smoothstep(-1.2, 0.8, burnDistance(position, front));
}
`;
