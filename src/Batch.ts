import * as Phaser from 'phaser';
import { plainTextFormatter } from './TextFormatter.js';
import { GLYPH_HEIGHT, GLYPH_WIDTH } from './clayLayout.js';
import type { VentanaMaterialEffect } from './Theme.js';
import type { VentanaCounters } from './Diagnostics.js';
import { NO_WINDOW_BURN, windowBurnIntensity } from './WindowBurn.js';
import { WINDOW_MASK_SHADER } from './WindowReveal.js';
import { WOBBLE_DIVISIONS, WINDOW_WOBBLE_SHADER, type WindowWobble } from './WindowWobble.js';

const ATLAS_WIDTH = 1024;
const ATLAS_HEIGHT = 1024;
const QUAD_FLOATS = 33;
const QUAD_BYTES = QUAD_FLOATS * 4;
const TITLE_WIDTH = 230;
const TITLE_HEIGHT = 24;
const ELLIPSIS = '…';
const MAX_IMAGE_SLOTS = 16;
const MATERIAL_MODE = {
    fire: 1, glow: 2, prism: 3, aurora: 4, storm: 5, blueprint: 6, papyrus: 7, deepsea: 8, arcane: 9,
    eclipse: 10, frost: 11, mercury: 12,
} satisfies Record<VentanaMaterialEffect, number>;

export type Bounds = { x: number; y: number; width: number; height: number };
export type AtlasRegion = { u: number; v: number; width: number; height: number };
type Texture = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;
type Renderer = Phaser.Renderer.WebGL.WebGLRenderer;
type ImagePaintOptions = { clip?: Bounds; source?: Bounds; rotation?: number; radius?: number; smooth?: boolean; opacity?: number; text?: boolean };

const VERTEX = `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform mat4 uProjectionMatrix;
uniform mat3 uViewMatrix;
uniform vec4 uWindowAxes;
uniform vec2 uWindowOrigin;
uniform vec2 uSurfaceOrigin;
uniform vec4 uWobbleBounds;
${WINDOW_WOBBLE_SHADER}
attribute float inVertex;
attribute vec4 inRect;
attribute vec4 inUv;
attribute vec4 inColor;
attribute vec4 inShape;
attribute vec4 inStyle;
attribute vec4 inWindowBounds;
attribute float inWindowRadius;
attribute vec4 inWindowMotion;
attribute vec4 inWindowEffect;
varying vec2 uv;
varying vec4 tint;
varying vec2 pixel;
varying vec4 shape;
varying vec4 style;
varying vec4 windowBounds;
varying float windowRadius;
varying vec3 burn;
void main() {
    vec2 corner = vec2(step(1.5, inVertex), 1.0 - mod(inVertex, 2.0));
    uv = inUv.xy + inUv.zw * corner;
    tint = inColor;
    pixel = inRect.xy + inRect.zw * corner;
    shape = inShape;
    windowBounds = inWindowBounds;
    windowRadius = inWindowRadius;
    burn = inWindowEffect.yzw;
    float windowSpace = step(7.5, inStyle.w);
    style = vec4(inStyle.xyz, inStyle.w - windowSpace * 8.0);
    if (style.w > 2.5 && style.w < 3.5 && style.x != 0.0) {
        vec2 offset = pixel - shape.xy;
        float s = sin(style.x), c = cos(style.x);
        pixel = shape.xy + mat2(c, s, -s, c) * offset;
    }
    vec2 displayPixel = pixel * inWindowMotion.xy;
    if (inWindowEffect.x > 0.5) displayPixel += wobbleOffset((pixel - uWobbleBounds.xy) / uWobbleBounds.zw) * inWindowMotion.xy;
    displayPixel += inWindowMotion.zw;
    vec2 windowPixel = uWindowAxes.xy * displayPixel.x + uWindowAxes.zw * displayPixel.y + uWindowOrigin;
    vec3 world = uViewMatrix * vec3(mix(pixel, windowPixel, windowSpace) - uSurfaceOrigin, 1.0);
    gl_Position = uProjectionMatrix * vec4(world.xy, 1.0, 1.0);
}
`;

