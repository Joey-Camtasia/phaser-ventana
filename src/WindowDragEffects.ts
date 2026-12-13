import type { Bounds, VentanaBatch } from './Batch.js';
import type { VentanaDragAnimation, VentanaTheme } from './Theme.js';
import type { VentanaWindow } from './Window.js';
import { createWindowDragSparks } from './WindowDragSparks.js';
import { createWindowWobble, type WindowWobble } from './WindowWobble.js';

const TRAIL_LIFE = 205;
const LANDING_LIFE = 310;
const TRAIL_LIMIT = 6;

export function createWindowDragEffects() {
    const trail: (Bounds & { time: number; radius: number; energy: number })[] = [];
    const sparks = createWindowDragSparks();
    let window: VentanaWindow | undefined;
    let mode: VentanaDragAnimation = 'off';
    let landing: number | undefined;
    let lastMove = 0;
    let speed = 0;
    let wobble: WindowWobble | undefined;

    function clear() {
        window?.setDragWobble();
        window = undefined;
        mode = 'off';
        landing = undefined;
        trail.length = 0;
        sparks.clear();
        speed = 0;
        wobble = undefined;
    }

    function move(entry: VentanaWindow, previousX: number, previousY: number, grab: { x: number; y: number }, now: number,
        animation: Exclude<VentanaDragAnimation, 'off'>) {
        const { x, y, width, height } = entry.bounds;
        const distance = Math.hypot(x - previousX, y - previousY);
        if (!distance) return;
        if (entry !== window || landing !== undefined) {
            clear();
            window = entry;
            mode = animation;
            lastMove = now - 16;
            if (mode === 'wobble') wobble = createWindowWobble(width, height, grab);
        }
        if (wobble) {
            wobble.displace(x - previousX, y - previousY);
            return;
        }
        const elapsed = Math.max(9, now - lastMove);
        speed = Math.min(1, distance / elapsed / 1.35);
        lastMove = now;
        if (mode === 'sparks') {
            sparks.move(entry.bounds, x - previousX, y - previousY, speed, now);
            return;
        }
        const last = trail.at(-1);
        if (!last || Math.hypot(previousX - last.x, previousY - last.y) >= 9) {
            if (trail.length === TRAIL_LIMIT) trail.shift();
            trail.push({ x: previousX, y: previousY, width, height, radius: entry.radius, time: now, energy: 0.45 + speed * 0.55 });
        }
    }

    function release(entry: VentanaWindow, now: number, commit: boolean): boolean {
        if (window !== entry || landing !== undefined) return false;
        if (commit) {
            landing = now;
            wobble?.release();
        }
        else clear();
        return true;
    }

    function advance(now: number, enabled: boolean): boolean {
        if (!window) return false;
        if (!enabled || window.state !== 'open' || !window.anchorVisible) {
            clear();
            return false;
        }
        if (wobble) {
            const animating = wobble.advance(now);
            window.setDragWobble(animating ? wobble : undefined);
            if (landing !== undefined && !animating) clear();
            return animating;
        }
        if (mode === 'sparks') {
            const active = sparks.advance(now);
            if (!active && landing !== undefined) clear();
            return active;
        }
        while (trail.length && now - trail[0]!.time >= TRAIL_LIFE) trail.shift();
        if (landing !== undefined && now - landing >= LANDING_LIFE) clear();
        return trail.length > 0 || landing !== undefined;
    }

    function paint(entry: VentanaWindow, batch: VentanaBatch, theme: VentanaTheme, now: number) {
        if (window !== entry || mode === 'off' || mode === 'wobble') return;
        batch.setWindowMotion(1, 0, 0, 1);
        batch.clipToWindow();
        if (mode === 'sparks') {
            sparks.paint(batch, (theme.material?.rim ?? 0xffae5300) & 0xffffff00, now);
            return;
        }
        const rgb = (theme.material?.rim ?? 0x94cbff00) & 0xffffff00;
        for (const sample of trail) {
            const age = Math.max(0, (now - sample.time) / TRAIL_LIFE);
            const fade = (1 - age) ** 2 * sample.energy;
            batch.rounded(sample.x, sample.y, sample.width, sample.height, sample.radius, rgb | Math.round(12 * fade));
            batch.rounded(sample.x, sample.y, sample.width, sample.height, sample.radius, rgb | Math.round(120 * fade), undefined, 1.65, 3.5);
        }
        const { x, y, width, height } = entry.visualBounds;
        if (landing === undefined) {
            const kinetic = speed * Math.max(0, 1 - (now - lastMove) / TRAIL_LIFE);
            batch.rounded(x, y, width, height, entry.radius, rgb | Math.round(70 + 75 * kinetic), undefined, 1.5, 9);
            return;
        }
        const progress = Math.min(1, Math.max(0, (now - landing) / LANDING_LIFE));
        const fade = (1 - progress) ** 2;
        const spread = (1 - fade) * 24 + 1;
        batch.rounded(x - spread, y - spread, width + spread * 2, height + spread * 2, entry.radius + spread,
            rgb | Math.round(139 * fade), undefined, 1.7, 4.5);
    }

    return {
        move, release, advance, paint, clear,
        includeBounds(include: (bounds: Bounds, margin: number, scale: number) => void) {
            if (mode === 'sparks') sparks.includeBounds(include);
            else if (window) include(window.visualBounds, 29, 1);
            for (const sample of trail) include(sample, 4, 1);
        },
    };
}
