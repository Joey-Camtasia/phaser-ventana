export const WOBBLE_DIVISIONS = 9;
const POINTS_PER_AXIS = 4;
const SAMPLES_PER_AXIS = WOBBLE_DIVISIONS + 1;
type Point = { x: number; y: number };

function fraction(value: number): number { return Math.max(0, Math.min(1, value)); }

function cubicWeights(t: number): number[] {
    const rest = 1 - t;
    return [rest ** 3, 3 * t * rest ** 2, 3 * t ** 2 * rest, t ** 3];
}

const SAMPLE_WEIGHTS = Array.from({ length: SAMPLES_PER_AXIS }, (_, i) => cubicWeights(i / WOBBLE_DIVISIONS));

export function createWindowWobble(width: number, height: number, grab: Point) {
    const points = new Float32Array(POINTS_PER_AXIS * 4);
    const velocities = new Float32Array(points.length);
    const mesh = new Float32Array(SAMPLES_PER_AXIS * 4);
    const anchor = [fraction(grab.x / Math.max(1, width)), fraction(grab.y / Math.max(1, height))];
    const anchorWeights = anchor.map(cubicWeights);
    const anchorMass = anchorWeights.map(weights => weights.reduce((sum, weight) => sum + weight * weight, 0));
    const limit = Math.min(32, Math.min(width, height) * 0.075);
    const extent = { left: 0, top: 0, right: 0, bottom: 0 };
    let time: number | undefined;
    let held = true;

    function constrainAnchor(values: Float32Array, axis: number, channel: number) {
        const weights = anchorWeights[axis]!;
        const index = axis * POINTS_PER_AXIS * 2 + channel;
        let error = 0;
        for (let i = 0; i < POINTS_PER_AXIS; i++) error += values[index + i * 2]! * weights[i]!;
        error /= anchorMass[axis]!;
        for (let i = 0; i < POINTS_PER_AXIS; i++) values[index + i * 2]! -= error * weights[i]!;
    }

    function constrain() {
        if (held) for (let axis = 0; axis < 2; axis++) {
            constrainAnchor(points, axis, 0);
            constrainAnchor(points, axis, 1);
            constrainAnchor(velocities, axis, 0);
            constrainAnchor(velocities, axis, 1);
        }
        let max = limit;
        for (const value of points) max = Math.max(max, Math.abs(value));
        if (max > limit) {
            for (let i = 0; i < points.length; i++) {
                points[i]! *= limit / max;
                velocities[i]! *= limit / max;
            }
        }
    }

    function displace(dx: number, dy: number) {
        for (let i = 0; i < points.length; i += 2) {
            const inertia = i < POINTS_PER_AXIS * 2 ? 0.4 : 0.6;
            points[i]! -= dx * inertia;
            points[i + 1]! -= dy * inertia;
        }
        constrain();
    }

    function advance(now: number): boolean {
        const elapsed = time === undefined ? 0 : Math.min(32, Math.max(0, now - time));
        time = now;
        const steps = Math.max(1, Math.ceil(elapsed / 8));
        const dt = elapsed / steps / 1000;
        const damping = Math.exp(-10 * dt);
        for (let step = 0; step < steps; step++) {
            for (let i = 0; i < points.length; i++) {
                const cell = Math.floor(i / 2) % POINTS_PER_AXIS;
                const offset = points[i]!;
                const before = cell > 0 ? points[i - 2]! - offset : 0;
                const after = cell < POINTS_PER_AXIS - 1 ? points[i + 2]! - offset : 0;
                velocities[i] = (velocities[i]! + ((before + after) * 420 - offset * 165) * dt) * damping;
            }
            for (let i = 0; i < points.length; i++) points[i]! += velocities[i]! * dt;
            constrain();
        }
        extent.left = extent.right = extent.top = extent.bottom = 0;
        let energy = 0;
        for (let i = 0; i < points.length; i++) energy = Math.max(energy, Math.abs(points[i]!), Math.abs(velocities[i]!) / 20);
        if (energy < 0.12) {
            points.fill(0);
            velocities.fill(0);
            mesh.fill(0);
            time = undefined;
            return false;
        }
        for (let axis = 0; axis < 2; axis++) {
            let left = 0, right = 0, top = 0, bottom = 0;
            for (let node = 0; node < SAMPLES_PER_AXIS; node++) {
                const weights = SAMPLE_WEIGHTS[node]!;
                const index = (axis * SAMPLES_PER_AXIS + node) * 2;
                let x = 0, y = 0;
                for (let i = 0; i < POINTS_PER_AXIS; i++) {
                    const point = (axis * POINTS_PER_AXIS + i) * 2;
                    x += points[point]! * weights[i]!;
                    y += points[point + 1]! * weights[i]!;
                }
                mesh[index] = x;
                mesh[index + 1] = y;
            }
            const anchorX = held ? sample(axis, anchor[axis]!, 0) : 0;
            const anchorY = held ? sample(axis, anchor[axis]!, 1) : 0;
            for (let node = 0; node < SAMPLES_PER_AXIS; node++) {
                const i = (axis * SAMPLES_PER_AXIS + node) * 2;
                const x = mesh[i]! - anchorX, y = mesh[i + 1]! - anchorY;
                mesh[i] = x;
                mesh[i + 1] = y;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
            extent.left += left;
            extent.right += right;
            extent.top += top;
            extent.bottom += bottom;
        }
        return true;
    }

    function sample(axis: number, position: number, channel: number): number {
        const along = fraction(position) * WOBBLE_DIVISIONS;
        const cell = Math.min(Math.floor(along), WOBBLE_DIVISIONS - 1);
        const i = (axis * SAMPLES_PER_AXIS + cell) * 2 + channel;
        return mesh[i]! + (mesh[i + 2]! - mesh[i]!) * (along - cell);
    }

    return {
        points: mesh, extent, displace, advance,
        release() { held = false; },
        offsetX(u: number, v: number) { return sample(0, u, 0) + sample(1, v, 0); },
        offsetY(u: number, v: number) { return sample(0, u, 1) + sample(1, v, 1); },
    };
}

export type WindowWobble = ReturnType<typeof createWindowWobble>;

export const WINDOW_WOBBLE_SHADER = `
uniform vec2 uWobblePoints[${SAMPLES_PER_AXIS * 2}];

vec2 wobbleTrack(int start, float fraction) {
    float t = clamp(fraction, 0.0, 1.0) * ${WOBBLE_DIVISIONS.toFixed(1)};
    int i = int(min(t, ${(WOBBLE_DIVISIONS - 1).toFixed(1)}));
    return mix(uWobblePoints[start + i], uWobblePoints[start + i + 1], t - float(i));
}

vec2 wobbleOffset(vec2 uv) {
    return wobbleTrack(0, uv.x) + wobbleTrack(${SAMPLES_PER_AXIS}, uv.y);
}
`;
