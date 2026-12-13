import * as Phaser from 'phaser';
import type { VentanaTheme } from './Theme.js';
import type { VentanaCounters } from './Diagnostics.js';
import type { VentanaWindow } from './Window.js';
import { NO_WINDOW_BURN } from './WindowBurn.js';
import { WINDOW_MASK_SHADER, windowIrisRadius } from './WindowReveal.js';
import { WOBBLE_DIVISIONS, WINDOW_WOBBLE_SHADER } from './WindowWobble.js';

const DOWNSAMPLE = 4;
const BLUR_PAIRS = 16;
const CAPTURE_GRID = 64;
const PANEL_FLOATS = 13;
const FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;

const QUAD_VERTEX = `#version 300 es
out vec2 uv;
void main() {
    uv = vec2(float(gl_VertexID >> 1), float(gl_VertexID & 1));
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const BLUR_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform float uCenter;
uniform vec2 uKernel[${BLUR_PAIRS}];
uniform int uCount;
in vec2 uv;
out vec4 color;
void main() {
    color = texture(uSource, uv) * uCenter;
    for (int i = 0; i < ${BLUR_PAIRS}; i++) {
        if (i >= uCount) break;
        vec2 tap = uStep * uKernel[i].x;
        color += (texture(uSource, uv - tap) + texture(uSource, uv + tap)) * uKernel[i].y;
    }
}`;

