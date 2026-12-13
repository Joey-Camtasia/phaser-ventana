// src/Backdrop.ts
import * as Phaser from "phaser";

// src/WindowBurn.ts
var BURN_OVERSCAN = 56;
var NO_WINDOW_BURN = -100;
var WINDOW_BURN_DURATION = 650;
var WINDOW_BURN_MARGIN = 128;
var FIRE_SWEEP = 0.8;
function windowBurnFront(height, remaining) {
  return (height + 2 * BURN_OVERSCAN) * remaining - BURN_OVERSCAN;
}
function windowBurnIntensity(height, front) {
  return Math.min(1, (front + BURN_OVERSCAN) / 32, (height + BURN_OVERSCAN - front) / 32);
}
function burnRemaining(progress, revealing) {
  const sweep = Math.min(1, progress / FIRE_SWEEP);
  return revealing ? sweep : 1 - sweep;
}
function burnRevealProgress(height, front) {
  return (front + BURN_OVERSCAN) / (height + 2 * BURN_OVERSCAN) * FIRE_SWEEP;
}
function seed(index) {
  const value = Math.sin(index * 78.233 + 12.9898) * 43758.5453;
  return value - Math.floor(value);
}
function paintWindowBurn(batch, bounds, front, progress, revealing) {
  const { x, y, width, height } = bounds;
  const lanes = Math.min(112, Math.max(20, Math.ceil(width / 6)));
  const spawnInterval = 0.19;
  for (let i = 0;i < lanes; i++) {
    const phase = seed(i + 1) * spawnInterval;
    const birth = Math.floor((progress + phase) / spawnInterval) * spawnInterval - phase;
    if (birth < 0.035 || birth > FIRE_SWEEP - 0.025)
      continue;
    const cycle = i + 151 * Math.round((birth + phase) / spawnInterval);
    const age = (progress - birth) / spawnInterval;
    const source = windowBurnFront(height, burnRemaining(birth, revealing));
    const drift = seed(cycle + 21) - 0.5;
    const px = x + width * (i + seed(cycle + 7)) / lanes + drift * age * 32;
    const py = y + source - age * (28 + 71 * seed(cycle + 53));
    const fade = Math.min(1, age * 9) * (1 - age);
    if (i % 4 === 0) {
      const size = (12 + age * 25) * (0.65 + seed(cycle + 16) * 0.6);
      batch.burnParticle(px, py - 8, size, size * 0.88, 1009328640 | Math.round(110 * fade));
    }
    const spark = i % 5 === 0;
    const size = spark ? 1.1 + seed(cycle + 4) * 1.9 : 4 + seed(cycle + 4) * 10 * (1 - age * 0.55);
    const rgb = spark ? 4292842240 : age < 0.36 ? 4289801728 : 4014674432;
    batch.burnParticle(px, py, size, size * (spark ? 1.9 : 1.4), rgb | Math.round((spark ? 255 : 215) * fade));
  }
  batch.burnEdge(bounds, front, progress);
}
var WINDOW_BURN_SHADER = `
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

// src/WindowReveal.ts
var WINDOW_REVEAL_DURATION = { iris: 360, dissolve: 420 };
var IRIS_MASK = -128;
var DISSOLVE_MASK = -112;
function windowRevealMask(effect, visibility, bounds) {
  if (effect === "dissolve")
    return DISSOLVE_MASK - visibility;
  return IRIS_MASK - visibility * (Math.hypot(bounds.width, bounds.height) * 0.5 + 10);
}
function windowIrisRadius(mask) {
  return mask <= IRIS_MASK ? IRIS_MASK - mask : undefined;
}
var WINDOW_MASK_SHADER = `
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

