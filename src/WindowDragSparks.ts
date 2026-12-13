import type { Bounds, VentanaBatch } from './Batch.js';

const LIFE = 290;
const INTERVAL = 22;
const LIMIT = 45;
const GRAVITY = 460;

type Spark = { x: number; y: number; vx: number; vy: number; born: number; size: number };

export function createWindowDragSparks() {
    const sparks: Spark[] = [];
    let lastSpawn = -Infinity;

    return {
        move(bounds: Bounds, dx: number, dy: number, speed: number, now: number) {
            if (now - lastSpawn < INTERVAL || speed < 0.11) return;
            lastSpawn = now;
            const { x, y, width, height } = bounds;
            const distance = Math.hypot(dx, dy);
            const ux = -dx / distance, uy = -dy / distance;
            const horizontal = Math.abs(dx) >= Math.abs(dy);
            const force = 75 + 125 * speed;
            for (let i = 0; i < 5; i++) {
                const spacing = (i + 0.5 + 0.35 * Math.sin(now * 0.051 + i * 5)) / 5;
                const spread = (spacing - 0.5) * 102;
                const strength = force * (0.58 + 0.42 * Math.abs(Math.cos(now * 0.066 + i * 2)));
                if (sparks.length >= LIMIT) sparks.shift();
                sparks.push({
                    x: horizontal ? x + (dx > 0 ? 0 : width) : x + width * spacing,
                    y: horizontal ? y + height * spacing : y + (dy > 0 ? 0 : height),
                    vx: ux * strength - uy * spread,
                    vy: uy * strength + ux * spread - 40,
                    born: now, size: 1.15 + spacing,
                });
            }
        },
        advance(now: number): boolean {
            while (sparks.length && now - sparks[0]!.born >= LIFE) sparks.shift();
            return sparks.length > 0;
        },
        paint(batch: VentanaBatch, rgb: number, now: number) {
            for (const spark of sparks) {
                const age = Math.max(0, now - spark.born) / 1000;
                const fade = Math.max(0, 1 - age * 1000 / LIFE);
                const x = spark.x + spark.vx * age;
                const y = spark.y + spark.vy * age + GRAVITY * age * age / 2;
                const tail = Math.min(age, 0.038);
                batch.line(x, y, x - spark.vx * tail, y - (spark.vy + GRAVITY * age) * tail,
                    spark.size, rgb | Math.round(fade * 201));
                batch.burnParticle(x, y, spark.size * 2.8, spark.size * 2.8, rgb | Math.round(fade * 112));
                batch.burnParticle(x, y, spark.size, spark.size, 0xfff8df00 | Math.round(fade * 236));
            }
        },
        includeBounds(include: (bounds: Bounds, margin: number, scale: number) => void) {
            for (const { x, y } of sparks) include({ x, y, width: 0, height: 0 }, 87, 1);
        },
        clear() {
            sparks.length = 0;
            lastSpawn = -Infinity;
        },
    };
}