function fragmentSource(imageSlots: number): string {
    const imageSamples = Array.from({ length: imageSlots }, (_, index) =>
        `${index === 0 ? 'if' : 'else if'} (style.y < ${index + 0.5}) color = texture2D(uImages[${index}], coord);`).join('\n        ');
    return `
#pragma phaserTemplate(shaderName)
precision highp float;
uniform sampler2D uMainSampler[1];
uniform sampler2D uImages[${imageSlots}];
uniform float uRimPhase;
uniform float uMaterialTime;
varying vec2 uv;
varying vec4 tint;
varying vec2 pixel;
varying vec4 shape;
varying vec4 style;
varying vec4 windowBounds;
varying float windowRadius;
varying vec3 burn;
${WINDOW_MASK_SHADER}
float roundedDistance(vec2 point, vec2 center, vec2 halfSize, float radius) {
    vec2 q = abs(point - center) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float hash(vec2 cell) {
    return fract(52.9829189 * fract(dot(cell, vec2(0.06711056, 0.00583715))));
}

float noise(vec2 point) {
    vec2 cell = floor(point), f = fract(point);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
        mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0)), f.x), f.y);
}

vec3 prism(vec2 position) {
    float phase = dot(position, vec2(4.1, -3.4)) + uMaterialTime * 0.77;
    float wave = phase + 0.7 * sin(position.x * 5.0 + uMaterialTime * 0.34);
    return 0.61 + 0.39 * cos(vec3(0.0, 2.1, 4.2) + wave);
}

float auroraRibbon(vec2 p) {
    float t = uMaterialTime * 0.52;
    float drift = 0.32 + 0.18 * sin(p.x * 5.8 + t) + 0.075 * sin(p.x * 14.0 - t * 0.8);
    float curtain = exp(-abs(p.y - drift) * 8.0);
    return curtain * (0.64 + 0.36 * noise(vec2(p.x * 21.0 - t, p.y * 2.0)));
}

float lightning(vec2 p) {
    float stepTime = floor(uMaterialTime * 1.8);
    float spark = 1.0 - smoothstep(0.1, 0.8, fract(uMaterialTime * 1.8));
    float path = 0.28 + 0.4 * noise(vec2(stepTime, 3.0));
    path += (noise(vec2(p.y * 16.0, stepTime + 7.0)) - 0.5) * 0.11;
    return exp(-abs(p.x - path) * 240.0) * spark;
}

float seaCaustics(vec2 pixel) {
    vec2 p = pixel * mat2(0.061, 0.019, -0.027, 0.050);
    float time = uMaterialTime * 0.66;
    float waves = sin(p.x + 1.65 * sin(p.y * 0.71 + time)) * sin(p.y + 1.48 * cos(p.x * 0.58 - time * 1.31));
    return pow(1.0 - abs(waves), 8.0);
}

float arcaneSigils(vec2 pixel) {
    vec2 cell = floor(pixel / 66.0);
    vec2 p = fract(pixel / 66.0) - 0.5;
    float phase = hash(cell) * 6.283;
    float angle = uMaterialTime * 0.32 + phase;
    p = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p;
    float diamond = abs(p.x) + abs(p.y);
    float symbol = 1.0 - smoothstep(0.007, 0.024, abs(diamond - 0.225));
    symbol += (1.0 - smoothstep(0.006, 0.022, abs(length(p) - 0.163))) * 0.65;
    float pulse = pow(max(0.0, sin(uMaterialTime * 0.93 + phase)), 4.0);
    return symbol * pulse;
}

float eclipseCorona(vec2 point) {
    float angle = uMaterialTime * 0.52;
    vec2 direction = vec2(cos(angle), sin(angle));
    float radius = length(point);
    float crescent = smoothstep(0.85, 1.07, length(point + direction * 0.22));
    float corona = exp(-abs(radius - 1.0) * 8.5);
    float rays = 0.68 + 0.32 * sin(atan(point.y, point.x) * 17.0 - angle * 4.0);
    return corona * (0.18 + 0.82 * crescent) * rays;
}

float frostCrystal(vec2 point) {
    vec2 cell = floor(point / 46.0);
    vec2 center = vec2(hash(cell), hash(cell + 13.0)) * 0.38 + 0.31;
    vec2 p = fract(point / 46.0) - center;
    float phase = hash(cell + 51.0) * 6.283;
    float distance = length(p);
    float angle = atan(p.y, p.x);
    float growth = 0.08 + 0.17 * (0.5 + 0.5 * sin(uMaterialTime * 1.35 + phase));
    float arms = 1.0 - smoothstep(0.004, 0.023, abs(sin(angle * 3.0 + phase)) * distance);
    float branches = 1.0 - smoothstep(0.006, 0.022, abs(sin(angle * 6.0 + phase * 2.0)) * distance);
    float twig = (1.0 - smoothstep(0.008, 0.027, abs(distance - growth * 0.60))) * branches;
    return max(arms * (1.0 - smoothstep(growth - 0.045, growth, distance)), twig * 0.72);
}

float mercuryReflection(vec2 point) {
    float phase = point.x * 0.031 + point.y * 0.057 - uMaterialTime * 1.36;
    float folds = sin(point.y * 0.034 + uMaterialTime * 0.53) * 1.53 + sin(point.x * 0.015 - uMaterialTime * 0.68);
    float band = abs(sin(phase + folds));
    return band * 0.23 + pow(band, 16.0) * 0.77;
}

void main() {
    float coverage = 1.0;
    vec4 color = vec4(1.0);
    float materialMix = 0.0;
    vec3 reflectedLight = vec3(0.0);
    if (style.w > 6.5 && style.z > 1.5) {
        coverage = windowRevealEdge(pixel - burn.yz, burn.x);
    } else if (style.w > 6.5 && style.z > 0.5) {
        vec2 local = (pixel - shape.xy) / shape.zw;
        float distance = dot(local, local);
        coverage = exp(-distance * 2.6) * (1.0 - smoothstep(0.37, 1.0, distance));
    } else if (style.w > 6.5) {
        vec2 local = pixel - burn.yz;
        float edge = burnDistance(local, burn.x);
        float safety = smoothstep(-13.0, 7.0, local.x) * smoothstep(-13.0, 7.0, style.x - local.x);
        float t = shape.x * 11.0;
        float flow = local.x + sin(edge * 0.09 + t) * (3.0 + max(0.0, edge) * 0.12);
        float billow = noise(vec2(flow * 0.074, edge * 0.035 - t));
        float detail = noise(vec2(flow * 0.163 + t * 0.24, edge * 0.08 - t * 1.9));
        float heat = billow * 0.62 + detail * 0.38;
        float tip = 11.0 + 53.0 * noise(vec2(local.x * 0.073, t * 0.45));
        float flame = smoothstep(-6.0, 4.0, edge) * (1.0 - smoothstep(6.0, tip, edge))
            * smoothstep(0.22, 0.76, heat - edge * 0.002);
        float coal = exp(-abs(edge) * 0.2) * (0.24 + heat * 0.61);
        float core = min(1.0, exp(-abs(edge - 2.0) * 0.19) * (0.4 + heat * 0.95) + flame * heat * 0.4);
        color.rgb = mix(vec3(0.98, 0.20, 0.025), vec3(1.0, 0.93, 0.56), core);
        coverage = min(1.0, flame * 0.94 + coal + core * 0.36) * style.y * safety;
    } else if (style.w > 5.5) {
        vec2 halfSize = (shape.zw - shape.xy) * 0.5;
        vec2 point = pixel - (shape.xy + halfSize);
        float d = roundedDistance(pixel, shape.xy + halfSize, halfSize, style.x);
        vec2 p = point / max(halfSize, vec2(1.0));
        float edge = abs(d);
        if (style.y < 0.5) {
            if (d < -5.0 || d > 0.5) discard;
            float sweep = pow(max(0.0, cos(atan(p.y, p.x) - uRimPhase)), 5.0);
            float line = 1.0 - smoothstep(0.35, 1.3, max(0.0, -d));
            float halo = exp(-edge * 0.85) * (1.0 - smoothstep(3.0, 5.0, edge));
            coverage = (1.0 - smoothstep(-0.5, 0.5, d)) * min(1.0, line * (0.36 + sweep * 0.52) + halo * sweep * 0.24);
        } else if (style.y < 1.5) {
            if (edge > 19.0) discard;
            float upward = (shape.y - pixel.y) * 0.09;
            vec2 flow = vec2((pixel.x - shape.x) * 0.11 + sin(upward) * 0.36, upward - uMaterialTime * 3.9);
            float plume = noise(flow) * 0.67 + noise(flow * 2.2 + 5.0) * 0.33;
            float crown = smoothstep(0.3, 0.95, -p.y) * (1.0 - smoothstep(0.95, 1.1, abs(p.x)));
            float flame = smoothstep(0.14, 0.64, plume - max(0.0, d) * 0.037) * crown * step(0.0, d);
            color.rgb = mix(vec3(0.97, 0.24, 0.12), vec3(1.0, 0.98, 0.58), smoothstep(0.28, 0.8, plume));
            float coal = exp(-edge * 0.35) * (0.18 + plume * 0.42);
            coverage = (max(flame * 0.93, coal) + (1.0 - smoothstep(0.0, 1.6, edge)) * 0.25) * style.z;
        } else if (style.y < 2.5) {
            if (edge > 17.0) discard;
            float pulse = 0.73 + 0.27 * sin(uMaterialTime * 2.05 + atan(p.y, p.x) * 2.0);
            float core = 1.0 - smoothstep(0.3, 1.65, edge);
            float bloom = exp(-edge * 0.23) * (1.0 - smoothstep(11.0, 17.0, edge));
            color.rgb = mix(vec3(0.25, 0.72, 1.0), vec3(0.87, 1.0, 1.0), core);
            coverage = (core * 0.77 + bloom * 0.44 * pulse) * style.z;
        } else if (style.y < 3.5) {
            if (edge > 11.0) discard;
            color.rgb = prism(p * 0.6);
            float line = 1.0 - smoothstep(0.25, 1.75, edge);
            float spill = exp(-edge * 0.36) * (1.0 - smoothstep(7.0, 11.0, edge));
            coverage = (line * 0.83 + spill * 0.32) * style.z;
        } else {
            if (edge > 14.0) discard;
            float core = 1.0 - smoothstep(0.3, 1.8, edge);
            float halo = exp(-edge * 0.27) * (1.0 - smoothstep(9.0, 14.0, edge));
            float accent = 0.55;
            if (style.y < 4.5) {
                float wave = 0.5 + 0.5 * sin(p.x * 3.6 - p.y * 1.7 + uMaterialTime * 0.8);
                color.rgb = mix(vec3(0.52, 0.38, 1.0), vec3(0.19, 1.0, 0.76), wave);
                accent = 0.45 + wave * 0.55;
            } else if (style.y < 5.5) {
                float cracks = noise(vec2(atan(p.y, p.x) * 22.0, uMaterialTime * 2.8));
                color.rgb = mix(vec3(0.29, 0.39, 1.0), vec3(0.88, 0.84, 1.0), cracks);
                accent = 0.35 + 0.65 * smoothstep(0.3, 0.8, cracks);
            } else if (style.y < 6.5) {
                float corner = smoothstep(0.79, 0.99, min(abs(p.x), abs(p.y)));
                color.rgb = mix(vec3(0.26, 0.64, 0.95), vec3(0.75, 0.94, 1.0), corner);
                accent = 0.36 + corner * 0.64;
            } else if (style.y < 7.5) {
                float glint = pow(max(0.0, sin((point.x + point.y * 0.75) * 0.031 - uMaterialTime * 1.25)), 18.0);
                color.rgb = mix(vec3(0.63, 0.33, 0.14), vec3(1.0, 0.82, 0.47), glint);
                accent = 0.48 + 0.52 * glint;
            } else if (style.y < 8.5) {
                float caustic = seaCaustics(point);
                color.rgb = mix(vec3(0.05, 0.54, 0.64), vec3(0.48, 1.0, 0.86), caustic);
                accent = 0.41 + caustic * 0.59;
            } else if (style.y < 9.5) {
                float angle = atan(p.y, p.x);
                float comet = pow(max(0.0, cos(angle * 2.0 + uMaterialTime * 1.46)), 12.0);
                color.rgb = mix(vec3(0.45, 0.19, 0.78), vec3(0.95, 0.69, 1.0), comet);
                accent = 0.46 + comet * 0.54;
            } else if (style.y < 10.5) {
                float angle = atan(p.y, p.x) - uMaterialTime * 0.72;
                float flare = pow(max(0.0, cos(angle)), 6.0);
                color.rgb = mix(vec3(0.52, 0.12, 0.28), vec3(1.0, 0.73, 0.36), flare);
                accent = 0.35 + flare * 0.65;
            } else if (style.y < 11.5) {
                float crystal = frostCrystal(point);
                float glint = pow(max(0.0, cos(point.x * 0.029 + point.y * 0.053 - uMaterialTime * 1.85)), 16.0);
                color.rgb = mix(vec3(0.30, 0.63, 0.9), vec3(0.9, 0.99, 1.0), max(crystal, glint));
                accent = 0.56 + 0.44 * max(crystal, glint);
            } else {
                float reflection = mercuryReflection(point);
                color.rgb = mix(vec3(0.25, 0.36, 0.55), vec3(0.95, 0.99, 1.0), reflection);
                accent = 0.44 + reflection * 0.56;
            }
            coverage = (core * accent + halo * (0.12 + accent * 0.28)) * style.z;
        }
        coverage = min(coverage, 1.0);
    } else if (style.w > 4.5) {
        vec2 size = shape.zw - shape.xy;
        vec2 local = pixel - shape.xy;
        float d = roundedDistance(pixel, shape.xy + size * 0.5, size * 0.5, style.x);
        float grain = hash(floor(local * 0.9)) - 0.5;
        float sheen = 1.16 - 0.30 * clamp(local.y / max(1.0, size.y), 0.0, 1.0);
        color.rgb = vec3(sheen + grain * style.y);
        coverage = (1.0 - smoothstep(-0.5, 0.5, d)) * (0.93 + grain * style.y);
        float blend = 0.0;
        vec3 light = vec3(0.0);
        if (style.z > 11.5) {
            float reflection = mercuryReflection(local);
            float brushed = hash(vec2(0.0, floor(local.y))) * 0.075;
            light = mix(vec3(0.19, 0.24, 0.35), vec3(0.59, 0.71, 0.87), reflection);
            blend = 0.045 + reflection * 0.35 + brushed;
        } else if (style.z > 10.5) {
            float crystal = frostCrystal(local);
            float edge = exp(min(0.0, d) * 0.048);
            light = mix(vec3(0.13, 0.37, 0.58), vec3(0.52, 0.82, 0.96), crystal);
            blend = 0.065 + crystal * (0.14 + edge * 0.37) + edge * 0.16;
        } else if (style.z > 9.5) {
            vec2 center = vec2(size.x * 0.56, size.y * 0.54);
            float corona = eclipseCorona((local - center) / max(11.0, min(size.x, size.y) * 0.36));
            float haze = noise(local * 0.015 + vec2(uMaterialTime * 0.12, 0.0));
            light = mix(vec3(0.32, 0.07, 0.22), vec3(0.95, 0.35, 0.14), corona);
            blend = haze * 0.10 + corona * 0.47;
        } else if (style.z > 8.5) {
            float sigil = arcaneSigils(local);
            float vapor = noise(local * 0.014 + vec2(uMaterialTime * 0.16, -uMaterialTime * 0.085));
            light = mix(vec3(0.26, 0.09, 0.43), vec3(0.65, 0.35, 0.89), sigil);
            blend = 0.084 + 0.12 * vapor + 0.35 * sigil;
        } else if (style.z > 7.5) {
            vec2 drift = local + vec2(sin(local.y * 0.035 + uMaterialTime) * 4.0, uMaterialTime * 12.0);
            vec2 cell = floor(drift / 33.0);
            vec2 offset = vec2(hash(cell), hash(cell + 14.0)) * 0.68 + 0.16;
            float bubble = 1.0 - smoothstep(0.045, 0.083, length(fract(drift / 33.0) - offset));
            float caustic = seaCaustics(local);
            light = mix(vec3(0.04, 0.32, 0.54), vec3(0.17, 0.77, 0.71), caustic);
            blend = 0.07 + caustic * 0.24 + bubble * step(0.78, hash(cell + 51.0)) * 0.43;
        } else if (style.z > 6.5) {
            float lightBand = pow(max(0.0, sin((local.x + local.y * 0.75) * 0.023 - uMaterialTime * 0.85)), 12.0);
            light = vec3(0.7, 0.4, 0.17);
            blend = 0.11 * lightBand;
        } else if (style.z > 5.5) {
            vec2 grid = abs(fract(local / 19.0 - 0.5) - 0.5) * 19.0;
            vec2 major = abs(fract(local / 76.0 - 0.5) - 0.5) * 76.0;
            float lines = (1.0 - smoothstep(0.25, 1.0, min(grid.x, grid.y))) * 0.19;
            lines += (1.0 - smoothstep(0.35, 1.2, min(major.x, major.y))) * 0.16;
            float scanY = fract(0.16 + uMaterialTime * 0.175) * size.y;
            float scan = exp(-abs(local.y - scanY) * 0.26) * 0.19;
            light = vec3(0.20, 0.57, 0.88);
            blend = 0.025 + lines + scan;
        } else if (style.z > 4.5) {
            vec2 point = local / max(size, vec2(1.0));
            float bolt = lightning(point);
            float clouds = noise(point * vec2(6.0, 3.0) + vec2(uMaterialTime * 0.29, 0.0));
            light = mix(vec3(0.22, 0.24, 0.59), vec3(0.65, 0.73, 1.0), bolt);
            blend = 0.20 * clouds + 0.35 * bolt * (1.0 - smoothstep(0.02, 0.89, point.y));
        } else if (style.z > 3.5) {
            vec2 point = local / max(size, vec2(1.0));
            float curtain = auroraRibbon(point);
            light = mix(vec3(0.37, 0.27, 0.86), vec3(0.08, 0.80, 0.57),
                0.5 + 0.5 * sin(point.x * 6.3 - uMaterialTime * 0.45));
            blend = 0.075 + 0.42 * curtain;
        } else if (style.z > 2.5) {
            vec2 location = local / max(size, vec2(1.0));
            light = prism(location) * vec3(0.53, 0.53, 0.67);
            blend = 0.26 + 0.13 * sin(location.x * 4.7 - location.y * 3.6 + uMaterialTime * 0.6);
        } else if (style.z > 1.5) {
            light = vec3(0.08, 0.27, 0.45);
            blend = 0.25 * exp(d * 0.072);
        } else if (style.z > 0.5) {
            light = vec3(1.0, 0.24, 0.071);
            blend = 0.28 * exp(-local.y * 0.043) * (0.34 + 0.66 * noise(vec2(local.x * 0.065, uMaterialTime * 1.9)));
        }
        if (blend > 0.0) {
            materialMix = blend;
            reflectedLight = light;
        }
    } else if (style.w > 3.5) {
        vec2 d = (pixel - shape.xy) / shape.zw;
        float sweep = fract(atan(d.x, -d.y) / 6.28318530718 + 1.0);
        coverage = style.y > 0.5 ? step(1.0 - style.x, sweep) : step(sweep, style.x);
        float distance = roundedDistance(pixel, shape.xy, shape.zw, style.z);
        coverage *= 1.0 - smoothstep(-0.5, 0.5, distance);
    } else if (style.w > 2.5) {
        vec2 coord = vec2(uv.x, 1.0 - uv.y);
        ${imageSamples}
        if (style.z > 0.0) {
            float d = roundedDistance(pixel, shape.xy, shape.zw, style.z);
            coverage = 1.0 - smoothstep(-0.5, 0.5, d);
        }
    } else if (style.w > 1.5) {
        vec2 segment = shape.zw - shape.xy;
        vec2 p = pixel - shape.xy;
        float t = clamp(dot(p, segment) / max(dot(segment, segment), 0.001), 0.0, 1.0);
        coverage = 1.0 - smoothstep(-0.5, 0.5, length(p - segment * t) - style.x);
    } else if (style.w > 1.125) {
        vec2 halfSize = (shape.zw - shape.xy) * 0.5;
        vec2 center = shape.xy + halfSize;
        float edge = roundedDistance(pixel, center, halfSize, style.x);
        float distance = roundedDistance(pixel, center + vec2(0.0, style.y), halfSize, style.x) / style.z;
        float magnitude = abs(distance);
        float tail = 0.5 * exp(-0.72 * magnitude * magnitude - 0.63 * magnitude);
        coverage = (distance < 0.0 ? 1.0 - tail : tail) * smoothstep(-0.5, 0.5, edge);
    } else if (style.w > 0.5) {
        float d = roundedDistance(pixel, (shape.xy + shape.zw) * 0.5, (shape.zw - shape.xy) * 0.5, style.x);
        coverage = 1.0 - smoothstep(-0.5, style.z, d);
        if (style.y > 0.0) coverage *= smoothstep(-style.y - 0.5, -style.y + 0.5, d);
    } else {
        color = texture2D(uMainSampler[0], vec2(uv.x, 1.0 - uv.y));
    }
    if (windowRadius != 0.0) {
        float d = roundedDistance(pixel, windowBounds.xy, windowBounds.zw, abs(windowRadius) - 1.0);
        float inside = 1.0 - smoothstep(-0.5, 0.5, d);
        coverage *= windowRadius > 0.0 ? inside : 1.0 - inside;
    }
    if (hasWindowMask(burn.x) && style.w < 6.5) coverage *= windowMaskCoverage(pixel - burn.yz, burn.x);
    gl_FragColor = color * vec4(tint.rgb * tint.a, tint.a) * coverage;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, reflectedLight * gl_FragColor.a, materialMix);
}
`;
}