// src/WindowWobble.ts
var WOBBLE_DIVISIONS = 9;
var POINTS_PER_AXIS = 4;
var SAMPLES_PER_AXIS = WOBBLE_DIVISIONS + 1;
function fraction(value) {
  return Math.max(0, Math.min(1, value));
}
function cubicWeights(t) {
  const rest = 1 - t;
  return [rest ** 3, 3 * t * rest ** 2, 3 * t ** 2 * rest, t ** 3];
}
var SAMPLE_WEIGHTS = Array.from({ length: SAMPLES_PER_AXIS }, (_, i) => cubicWeights(i / WOBBLE_DIVISIONS));
function createWindowWobble(width, height, grab) {
  const points = new Float32Array(POINTS_PER_AXIS * 4);
  const velocities = new Float32Array(points.length);
  const mesh = new Float32Array(SAMPLES_PER_AXIS * 4);
  const anchor = [fraction(grab.x / Math.max(1, width)), fraction(grab.y / Math.max(1, height))];
  const anchorWeights = anchor.map(cubicWeights);
  const anchorMass = anchorWeights.map((weights) => weights.reduce((sum, weight) => sum + weight * weight, 0));
  const limit = Math.min(32, Math.min(width, height) * 0.075);
  const extent = { left: 0, top: 0, right: 0, bottom: 0 };
  let time;
  let held = true;
  function constrainAnchor(values, axis, channel) {
    const weights = anchorWeights[axis];
    const index = axis * POINTS_PER_AXIS * 2 + channel;
    let error = 0;
    for (let i = 0;i < POINTS_PER_AXIS; i++)
      error += values[index + i * 2] * weights[i];
    error /= anchorMass[axis];
    for (let i = 0;i < POINTS_PER_AXIS; i++)
      values[index + i * 2] -= error * weights[i];
  }
  function constrain() {
    if (held)
      for (let axis = 0;axis < 2; axis++) {
        constrainAnchor(points, axis, 0);
        constrainAnchor(points, axis, 1);
        constrainAnchor(velocities, axis, 0);
        constrainAnchor(velocities, axis, 1);
      }
    let max = limit;
    for (const value of points)
      max = Math.max(max, Math.abs(value));
    if (max > limit) {
      for (let i = 0;i < points.length; i++) {
        points[i] *= limit / max;
        velocities[i] *= limit / max;
      }
    }
  }
  function displace(dx, dy) {
    for (let i = 0;i < points.length; i += 2) {
      const inertia = i < POINTS_PER_AXIS * 2 ? 0.4 : 0.6;
      points[i] -= dx * inertia;
      points[i + 1] -= dy * inertia;
    }
    constrain();
  }
  function advance(now) {
    const elapsed = time === undefined ? 0 : Math.min(32, Math.max(0, now - time));
    time = now;
    const steps = Math.max(1, Math.ceil(elapsed / 8));
    const dt = elapsed / steps / 1000;
    const damping = Math.exp(-10 * dt);
    for (let step = 0;step < steps; step++) {
      for (let i = 0;i < points.length; i++) {
        const cell = Math.floor(i / 2) % POINTS_PER_AXIS;
        const offset = points[i];
        const before = cell > 0 ? points[i - 2] - offset : 0;
        const after = cell < POINTS_PER_AXIS - 1 ? points[i + 2] - offset : 0;
        velocities[i] = (velocities[i] + ((before + after) * 420 - offset * 165) * dt) * damping;
      }
      for (let i = 0;i < points.length; i++)
        points[i] += velocities[i] * dt;
      constrain();
    }
    extent.left = extent.right = extent.top = extent.bottom = 0;
    let energy = 0;
    for (let i = 0;i < points.length; i++)
      energy = Math.max(energy, Math.abs(points[i]), Math.abs(velocities[i]) / 20);
    if (energy < 0.12) {
      points.fill(0);
      velocities.fill(0);
      mesh.fill(0);
      time = undefined;
      return false;
    }
    for (let axis = 0;axis < 2; axis++) {
      let left = 0, right = 0, top = 0, bottom = 0;
      for (let node = 0;node < SAMPLES_PER_AXIS; node++) {
        const weights = SAMPLE_WEIGHTS[node];
        const index = (axis * SAMPLES_PER_AXIS + node) * 2;
        let x = 0, y = 0;
        for (let i = 0;i < POINTS_PER_AXIS; i++) {
          const point = (axis * POINTS_PER_AXIS + i) * 2;
          x += points[point] * weights[i];
          y += points[point + 1] * weights[i];
        }
        mesh[index] = x;
        mesh[index + 1] = y;
      }
      const anchorX = held ? sample(axis, anchor[axis], 0) : 0;
      const anchorY = held ? sample(axis, anchor[axis], 1) : 0;
      for (let node = 0;node < SAMPLES_PER_AXIS; node++) {
        const i = (axis * SAMPLES_PER_AXIS + node) * 2;
        const x = mesh[i] - anchorX, y = mesh[i + 1] - anchorY;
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
  function sample(axis, position, channel) {
    const along = fraction(position) * WOBBLE_DIVISIONS;
    const cell = Math.min(Math.floor(along), WOBBLE_DIVISIONS - 1);
    const i = (axis * SAMPLES_PER_AXIS + cell) * 2 + channel;
    return mesh[i] + (mesh[i + 2] - mesh[i]) * (along - cell);
  }
  return {
    points: mesh,
    extent,
    displace,
    advance,
    release() {
      held = false;
    },
    offsetX(u, v) {
      return sample(0, u, 0) + sample(1, v, 0);
    },
    offsetY(u, v) {
      return sample(0, u, 1) + sample(1, v, 1);
    }
  };
}
var WINDOW_WOBBLE_SHADER = `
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

// src/Backdrop.ts
var DOWNSAMPLE = 4;
var BLUR_PAIRS = 16;
var CAPTURE_GRID = 64;
var PANEL_FLOATS = 13;
var FLOAT_BYTES = Float32Array.BYTES_PER_ELEMENT;
var QUAD_VERTEX = `#version 300 es
out vec2 uv;
void main() {
    uv = vec2(float(gl_VertexID >> 1), float(gl_VertexID & 1));
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;
var BLUR_FRAGMENT = `#version 300 es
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
var REDUCE_FRAGMENT = `#version 300 es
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
    get center() {
      return center;
    },
    get count() {
      return count;
    },
    update(next) {
      if (sigma === next)
        return;
      sigma = next;
      count = 0;
      let sum = 1;
      const radius = Math.min(BLUR_PAIRS * 2, Math.ceil(3 * sigma));
      const divisor = 2 * sigma * sigma;
      for (let distance = 1;distance <= radius; distance += 2) {
        const first = Math.exp(-(distance * distance) / divisor);
        const second = distance < radius ? Math.exp(-((distance + 1) ** 2) / divisor) : 0;
        const weight = first + second;
        if (!weight)
          break;
        pairs[count * 2] = distance + second / weight;
        pairs[count * 2 + 1] = weight;
        sum += 2 * weight;
        count++;
      }
      center = 1 / sum;
      for (let tap = 0;tap < count; tap++)
        pairs[tap * 2 + 1] *= center;
    }
  };
}
var GLASS_VERTEX = `#version 300 es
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
var GLASS_FRAGMENT = `#version 300 es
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
function createVentanaBackdrop2(renderer, theme, counters) {
  const gl = renderer.gl;
  if (typeof gl.blitFramebuffer !== "function" || theme.blur <= 0)
    return null;
  const blur = renderer.createProgram(QUAD_VERTEX, BLUR_FRAGMENT);
  const glass = renderer.createProgram(GLASS_VERTEX, GLASS_FRAGMENT);
  const panelBuffer = renderer.createVertexBuffer(new ArrayBuffer(8 * PANEL_FLOATS * FLOAT_BYTES), gl.DYNAMIC_DRAW);
  const Layout = Phaser.Renderer.WebGL.Wrappers.WebGLVertexBufferLayoutWrapper;
  const panelLayout = new Layout(renderer, {
    usage: gl.DYNAMIC_DRAW,
    count: 8,
    instanceDivisor: 1,
    layout: [
      { name: "inBounds", size: 4, type: gl.FLOAT, normalized: false },
      { name: "inRadius", size: 1, type: gl.FLOAT, normalized: false },
      { name: "inOpacity", size: 1, type: gl.FLOAT, normalized: false },
      { name: "inEffect", size: 4, type: gl.FLOAT, normalized: false },
      { name: "inRegion", size: 3, type: gl.FLOAT, normalized: false }
    ]
  }, panelBuffer);
  const blurVao = renderer.createVAO(blur, undefined, []);
  const glassVao = renderer.createVAO(glass, undefined, [panelLayout]);
  const resolved = new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 });
  const scratch = new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 });
  const attributes = gl.getContextAttributes();
  const multisampleFormat = attributes?.alpha ? gl.RGBA : gl.RGB;
  const multisampled = attributes?.antialias ? renderer.createTexture2D(0, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, multisampleFormat, undefined, 1, 1) : null;
  const reduce = multisampled ? renderer.createProgram(QUAD_VERTEX, REDUCE_FRAGMENT) : undefined;
  const reduceVao = reduce && renderer.createVAO(reduce, undefined, []);
  const half = !multisampled ? new Phaser.Renderer.WebGL.DrawingContext(renderer, { width: 1, height: 1 }) : undefined;
  const horizontalKernel = createKernel(), verticalKernel = createKernel();
  const step = new Float32Array(2);
  const view = new Float32Array(2);
  const crop = new Float32Array(4);
  let lastCount = 0;
  glass.setUniform("uSaturation", theme.saturation);
  function resize(target, width, height) {
    if (target.width !== width || target.height !== height)
      target.resize(width, height);
    const texture = target.texture;
    if (texture.minFilter !== gl.LINEAR || texture.wrapS !== gl.CLAMP_TO_EDGE) {
      texture.update(undefined, width, height, false, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, gl.RGBA);
    }
  }
  function blurInto(source, target, x, y, kernel) {
    step[0] = x;
    step[1] = y;
    blur.setUniform("uStep", step);
    blur.setUniform("uCenter", kernel.center);
    blur.setUniform("uKernel[0]", kernel.pairs);
    blur.setUniform("uCount", kernel.count);
    target.beginDraw();
    blur.bind();
    blurVao.bind();
    renderer.glTextureUnits.bind(source, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function draw(output, windows, viewWidth, viewHeight, cssWidth, cssHeight, coverViewport = false) {
    if (!output.useCanvas || !cssWidth || !cssHeight || gl.isContextLost())
      return;
    const { width, height } = output;
    const scaleX = width / viewWidth, scaleY = height / viewHeight;
    const blurX = theme.blur * width / cssWidth, blurY = theme.blur * height / cssHeight;
    let left = viewWidth, top = viewHeight, right = 0, bottom = 0;
    let count = 0;
    const maxPanels = coverViewport ? 1 : windows.reduce((total, window) => total + 1 + window.elementBackdrops.length, WOBBLE_DIVISIONS ** 2 - 1);
    if (maxPanels * PANEL_FLOATS * FLOAT_BYTES > panelBuffer.viewF32.byteLength) {
      panelBuffer.resize(maxPanels * 2 * PANEL_FLOATS * FLOAT_BYTES);
      lastCount = 0;
    }
    const panels = panelBuffer.viewF32;
    let changed = false;
    let wobblePoints;
    const viewport = windows.findLastIndex((window) => window.viewportBackdrop && window.backdrop && window.anchorVisible && window.opacity === 1 && window.revealVisibility === 1);
    function addPanel(panelX, panelY, panelWidth, panelHeight, radius, opacity, front, logicalWidth = 0, logicalHeight = 0, wobble) {
      if (wobble)
        wobblePoints = wobble.points;
      const divisions = wobble ? WOBBLE_DIVISIONS : 1;
      const cellSize = 1 / divisions;
      for (let row = 0;row < divisions; row++)
        for (let column = 0;column < divisions; column++) {
          const offset = count++ * PANEL_FLOATS;
          const left = column * cellSize, top = row * cellSize;
          changed ||= panels[offset] !== panelX || panels[offset + 1] !== panelY || panels[offset + 2] !== panelWidth || panels[offset + 3] !== panelHeight || panels[offset + 4] !== radius || panels[offset + 5] !== opacity || panels[offset + 7] !== front || panels[offset + 8] !== logicalWidth || panels[offset + 9] !== logicalHeight || panels[offset + 10] !== left || panels[offset + 11] !== top || panels[offset + 12] !== cellSize;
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
    function include(x, y, width, height) {
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + width);
      bottom = Math.max(bottom, y + height);
    }
    if (coverViewport) {
      addPanel(0, 0, viewWidth, viewHeight, 0, 1, NO_WINDOW_BURN);
      include(0, 0, viewWidth, viewHeight);
    }
    for (let index = Math.max(0, viewport);index < windows.length; index++) {
      const window = windows[index];
      if (!window.anchorVisible || window.opacity <= 0)
        continue;
      if (window.backdrop) {
        if (window.viewportBackdrop) {
          addPanel(0, 0, viewWidth, viewHeight, 0, window.opacity * window.revealVisibility, NO_WINDOW_BURN);
          include(0, 0, viewWidth, viewHeight);
        } else {
          const { x, y, width, height } = window.backdropBounds;
          const { dragWobble: wobble, transitionMask: front } = window;
          const scaled = wobble || front !== NO_WINDOW_BURN;
          addPanel(x, y, width, height, window.radius, window.opacity, front, scaled ? window.bounds.width : 0, scaled ? window.bounds.height : 0, wobble);
          const visual = window.visualBounds;
          include(visual.x, visual.y, visual.width, visual.height);
        }
      }
      for (const { bounds: { x, y, width, height }, radius } of window.elementBackdrops) {
        addPanel(x, y, width, height, radius, window.opacity * window.revealVisibility, NO_WINDOW_BURN);
        include(x, y, width, height);
      }
    }
    if (!count)
      return;
    if (changed || count !== lastCount)
      panelBuffer.update(count * PANEL_FLOATS * FLOAT_BYTES);
    lastCount = count;
    const x0 = Math.max(0, Math.floor((left * scaleX - 3 * blurX) / CAPTURE_GRID) * CAPTURE_GRID);
    const y0 = Math.max(0, Math.floor((height - bottom * scaleY - 3 * blurY) / CAPTURE_GRID) * CAPTURE_GRID);
    const x1 = Math.min(width, Math.ceil((right * scaleX + 3 * blurX) / CAPTURE_GRID) * CAPTURE_GRID);
    const y1 = Math.min(height, Math.ceil((height - top * scaleY + 3 * blurY) / CAPTURE_GRID) * CAPTURE_GRID);
    const captureWidth = x1 - x0, captureHeight = y1 - y0;
    if (captureWidth <= 0 || captureHeight <= 0)
      return;
    resize(resolved, Math.ceil(captureWidth / DOWNSAMPLE), Math.ceil(captureHeight / DOWNSAMPLE));
    resize(scratch, resolved.width, resolved.height);
    output.beginDraw();
    if (multisampled && reduce && reduceVao) {
      if (multisampled.width !== captureWidth || multisampled.height !== captureHeight) {
        multisampled.update(undefined, captureWidth, captureHeight, false, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, multisampleFormat);
      }
      renderer.glTextureUnits.bind(multisampled, 0);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x0, y0, captureWidth, captureHeight);
      step[0] = 1 / captureWidth;
      step[1] = 1 / captureHeight;
      reduce.setUniform("uStep", step);
      resolved.beginDraw();
      reduce.bind();
      reduceVao.bind();
      renderer.glTextureUnits.bind(multisampled, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (half) {
      resize(half, Math.ceil(captureWidth / 2), Math.ceil(captureHeight / 2));
      output.beginDraw();
      const scissor = output.state.scissor?.enable;
      if (scissor)
        gl.disable(gl.SCISSOR_TEST);
      try {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, half.framebuffer.webGLFramebuffer);
        gl.blitFramebuffer(x0, y0, x1, y1, 0, 0, half.width, half.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, half.framebuffer.webGLFramebuffer);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved.framebuffer.webGLFramebuffer);
        gl.blitFramebuffer(0, 0, half.width, half.height, 0, 0, resolved.width, resolved.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
      } finally {
        renderer.glWrapper.updateBindingsFramebuffer(output.state, true);
        if (scissor)
          gl.enable(gl.SCISSOR_TEST);
      }
    }
    horizontalKernel.update(blurX * resolved.width / captureWidth);
    verticalKernel.update(blurY * resolved.height / captureHeight);
    blurInto(resolved.texture, scratch, 1 / resolved.width, 0, horizontalKernel);
    blurInto(scratch.texture, resolved, 0, 1 / resolved.height, verticalKernel);
    if (counters)
      counters.blurPasses += 2;
    view[0] = viewWidth;
    view[1] = viewHeight;
    crop[0] = x0;
    crop[1] = y0;
    crop[2] = 1 / captureWidth;
    crop[3] = 1 / captureHeight;
    glass.setUniform("uView", view);
    glass.setUniform("uCapture", crop);
    if (wobblePoints)
      glass.setUniform("uWobblePoints[0]", wobblePoints);
    renderer.drawInstancedArrays(output, [resolved.texture], glass, glassVao, 0, 4, count);
  }
  return {
    draw,
    drawViewport(output, cssWidth, cssHeight) {
      draw(output, [], output.width, output.height, cssWidth, cssHeight, true);
    },
    setSaturation(saturation) {
      glass.setUniform("uSaturation", saturation);
    },
    destroy() {
      resolved.destroy();
      scratch.destroy();
      half?.destroy();
      if (multisampled)
        renderer.deleteTexture(multisampled);
      for (const vao of [blurVao, glassVao, reduceVao]) {
        if (!vao)
          continue;
        const index = renderer.glVAOWrappers.indexOf(vao);
        if (index >= 0)
          renderer.glVAOWrappers.splice(index, 1);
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
    }
  };
}
function createForegroundBackdrops(theme) {
  const panels = new Map;
  const visible = new Set;
  function clear() {
    for (const panel of panels.values())
      panel.remove();
    panels.clear();
    visible.clear();
  }
  return {
    sync(windows) {
      visible.clear();
      let filter = "";
      for (const entry of windows) {
        if (!entry.popupBackdrop || !entry.backdrop || !entry.anchorVisible || entry.opacity <= 0 || theme.blur <= 0)
          continue;
        visible.add(entry);
        filter ||= `blur(${theme.blur}px) saturate(${theme.saturation})`;
        let panel = panels.get(entry);
        if (!panel) {
          panel = document.createElement("div");
          panel.dataset["ventanaForegroundBackdrop"] = "";
          panel.setAttribute("aria-hidden", "true");
          Object.assign(panel.style, { position: "fixed", zIndex: "9999", pointerEvents: "none" });
          document.body.append(panel);
          panels.set(entry, panel);
        }
        const { x, y, width, height } = entry.backdropBounds;
        const burned = entry.burnFront === NO_WINDOW_BURN ? 0 : Math.max(0, Math.min(100, (1 - entry.burnFront / entry.bounds.height) * 100));
        const iris = windowIrisRadius(entry.transitionMask);
        const opacity = iris === undefined ? entry.opacity * entry.revealVisibility : entry.opacity;
        Object.assign(panel.style, {
          left: `${x}px`,
          top: `${y}px`,
          width: `${width}px`,
          height: `${height}px`,
          borderRadius: `${entry.radius}px`,
          opacity: String(opacity),
          backdropFilter: filter,
          clipPath: iris !== undefined ? `circle(${iris}px)` : burned ? `inset(0 0 ${burned}% 0)` : ""
        });
      }
      for (const [entry, panel] of panels) {
        if (visible.has(entry))
          continue;
        panel.remove();
        panels.delete(entry);
      }
    },
    clear
  };
}

// src/Batch.ts
import * as Phaser2 from "phaser";

// src/TextFormatter.ts
var plainTextFormatter = {
  plain: (value) => value,
  segments: (value) => [{ text: value }]
};

// src/clayLayout.ts
var GLYPH_WIDTH2 = 8;
var GLYPH_HEIGHT2 = 16;
var NODE_STRIDE = 44;
var COMMAND_STRIDE2 = 44;
var MAX_NODES = 1024;
var MAX_TEXT_BYTES = 32768;
var ELEMENT_ID_STRIDE = MAX_NODES;
var encoder = new TextEncoder;
function size(value = "fit") {
  return typeof value === "number" ? Math.max(0, value) : value === "grow" ? -1 : -2;
}
function mixHash(value) {
  const mixed = value + (value << 10) >>> 0;
  return (mixed ^ mixed >>> 6) >>> 0;
}
function finishHash(value) {
  const mixed = value + (value << 3) >>> 0;
  const shifted = mixed ^ mixed >>> 11;
  return shifted + (shifted << 15) + 1 >>> 0;
}
var CLAY_ROOT_ID = finishHash(mixHash([..."Clay__RootContainer"].reduce((hash, c) => mixHash(hash + c.charCodeAt(0)), 0)));
function elementBase(count, textParents) {
  for (let base = 65536;base < 131072; base++) {
    const reserved = (id) => id >= base && id < base + count * ELEMENT_ID_STRIDE && (id - base) % ELEMENT_ID_STRIDE === 0;
    if (!reserved(CLAY_ROOT_ID) && textParents.every(({ parent, offset }) => {
      const id = finishHash(mixHash(base + parent * ELEMENT_ID_STRIDE + offset + 48));
      return !!id && id !== CLAY_ROOT_ID && !reserved(id);
    }))
      return base;
  }
  throw new Error("Could not assign unique Clay layout IDs");
}
function packLayout2(root) {
  const nodes = new DataView(new ArrayBuffer(MAX_NODES * NODE_STRIDE));
  const text = new Uint8Array(MAX_TEXT_BYTES);
  const ids = new Map;
  const intrinsicHeights = new Map;
  const textParents = [];
  let scrollIndex = -1;
  let count = 0;
  let textLength = 0;
  function visit(node, depth, parent = 0, childOffset = 0) {
    if (count >= MAX_NODES || depth > 64)
      throw new RangeError("Phaser Ventana layout exceeds its node or nesting limit");
    const index = count++;
    const offset = index * NODE_STRIDE;
    if ("text" in node) {
      textParents.push({ parent, offset: childOffset });
      const bytes = encoder.encode(node.text);
      if (textLength + bytes.length > MAX_TEXT_BYTES)
        throw new RangeError("Phaser Ventana layout exceeds its text limit");
      nodes.setUint32(offset + 8, 1, true);
      nodes.setUint32(offset + 28, node.color ?? 3941727487, true);
      nodes.setUint32(offset + 32, textLength, true);
      nodes.setUint32(offset + 36, bytes.length, true);
      text.set(bytes, textLength);
      textLength += bytes.length;
      return;
    }
    if (node.id) {
      if (ids.has(node.id))
        throw new Error("Duplicate Phaser Ventana layout ID " + node.id);
      ids.set(node.id, index);
      const bytes = encoder.encode(node.id);
      if (textLength + bytes.length > MAX_TEXT_BYTES)
        throw new RangeError("Phaser Ventana layout exceeds its text limit");
      nodes.setUint32(offset + 32, textLength, true);
      nodes.setUint32(offset + 36, bytes.length, true);
      text.set(bytes, textLength);
      textLength += bytes.length;
    }
    if (node.scroll) {
      if (scrollIndex >= 0)
        throw new Error("A Phaser Ventana window supports one scroll panel");
      scrollIndex = index;
    }
    nodes.setUint32(offset + 4, node.children?.length ?? 0, true);
    if (node.measureHeight)
      intrinsicHeights.set(index, node.measureHeight);
    nodes.setUint32(offset + 8, (node.direction === "row" ? 2 : 0) | (node.scroll ? 4 : 0) | (node.measureHeight ? 8 : 0), true);
    nodes.setFloat32(offset + 12, size(node.width), true);
    nodes.setFloat32(offset + 16, size(node.height), true);
    nodes.setUint32(offset + 20, node.padding ?? 0, true);
    nodes.setUint32(offset + 24, node.gap ?? 0, true);
    nodes.setUint32(offset + 28, node.background ?? 0, true);
    nodes.setFloat32(offset + 40, node.radius ?? 0, true);
    node.children?.forEach((child, indexWithinParent) => visit(child, depth + 1, index, indexWithinParent));
  }
  visit(root, 0);
  const base = elementBase(count, textParents);
  const idOf = (index) => base + index * ELEMENT_ID_STRIDE;
  for (let index = 0;index < count; index++)
    nodes.setUint32(index * NODE_STRIDE, idOf(index), true);
  for (const [name, index] of ids)
    ids.set(name, idOf(index));
  const scrollId = scrollIndex >= 0 ? idOf(scrollIndex) : 0;
  return { nodes: new Uint8Array(nodes.buffer.slice(0, count * NODE_STRIDE)), text: text.slice(0, textLength), ids, scrollId, count, intrinsicHeights };
}
var LayoutCommand2;
((LayoutCommand) => {
  LayoutCommand[LayoutCommand["Rectangle"] = 1] = "Rectangle";
  LayoutCommand[LayoutCommand["Border"] = 2] = "Border";
  LayoutCommand[LayoutCommand["Text"] = 3] = "Text";
  LayoutCommand[LayoutCommand["ClipStart"] = 5] = "ClipStart";
  LayoutCommand[LayoutCommand["ClipEnd"] = 6] = "ClipEnd";
})(LayoutCommand2 ||= {});
var compiledWasm;
async function loadModule() {
  const response = await fetch(new URL("./clay/layout.wasm", import.meta.url));
  if (!response.ok)
    throw new Error("Could not load Phaser Ventana layout WASM");
  return WebAssembly.compile(await response.arrayBuffer());
}
async function createClayLayout2(module, counters) {
  const loaded = module ?? await (compiledWasm ??= loadModule().catch((error) => {
    compiledWasm = undefined;
    throw error;
  }));
  let current = null;
  const measured = new Map;
  const instance = await WebAssembly.instantiate(loaded, { ventana: {
    measure_height(index, width) {
      const previous = measured.get(index);
      if (previous?.width === width)
        return previous.height;
      if (counters)
        counters.intrinsicMeasurements++;
      const result = current?.intrinsicHeights.get(index)?.(width) ?? 0;
      const height = Number.isFinite(result) ? Math.max(0, result) : 0;
      measured.set(index, { width, height });
      return height;
    }
  } });
  const wasm = instance.exports;
  if (wasm.layout_abi() !== 3)
    throw new Error("Unsupported Phaser Ventana layout ABI");
  const memory = wasm.memory.buffer;
  const commandBytes = new Uint8Array(memory, wasm.layout_commands(), MAX_NODES * 4 * COMMAND_STRIDE2);
  const nodes = new Uint8Array(memory, wasm.layout_nodes(), MAX_NODES * NODE_STRIDE);
  const text = new Uint8Array(memory, wasm.layout_text(), MAX_TEXT_BYTES);
  const debugText = new Uint8Array(memory, wasm.layout_debug_text(), MAX_TEXT_BYTES);
  return {
    commandBytes,
    debugText,
    inspectorOpen: () => wasm.layout_debug_enabled() !== 0,
    run(layout, width, height, scroll, inspectorWidth = 0, x = -1, y = -1, pressed = false, wheel = 0) {
      const started = counters ? performance.now() : 0;
      if (layout !== current) {
        nodes.set(layout.nodes);
        text.set(layout.text);
        current = layout;
        measured.clear();
      }
      const count = wasm.layout_run(layout.count, width, height, scroll, inspectorWidth, x, y, Number(pressed), wheel);
      if (counters) {
        counters.layoutPasses++;
        counters.layoutMs += performance.now() - started;
      }
      if (count < 0)
        throw new Error("Clay layout failed with code " + count);
      return count;
    },
    scrollRange: (id) => id ? wasm.layout_scroll_range(id) : 0
  };
}

// src/Batch.ts
var ATLAS_WIDTH = 1024;
var ATLAS_HEIGHT = 1024;
var QUAD_FLOATS = 33;
var QUAD_BYTES = QUAD_FLOATS * 4;
var TITLE_WIDTH = 230;
var TITLE_HEIGHT = 24;
var ELLIPSIS = "…";
var MAX_IMAGE_SLOTS = 16;
var MATERIAL_MODE = {
  fire: 1,
  glow: 2,
  prism: 3,
  aurora: 4,
  storm: 5,
  blueprint: 6,
  papyrus: 7,
  deepsea: 8,
  arcane: 9,
  eclipse: 10,
  frost: 11,
  mercury: 12
};
var VERTEX = `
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
function fragmentSource(imageSlots) {
  const imageSamples = Array.from({ length: imageSlots }, (_, index) => `${index === 0 ? "if" : "else if"} (style.y < ${index + 0.5}) color = texture2D(uImages[${index}], coord);`).join(`
        `);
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
function createVentanaBatch2(scene, inDisplayList = true, textureKey = "phaser.ventana", counters, textFormatter = plainTextFormatter) {
  const textures = scene.textures;
  const atlas = textures.createCanvas(textureKey, ATLAS_WIDTH, ATLAS_HEIGHT);
  if (!atlas)
    throw new Error("Could not create the Phaser Ventana atlas");
  const context = atlas.getContext();
  const atlasTexture = atlas.get().glTexture;
  const layer = scene.add.spriteGPULayer(atlas, 0);
  if (!inDisplayList)
    layer.removeFromDisplayList();
  const old = layer.submitterNode;
  const renderer = scene.renderer;
  const imageSlots = Math.min(MAX_IMAGE_SLOTS, renderer.gl.getParameter(renderer.gl.MAX_TEXTURE_IMAGE_UNITS) - 2);
  renderer.deleteBuffer(old.instanceBufferLayout.buffer);
  renderer.deleteBuffer(old.vertexBufferLayout.buffer);
  const node = new Phaser2.Renderer.WebGL.RenderNodes.SubmitterSpriteGPULayer(renderer.renderNodes, {
    name: "VentanaSubmitter",
    shaderName: "Ventana",
    shaderFeatures: [],
    shaderAdditions: [],
    vertexSource: VERTEX,
    fragmentSource: fragmentSource(imageSlots),
    instanceBufferLayout: { usage: "DYNAMIC_DRAW", instanceDivisor: 1, layout: [
      { name: "inRect", size: 4 },
      { name: "inUv", size: 4 },
      { name: "inColor", size: 4 },
      { name: "inShape", size: 4 },
      { name: "inStyle", size: 4 },
      { name: "inWindowBounds", size: 4 },
      { name: "inWindowRadius", size: 1 },
      { name: "inWindowMotion", size: 4 },
      { name: "inWindowEffect", size: 4 }
    ] }
  }, layer);
  layer.submitterNode = node;
  layer.defaultRenderNodes["Submitter"] = node;
  layer.renderNodeData[node.name] = {};
  layer.resize(128);
  let count = 0;
  let low = Number.POSITIVE_INFINITY;
  let high = 0;
  let capacity = 128;
  let atlasDirty = false;
  let quads = node.instanceBufferLayout.buffer.viewF32;
  const next = new Float32Array(QUAD_FLOATS);
  const glyphs = [];
  const titles = new Map;
  const ellipsis = region(958, 824, 16, 48);
  const surfaceOrigin = new Float32Array(2);
  const windowOrigin = new Float32Array(2);
  const windowAxes = new Float32Array([1, 0, 0, 1]);
  const imageUnits = new Int32Array(imageSlots);
  const imageRegion = { u: 0, v: 0, width: 1, height: 1 };
  const images = new Map;
  const textureSlots = new Map;
  let windowSpace = 0;
  let opacity = 1;
  let fontReady = false;
  let destroyed = false;
  let animateRim = false;
  let wobbleBounds;
  let wobblePoints;
  const wobblePlane = new Float32Array(4);
  const setupUniforms = node.setupUniforms;
  node.setupUniforms = function(drawingContext) {
    setupUniforms.call(this, drawingContext);
    this.programManager.setUniform("uSurfaceOrigin", surfaceOrigin);
    this.programManager.setUniform("uWindowAxes", windowAxes);
    this.programManager.setUniform("uWindowOrigin", windowOrigin);
    this.programManager.setUniform("uRimPhase", animateRim ? performance.now() % 6200 * (2 * Math.PI / 6200) - 2 : -2);
    this.programManager.setUniform("uMaterialTime", animateRim ? performance.now() / 1000 : 0);
    if (wobblePoints) {
      this.programManager.setUniform("uWobbleBounds", wobblePlane);
      this.programManager.setUniform("uWobblePoints[0]", wobblePoints);
    }
    for (const [texture, slot] of textureSlots)
      renderer.glTextureUnits.bind(texture, slot + 2, false, false);
    this.programManager.setUniform("uImages[0]", imageUnits);
  };
  function region(x, y, width, height) {
    return { u: x / ATLAS_WIDTH, v: y / ATLAS_HEIGHT, width: width / ATLAS_WIDTH, height: height / ATLAS_HEIGHT };
  }
  function prepareFont() {
    if (fontReady)
      return;
    fontReady = true;
    context.save();
    context.fillStyle = "#fff";
    context.fillRect(1000, 0, 6, 6);
    const scale = 2;
    const width = GLYPH_WIDTH2 * scale, height = GLYPH_HEIGHT2 * scale;
    context.font = "26px monospace";
    context.textBaseline = "middle";
    context.textAlign = "center";
    const characters = Array.from({ length: 95 }, (_, index) => String.fromCharCode(index + 32)).concat([..."×÷−→≈≥≤±·–—’‘“”⁄⁻√∞…µ°ÀÁÄÉÈÊÍÓÖÚÜÑàáäéèêíóöúüñ"]);
    for (const [index, character] of characters.entries()) {
      const x = index % 48 * (width + 4) + 2;
      const y = 714 + Math.floor(index / 48) * (height + 4);
      context.fillText(character, x + width / 2, y + height / 2, width);
      glyphs[character.codePointAt(0)] = region(x, y, width, height);
    }
    context.font = "500 26px Inter, system-ui, sans-serif";
    context.textAlign = "left";
    context.fillStyle = "rgba(255,255,255,.85)";
    context.fillText(ELLIPSIS, 958, 848, 16);
    context.restore();
    atlasDirty = true;
  }
  function submit(x, y, width, height, texture, rgba, clip, x0 = 0, y0 = 0, x1 = 0, y1 = 0, radius = 0, stroke = 0, feather = 0, mode = 0) {
    const left = clip ? Math.max(x, clip.x) : x;
    const top = clip ? Math.max(y, clip.y) : y;
    const right = clip ? Math.min(x + width, clip.x + clip.width) : x + width;
    const bottom = clip ? Math.min(y + height, clip.y + clip.height) : y + height;
    if (right <= left || bottom <= top)
      return;
    next[8] = (rgba >>> 24) / 255;
    next[9] = (rgba >>> 16 & 255) / 255;
    next[10] = (rgba >>> 8 & 255) / 255;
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
    for (let row = top;row < bottom; ) {
      const rowEnd = wobbleTileEnd(row, bottom, bounds.y, stepY);
      for (let column = left;column < right; ) {
        const columnEnd = wobbleTileEnd(column, right, bounds.x, stepX);
        writeQuad(column, row, columnEnd, rowEnd, texture.u + (column - x) * du, texture.v + (row - y) * dv, du, dv);
        column = columnEnd;
      }
      row = rowEnd;
    }
  }
  function wobbleTileEnd(start, end, origin, step) {
    const edge = Math.max(0, Math.floor((start - origin) / step + 0.0001) + 1);
    return step > 0 && edge <= WOBBLE_DIVISIONS ? Math.min(end, origin + edge * step) : end;
  }
  function writeQuad(left, top, right, bottom, u, v, du, dv) {
    const index = count++;
    if (index === capacity) {
      capacity *= 2;
      layer.resize(capacity);
      quads = node.instanceBufferLayout.buffer.viewF32;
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
    for (let field = 0;field < QUAD_FLOATS; field++) {
      if (quads[base + field] === next[field])
        continue;
      quads.set(next, base);
      low = Math.min(low, index);
      high = index + 1;
      break;
    }
  }
  const white = region(1002, 2, 1, 1);
  function quad(x, y, width, height, texture, rgba = 4294967295, clip) {
    submit(x, y, width, height, texture, rgba, clip);
  }
  function sweep(bounds, fraction, reverse, radius, color, clip) {
    if (fraction <= 0)
      return;
    const { x, y, width, height } = bounds;
    submit(x, y, width, height, white, color, clip, x + width / 2, y + height / 2, width / 2, height / 2, Math.min(1, fraction), Number(reverse), radius, 4);
  }
  function drawTexture(texture, bounds, options) {
    let slot = textureSlots.get(texture);
    if (slot === undefined) {
      slot = textureSlots.size;
      if (slot === imageUnits.length)
        throw new RangeError(`Phaser Ventana supports ${imageUnits.length} image textures per batch`);
      textureSlots.set(texture, slot);
      imageUnits[slot] = slot + 2;
    }
    const { x, y, width, height } = bounds;
    const alpha = Math.round((options?.opacity ?? 1) * 255);
    const crop = options?.source;
    const region = crop ? {
      u: crop.x / texture.width,
      v: crop.y / texture.height,
      width: crop.width / texture.width,
      height: crop.height / texture.height
    } : imageRegion;
    submit(x, y, width, height, region, 4294967040 | alpha, options?.clip, x + width / 2, y + height / 2, width / 2, height / 2, options?.rotation ?? 0, slot, Math.min(options?.radius ?? 0, width / 2, height / 2), 3);
  }
  function image(source, revision, bounds, options) {
    if (!source.width || !source.height)
      return;
    let entry = images.get(source);
    if (counters && (!entry || entry.revision !== revision || entry.texture.width !== source.width || entry.texture.height !== source.height)) {
      counters.textureUploads++;
      counters.uploadedPixels += source.width * source.height;
      if (options?.text)
        counters.textUploads++;
    }
    if (!entry) {
      const { LINEAR, NEAREST, CLAMP_TO_EDGE, RGBA } = renderer.gl;
      const filter = options?.smooth ? LINEAR : NEAREST;
      const texture = renderer.createTexture2D(0, filter, filter, CLAMP_TO_EDGE, CLAMP_TO_EDGE, RGBA, source, source.width, source.height, true, false, true);
      entry = { texture, revision };
      images.set(source, entry);
    }
    const { texture } = entry;
    if (entry.revision !== revision || texture.width !== source.width || texture.height !== source.height) {
      texture.update(source, source.width, source.height, texture.flipY, texture.wrapS, texture.wrapT, texture.minFilter, texture.magFilter, texture.format);
      entry.revision = revision;
    }
    drawTexture(texture, bounds, options);
  }
  function renderTexture(render, bounds, clip) {
    const texture = render(renderer);
    if (texture)
      drawTexture(texture, bounds, { clip });
  }
  function textureFrame(frame, bounds, opacity) {
    const texture = frame.glTexture;
    if (!texture || !textureSlots.has(texture) && textureSlots.size >= imageUnits.length)
      return false;
    drawTexture(texture, bounds, { opacity, source: {
      x: frame.cutX,
      width: frame.cutWidth,
      y: texture.flipY ? frame.cutY : texture.height - frame.cutY,
      height: texture.flipY ? frame.cutHeight : -frame.cutHeight
    } });
    return true;
  }
  function roundedShadow(bounds, radius, y, blur, color, clip) {
    const sigma = Math.max(0.5, blur * 0.5);
    const spread = Math.ceil(3 * sigma);
    const padY = spread + Math.abs(y);
    submit(bounds.x - spread, bounds.y - padY, bounds.width + 2 * spread, bounds.height + 2 * padY, white, color, clip, bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height, Math.min(radius, bounds.width / 2, bounds.height / 2), y, sigma, 1.25);
  }
  function rounded(x, y, width, height, radius, color, clip, stroke = 0, feather = 0.5) {
    const pad = Math.max(0, feather - 0.5);
    submit(x - pad, y - pad, width + pad * 2, height + pad * 2, white, color, clip, x, y, x + width, y + height, Math.min(radius, width * 0.5, height * 0.5), stroke, feather, 1);
  }
  function material(bounds, radius, color, grain, effect, clip) {
    const { x, y, width, height } = bounds;
    submit(x, y, width, height, white, color, clip, x, y, x + width, y + height, Math.min(radius, width / 2, height / 2), grain, effect ? MATERIAL_MODE[effect] : 0, 5);
  }
  function rim(bounds, radius, color, effect, intensity = 1, clip) {
    const { x, y, width, height } = bounds;
    const pad = effect ? 19 : 0;
    submit(x - pad, y - pad, width + pad * 2, height + pad * 2, white, color, clip, x, y, x + width, y + height, Math.min(radius, width / 2, height / 2), effect ? MATERIAL_MODE[effect] : 0, intensity, 6);
  }
  function line(x0, y0, x1, y1, thickness, color, clip) {
    const pad = thickness * 0.5 + 0.5;
    submit(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.abs(x0 - x1) + pad * 2, Math.abs(y0 - y1) + pad * 2, white, color, clip, x0, y0, x1, y1, thickness * 0.5, 0, 0, 2);
  }
  function text(value, x, y, color, clip, scale = 1) {
    for (const character of value) {
      if (clip && x >= clip.x + clip.width)
        break;
      if (character !== " ")
        quad(x, y, GLYPH_WIDTH2 * scale, GLYPH_HEIGHT2 * scale, glyphs[character.codePointAt(0)] ?? glyphs[63], color, clip);
      x += GLYPH_WIDTH2 * scale;
    }
  }
  function title(value, x, y, maxWidth, color) {
    if (!value || maxWidth <= 0)
      return;
    const key = color === undefined ? value : color + "\x00" + value;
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
      context.font = "500 13px Inter, system-ui, sans-serif";
      context.fontKerning = "none";
      context.letterSpacing = "0.26px";
      context.textAlign = "left";
      context.textBaseline = "middle";
      let width = 0;
      const ends = [];
      for (const segment of textFormatter.segments(value)) {
        context.fillStyle = segment.color ?? (color === undefined ? "rgba(255,255,255,.85)" : `#${(color >>> 0).toString(16).padStart(8, "0")}`);
        context.fillText(segment.text, width, TITLE_HEIGHT * 0.5);
        let end = width;
        for (const character of segment.text) {
          end += context.measureText(character).width;
          if (end > TITLE_WIDTH)
            break;
          ends.push(end);
        }
        width += context.measureText(segment.text).width;
        if (width > TITLE_WIDTH)
          break;
      }
      context.restore();
      title = { frame: region(tx, ty, TITLE_WIDTH * 2, TITLE_HEIGHT * 2), width, ends };
      titles.set(key, title);
      atlasDirty = true;
    }
    const plain = title ? "" : textFormatter.plain(value);
    const width = Math.min(TITLE_WIDTH, maxWidth);
    const truncated = (title?.width ?? plain.length * GLYPH_WIDTH2) > width;
    const available = Math.max(0, width - (truncated ? 8 : 0));
    const textWidth = !truncated ? available : title ? title.ends.findLast((end) => end <= available) ?? 0 : Math.floor(available / GLYPH_WIDTH2) * GLYPH_WIDTH2;
    const clip = { x, y, width: textWidth, height: TITLE_HEIGHT };
    if (title)
      quad(x, y, TITLE_WIDTH, TITLE_HEIGHT, title.frame, 4294967295, clip);
    else
      text(plain, x, y + 4, color ?? 4294967257, clip);
    if (truncated)
      quad(x + textWidth, y, 8, TITLE_HEIGHT, ellipsis, color ?? 4294967295, { ...clip, width });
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
    glyph: (code) => glyphs[code] ?? glyphs[63],
    setProjection(x, y, view) {
      surfaceOrigin[0] = x;
      surfaceOrigin[1] = y;
      windowOrigin[0] = view.e;
      windowOrigin[1] = view.f;
      windowAxes[0] = view.a;
      windowAxes[1] = view.b;
      windowAxes[2] = view.c;
      windowAxes[3] = view.d;
    },
    useWindowCoordinates(enabled) {
      windowSpace = enabled ? 8 : 0;
    },
    setRimMotion(enabled) {
      animateRim = enabled;
    },
    setWindowMotion(scale, x, y, alpha, scaleY = scale) {
      next[25] = scale;
      next[26] = scaleY;
      next[27] = x;
      next[28] = y;
      opacity = alpha;
    },
    setWindowWobble(bounds, wobble) {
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
    burnEdge({ x, y, width, height }, front, progress) {
      const intensity = windowBurnIntensity(height, front);
      if (intensity <= 0)
        return;
      submit(x - 14, y + front - 81, width + 28, 103, white, 4294967295, undefined, progress, 0, 0, 0, width, intensity, 0, 7);
    },
    burnParticle(x, y, rx, ry, color) {
      submit(x - rx, y - ry, rx * 2, ry * 2, white, color, undefined, x, y, rx, ry, 0, 0, 1, 7);
    },
    revealEdge({ x, y, width, height }, color) {
      submit(x, y, width, height, white, color, undefined, 0, 0, 0, 0, 0, 0, 2, 7);
    },
    clipToWindow(bounds, radius = 0, exclude = false) {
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
    draw(context) {
      node.run(context);
    },
    invalidateAtlas() {
      atlasDirty = true;
    },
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
        if (textureSlots.has(entry.texture))
          continue;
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
      if (destroyed)
        return;
      destroyed = true;
      for (const { texture } of images.values())
        renderer.deleteTexture(texture);
      images.clear();
      textureSlots.clear();
      if (layer.scene?.sys.updateList)
        layer.destroy();
      else
        layer.removeAllListeners();
      textures.remove(atlas);
    }
  };
}