const REDUCE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
in vec2 uv;
out vec4 color;
void main() {
    vec2 opposite = vec2(uStep.x, -uStep.y);
    color = (texture(uSource, uv - uStep) + texture(uSource, uv + uStep)
        + texture(uSource, uv - opposite) + texture(uSource, uv + opposite)) * 0.25;
}`;

function createKernel() {
    const pairs = new Float32Array(BLUR_PAIRS * 2);
    let sigma = NaN, center = 1, count = 0;
    return {
        pairs,
        get center() { return center; },
        get count() { return count; },
        update(next: number) {
            if (sigma === next) return;
            sigma = next;
            count = 0;
            let sum = 1;
            const radius = Math.min(BLUR_PAIRS * 2, Math.ceil(3 * sigma));
            const divisor = 2 * sigma * sigma;
            for (let distance = 1; distance <= radius; distance += 2) {
                const first = Math.exp(-(distance * distance) / divisor);
                const second = distance < radius ? Math.exp(-((distance + 1) ** 2) / divisor) : 0;
                const weight = first + second;
                if (!weight) break;
                pairs[count * 2] = distance + second / weight;
                pairs[count * 2 + 1] = weight;
                sum += 2 * weight;
                count++;
            }
            center = 1 / sum;
            for (let tap = 0; tap < count; tap++) pairs[tap * 2 + 1]! *= center;
        },
    };
}

const GLASS_VERTEX = `#version 300 es
precision highp float;
in vec4 inBounds;
in float inRadius;
in float inOpacity;
in vec4 inEffect;
in vec3 inRegion;
uniform vec2 uView;
${WINDOW_WOBBLE_SHADER}
out vec2 localPosition;
flat out vec2 halfSize;
flat out float radius;
flat out float opacity;
out vec2 burnPosition;
flat out vec2 logicalHalfSize;
flat out float windowMask;
void main() {
    vec2 corner = inRegion.xy + vec2(float(gl_VertexID >> 1), float(gl_VertexID & 1)) * inRegion.z;
    halfSize = inBounds.zw * 0.5;
    radius = inRadius;
    opacity = inOpacity;
    localPosition = corner * inBounds.zw - halfSize;
    logicalHalfSize = inEffect.zw * 0.5;
    burnPosition = corner * inEffect.zw;
    windowMask = inEffect.y;
    vec2 offset = corner * inBounds.zw;
    if (inEffect.x > 0.5) offset += wobbleOffset(corner) * inBounds.zw / inEffect.zw;
    vec2 ndc = 2.0 * (inBounds.xy + offset) / uView - 1.0;
    gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`;

const GLASS_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec4 uCapture;
uniform float uSaturation;
in vec2 localPosition;
flat in vec2 halfSize;
flat in float radius;
flat in float opacity;
in vec2 burnPosition;
flat in vec2 logicalHalfSize;
flat in float windowMask;
out vec4 color;
${WINDOW_MASK_SHADER}
void main() {
    vec2 q = abs(localPosition) - halfSize + radius;
    float distance = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
    float coverage = 1.0 - smoothstep(-0.5, 0.5, distance);
    if (hasWindowMask(windowMask)) {
        vec2 position = isWindowIris(windowMask) ? burnPosition - logicalHalfSize : burnPosition;
        coverage *= windowMaskCoverage(position, windowMask);
    }
    vec4 sampleColor = texture(uSource, (gl_FragCoord.xy - uCapture.xy) * uCapture.zw);
    float luminance = dot(sampleColor.rgb, vec3(0.213, 0.715, 0.072));
    vec3 saturated = clamp(mix(vec3(luminance), sampleColor.rgb, uSaturation), 0.0, sampleColor.a);
    color = vec4(saturated, sampleColor.a) * (coverage * opacity);
}`;

type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;
type DrawingContext = Phaser.Renderer.WebGL.DrawingContext;
type BufferLayout = Phaser.Renderer.WebGL.Wrappers.WebGLVertexBufferLayoutWrapper;
type Texture = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;

export function createVentanaBackdrop(renderer: Renderer, theme: VentanaTheme, counters?: VentanaCounters) {
    const gl = renderer.gl as unknown as WebGL2RenderingContext;
    if (typeof gl.blitFramebuffer !== 'function' || theme.blur <= 0) return null;

    const blur = renderer.createProgram(QUAD_VERTEX, BLUR_FRAGMENT);
    const glass = renderer.createProgram(GLASS_VERTEX, GLASS_FRAGMENT);
    const panelBuffer = renderer.createVertexBuffer(new ArrayBuffer(8 * PANEL_FLOATS * FLOAT_BYTES), gl.DYNAMIC_DRAW);
    const Layout = Phaser.Renderer.WebGL.Wrappers.WebGLVertexBufferLayoutWrapper as unknown as new (
        renderer: Renderer, layout: Partial<Phaser.Types.Renderer.WebGL.WebGLAttributeBufferLayout>,
        buffer: typeof panelBuffer,
    ) => BufferLayout;
    const panelLayout = new Layout(renderer, {
        usage: gl.DYNAMIC_DRAW, count: 8, instanceDivisor: 1,
        layout: [
            { name: 'inBounds', size: 4, type: gl.FLOAT, normalized: false },
            { name: 'inRadius', size: 1, type: gl.FLOAT, normalized: false },
            { name: 'inOpacity', size: 1, type: gl.FLOAT, normalized: false },
            { name: 'inEffect', size: 4, type: gl.FLOAT, normalized: false },
            { name: 'inRegion', size: 3, type: gl.FLOAT, normalized: false },
        ],
    } as unknown as Partial<Phaser.Types.Renderer.WebGL.WebGLAttributeBufferLayout>, panelBuffer);
    const blurVao = renderer.createVAO(blur, undefined!, []);
    const glassVao = renderer.createVAO(glass, undefined!, [panelLayout] as unknown as Phaser.Types.Renderer.WebGL.WebGLAttributeBufferLayout[]);
    const resolved = new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 });
    const scratch = new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 });
    const attributes = gl.getContextAttributes();
    const multisampleFormat = attributes?.alpha ? gl.RGBA : gl.RGB;
    const multisampled = attributes?.antialias ? renderer.createTexture2D(0, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE,
        gl.CLAMP_TO_EDGE, multisampleFormat, undefined, 1, 1) : null;
    const reduce = multisampled ? renderer.createProgram(QUAD_VERTEX, REDUCE_FRAGMENT) : undefined;
    const reduceVao = reduce && renderer.createVAO(reduce, undefined!, []);
    const half = !multisampled ? new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 }) : undefined;
    const horizontalKernel = createKernel(), verticalKernel = createKernel();
    const step = new Float32Array(2);
    const view = new Float32Array(2);
    const crop = new Float32Array(4);
    let lastCount = 0;

    glass.setUniform('uSaturation', theme.saturation);

    function resize(target: DrawingContext, width: number, height: number): void {
        if (target.width !== width || target.height !== height) target.resize(width, height);
        const texture = target.texture!;
        if (texture.minFilter !== gl.LINEAR || texture.wrapS !== gl.CLAMP_TO_EDGE) {
            texture.update(undefined, width, height, false, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, gl.RGBA);
        }
    }

    function blurInto(source: Texture, target: DrawingContext, x: number, y: number, kernel: ReturnType<typeof createKernel>): void {
        step[0] = x;
        step[1] = y;
        blur.setUniform('uStep', step);
        blur.setUniform('uCenter', kernel.center);
        blur.setUniform('uKernel[0]', kernel.pairs);
        blur.setUniform('uCount', kernel.count);
        target.beginDraw();
        blur.bind();
        blurVao.bind();
        renderer.glTextureUnits.bind(source, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function draw(output: DrawingContext, windows: readonly VentanaWindow[], viewWidth: number, viewHeight: number,
        cssWidth: number, cssHeight: number, coverViewport = false): void {
        if (!output.useCanvas || !cssWidth || !cssHeight || gl.isContextLost()) return;
        const { width, height } = output;
        const scaleX = width / viewWidth, scaleY = height / viewHeight;
        const blurX = theme.blur * width / cssWidth, blurY = theme.blur * height / cssHeight;
        let left = viewWidth, top = viewHeight, right = 0, bottom = 0;
        let count = 0;
        const maxPanels = coverViewport ? 1 : windows.reduce((total, window) => total + 1 + window.elementBackdrops.length, WOBBLE_DIVISIONS ** 2 - 1);
        if (maxPanels * PANEL_FLOATS * FLOAT_BYTES > panelBuffer.viewF32!.byteLength) {
            panelBuffer.resize(maxPanels * 2 * PANEL_FLOATS * FLOAT_BYTES);
            lastCount = 0;
        }
        const panels = panelBuffer.viewF32!;
        let changed = false;
        let wobblePoints: Float32Array | undefined;
        const viewport = windows.findLastIndex(window => window.viewportBackdrop && window.backdrop && window.anchorVisible
            && window.opacity === 1 && window.revealVisibility === 1);
        function addPanel(panelX: number, panelY: number, panelWidth: number, panelHeight: number, radius: number,
            opacity: number, front: number, logicalWidth = 0, logicalHeight = 0, wobble?: VentanaWindow['dragWobble']): void {
            if (wobble) wobblePoints = wobble.points;
            const divisions = wobble ? WOBBLE_DIVISIONS : 1;
            const cellSize = 1 / divisions;
            for (let row = 0; row < divisions; row++) for (let column = 0; column < divisions; column++) {
                const offset = count++ * PANEL_FLOATS;
                const left = column * cellSize, top = row * cellSize;
                changed ||= panels[offset] !== panelX || panels[offset + 1] !== panelY || panels[offset + 2] !== panelWidth
                    || panels[offset + 3] !== panelHeight || panels[offset + 4] !== radius || panels[offset + 5] !== opacity
                    || panels[offset + 7] !== front || panels[offset + 8] !== logicalWidth || panels[offset + 9] !== logicalHeight
                    || panels[offset + 10] !== left || panels[offset + 11] !== top || panels[offset + 12] !== cellSize;
                panels[offset] = panelX;
                panels[offset + 1] = panelY;
                panels[offset + 2] = panelWidth;
                panels[offset + 3] = panelHeight;
                panels[offset + 4] = radius;
                panels[offset + 5] = opacity;
                panels[offset + 6] = Number(!!wobble);
                panels[offset + 7] = front;
                panels[offset + 8] = logicalWidth;
                panels[offset + 9] = logicalHeight;
                panels[offset + 10] = left;
                panels[offset + 11] = top;
                panels[offset + 12] = cellSize;
            }
        }
        function include(x: number, y: number, width: number, height: number): void {
            left = Math.min(left, x);
            top = Math.min(top, y);
            right = Math.max(right, x + width);
            bottom = Math.max(bottom, y + height);
        }
        if (coverViewport) {
            addPanel(0, 0, viewWidth, viewHeight, 0, 1, NO_WINDOW_BURN);
            include(0, 0, viewWidth, viewHeight);
        }
        for (let index = Math.max(0, viewport); index < windows.length; index++) {
            const window = windows[index]!;
            if (!window.anchorVisible || window.opacity <= 0) continue;
            if (window.backdrop) {
                if (window.viewportBackdrop) {
                    addPanel(0, 0, viewWidth, viewHeight, 0, window.opacity * window.revealVisibility, NO_WINDOW_BURN);
                    include(0, 0, viewWidth, viewHeight);
                } else {
                    const { x, y, width, height } = window.backdropBounds;
                    const wobble = window.dragWobble, front = window.transitionMask;
                    const scaled = wobble || front !== NO_WINDOW_BURN;
                    addPanel(x, y, width, height, window.radius, window.opacity, front,
                        scaled ? window.bounds.width : 0, scaled ? window.bounds.height : 0, wobble);
                    const visual = window.visualBounds;
                    include(visual.x, visual.y, visual.width, visual.height);
                }
            }
            for (const { bounds: { x, y, width, height }, radius } of window.elementBackdrops) {
                addPanel(x, y, width, height, radius, window.opacity * window.revealVisibility, NO_WINDOW_BURN);
                include(x, y, width, height);
            }
        }
        if (!count) return;
        if (changed || count !== lastCount) panelBuffer.update(count * PANEL_FLOATS * FLOAT_BYTES);
        lastCount = count;

        const x0 = Math.max(0, Math.floor((left * scaleX - 3 * blurX) / CAPTURE_GRID) * CAPTURE_GRID);
        const y0 = Math.max(0, Math.floor((height - bottom * scaleY - 3 * blurY) / CAPTURE_GRID) * CAPTURE_GRID);
        const x1 = Math.min(width, Math.ceil((right * scaleX + 3 * blurX) / CAPTURE_GRID) * CAPTURE_GRID);
        const y1 = Math.min(height, Math.ceil((height - top * scaleY + 3 * blurY) / CAPTURE_GRID) * CAPTURE_GRID);
        const captureWidth = x1 - x0, captureHeight = y1 - y0;
        if (captureWidth <= 0 || captureHeight <= 0) return;
        resize(resolved, Math.ceil(captureWidth / DOWNSAMPLE), Math.ceil(captureHeight / DOWNSAMPLE));
        resize(scratch, resolved.width, resolved.height);
        output.beginDraw();
        if (multisampled && reduce && reduceVao) {
            if (multisampled.width !== captureWidth || multisampled.height !== captureHeight) {
                multisampled.update(undefined, captureWidth, captureHeight, false, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE,
                    gl.LINEAR, gl.LINEAR, multisampleFormat);
            }
            renderer.glTextureUnits.bind(multisampled, 0);
            gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x0, y0, captureWidth, captureHeight);
            step[0] = 1 / captureWidth;
            step[1] = 1 / captureHeight;
            reduce.setUniform('uStep', step);
            resolved.beginDraw();
            reduce.bind();
            reduceVao.bind();
            renderer.glTextureUnits.bind(multisampled, 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } else if (half) {
            resize(half, Math.ceil(captureWidth / 2), Math.ceil(captureHeight / 2));
            output.beginDraw();
            const scissor = (output.state.scissor as { enable?: boolean } | undefined)?.enable;
            if (scissor) gl.disable(gl.SCISSOR_TEST);
            try {
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, half.framebuffer.webGLFramebuffer);
                gl.blitFramebuffer(x0, y0, x1, y1, 0, 0, half.width, half.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, half.framebuffer.webGLFramebuffer);
                gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved.framebuffer.webGLFramebuffer);
                gl.blitFramebuffer(0, 0, half.width, half.height, 0, 0, resolved.width, resolved.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
            } finally {
                renderer.glWrapper.updateBindingsFramebuffer(output.state, true);
                if (scissor) gl.enable(gl.SCISSOR_TEST);
            }
        }

        horizontalKernel.update(blurX * resolved.width / captureWidth);
        verticalKernel.update(blurY * resolved.height / captureHeight);
        blurInto(resolved.texture!, scratch, 1 / resolved.width, 0, horizontalKernel);
        blurInto(scratch.texture!, resolved, 0, 1 / resolved.height, verticalKernel);
        if (counters) counters.blurPasses += 2;
        view[0] = viewWidth;
        view[1] = viewHeight;
        crop[0] = x0;
        crop[1] = y0;
        crop[2] = 1 / captureWidth;
        crop[3] = 1 / captureHeight;
        glass.setUniform('uView', view);
        glass.setUniform('uCapture', crop);
        if (wobblePoints) glass.setUniform('uWobblePoints[0]', wobblePoints);
        renderer.drawInstancedArrays(output, [resolved.texture!], glass, glassVao, 0, 4, count);
    }

    return {
        draw,
        drawViewport(output: DrawingContext, cssWidth: number, cssHeight: number) {
            draw(output, [], output.width, output.height, cssWidth, cssHeight, true);
        },
        setSaturation(saturation: number) { glass.setUniform('uSaturation', saturation); },
        destroy() {
            resolved.destroy();
            scratch.destroy();
            half?.destroy();
            if (multisampled) renderer.deleteTexture(multisampled);
            for (const vao of [blurVao, glassVao, reduceVao]) {
                if (!vao) continue;
                const index = renderer.glVAOWrappers.indexOf(vao);
                if (index >= 0) renderer.glVAOWrappers.splice(index, 1);
                vao.destroy();
            }
            renderer.deleteBuffer(panelBuffer);
            blur.glAttributes.length = 0;
            glass.glAttributes.length = 0;
            renderer.deleteProgram(blur);
            renderer.deleteProgram(glass);
            if (reduce) {
                reduce.glAttributes.length = 0;
                renderer.deleteProgram(reduce);
            }
        },
    };
}