export function createVentanaBatch(scene: Phaser.Scene, inDisplayList = true, textureKey = 'phaser.ventana', counters?: VentanaCounters,
    textFormatter = plainTextFormatter) {
    const textures = scene.textures;
    const atlas = textures.createCanvas(textureKey, ATLAS_WIDTH, ATLAS_HEIGHT);
    if (!atlas) throw new Error('Could not create the Phaser Ventana atlas');
    const context = atlas.getContext();
    const atlasTexture = atlas.get().glTexture;

    const layer = scene.add.spriteGPULayer(atlas, 0);
    if (!inDisplayList) layer.removeFromDisplayList();
    const old = layer.submitterNode;
    const renderer = scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    const imageSlots = Math.min(MAX_IMAGE_SLOTS, renderer.gl.getParameter(renderer.gl.MAX_TEXTURE_IMAGE_UNITS) - 2);
    renderer.deleteBuffer(old.instanceBufferLayout.buffer);
    renderer.deleteBuffer(old.vertexBufferLayout.buffer);
    const node = new Phaser.Renderer.WebGL.RenderNodes.SubmitterSpriteGPULayer(renderer.renderNodes, {
        name: 'VentanaSubmitter', shaderName: 'Ventana',
        shaderFeatures: [], shaderAdditions: [], vertexSource: VERTEX, fragmentSource: fragmentSource(imageSlots),
        instanceBufferLayout: { usage: 'DYNAMIC_DRAW', instanceDivisor: 1, layout: [
            { name: 'inRect', size: 4 }, { name: 'inUv', size: 4 }, { name: 'inColor', size: 4 },
            { name: 'inShape', size: 4 }, { name: 'inStyle', size: 4 },
            { name: 'inWindowBounds', size: 4 }, { name: 'inWindowRadius', size: 1 },
            { name: 'inWindowMotion', size: 4 },
            { name: 'inWindowEffect', size: 4 },
        ] },
    } as unknown as Phaser.Types.Renderer.WebGL.RenderNodes.SubmitterSpriteGPULayerConfig, layer);
    layer.submitterNode = node;
    (layer.defaultRenderNodes as Record<string, unknown>)['Submitter'] = node;
    (layer.renderNodeData as Record<string, unknown>)[node.name] = {};
    layer.resize(128);

    let count = 0;
    let low = Number.POSITIVE_INFINITY;
    let high = 0;
    let capacity = 128;
    let atlasDirty = false;
    let quads = node.instanceBufferLayout.buffer.viewF32!;
    const next = new Float32Array(QUAD_FLOATS);
    const glyphs: AtlasRegion[] = [];
    const titles = new Map<string, { frame: AtlasRegion; width: number; ends: number[] }>();
    const ellipsis = region(958, 824, 16, 48);
    const surfaceOrigin = new Float32Array(2);
    const windowOrigin = new Float32Array(2);
    const windowAxes = new Float32Array([1, 0, 0, 1]);
    const imageUnits = new Int32Array(imageSlots);
    const imageRegion = { u: 0, v: 0, width: 1, height: 1 };
    const images = new Map<HTMLCanvasElement, { texture: Texture; revision: number }>();
    const textureSlots = new Map<Texture, number>();
    let windowSpace = 0;
    let opacity = 1;
    let fontReady = false;
    let destroyed = false;
    let animateRim = false;
    let wobbleBounds: Bounds | undefined;
    let wobblePoints: Float32Array | undefined;
    const wobblePlane = new Float32Array(4);

    const setupUniforms = node.setupUniforms;
    node.setupUniforms = function (drawingContext) {
        setupUniforms.call(this, drawingContext);
        this.programManager.setUniform('uSurfaceOrigin', surfaceOrigin);
        this.programManager.setUniform('uWindowAxes', windowAxes);
        this.programManager.setUniform('uWindowOrigin', windowOrigin);
        this.programManager.setUniform('uRimPhase', animateRim ? (performance.now() % 6200) * (2 * Math.PI / 6200) - 2 : -2);
        this.programManager.setUniform('uMaterialTime', animateRim ? performance.now() / 1000 : 0);
        if (wobblePoints) {
            this.programManager.setUniform('uWobbleBounds', wobblePlane);
            this.programManager.setUniform('uWobblePoints[0]', wobblePoints);
        }
        for (const [texture, slot] of textureSlots) renderer.glTextureUnits.bind(texture, slot + 2, false, false);
        this.programManager.setUniform('uImages[0]', imageUnits);
    };

    function region(x: number, y: number, width: number, height: number): AtlasRegion {
        return { u: x / ATLAS_WIDTH, v: y / ATLAS_HEIGHT, width: width / ATLAS_WIDTH, height: height / ATLAS_HEIGHT };
    }

    function prepareFont() {
        if (fontReady) return;
        fontReady = true;
        context.save();
        context.fillStyle = '#fff';
        context.fillRect(1000, 0, 6, 6);
        const scale = 2;
        const width = GLYPH_WIDTH * scale, height = GLYPH_HEIGHT * scale;
        context.font = '26px monospace';
        context.textBaseline = 'middle';
        context.textAlign = 'center';
        const characters = Array.from({ length: 95 }, (_, index) => String.fromCharCode(index + 32))
            .concat([...'×÷−→≈≥≤±·–—’‘“”⁄⁻√∞…µ°ÀÁÄÉÈÊÍÓÖÚÜÑàáäéèêíóöúüñ']);
        for (const [index, character] of characters.entries()) {
            const x = (index % 48) * (width + 4) + 2;
            const y = 714 + Math.floor(index / 48) * (height + 4);
            context.fillText(character, x + width / 2, y + height / 2, width);
            glyphs[character.codePointAt(0)!] = region(x, y, width, height);
        }
        context.font = '500 26px Inter, system-ui, sans-serif';
        context.textAlign = 'left';
        context.fillStyle = 'rgba(255,255,255,.85)';
        context.fillText(ELLIPSIS, 958, 848, 16);
        context.restore();
        atlasDirty = true;
    }

    function submit(x: number, y: number, width: number, height: number, texture: AtlasRegion,
        rgba: number, clip: Bounds | undefined, x0 = 0, y0 = 0, x1 = 0, y1 = 0,
        radius = 0, stroke = 0, feather = 0, mode = 0): void {
        const left = clip ? Math.max(x, clip.x) : x;
        const top = clip ? Math.max(y, clip.y) : y;
        const right = clip ? Math.min(x + width, clip.x + clip.width) : x + width;
        const bottom = clip ? Math.min(y + height, clip.y + clip.height) : y + height;
        if (right <= left || bottom <= top) return;
        next[8] = (rgba >>> 24) / 255;
        next[9] = ((rgba >>> 16) & 255) / 255;
        next[10] = ((rgba >>> 8) & 255) / 255;
        next[11] = (rgba & 255) / 255 * opacity;
        next[12] = x0;
        next[13] = y0;
        next[14] = x1;
        next[15] = y1;
        next[16] = radius;
        next[17] = stroke;
        next[18] = feather;
        next[19] = mode + windowSpace;
        const du = texture.width / width, dv = texture.height / height;
        const bounds = wobbleBounds;
        if (!bounds || mode === 3 && radius !== 0) {
            writeQuad(left, top, right, bottom, texture.u + (left - x) * du, texture.v + (top - y) * dv, du, dv);
            return;
        }
        const stepX = bounds.width / WOBBLE_DIVISIONS, stepY = bounds.height / WOBBLE_DIVISIONS;
        for (let row = top; row < bottom;) {
            const rowEnd = wobbleTileEnd(row, bottom, bounds.y, stepY);
            for (let column = left; column < right;) {
                const columnEnd = wobbleTileEnd(column, right, bounds.x, stepX);
                writeQuad(column, row, columnEnd, rowEnd, texture.u + (column - x) * du, texture.v + (row - y) * dv, du, dv);
                column = columnEnd;
            }
            row = rowEnd;
        }
    }

    function wobbleTileEnd(start: number, end: number, origin: number, step: number): number {
        const edge = Math.max(0, Math.floor((start - origin) / step + 0.0001) + 1);
        return step > 0 && edge <= WOBBLE_DIVISIONS ? Math.min(end, origin + edge * step) : end;
    }

    function writeQuad(left: number, top: number, right: number, bottom: number, u: number, v: number, du: number, dv: number): void {
        const index = count++;
        if (index === capacity) {
            capacity *= 2;
            layer.resize(capacity);
            quads = node.instanceBufferLayout.buffer.viewF32!;
            low = 0;
        }
        const base = index * QUAD_FLOATS;
        next[0] = left;
        next[1] = top;
        next[2] = right - left;
        next[3] = bottom - top;
        next[4] = u;
        next[5] = v;
        next[6] = (right - left) * du;
        next[7] = (bottom - top) * dv;
        for (let field = 0; field < QUAD_FLOATS; field++) {
            if (quads[base + field] === next[field]) continue;
            quads.set(next, base);
            low = Math.min(low, index);
            high = index + 1;
            break;
        }
    }

    const white = region(1002, 2, 1, 1);
    function quad(x: number, y: number, width: number, height: number, texture: AtlasRegion, rgba = 0xffffffff, clip?: Bounds): void {
        submit(x, y, width, height, texture, rgba, clip);
    }

    function sweep(bounds: Bounds, fraction: number, reverse: boolean, radius: number, color: number, clip?: Bounds): void {
        if (fraction <= 0) return;
        const { x, y, width, height } = bounds;
        submit(x, y, width, height, white, color, clip, x + width / 2, y + height / 2, width / 2, height / 2,
            Math.min(1, fraction), Number(reverse), radius, 4);
    }

    function drawTexture(texture: Texture, bounds: Bounds, options?: ImagePaintOptions): void {
        let slot = textureSlots.get(texture);
        if (slot === undefined) {
            slot = textureSlots.size;
            if (slot === imageUnits.length) throw new RangeError(`Phaser Ventana supports ${imageUnits.length} image textures per batch`);
            textureSlots.set(texture, slot);
            imageUnits[slot] = slot + 2;
        }
        const { x, y, width, height } = bounds;
        const alpha = Math.round((options?.opacity ?? 1) * 255);
        const crop = options?.source;
        const region = crop ? { u: crop.x / texture.width, v: crop.y / texture.height,
            width: crop.width / texture.width, height: crop.height / texture.height } : imageRegion;
        submit(x, y, width, height, region, 0xffffff00 | alpha, options?.clip,
            x + width / 2, y + height / 2, width / 2, height / 2, options?.rotation ?? 0, slot,
            Math.min(options?.radius ?? 0, width / 2, height / 2), 3);
    }

    function image(source: HTMLCanvasElement, revision: number, bounds: Bounds, options?: ImagePaintOptions): void {
        if (!source.width || !source.height) return;
        let entry = images.get(source);
        if (counters && (!entry || entry.revision !== revision || entry.texture.width !== source.width || entry.texture.height !== source.height)) {
            counters.textureUploads++;
            counters.uploadedPixels += source.width * source.height;
            if (options?.text) counters.textUploads++;
        }
        if (!entry) {
            const { LINEAR, NEAREST, CLAMP_TO_EDGE, RGBA } = renderer.gl;
            const filter = options?.smooth ? LINEAR : NEAREST;
            const texture = renderer.createTexture2D(0, filter, filter, CLAMP_TO_EDGE, CLAMP_TO_EDGE, RGBA,
                source, source.width, source.height, true, false, true);
            entry = { texture, revision };
            images.set(source, entry);
        }
        const { texture } = entry;
        if (entry.revision !== revision || texture.width !== source.width || texture.height !== source.height) {
            texture.update(source, source.width, source.height, texture.flipY, texture.wrapS, texture.wrapT,
                texture.minFilter, texture.magFilter, texture.format);
            entry.revision = revision;
        }
        drawTexture(texture, bounds, options);
    }

    function renderTexture(render: (renderer: Renderer) => Texture | undefined, bounds: Bounds, clip?: Bounds): void {
        const texture = render(renderer);
        if (texture) drawTexture(texture, bounds, { clip });
    }

    function textureFrame(frame: Phaser.Textures.Frame, bounds: Bounds, opacity: number): boolean {
        const texture = frame.glTexture;
        if (!texture || (!textureSlots.has(texture) && textureSlots.size >= imageUnits.length)) return false;
        drawTexture(texture, bounds, { opacity, source: {
            x: frame.cutX, width: frame.cutWidth,
            y: texture.flipY ? frame.cutY : texture.height - frame.cutY,
            height: texture.flipY ? frame.cutHeight : -frame.cutHeight,
        } });
        return true;
    }

    function roundedShadow(bounds: Bounds, radius: number, y: number, blur: number, color: number, clip?: Bounds): void {
        const sigma = Math.max(0.5, blur * 0.5);
        const spread = Math.ceil(3 * sigma);
        const padY = spread + Math.abs(y);
        submit(bounds.x - spread, bounds.y - padY, bounds.width + 2 * spread, bounds.height + 2 * padY,
            white, color, clip, bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height,
            Math.min(radius, bounds.width / 2, bounds.height / 2), y, sigma, 1.25);
    }

    function rounded(x: number, y: number, width: number, height: number, radius: number, color: number,
        clip?: Bounds, stroke = 0, feather = 0.5): void {
        const pad = Math.max(0, feather - 0.5);
        submit(x - pad, y - pad, width + pad * 2, height + pad * 2, white, color, clip,
            x, y, x + width, y + height, Math.min(radius, width * 0.5, height * 0.5), stroke, feather, 1);
    }

    function material(bounds: Bounds, radius: number, color: number, grain: number, effect?: VentanaMaterialEffect, clip?: Bounds): void {
        const { x, y, width, height } = bounds;
        submit(x, y, width, height, white, color, clip,
            x, y, x + width, y + height, Math.min(radius, width / 2, height / 2), grain, effect ? MATERIAL_MODE[effect] : 0, 5);
    }

    function rim(bounds: Bounds, radius: number, color: number, effect?: VentanaMaterialEffect, intensity = 1, clip?: Bounds): void {
        const { x, y, width, height } = bounds;
        const pad = effect ? 19 : 0;
        submit(x - pad, y - pad, width + pad * 2, height + pad * 2, white, color, clip,
            x, y, x + width, y + height, Math.min(radius, width / 2, height / 2), effect ? MATERIAL_MODE[effect] : 0, intensity, 6);
    }

    function line(x0: number, y0: number, x1: number, y1: number, thickness: number, color: number, clip?: Bounds): void {
        const pad = thickness * 0.5 + 0.5;
        submit(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.abs(x0 - x1) + pad * 2, Math.abs(y0 - y1) + pad * 2,
            white, color, clip, x0, y0, x1, y1, thickness * 0.5, 0, 0, 2);
    }

    function text(value: string, x: number, y: number, color: number, clip?: Bounds, scale = 1): void {
        for (const character of value) {
            if (clip && x >= clip.x + clip.width) break;
            if (character !== ' ') quad(x, y, GLYPH_WIDTH * scale, GLYPH_HEIGHT * scale,
                glyphs[character.codePointAt(0)!] ?? glyphs[63]!, color, clip);
            x += GLYPH_WIDTH * scale;
        }
    }

    function title(value: string, x: number, y: number, maxWidth: number, color?: number): void {
        if (!value || maxWidth <= 0) return;
        const key = color === undefined ? value : color + '\0' + value;
        let title = titles.get(key);
        if (!title && titles.size < 8) {
            const tx = titles.size % 2 * 464;
            const ty = 824 + Math.floor(titles.size / 2) * 50;
            context.save();
            context.translate(tx, ty);
            context.scale(2, 2);
            context.beginPath();
            context.rect(0, 0, TITLE_WIDTH, TITLE_HEIGHT);
            context.clip();
            context.font = '500 13px Inter, system-ui, sans-serif';
            context.fontKerning = 'none';
            context.letterSpacing = '0.26px';
            context.textAlign = 'left';
            context.textBaseline = 'middle';
            let width = 0;
            const ends: number[] = [];
            for (const segment of textFormatter.segments(value)) {
                context.fillStyle = segment.color ?? (color === undefined ? 'rgba(255,255,255,.85)' : `#${(color >>> 0).toString(16).padStart(8, '0')}`);
                context.fillText(segment.text, width, TITLE_HEIGHT * 0.5);
                let end = width;
                for (const character of segment.text) {
                    end += context.measureText(character).width;
                    if (end > TITLE_WIDTH) break;
                    ends.push(end);
                }
                width += context.measureText(segment.text).width;
                if (width > TITLE_WIDTH) break;
            }
            context.restore();
            title = { frame: region(tx, ty, TITLE_WIDTH * 2, TITLE_HEIGHT * 2), width, ends };
            titles.set(key, title);
            atlasDirty = true;
        }
        const plain = title ? '' : textFormatter.plain(value);
        const width = Math.min(TITLE_WIDTH, maxWidth);
        const truncated = (title?.width ?? plain.length * GLYPH_WIDTH) > width;
        const available = Math.max(0, width - (truncated ? 8 : 0));
        const textWidth = !truncated ? available : title ? title.ends.findLast(end => end <= available) ?? 0 :
            Math.floor(available / GLYPH_WIDTH) * GLYPH_WIDTH;
        const clip = { x, y, width: textWidth, height: TITLE_HEIGHT };
        if (title) quad(x, y, TITLE_WIDTH, TITLE_HEIGHT, title.frame, 0xffffffff, clip);
        else text(plain, x, y + 4, color ?? 0xffffffd9, clip);
        if (truncated) quad(x + textWidth, y, 8, TITLE_HEIGHT, ellipsis, color ?? 0xffffffff, { ...clip, width });
    }

    node.onRunBegin = () => {
        if (counters && count) {
            counters.draws++;
            counters.quads += count;
        }
        if (low < high) {
            const buffer = node.instanceBufferLayout.buffer;
            const start = low * QUAD_BYTES;
            buffer.bind();
            renderer.gl.bufferSubData(buffer.bufferType, start, buffer.viewU8.subarray(start, high * QUAD_BYTES));
            low = Number.POSITIVE_INFINITY;
            high = 0;
        }
        layer.clearAllSegmentsNeedUpdate();
    };

    return {
        context,
        region,
        prepareFont,
        white,
        glyph: (code: number) => glyphs[code] ?? glyphs[63]!,
        setProjection(x: number, y: number, view: DOMMatrixReadOnly) {
            surfaceOrigin[0] = x;
            surfaceOrigin[1] = y;
            windowOrigin[0] = view.e;
            windowOrigin[1] = view.f;
            windowAxes[0] = view.a;
            windowAxes[1] = view.b;
            windowAxes[2] = view.c;
            windowAxes[3] = view.d;
        },
        useWindowCoordinates(enabled: boolean) { windowSpace = enabled ? 8 : 0; },
        setRimMotion(enabled: boolean) { animateRim = enabled; },
        setWindowMotion(scale: number, x: number, y: number, alpha: number, scaleY = scale) {
            next[25] = scale;
            next[26] = scaleY;
            next[27] = x;
            next[28] = y;
            opacity = alpha;
        },
        setWindowWobble(bounds?: Bounds, wobble?: WindowWobble) {
            wobbleBounds = bounds;
            next[29] = wobble ? 1 : 0;
            if (bounds && wobble) {
                wobblePlane[0] = bounds.x;
                wobblePlane[1] = bounds.y;
                wobblePlane[2] = bounds.width;
                wobblePlane[3] = bounds.height;
                wobblePoints = wobble.points;
            }
        },
        setWindowMask(front = NO_WINDOW_BURN, x = 0, y = 0) {
            next[30] = front;
            next[31] = x;
            next[32] = y;
        },
        burnEdge({ x, y, width, height }: Bounds, front: number, progress: number) {
            const intensity = windowBurnIntensity(height, front);
            if (intensity <= 0) return;
            submit(x - 14, y + front - 81, width + 28, 103, white, 0xffffffff, undefined, progress, 0, 0, 0, width, intensity, 0, 7);
        },
        burnParticle(x: number, y: number, rx: number, ry: number, color: number) {
            submit(x - rx, y - ry, rx * 2, ry * 2, white, color, undefined, x, y, rx, ry, 0, 0, 1, 7);
        },
        revealEdge({ x, y, width, height }: Bounds, color: number) {
            submit(x, y, width, height, white, color, undefined, 0, 0, 0, 0, 0, 0, 2, 7);
        },
        clipToWindow(bounds?: Bounds, radius = 0, exclude = false) {
            if (bounds) {
                next[20] = bounds.x + bounds.width * 0.5;
                next[21] = bounds.y + bounds.height * 0.5;
                next[22] = bounds.width * 0.5;
                next[23] = bounds.height * 0.5;
            } else {
                next.fill(0, 20, 24);
            }
            next[24] = bounds ? (radius + 1) * (exclude ? -1 : 1) : 0;
        },
        draw(context: Phaser.Renderer.WebGL.DrawingContext) { node.run(context); },
        invalidateAtlas() { atlasDirty = true; },
        begin() {
            count = 0;
            wobbleBounds = undefined;
            wobblePoints = undefined;
            textureSlots.clear();
            next[25] = next[26] = 1;
            next.fill(0, 27, 33);
            next[30] = NO_WINDOW_BURN;
            imageUnits.fill(0);
        },
        quad,
        sweep,
        image,
        renderTexture,
        textureFrame,
        rounded,
        roundedShadow,
        material,
        rim,
        line,
        text,
        title,
        finish() {
            for (const [source, entry] of images) {
                if (textureSlots.has(entry.texture)) continue;
                renderer.deleteTexture(entry.texture);
                images.delete(source);
            }
            if (atlasDirty) {
                atlasDirty = false;
                const { flipY, wrapS, wrapT, format } = atlasTexture;
                const { LINEAR } = renderer.gl;
                atlasTexture.update(context.canvas, ATLAS_WIDTH, ATLAS_HEIGHT, flipY, wrapS, wrapT, LINEAR, LINEAR, format);
                if (counters) {
                    counters.textureUploads++;
                    counters.textUploads++;
                    counters.uploadedPixels += ATLAS_WIDTH * ATLAS_HEIGHT;
                }
            }
            layer.memberCount = count;
        },
        destroy() {
            if (destroyed) return;
            destroyed = true;
            for (const { texture } of images.values()) renderer.deleteTexture(texture);
            images.clear();
            textureSlots.clear();
            if (layer.scene?.sys.updateList) layer.destroy();
            else layer.removeAllListeners();
            textures.remove(atlas);
        },
    };
}

export type VentanaBatch = ReturnType<typeof createVentanaBatch>;