// src/TextRaster.ts
function createTextRaster2(font = '14px "Courier New", Courier, monospace') {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  let revision = 0, currentScale = 0;
  return {
    context,
    draw(bounds, scale, repaint, paint) {
      const width = Math.max(1, Math.round(bounds.width * scale)), height = Math.max(1, Math.round(bounds.height * scale));
      if (!repaint && currentScale === scale && width === canvas.width && height === canvas.height)
        return;
      if (width !== canvas.width)
        canvas.width = width;
      if (height !== canvas.height)
        canvas.height = height;
      currentScale = scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
      context.font = font;
      context.textBaseline = "middle";
      paint(context);
      revision++;
    },
    paint(batch, bounds, clip) {
      batch.image(canvas, revision, bounds, { clip, smooth: true, text: true });
    }
  };
}

// src/PaintPrimitives.ts
var UI_TEXT2 = 3891198719;
var UI_MUTED2 = 2729362431;
function uiColor2(hex, fallback = UI_TEXT2) {
  return /^#[0-9a-f]{6}$/i.test(hex) ? Number.parseInt(hex.slice(1), 16) << 8 | 255 : fallback;
}
function bar2(batch, bounds, clip, value, max, color, label) {
  const { x, y, width, height } = bounds;
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  batch.rounded(x, y, width, height, 3, 128, clip);
  if (ratio)
    batch.rounded(x, y, width * ratio, height, 3, color, clip);
  batch.rounded(x, y, width, height, 3, 4294967083, clip, 1);
  if (label) {
    const scale = 0.75;
    const left = x + Math.max(2, (width - label.length * 8 * scale) / 2);
    batch.text(label, left + 1, y + (height - 12) / 2 + 1, 204, clip, scale);
    batch.text(label, left, y + (height - 12) / 2, UI_TEXT2, clip, scale);
  }
}

export { NO_WINDOW_BURN, WINDOW_BURN_DURATION, WINDOW_BURN_MARGIN, windowBurnFront, burnRemaining, burnRevealProgress, paintWindowBurn, WINDOW_REVEAL_DURATION, windowRevealMask, windowIrisRadius, createWindowWobble, createVentanaBackdrop2, createForegroundBackdrops, plainTextFormatter, GLYPH_WIDTH2, GLYPH_HEIGHT2, COMMAND_STRIDE2, packLayout2, LayoutCommand2, createClayLayout2, createVentanaBatch2, createTextRaster2, UI_TEXT2, UI_MUTED2, uiColor2, bar2 };