export function createForegroundBackdrops(theme: VentanaTheme) {
    const panels = new Map<VentanaWindow, HTMLDivElement>();
    const visible = new Set<VentanaWindow>();

    function clear(): void {
        for (const panel of panels.values()) panel.remove();
        panels.clear();
        visible.clear();
    }

    return {
        sync(windows: readonly VentanaWindow[]) {
            visible.clear();
            let filter = '';
            for (const entry of windows) {
                if (!entry.popupBackdrop || !entry.backdrop || !entry.anchorVisible || entry.opacity <= 0 || theme.blur <= 0) continue;
                visible.add(entry);
                filter ||= `blur(${theme.blur}px) saturate(${theme.saturation})`;
                let panel = panels.get(entry);
                if (!panel) {
                    panel = document.createElement('div');
                    panel.dataset['ventanaForegroundBackdrop'] = '';
                    panel.setAttribute('aria-hidden', 'true');
                    Object.assign(panel.style, { position: 'fixed', zIndex: '9999', pointerEvents: 'none' });
                    document.body.append(panel);
                    panels.set(entry, panel);
                }
                const { x, y, width, height } = entry.backdropBounds;
                const burned = entry.burnFront === NO_WINDOW_BURN ? 0 : Math.max(0, Math.min(100, (1 - entry.burnFront / entry.bounds.height) * 100));
                const iris = windowIrisRadius(entry.transitionMask);
                const opacity = iris === undefined ? entry.opacity * entry.revealVisibility : entry.opacity;
                Object.assign(panel.style, {
                    left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`,
                    borderRadius: `${entry.radius}px`, opacity: String(opacity), backdropFilter: filter,
                    clipPath: iris !== undefined ? `circle(${iris}px)` : burned ? `inset(0 0 ${burned}% 0)` : '',
                });
            }
            for (const [entry, panel] of panels) {
                if (visible.has(entry)) continue;
                panel.remove();
                panels.delete(entry);
            }
        },
        clear,
    };
}
