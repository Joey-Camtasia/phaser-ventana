import type { createPhaserVentana } from './phaser.ventana.js';

export function createVentanaCounters() {
    return {
        layoutPasses: 0, layoutMs: 0, intrinsicMeasurements: 0,
        builds: 0, buildMs: 0, lastBuildMs: 0,
        draws: 0, quads: 0, blurPasses: 0,
        textureUploads: 0, textUploads: 0, uploadedPixels: 0,
    };
}

export type VentanaCounters = ReturnType<typeof createVentanaCounters>;

export function createVentanaFrameTiming() {
    const times = new Float32Array(240);
    let size = 0, next = 0, previous: number | undefined;
    return {
        sample(now: number) {
            if (previous !== undefined) {
                times[next] = now - previous;
                next = (next + 1) % times.length;
                size = Math.min(size + 1, times.length);
            }
            previous = now;
        },
        pause() { previous = undefined; },
        snapshot() {
            const sorted = Array.from(times.subarray(0, size)).sort((a, b) => a - b);
            return {
                samples: size,
                p95Ms: sorted[Math.ceil(size * 0.95) - 1] ?? 0,
                p99Ms: sorted[Math.ceil(size * 0.99) - 1] ?? 0,
                over33Ms: sorted.filter(time => time > 1000 / 30).length,
            };
        },
    };
}

export function openVentanaDiagnostics(ui: ReturnType<typeof createPhaserVentana>) {
    const read = () => ui.diagnostics();
    let previous = read();
    let sampledAt = performance.now();
    const rows = (now: ReturnType<typeof read>, seconds: number) => [
        { text: `Windows  ${now.openWindows} open   ${now.minimizedWindows} minimized` },
        { text: `Clay     ${now.layoutPasses} passes   ${now.layoutMs.toFixed(2)} ms total` },
        { text: `Fit text ${now.intrinsicMeasurements} measurements` },
        { text: `UI build ${now.lastBuildMs.toFixed(2)} ms last   ${now.builds} total` },
        { text: now.hostFrames.samples ? `Host P95 ${now.hostFrames.p95Ms.toFixed(1)} ms   P99 ${now.hostFrames.p99Ms.toFixed(1)} ms`
            : 'Host frame timing unavailable' },
        { text: `Host     ${now.hostFrames.over33Ms}/${now.hostFrames.samples} frames over 33 ms` },
        { text: `Draws    ${Math.round((now.draws - previous.draws) / seconds)}/s   ${now.quads} quads total` },
        { text: `Blur     ${Math.round((now.blurPasses - previous.blurPasses) / seconds)}/s   ${now.blurPasses} passes total` },
        { text: `Uploads  ${now.textureUploads} textures   ${now.textUploads} text` },
        { text: `Pixels   ${now.uploadedPixels.toLocaleString()} uploaded` },
    ];
    return ui.openWindow({
        id: 'ventana-diagnostics', title: 'Ventana Diagnostics', width: 440, height: 260,
        rememberLayout: false, scrollContent: true, minimizable: true, content: rows(previous, 1),
        refresh() {
            const time = performance.now();
            if (time - sampledAt < 750) return false;
            const now = read();
            ui.getWindow('ventana-diagnostics')?.update({ content: rows(now, (time - sampledAt) / 1000) });
            previous = now;
            sampledAt = time;
            return true;
        },
    });
}
