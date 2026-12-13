import {
  NO_WINDOW_BURN,
  WINDOW_BURN_DURATION,
  WINDOW_BURN_MARGIN,
  windowBurnFront,
  burnRemaining,
  burnRevealProgress,
  paintWindowBurn,
  WINDOW_REVEAL_DURATION,
  windowRevealMask,
  windowIrisRadius,
  createWindowWobble,
  createVentanaBackdrop2,
  createForegroundBackdrops,
  plainTextFormatter,
  GLYPH_WIDTH2,
  GLYPH_HEIGHT2,
  COMMAND_STRIDE2,
  packLayout2,
  createClayLayout2,
  createVentanaBatch2,
  createTextRaster2,
  UI_TEXT2,
  UI_MUTED2,
  bar2
} from "./chunk-c02z1q60.js";

// src/phaser.ventana.ts
import * as Phaser2 from "phaser";

// src/ContextMenuMedia.ts
var SCALE = 2;
var SHEET_WIDTH = 1024;
var MENU_ICON_SIZE = 16;
var TEXT_HEIGHT = 20;
function colorString(color) {
  return `#${(color >>> 0).toString(16).padStart(8, "0")}`;
}
function createContextMenuMedia(invalidate, sheetWidth = SHEET_WIDTH) {
  const canvas = document.createElement("canvas");
  canvas.width = sheetWidth;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const images = new Map;
  const loads = new AbortController;
  let nextX = 1, nextY = 1, rowHeight = 0;
  let revision = 0;
  const artwork = new Map;
  function reserve(width, height) {
    if (nextX + width + 1 > canvas.width) {
      nextX = 1;
      nextY += rowHeight + 2;
      rowHeight = 0;
    }
    if (nextY + height + 1 > canvas.height) {
      const old = context.getImageData(0, 0, canvas.width, canvas.height);
      canvas.height = Math.max(canvas.height * 2, nextY + height + 1);
      context.putImageData(old, 0, 0);
    }
    const picture = { source: { x: nextX, y: nextY, width, height }, width: width / SCALE, height: height / SCALE, ready: false };
    nextX += width + 2;
    rowHeight = Math.max(rowHeight, height);
    return picture;
  }
  function text(spans, color) {
    const font = "600 26px Inter, system-ui, sans-serif";
    context.font = font;
    const widths = spans.map((span) => context.measureText(span.text).width);
    const width = Math.min(SHEET_WIDTH - 2, 2 + Math.ceil(widths.reduce((sum, span) => sum + span, 0)));
    const picture = reserve(width, TEXT_HEIGHT * SCALE);
    const source = picture.source;
    context.save();
    context.beginPath();
    context.rect(source.x, source.y, source.width, source.height);
    context.clip();
    context.font = font;
    context.textBaseline = "middle";
    let x = source.x;
    spans.forEach((span, index) => {
      context.fillStyle = colorString(span.color ?? color);
      context.fillText(span.text, x, source.y + source.height / 2);
      x += widths[index];
    });
    context.restore();
    picture.ready = true;
    revision++;
    return picture;
  }
  function loadImage(url, draw) {
    const existing = images.get(url);
    const image = existing ?? new Image;
    if (!existing) {
      image.crossOrigin = "anonymous";
      images.set(url, image);
      image.src = url;
    }
    const onLoad = () => {
      if (image.naturalWidth)
        draw(image);
    };
    if (image.complete)
      onLoad();
    else
      image.addEventListener("load", onLoad, { once: true, signal: loads.signal });
  }
  function icon(options) {
    const size = Math.round((options.size ?? MENU_ICON_SIZE) * SCALE);
    const picture = reserve(size, size);
    loadImage(options.url, (image) => {
      const source = options.source ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
      if (source.width <= 0 || source.height <= 0)
        return;
      const scale = (options.rounded ? Math.max : Math.min)(size / source.width, size / source.height);
      const width = source.width * scale, height = source.height * scale;
      const { x, y } = picture.source;
      context.save();
      context.beginPath();
      context.rect(x, y, size, size);
      context.clip();
      if (options.background !== undefined) {
        context.fillStyle = colorString(options.background);
        context.fillRect(x, y, size, size);
      }
      context.imageSmoothingEnabled = !options.pixelArt;
      if (options.invert)
        context.filter = "invert(1)";
      const left = x + (size - width) / 2, top = y + (size - height) / 2;
      if (options.source)
        context.drawImage(image, source.x, source.y, source.width, source.height, left, top, width, height);
      else
        context.drawImage(image, left, top, width, height);
      context.restore();
      picture.ready = true;
      revision++;
      invalidate();
    });
    return picture;
  }
  function paintArtwork(batch, options, bounds, fit, clipping) {
    let entry = artwork.get(options.url);
    if (!entry) {
      const pending = { scaleX: 1, scaleY: 1, width: 0, height: 0 };
      artwork.set(options.url, pending);
      entry = pending;
      loadImage(options.url, (image) => {
        const scale = Math.min(1, 640 / Math.max(image.naturalWidth, image.naturalHeight));
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const picture = reserve(width, height);
        context.drawImage(image, picture.source.x, picture.source.y, width, height);
        pending.picture = picture;
        pending.width = image.naturalWidth;
        pending.height = image.naturalHeight;
        pending.scaleX = width / pending.width;
        pending.scaleY = height / pending.height;
        revision++;
        invalidate();
      });
    }
    if (!entry.picture)
      return false;
    const crop = options.source ?? { x: 0, y: 0, width: entry.width, height: entry.height };
    const left = Math.max(0, crop.x), top = Math.max(0, crop.y);
    const width = Math.min(crop.x + crop.width, entry.width) - left;
    const height = Math.min(crop.y + crop.height, entry.height) - top;
    if (!(width > 0 && height > 0))
      return false;
    const source = {
      x: entry.picture.source.x + left * entry.scaleX,
      y: entry.picture.source.y + top * entry.scaleY,
      width: width * entry.scaleX,
      height: height * entry.scaleY
    };
    const minX = source.x + Math.min(0.5, source.width / 2);
    const minY = source.y + Math.min(0.5, source.height / 2);
    const maxX = source.x + source.width - Math.min(0.5, source.width / 2);
    const maxY = source.y + source.height - Math.min(0.5, source.height / 2);
    let target = bounds;
    if (fit === "contain") {
      const scale = Math.min(bounds.width / width, bounds.height / height);
      const w = width * scale, h = height * scale;
      target = { x: bounds.x + (bounds.width - w) / 2, y: bounds.y + (bounds.height - h) / 2, width: w, height: h };
    } else if (fit === "cover") {
      const scale = Math.max(bounds.width / width, bounds.height / height);
      const w = bounds.width / scale * entry.scaleX, h = bounds.height / scale * entry.scaleY;
      source.x += (source.width - w) / 2;
      source.y += (source.height - h) / 2;
      source.width = w;
      source.height = h;
    }
    const right = Math.min(maxX, source.x + source.width), bottom = Math.min(maxY, source.y + source.height);
    source.x = Math.max(minX, source.x);
    source.y = Math.max(minY, source.y);
    source.width = right - source.x;
    source.height = bottom - source.y;
    batch.image(canvas, revision, target, {
      source,
      smooth: true,
      opacity: Math.min(1, options.opacity ?? 1),
      clip: clipping?.clip,
      radius: clipping?.radius
    });
    return true;
  }
  return {
    icon,
    text,
    paintArtwork,
    destroy() {
      loads.abort();
    },
    paint(batch, picture, x, y, clip, rounded = false, opacity = 1, cornerRadius, displaySize) {
      if (!picture.ready)
        return;
      const { source } = picture;
      const width = displaySize ?? picture.width, height = displaySize ?? picture.height;
      batch.image(canvas, revision, { x, y, width, height }, { clip, source, opacity, smooth: true, radius: cornerRadius ?? (rounded ? Math.min(width, height) / 2 : 0) });
    }
  };
}

// src/ContextMenus.ts
var PADDING = 4;
var ROW_HEIGHT = 24;
var SEPARATOR_HEIGHT = 9;
var SUBMENU_DELAY = 150;
var SUBMENU_AIM_DELAY = 280;
var ICON_INSET = 5;
var ICON_GAP = 3;
var TEXT_INSET = 7;
var TEXT_SCALE = 0.84;
var CHAR_WIDTH = GLYPH_WIDTH2 * TEXT_SCALE;
var TEXT_HEIGHT2 = GLYPH_HEIGHT2 * TEXT_SCALE;
function enabled(item) {
  return !!item && item.type !== "separator" && item.type !== "label" && !item.disabled && (!!item.onSelect || !!item.items?.length);
}
function rowColor(item, fallback = 3941727487) {
  const color = item.color ?? fallback;
  return item.disabled ? color & 4294967040 | 101 : color;
}
function adjacentRow(rows, selected, direction) {
  let index = selected >= 0 ? selected : direction > 0 ? -1 : 0;
  for (let i = 0;i < rows.length; i++) {
    index = (index + direction + rows.length) % rows.length;
    if (enabled(rows[index]?.item))
      return index;
  }
  return -1;
}
function createContextMenus(openPanel, viewport) {
  let session;
  let pendingHover;
  let mouse;
  let previousMouse;
  function clearHover() {
    if (pendingHover)
      window.clearTimeout(pendingHover.timer);
    pendingHover = undefined;
  }
  function closeFrom(level) {
    if (!session)
      return;
    clearHover();
    const panels = session.panels.splice(level);
    if (level === 0) {
      session.media?.destroy();
      session = undefined;
    }
    for (const panel of panels.reverse())
      panel.handle?.close();
  }
  function makePanel(items, view, level, parentRow) {
    let contentWidth = 0;
    let iconColumnWidth = 0;
    let y = PADDING;
    const media = () => view.media ??= createContextMenuMedia(() => {
      if (session !== view)
        return;
      for (const panel of view.panels)
        panel.handle?.invalidate();
    });
    const rows = items.map((item) => {
      const row = { item, y, height: item.type === "separator" ? SEPARATOR_HEIGHT : ROW_HEIGHT };
      if (item.type !== "separator") {
        if (typeof item.icon === "string") {
          const code = item.icon.codePointAt(0);
          if (code !== undefined)
            row.icon = String.fromCodePoint(code);
        }
        if (typeof item.icon === "object" || typeof item.label !== "string") {
          let pictures = view.rowMedia.get(item);
          if (!pictures) {
            pictures = {
              picture: typeof item.icon === "object" ? media().icon(item.icon) : undefined,
              text: typeof item.label !== "string" ? media().text(item.label, rowColor(item)) : undefined
            };
            view.rowMedia.set(item, pictures);
          }
          Object.assign(row, pictures);
        }
        const iconSize = row.picture?.width ?? (row.icon ? MENU_ICON_SIZE : 0);
        row.height = Math.max(ROW_HEIGHT, iconSize + PADDING * 2);
        iconColumnWidth = Math.max(iconColumnWidth, iconSize);
        const trailing = item.items?.length ? 15 : TEXT_INSET;
        const shortcut = item.shortcut ? 12 + item.shortcut.length * CHAR_WIDTH : 0;
        const labelWidth = row.text?.width ?? item.label.length * CHAR_WIDTH;
        contentWidth = Math.max(contentWidth, labelWidth + shortcut + trailing);
      }
      y += row.height;
      return row;
    });
    const iconCenter = ICON_INSET + iconColumnWidth / 2;
    const labelInset = iconColumnWidth ? ICON_INSET + iconColumnWidth + ICON_GAP : TEXT_INSET;
    const width = Math.max(110, Math.ceil(PADDING * 2 + labelInset + contentWidth));
    const contentHeight = y + PADDING;
    return {
      rows,
      level,
      parentRow,
      iconCenter,
      labelInset,
      width: Math.min(view.width, width),
      height: Math.min(view.height, contentHeight),
      contentHeight,
      selected: -1
    };
  }
  function select(panel, index) {
    if (panel.selected === index)
      return;
    panel.selected = index;
    closeFrom(panel.level + 1);
    panel.handle?.invalidate();
  }
  function aimingAtSubmenu(panel, child) {
    const origin = panel.aimFrom;
    const parent = panel.handle?.diagnostics();
    const bounds = child.handle?.diagnostics();
    if (!origin || !mouse || !previousMouse || !parent || !bounds)
      return false;
    const opensRight = bounds.x >= parent.x + parent.width;
    const edge = opensRight ? bounds.x : bounds.x + bounds.width;
    if ((opensRight ? mouse.x - previousMouse.x : previousMouse.x - mouse.x) <= 0 || edge === origin.x)
      return false;
    const progress = (mouse.x - origin.x) / (edge - origin.x);
    if (progress <= 0 || progress > 1)
      return false;
    const top = origin.y + (bounds.y - 8 - origin.y) * progress;
    const bottom = origin.y + (bounds.y + bounds.height + 8 - origin.y) * progress;
    return mouse.y >= top && mouse.y <= bottom;
  }
  function scrollToSelected(panel) {
    const row = panel.rows[panel.selected];
    const handle = panel.handle;
    if (!row || !handle || panel.height >= panel.contentHeight)
      return;
    const { scroll, height } = handle.diagnostics();
    if (row.y < scroll + PADDING)
      handle.scrollTo(row.y - PADDING);
    else if (row.y + row.height > scroll + height - PADDING)
      handle.scrollTo(row.y + row.height + PADDING - height);
  }
  async function openSubmenu(panel, index) {
    const menu = session;
    const item = panel.rows[index]?.item;
    if (!menu || menu.panels[panel.level] !== panel || !panel.handle || !enabled(item) || !item.items?.length)
      return;
    const level = panel.level + 1;
    if (menu.panels[level]?.parentRow === index)
      return;
    closeFrom(level);
    const child = makePanel(item.items, menu, level, index);
    const origin = panel.handle.diagnostics();
    const right = origin.x + origin.width;
    const x = right + child.width <= menu.width || menu.width - right >= origin.x ? right : origin.x - child.width;
    const y = origin.y + panel.rows[index].y - origin.scroll - PADDING;
    await mount(menu, child, x, y);
  }
  function requestSubmenu(panel, index) {
    openSubmenu(panel, index).catch((error) => console.error("Could not open the Ventana submenu", error));
  }
  function activate(panel, index) {
    if (session?.panels[panel.level] !== panel)
      return;
    const item = panel.rows[index]?.item;
    if (!enabled(item))
      return;
    clearHover();
    select(panel, index);
    if (item.onSelect) {
      closeFrom(0);
      item.onSelect();
    } else
      requestSubmenu(panel, index);
  }
  function hoverRow(panel, index) {
    if (session?.panels[panel.level] !== panel)
      return;
    const item = panel.rows[index].item;
    if (!enabled(item)) {
      select(panel, -1);
      return;
    }
    select(panel, index);
    if (!item.items?.length || session.panels[panel.level + 1]?.parentRow === index || pendingHover?.panel === panel && pendingHover.index === index)
      return;
    const timer = window.setTimeout(() => {
      pendingHover = undefined;
      requestSubmenu(panel, index);
    }, SUBMENU_DELAY);
    pendingHover = { panel, index, timer };
  }
  function hover(panel, index, pointer) {
    if (!pointer) {
      if (pendingHover?.panel === panel && pendingHover.index === index)
        clearHover();
      return;
    }
    if (session?.panels[panel.level] !== panel)
      return;
    const child = session.panels[panel.level + 1];
    if (child?.parentRow === index) {
      panel.aimFrom = mouse;
    } else if (child && aimingAtSubmenu(panel, child)) {
      if (pendingHover?.panel === panel && pendingHover.index === index)
        return;
      clearHover();
      const timer = window.setTimeout(() => {
        pendingHover = undefined;
        hoverRow(panel, index);
      }, SUBMENU_AIM_DELAY);
      pendingHover = { panel, index, timer };
      return;
    }
    if (child && pendingHover?.panel === panel)
      clearHover();
    if (!child)
      panel.aimFrom = mouse;
    hoverRow(panel, index);
  }
  async function mount(menu, panel, x, y) {
    menu.panels.push(panel);
    const controls = panel.rows.map(({ item }, index) => ({
      onActivate: enabled(item) ? () => activate(panel, index) : undefined,
      onHover: (pointer) => hover(panel, index, pointer)
    }));
    try {
      const handle = await openPanel({
        title: "",
        x,
        y,
        width: panel.width,
        height: panel.height,
        minWidth: panel.width,
        minHeight: panel.height,
        maxWidth: panel.width,
        maxHeight: panel.height,
        frameless: true,
        styleRole: "menu",
        draggable: false,
        resizable: false,
        dismissOnOutside: true,
        backdrop: "popup",
        transition: "none",
        content: [{
          width: "grow",
          height: "grow",
          padding: PADDING,
          scroll: true,
          children: panel.rows.map(({ height }, index) => ({ id: String(index), width: "grow", height, background: 1 }))
        }],
        paintElement(id, batch, bounds, clip, context) {
          const index = Number(id);
          const row = panel.rows[index];
          const { item, icon, picture, text } = row;
          const style = context.theme.styles?.menu;
          context.control(bounds, controls[index], clip);
          const { x, y, width, height } = bounds;
          if (item.type === "separator") {
            batch.quad(x + 5, y + 4, width - 10, 1, batch.white, 4294967076, clip);
            return;
          }
          if (panel.selected === index)
            batch.rounded(x, y, width, height, 4, style?.hoverBackground ?? 2209143600, clip);
          const selectable = enabled(item);
          const color = rowColor(item, style?.color);
          const centerY = y + height / 2;
          const iconCenterX = x + panel.iconCenter;
          const textY = centerY - TEXT_HEIGHT2 / 2;
          const start = x + panel.labelInset;
          const right = x + width - (item.items?.length ? 15 : TEXT_INSET);
          const shortcutX = right - (item.shortcut?.length ?? 0) * CHAR_WIDTH;
          const labelRight = item.shortcut ? shortcutX - 12 : right;
          if (icon)
            batch.text(icon, iconCenterX - CHAR_WIDTH / 2, textY, color, clip, TEXT_SCALE);
          if (picture)
            menu.media?.paint(batch, picture, iconCenterX - picture.width / 2, centerY - picture.height / 2, clip, typeof item.icon === "object" && item.icon.rounded);
          const labelLeft = Math.max(start, clip.x);
          const labelWidth = Math.min(labelRight, clip.x + clip.width) - labelLeft;
          if (labelWidth > 0) {
            const labelClip = { ...clip, x: labelLeft, width: labelWidth };
            if (text && menu.media && typeof item.label !== "string") {
              if (color !== rowColor(item) && row.themedText?.color !== color) {
                row.themedText = { color, picture: menu.media.text(item.label, color) };
              }
              const label = row.themedText?.color === color ? row.themedText.picture : text;
              menu.media.paint(batch, label, start, centerY - label.height / 2, labelClip);
            } else if (typeof item.label === "string")
              batch.text(item.label, start, textY, color, labelClip, TEXT_SCALE);
          }
          if (item.shortcut)
            batch.text(item.shortcut, shortcutX, textY, selectable ? 3941727392 : color, clip, TEXT_SCALE);
          if (item.items?.length) {
            batch.line(right + 4, centerY - 3, right + 7, centerY, 1, color, clip);
            batch.line(right + 7, centerY, right + 4, centerY + 3, 1, color, clip);
          }
        },
        onClose() {
          if (session === menu && menu.panels[panel.level] === panel)
            closeFrom(panel.level);
        }
      });
      if (handle && session === menu && menu.panels[panel.level] === panel) {
        panel.handle = handle;
        scrollToSelected(panel);
        return handle;
      }
      handle?.close();
    } catch (error) {
      if (session === menu && menu.panels[panel.level] === panel)
        closeFrom(panel.level);
      throw error;
    }
    if (session === menu && menu.panels[panel.level] === panel)
      closeFrom(panel.level);
    return null;
  }
  return {
    get isOpen() {
      return session !== undefined;
    },
    openedAt(x, y) {
      return session?.originX === x && session.originY === y;
    },
    move(x, y) {
      if (!session)
        return;
      previousMouse = mouse;
      mouse = { x, y };
    },
    open(x, y, items, owner) {
      if (!items.length)
        return Promise.resolve(null);
      closeFrom(0);
      mouse = { x, y };
      previousMouse = undefined;
      const menu = { owner, originX: x, originY: y, ...viewport(), panels: [], rowMedia: new WeakMap };
      session = menu;
      return mount(menu, makePanel(items, menu, 0, -1), x, y);
    },
    close() {
      closeFrom(0);
    },
    closeFor(owner) {
      if (session?.owner === owner)
        closeFrom(0);
    },
    resize(width, height) {
      if (session && (session.width !== width || session.height !== height))
        closeFrom(0);
    },
    scrolled(x, y) {
      const panel = session?.panels.findLast(({ handle }) => {
        const bounds = handle?.diagnostics();
        return bounds && x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height;
      });
      if (panel)
        closeFrom(panel.level + 1);
    },
    key(event) {
      const panel = session?.panels.at(-1);
      if (!panel)
        return false;
      switch (event.key) {
        case "Escape":
          closeFrom(0);
          return true;
        case "ArrowLeft":
          if (panel.level)
            closeFrom(panel.level);
          return true;
        case "ArrowRight":
          clearHover();
          requestSubmenu(panel, panel.selected);
          return true;
        case "Enter":
        case " ":
          if (!event.repeat)
            activate(panel, panel.selected >= 0 ? panel.selected : adjacentRow(panel.rows, -1, 1));
          return true;
        case "Home":
        case "End":
        case "Tab":
        case "ArrowUp":
        case "ArrowDown": {
          clearHover();
          const direction = event.key === "ArrowUp" || event.key === "End" || event.key === "Tab" && event.shiftKey ? -1 : 1;
          const selected = event.key === "Home" || event.key === "End" ? -1 : panel.selected;
          select(panel, adjacentRow(panel.rows, selected, direction));
          scrollToSelected(panel);
          return true;
        }
        default:
          return false;
      }
    }
  };
}

// src/Diagnostics.ts
function createVentanaCounters() {
  return {
    layoutPasses: 0,
    layoutMs: 0,
    intrinsicMeasurements: 0,
    builds: 0,
    buildMs: 0,
    lastBuildMs: 0,
    draws: 0,
    quads: 0,
    blurPasses: 0,
    textureUploads: 0,
    textUploads: 0,
    uploadedPixels: 0
  };
}
function createVentanaFrameTiming() {
  const times = new Float32Array(240);
  let size = 0, next = 0, previous;
  return {
    sample(now) {
      if (previous !== undefined) {
        times[next] = now - previous;
        next = (next + 1) % times.length;
        size = Math.min(size + 1, times.length);
      }
      previous = now;
    },
    pause() {
      previous = undefined;
    },
    snapshot() {
      const sorted = Array.from(times.subarray(0, size)).sort((a, b) => a - b);
      return {
        samples: size,
        p95Ms: sorted[Math.ceil(size * 0.95) - 1] ?? 0,
        p99Ms: sorted[Math.ceil(size * 0.99) - 1] ?? 0,
        over33Ms: sorted.filter((time) => time > 1000 / 30).length
      };
    }
  };
}
function openVentanaDiagnostics(ui) {
  const read = () => ui.diagnostics();
  let previous = read();
  let sampledAt = performance.now();
  const rows = (now, seconds) => [
    { text: `Windows  ${now.openWindows} open   ${now.minimizedWindows} minimized` },
    { text: `Clay     ${now.layoutPasses} passes   ${now.layoutMs.toFixed(2)} ms total` },
    { text: `Fit text ${now.intrinsicMeasurements} measurements` },
    { text: `UI build ${now.lastBuildMs.toFixed(2)} ms last   ${now.builds} total` },
    { text: now.hostFrames.samples ? `Host P95 ${now.hostFrames.p95Ms.toFixed(1)} ms   P99 ${now.hostFrames.p99Ms.toFixed(1)} ms` : "Host frame timing unavailable" },
    { text: `Host     ${now.hostFrames.over33Ms}/${now.hostFrames.samples} frames over 33 ms` },
    { text: `Draws    ${Math.round((now.draws - previous.draws) / seconds)}/s   ${now.quads} quads total` },
    { text: `Blur     ${Math.round((now.blurPasses - previous.blurPasses) / seconds)}/s   ${now.blurPasses} passes total` },
    { text: `Uploads  ${now.textureUploads} textures   ${now.textUploads} text` },
    { text: `Pixels   ${now.uploadedPixels.toLocaleString()} uploaded` }
  ];
  return ui.openWindow({
    id: "ventana-diagnostics",
    title: "Ventana Diagnostics",
    width: 440,
    height: 260,
    rememberLayout: false,
    scrollContent: true,
    minimizable: true,
    content: rows(previous, 1),
    refresh() {
      const time = performance.now();
      if (time - sampledAt < 750)
        return false;
      const now = read();
      ui.getWindow("ventana-diagnostics")?.update({ content: rows(now, (time - sampledAt) / 1000) });
      previous = now;
      sampledAt = time;
      return true;
    }
  });
}

// src/RadialMenu.ts
var RADIAL_MENU_SIZE = 224;
var CENTER = RADIAL_MENU_SIZE / 2;
var ITEM_DISTANCE = 69;
var ITEM_WIDTH = 76;
var ITEM_HEIGHT = 56;
var MAX_CANCEL_DISTANCE_SQUARED = 16 ** 2;
var TEXTURE_SCALE = 2;
var ITEM_STRIDE = ITEM_WIDTH * TEXTURE_SCALE + 4;
var ITEM_ROW = RADIAL_MENU_SIZE * TEXTURE_SCALE + 4;
var ROW_STRIDE = ITEM_HEIGHT * TEXTURE_SCALE + 4;
var DIRECTION_X = [0, 1, 0, -1];
var DIRECTION_Y = [-1, 0, 1, 0];
function radialMenuDirection(x, y) {
  return Math.abs(x) > Math.abs(y) ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0;
}
function radialMenuHit(x, y) {
  x -= CENTER;
  y -= CENTER;
  if (x * x + y * y <= MAX_CANCEL_DISTANCE_SQUARED)
    return -2;
  const index = radialMenuDirection(x, y);
  return Math.abs(x - DIRECTION_X[index] * ITEM_DISTANCE) <= ITEM_WIDTH / 2 && Math.abs(y - DIRECTION_Y[index] * ITEM_DISTANCE) <= ITEM_HEIGHT / 2 ? index : -1;
}
function createRadialMenu(batch) {
  const { context, region } = batch;
  const panelRegion = region(0, 0, ITEM_ROW - 4, ITEM_ROW - 4);
  const cancelRegion = region(ITEM_ROW, 0, 64, 64);
  const frames = DIRECTION_X.map((_, index) => region(index * ITEM_STRIDE, ITEM_ROW, ITEM_WIDTH * TEXTURE_SCALE, ITEM_HEIGHT * TEXTURE_SCALE));
  const selectedFrames = DIRECTION_X.map((_, index) => region(index * ITEM_STRIDE, ITEM_ROW + ROW_STRIDE, ITEM_WIDTH * TEXTURE_SCALE, ITEM_HEIGHT * TEXTURE_SCALE));
  context.save();
  context.scale(TEXTURE_SCALE, TEXTURE_SCALE);
  const panel = context.createRadialGradient(CENTER, CENTER - 30, 12, CENTER, CENTER, 104);
  panel.addColorStop(0, "rgba(36, 49, 68, .95)");
  panel.addColorStop(1, "rgba(13, 19, 29, .86)");
  context.beginPath();
  context.arc(CENTER, CENTER, 102, 0, Math.PI * 2);
  context.fillStyle = panel;
  context.fill();
  context.strokeStyle = "#91a6ba60";
  context.stroke();
  context.beginPath();
  const cancelX = ITEM_ROW / TEXTURE_SCALE + 16;
  context.arc(cancelX, 16, 15, 0, Math.PI * 2);
  context.fillStyle = "#101826";
  context.fill();
  context.strokeStyle = "#8193aa90";
  context.stroke();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#eef4ff";
  context.font = "19px system-ui, sans-serif";
  context.fillText("×", cancelX, 15);
  context.restore();
  batch.invalidateAtlas();
  let currentItems = null;
  function paintItem(item, index, active) {
    const x = index * ITEM_STRIDE / TEXTURE_SCALE;
    const y = (ITEM_ROW + (active ? ROW_STRIDE : 0)) / TEXTURE_SCALE;
    context.beginPath();
    context.roundRect(x + 1, y + 1, ITEM_WIDTH - 2, ITEM_HEIGHT - 2, 11);
    context.fillStyle = active ? "#26384c" : "rgba(15, 23, 36, .94)";
    context.fill();
    context.strokeStyle = active ? item.color : "#8193aa68";
    context.stroke();
    context.fillStyle = item.color;
    context.font = "700 19px system-ui, sans-serif";
    context.fillText(item.glyph, x + ITEM_WIDTH / 2, y + 19);
    context.font = "600 10px system-ui, sans-serif";
    context.fillStyle = "#eef4ff";
    context.fillText(item.label, x + ITEM_WIDTH / 2, y + 38, ITEM_WIDTH - 8);
  }
  return {
    setItems(items) {
      if (items === currentItems)
        return;
      currentItems = items;
      context.save();
      context.scale(TEXTURE_SCALE, TEXTURE_SCALE);
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.clearRect(0, ITEM_ROW / TEXTURE_SCALE, ITEM_STRIDE * 4 / TEXTURE_SCALE, ROW_STRIDE * 2 / TEXTURE_SCALE);
      for (let index = 0;index < items.length; index++) {
        paintItem(items[index], index, false);
        paintItem(items[index], index, true);
      }
      context.restore();
      batch.invalidateAtlas();
    },
    draw(x, y, scale, selected) {
      batch.quad(x, y, RADIAL_MENU_SIZE * scale, RADIAL_MENU_SIZE * scale, panelRegion);
      for (let index = 0;index < frames.length; index++) {
        batch.quad(x + (CENTER + DIRECTION_X[index] * ITEM_DISTANCE - ITEM_WIDTH / 2) * scale, y + (CENTER + DIRECTION_Y[index] * ITEM_DISTANCE - ITEM_HEIGHT / 2) * scale, ITEM_WIDTH * scale, ITEM_HEIGHT * scale, index === selected ? selectedFrames[index] : frames[index]);
      }
      batch.quad(x + (CENTER - 16) * scale, y + (CENTER - 16) * scale, 32 * scale, 32 * scale, cancelRegion);
    }
  };
}

// src/Taskbar.ts
var GAP = 4;
var PADDING2 = 4;
var HEIGHT = 26;
function createVentanaTaskbar(options, icons, open, viewportWidth, { plain }) {
  const actions = new Map;
  let windows = [];
  let handle = null;
  let pending = false;
  let version = 0;
  let stopped = false;
  let appliedOffset = 12;
  let hovered;
  let entries = [];
  function readOffset() {
    const offset = typeof options.offset === "function" ? options.offset() : options.offset;
    return typeof offset === "number" && Number.isFinite(offset) ? Math.max(0, offset) : 12;
  }
  function sync() {
    if (stopped)
      return;
    version++;
    entries = [...actions.values(), ...windows].map((action) => {
      icons.prepare(action.icon);
      const control = {
        tooltip: plain(action.title),
        onActivate() {
          if (!action.disabled?.())
            action.action();
        },
        onHover(pointer) {
          const next = pointer ? control : undefined;
          if (hovered === next)
            return;
          hovered = next;
          handle?.invalidate();
        }
      };
      return { action, control, disabled: action.disabled?.() ?? false };
    });
    if (!entries.length) {
      handle?.close();
      handle = null;
      return;
    }
    const anchor = options.anchor ?? "bottom-center";
    appliedOffset = readOffset();
    const dynamicCenter = typeof options.offset === "function" && anchor.endsWith("-center");
    const horizontalInset = dynamicCenter ? 12 : appliedOffset;
    const available = Math.max(1, viewportWidth() - 2 * (horizontalInset + PADDING2));
    const rows = [];
    let row = [];
    let rowWidth = 0, widest = 0;
    for (const [index, { action }] of entries.entries()) {
      const width = Math.min(available, 16 + (action.icon ? 20 : 0) + Math.min(140, plain(action.title).length * 7));
      if (row.length && rowWidth + GAP + width > available) {
        rows.push({ direction: "row", height: HEIGHT, gap: GAP, children: row });
        row = [];
        rowWidth = 0;
      }
      rowWidth += (row.length ? GAP : 0) + width;
      widest = Math.max(widest, rowWidth);
      row.push({ id: `chip-${index}`, width, height: HEIGHT, background: 1 });
    }
    rows.push({ direction: "row", height: HEIGHT, gap: GAP, children: row });
    const width = widest + 2 * PADDING2;
    const height = rows.length * (HEIGHT + GAP) - GAP + 2 * PADDING2;
    const content = [{ width: "grow", height: "grow", padding: PADDING2, gap: GAP, scroll: true, children: rows }];
    if (handle?.isOpen) {
      handle.update({ width, height, content, anchorMargin: appliedOffset });
      return;
    }
    if (pending)
      return;
    pending = true;
    const openedVersion = version;
    open({
      title: "Taskbar",
      width,
      height,
      minWidth: 1,
      minHeight: 1,
      content,
      smartAnchor: anchor,
      anchorMargin: appliedOffset,
      frameless: true,
      styleRole: "taskbar",
      closable: false,
      draggable: false,
      resizable: false,
      transition: "none",
      refresh() {
        let changed = false;
        const offset = readOffset();
        if (offset !== appliedOffset) {
          if (!dynamicCenter) {
            sync();
            return true;
          }
          appliedOffset = offset;
          handle?.update({ anchorMargin: offset });
          changed = true;
        }
        for (const entry of entries) {
          const disabled = entry.action.disabled?.() ?? false;
          changed ||= entry.disabled !== disabled;
          entry.disabled = disabled;
        }
        return changed;
      },
      paintElement(id, batch, bounds, clip, context) {
        const entry = entries[Number(id.slice(5))];
        if (!entry)
          return;
        const { action, control, disabled } = entry;
        const style = context.theme.styles?.taskbar;
        const button = context.theme.styles?.button;
        batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, button?.background ?? 640961006, clip);
        if ("attention" in action && action.attention) {
          batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, 3044421563, clip);
        } else if (hovered === control && !disabled) {
          batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 5, style?.hoverBackground ?? button?.hoverBackground ?? 2209143616, clip);
        }
        if (action.icon)
          icons.paint(batch, action.icon, bounds.x + 13, bounds.y + bounds.height / 2, disabled ? 3941727333 : 3941727487, clip);
        const inset = action.icon ? 25 : 7;
        if (disabled)
          batch.text(plain(action.title), bounds.x + inset, bounds.y + 6, 3941727333, bounds, 0.8);
        else
          batch.title(action.title, bounds.x + inset, bounds.y + 1, bounds.width - inset - 6, style?.color);
        context.control(bounds, control, clip);
      }
    }).then((result) => {
      pending = false;
      if (stopped || !entries.length) {
        result?.close();
        return;
      }
      handle = result;
      if (result && version !== openedVersion)
        sync();
    }).catch((error) => {
      pending = false;
      console.error("Could not open the Ventana taskbar", error);
    });
  }
  return {
    update(entries) {
      windows = entries;
      sync();
    },
    register(action) {
      actions.set(action.id, action);
      sync();
      return () => {
        if (actions.get(action.id) !== action)
          return;
        actions.delete(action.id);
        sync();
      };
    },
    destroy() {
      stopped = true;
      actions.clear();
      handle?.close();
    }
  };
}

// src/TextInput.ts
function createVentanaTextInput(options) {
  const element = options.element ?? document.createElement("input");
  element.type = "text";
  element.autocomplete = "off";
  if (options.maxLength !== undefined)
    element.maxLength = options.maxLength;
  element.enterKeyHint = options.enterKeyHint ?? "done";
  element.setAttribute("aria-label", options.label);
  element.dataset["ventanaTextInput"] = "";
  Object.assign(element.style, {
    position: "fixed",
    opacity: "0",
    pointerEvents: "none",
    width: "1px",
    height: "1px",
    padding: "0",
    border: "0",
    fontSize: "16px"
  });
  const events = new AbortController;
  const { signal } = events;
  let composing = false;
  let compositionStart = 0, compositionLength = 0;
  let focused = false;
  let left;
  let top;
  function sync() {
    if (composing)
      return false;
    const model = options.read();
    const value = options.decode?.(model) ?? model;
    if (value === element.value)
      return false;
    element.value = value;
    element.setSelectionRange(value.length, value.length);
    return true;
  }
  function readInput() {
    const value = (!composing ? options.encode?.(element.value) : undefined) ?? element.value;
    if (!options.decode && value !== element.value) {
      const { selectionStart: start, selectionEnd: end } = element;
      element.value = value;
      if (start !== null && end !== null)
        element.setSelectionRange(start, end);
    }
    if ((!composing || options.commitDuringComposition !== false) && value !== options.read())
      options.write(value);
    options.invalidate();
  }
  element.addEventListener("compositionstart", () => {
    composing = true;
    compositionStart = element.selectionStart ?? 0;
    compositionLength = 0;
    options.invalidate();
  }, { signal });
  element.addEventListener("compositionupdate", (event) => {
    compositionLength = event.data.length;
  }, { signal });
  element.addEventListener("compositionend", () => {
    composing = false;
    readInput();
  }, { signal });
  element.addEventListener("input", readInput, { signal });
  element.addEventListener("focus", () => {
    sync();
    focused = true;
    options.onFocusChange?.(true);
    options.invalidate();
  }, { signal });
  element.addEventListener("blur", () => {
    focused = false;
    if (composing) {
      composing = false;
      readInput();
    }
    options.onFocusChange?.(false);
    options.invalidate();
    if (!options.element)
      element.remove();
  }, { signal });
  element.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (!composing && !event.isComposing && event.keyCode !== 229)
      options.onKey(event);
    if (sync())
      options.invalidate();
  }, { signal });
  document.addEventListener("selectionchange", () => {
    if (focused)
      options.invalidate();
  }, { signal });
  function place(x, y) {
    x = Math.round(x);
    y = Math.round(y);
    if (x !== left)
      element.style.left = `${left = x}px`;
    if (y !== top)
      element.style.top = `${top = y}px`;
  }
  return {
    get focused() {
      return focused;
    },
    get value() {
      return element.value;
    },
    get composition() {
      return composing ? { start: compositionStart, end: compositionStart + compositionLength } : undefined;
    },
    get selectionStart() {
      return element.selectionStart ?? 0;
    },
    get selectionEnd() {
      return element.selectionEnd ?? 0;
    },
    get selectionDirection() {
      return element.selectionDirection;
    },
    sync,
    place,
    focus(x, y, index) {
      sync();
      place(x, y);
      if (!element.isConnected && !options.element)
        document.body.append(element);
      element.focus({ preventScroll: true });
      if (index !== undefined)
        element.setSelectionRange(index, index);
      options.invalidate();
    },
    select(start, end, direction = "forward") {
      element.setSelectionRange(start, end, direction);
      options.invalidate();
    },
    blur() {
      element.blur();
    },
    destroy() {
      element.blur();
      events.abort();
      if (!options.element)
        element.remove();
    }
  };
}

// src/TextField.ts
var graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
function createVentanaTextField(host, options) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const style = options.style ?? {};
  const font = style.font ?? "14px Inter, system-ui, sans-serif";
  const inset = style.inset ?? 8;
  let bounds;
  let layoutScale = 1, scroll = 0, textWidth = 0;
  let value, runs = [];
  let rasterKey = "", revision = 0;
  let anchor, selectingPointer;
  const offsets = new Map;
  let caretVisible = true, caretTimer;
  let destroyed = false;
  function resetCaret() {
    window.clearInterval(caretTimer);
    caretVisible = true;
    if (input.focused && !input.composition && host.animationsEnabled())
      caretTimer = window.setInterval(() => {
        caretVisible = !caretVisible;
        host.invalidate();
      }, 530);
    host.invalidate();
  }
  const input = createVentanaTextInput({
    label: options.label,
    element: options.element,
    maxLength: options.maxLength,
    enterKeyHint: options.enterKeyHint,
    read: options.value,
    write: options.onChange,
    encode: options.encode,
    decode: options.decode,
    commitDuringComposition: false,
    onKey(event) {
      options.onKey?.(event);
      if (!event.defaultPrevented && event.key === "Enter" && options.onSubmit) {
        event.preventDefault();
        options.onSubmit();
      }
    },
    invalidate: resetCaret,
    onFocusChange(focused) {
      if (!focused)
        selectingPointer = anchor = undefined;
      options.onFocusChange?.(focused);
    }
  });
  function updateLayout() {
    input.sync();
    const next = input.value;
    if (next === value)
      return;
    value = next;
    offsets.clear();
    context.font = font;
    textWidth = 0;
    runs = (options.runs?.(value) ?? [{ text: value, start: 0 }]).map((run) => {
      const width = context.measureText(run.text).width;
      const positioned = { ...run, x: textWidth, width };
      textWidth += width;
      return positioned;
    });
  }
  function measureOffset(index) {
    for (const run of runs) {
      if (index <= run.start)
        return run.x;
      if (index < run.start + run.text.length)
        return run.x + context.measureText(run.text.slice(0, index - run.start)).width;
    }
    return textWidth;
  }
  function offset(index) {
    const cached = offsets.get(index);
    if (cached !== undefined)
      return cached;
    const position = measureOffset(index);
    offsets.set(index, position);
    return position;
  }
  function indexAt(x) {
    const target = x / layoutScale + scroll - inset;
    if (target < 0)
      return 0;
    for (const run of runs) {
      if (target >= run.x + run.width)
        continue;
      const stops = run.stops ??= [...Array.from(graphemes.segment(run.text), (part) => part.index), run.text.length];
      let low = 0, high = stops.length - 1;
      while (low < high) {
        const mid = low + high >>> 1;
        const left = offset(run.start + stops[mid]);
        const right = offset(run.start + stops[mid + 1]);
        if (target < (left + right) / 2)
          high = mid;
        else
          low = mid + 1;
      }
      return run.start + stops[low];
    }
    return input.value.length;
  }
  function focus(pointer) {
    if (destroyed)
      return;
    const point = bounds ? host.clientPoint(bounds.x + inset * layoutScale, bounds.y + bounds.height / 2) : host.clientPoint(0, 0);
    updateLayout();
    input.focus(point.x, point.y, pointer ? indexAt(pointer.x) : undefined);
  }
  const control = {
    cursor: "text",
    onActivate(pointer) {
      options.onPointerFocus?.();
      focus(pointer);
    },
    onPointer(phase, pointer) {
      if (phase === "down") {
        if (selectingPointer !== undefined)
          return;
        options.onPointerFocus?.();
        focus(pointer);
        selectingPointer = pointer.id;
        anchor = pointer.type === "touch" ? undefined : input.selectionStart;
      } else if (pointer.id !== selectingPointer)
        return;
      else if (phase === "move" && anchor !== undefined) {
        const caret = indexAt(pointer.x);
        if (caret !== (input.selectionDirection === "backward" ? input.selectionStart : input.selectionEnd)) {
          input.select(Math.min(anchor, caret), Math.max(anchor, caret), caret < anchor ? "backward" : "forward");
        }
      } else if (phase === "up" || phase === "cancel")
        selectingPointer = anchor = undefined;
    }
  };
  function paint(batch, area, clip, scale = 1, themeColor) {
    if (destroyed)
      return;
    bounds = area;
    layoutScale = scale;
    updateLayout();
    const density = host.outputPixelScale() ?? { x: devicePixelRatio || 1, y: devicePixelRatio || 1 };
    const visible = Math.max(0, area.width - inset * scale * 2);
    if (!visible)
      return;
    const start = offset(input.selectionStart), end = offset(input.selectionEnd);
    const caret = input.selectionDirection === "backward" ? start : end;
    const caretWidth = 1 / density.x;
    const viewWidth = Math.max(0, (visible - caretWidth) / scale);
    scroll = input.focused ? Math.max(0, Math.min(caret, Math.max(caret - viewWidth, Math.min(scroll, textWidth - viewWidth)))) : 0;
    const left = Math.round((area.x + inset * scale) * density.x) / density.x;
    const top = Math.round(area.y * density.y) / density.y;
    const pixelWidth = Math.max(1, Math.round(visible * density.x));
    const pixelHeight = Math.max(1, Math.round(area.height * density.y));
    const viewport = { x: left, y: top, width: pixelWidth / density.x, height: pixelHeight / density.y };
    const fieldClip = { x: Math.max(clip.x, left), y: Math.max(clip.y, top), width: 0, height: 0 };
    fieldClip.width = Math.min(clip.x + clip.width, left + viewport.width) - fieldClip.x;
    fieldClip.height = Math.min(clip.y + clip.height, top + viewport.height) - fieldClip.y;
    if (fieldClip.width <= 0 || fieldClip.height <= 0)
      return;
    const xAt = (position) => Math.round((left + (position - scroll) * scale) * density.x) / density.x;
    const caretHeight = Math.min(area.height, (style.caretHeight ?? 18) * scale);
    const caretY = Math.round((area.y + (area.height - caretHeight) / 2 + (style.baseline === "alphabetic" ? 0 : style.offsetY ?? 0) * scale) * density.y) / density.y;
    const caretColor = style.caret ?? themeColor ?? 3891198719;
    if (input.focused && end > start)
      batch.quad(xAt(start), caretY, xAt(end) - xAt(start), caretHeight, batch.white, style.selection ?? 1097509631, fieldClip);
    const baseline = area.height / 2 / scale + (style.offsetY ?? 0);
    const key = JSON.stringify([value, scroll, baseline, pixelWidth, pixelHeight, scale, density.x, density.y, themeColor]);
    if (value || options.placeholder) {
      if (key !== rasterKey) {
        if (canvas.width !== pixelWidth)
          canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight)
          canvas.height = pixelHeight;
        context.setTransform(scale * density.x, 0, 0, scale * density.y, 0, 0);
        context.clearRect(0, 0, viewport.width / scale, viewport.height / scale);
        context.font = font;
        context.textBaseline = style.baseline ?? "middle";
        const color = themeColor === undefined ? style.color ?? "#e7eefa" : `#${(themeColor >>> 0).toString(16).padStart(8, "0")}`;
        if (value)
          for (const run of runs) {
            context.fillStyle = run.color ?? color;
            context.fillText(run.text, run.x - scroll, baseline);
          }
        else if (options.placeholder) {
          context.fillStyle = style.placeholderColor ?? "#8793a6";
          context.fillText(options.placeholder, 0, baseline);
        }
        rasterKey = key;
        revision++;
      }
      batch.image(canvas, revision, viewport, { clip: fieldClip, smooth: true, text: true });
    }
    if (input.focused) {
      const caretX = xAt(caret);
      const point = host.clientPoint(caretX, caretY + caretHeight);
      input.place(point.x, point.y);
      const composition = input.composition;
      if (composition && composition.start < composition.end) {
        const from = xAt(offset(composition.start)), to = xAt(offset(composition.end));
        batch.quad(from, caretY + caretHeight, to - from, 1 / density.y, batch.white, caretColor, fieldClip);
      }
      if (start === end && (caretVisible || !host.animationsEnabled()))
        batch.quad(caretX, caretY, caretWidth, caretHeight, batch.white, caretColor, fieldClip);
    }
  }
  if (document.fonts.status === "loading")
    document.fonts.ready.then(() => {
      if (destroyed)
        return;
      value = undefined;
      rasterKey = "";
      host.invalidate();
    });
  return {
    control,
    focus,
    paint,
    get focused() {
      return input.focused;
    },
    get selectionStart() {
      return input.selectionStart;
    },
    get selectionEnd() {
      return input.selectionEnd;
    },
    select: input.select,
    sync() {
      if (input.sync())
        host.invalidate();
    },
    blur: input.blur,
    destroy() {
      if (destroyed)
        return;
      destroyed = true;
      input.destroy();
      window.clearInterval(caretTimer);
    }
  };
}

// src/Tooltips.ts
var PADDING3 = 8;
var EDGE_MARGIN = 8;
var POINTER_GAP = 12;
var MAX_WIDTH = 280;
var MAX_LABEL_LENGTH = 1024;
var BACKGROUND = 286464245;
var DIVIDER = 4294967066;
var ICON_BACKGROUND = 102;
var EFFECT_ICON_SIZE = 24;
var MAIN_ICON_SIZE = 48;
var RICH_PADDING = 10;
var BODY_SCALE = 0.72;
var decoder = new TextDecoder;
function wrapText(text, width, scale) {
  const capacity = Math.max(1, Math.floor(width / (GLYPH_WIDTH2 * scale)));
  return text.split(`
`).flatMap((paragraph) => {
    const lines = [];
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const characters = [...word];
      if (line && [...line].length + 1 + characters.length > capacity) {
        lines.push(line);
        line = "";
      }
      for (let index = 0;index + capacity < characters.length; index += capacity) {
        lines.push(characters.slice(index, index + capacity).join(""));
      }
      const tail = characters.slice(Math.max(0, Math.ceil(characters.length / capacity) - 1) * capacity).join("");
      line += line ? " " + tail : tail;
    }
    lines.push(line);
    return lines;
  });
}
function richLayout(content, width, details) {
  const innerWidth = Math.max(1, width - 2 * RICH_PADDING);
  let textBudget = 8000;
  function detail(feature, width, height) {
    const id = `detail-${details.size}`;
    details.set(id, feature);
    return { id, width, height, background: 1 };
  }
  function text(value, width, color, scale = BODY_SCALE, badge = false) {
    const clipped = value.slice(0, Math.min(384, textBudget));
    textBudget -= clipped.length;
    const lines = wrapText(clipped, width - (badge ? 8 : 0), scale);
    return detail({ kind: "text", lines, color, scale, badge }, width, Math.ceil(lines.length * GLYPH_HEIGHT2 * scale) + (badge ? 4 : 0));
  }
  const imageSize = content.iconSize ?? MAIN_ICON_SIZE;
  const hasPortrait = !!content.icon && innerWidth >= imageSize + 70;
  const infoWidth = innerWidth - (hasPortrait ? imageSize + 12 : 0);
  const valueWidth = content.value && infoWidth >= 52 ? Math.min(Math.floor(infoWidth / 2), Math.ceil(content.value.length * GLYPH_WIDTH2 * BODY_SCALE) + 8) : 0;
  const heading = valueWidth ? { direction: "row", gap: 8, children: [
    text(content.title, infoWidth - valueWidth - 8, content.color, 0.89),
    text(content.value, valueWidth, 4177198335, BODY_SCALE, true)
  ] } : text(content.title, infoWidth, content.color, 0.89);
  const sections = [{ width: infoWidth, gap: 3, children: [
    heading,
    ...content.lines.slice(0, 48).map((line) => text(line.text, infoWidth, line.color))
  ] }];
  let remainingRows = 32;
  for (const [groupIndex, group] of (content.groups ?? []).entries()) {
    if (!remainingRows || !textBudget)
      break;
    const rows = group.rows.slice(0, remainingRows);
    if (!rows.length && !group.footer)
      continue;
    remainingRows -= rows.length;
    const columns = group.columns === 2 && infoWidth >= 165 ? 2 : 1;
    const cellWidth = (infoWidth - 8 * (columns - 1)) / columns;
    const withIcon = cellWidth >= EFFECT_ICON_SIZE + 26 && (group.icons ?? rows.some((row) => !!row.icon));
    const bodyWidth = cellWidth - (withIcon ? EFFECT_ICON_SIZE + 8 : 0);
    const section = [detail({ kind: "divider" }, "grow", 1)];
    if (group.heading)
      section.push(text(group.heading, infoWidth, 2729362431, 0.67));
    for (let index = 0;index < rows.length; index += columns) {
      const cells = rows.slice(index, index + columns).map((row, offset) => {
        const blocks = { width: bodyWidth, gap: 2, children: [
          text(row.label, bodyWidth, group.color),
          ...row.description ? [text(row.description, bodyWidth, 2729362431)] : []
        ] };
        return withIcon ? { width: cellWidth, direction: "row", gap: 8, children: [
          detail({ kind: "icon", group: groupIndex, row: index + offset }, EFFECT_ICON_SIZE, EFFECT_ICON_SIZE),
          blocks
        ] } : blocks;
      });
      section.push({ direction: "row", gap: 8, children: cells });
    }
    if (group.footer)
      section.push(text(group.footer.text, infoWidth, group.footer.color));
    sections.push({ width: "grow", gap: 4, children: section });
  }
  const info = { width: infoWidth, gap: 7, children: sections };
  const children = [hasPortrait ? { width: "grow", direction: "row", gap: 12, children: [
    detail({ kind: "icon", inset: 2 }, imageSize, imageSize),
    info
  ] } : info];
  return { id: "tooltip", width: "grow", padding: RICH_PADDING, gap: 7, background: BACKGROUND, children };
}
function createVentanaTooltips(clay, invalidate, readDelay, theme) {
  const bounds = { x: 0, y: 0, width: 0, height: 0 };
  let owner;
  let target;
  let label = "";
  let x = 0, y = 0;
  let timer = 0;
  let refreshTimer = 0;
  let visible = false;
  let layoutLabel = "";
  let rich;
  let richKey = "";
  let layoutWidth = -1, layoutHeight = -1;
  let contentWidth = 0, contentHeight = 0;
  let lines = [];
  let details = [];
  function cancelTimer() {
    if (timer)
      window.clearTimeout(timer);
    if (refreshTimer)
      window.clearInterval(refreshTimer);
    timer = 0;
    refreshTimer = 0;
  }
  function clear() {
    cancelTimer();
    owner = target = undefined;
    label = "";
    rich = undefined;
    richKey = "";
    if (!visible)
      return;
    visible = false;
    invalidate();
  }
  function show() {
    timer = 0;
    visible = true;
    if (typeof label !== "string") {
      refreshContent();
      refreshTimer = window.setInterval(refreshContent, 150);
    } else {
      rich = undefined;
      richKey = "";
    }
    invalidate();
  }
  function refreshContent() {
    if (typeof label === "string")
      return;
    const next = label.read();
    const groups = next?.groups;
    const key = next ? JSON.stringify([
      next.title,
      next.color,
      !!next.icon,
      next.iconSize,
      next.value,
      next.lines,
      groups?.map((group) => [
        group.color,
        group.columns,
        group.heading,
        group.icons ?? group.rows.some((row) => !!row.icon),
        group.rows.map((row) => [row.label, row.description]),
        group.footer
      ])
    ]) : "";
    if (key === richKey && next?.icon === rich?.icon && !groups?.some((group, i) => group.rows.some((row, j) => row.icon !== rich?.groups?.[i]?.rows[j]?.icon)))
      return;
    rich = next;
    richKey = key;
    invalidate();
  }
  function track(nextOwner, nextTarget, text, nextX, nextY, immediate = false) {
    const moved = nextX !== x || nextY !== y;
    x = nextX;
    y = nextY;
    const sameLabel = typeof label === "string" || typeof text === "string" ? label === text : label.key === text.key;
    if (owner === nextOwner && target === nextTarget && sameLabel) {
      label = text;
      if (visible && moved)
        invalidate();
      return;
    }
    if (typeof text === "string" && !text.trim()) {
      clear();
      return;
    }
    cancelTimer();
    owner = nextOwner;
    target = nextTarget;
    label = text;
    const wasVisible = visible;
    visible = false;
    const delay = immediate ? 0 : readDelay?.() ?? 0;
    if (Number.isFinite(delay) && delay > 0 || typeof text !== "string") {
      timer = window.setTimeout(show, Number.isFinite(delay) ? Math.max(0, delay) : 0);
      if (wasVisible)
        invalidate();
    } else {
      show();
    }
  }
  function measure(width, height) {
    if (rich === null) {
      contentWidth = contentHeight = 0;
      layoutLabel = "";
      return;
    }
    const text = typeof label === "string" ? label : "";
    const key = rich ? richKey : text;
    if (key === layoutLabel && width === layoutWidth && height === layoutHeight)
      return;
    const detailIds = new Map;
    const layout = packLayout2(rich ? richLayout(rich, width, detailIds) : {
      id: "tooltip",
      padding: PADDING3,
      background: BACKGROUND,
      children: [
        { text: text.length <= MAX_LABEL_LENGTH ? text : text.slice(0, MAX_LABEL_LENGTH - 3) + "..." }
      ]
    });
    const panelId = layout.ids.get("tooltip");
    const detailCommands = new Map(Array.from(detailIds, ([id, detail]) => [layout.ids.get(id), detail]));
    const count = clay.run(layout, width, height, 0);
    const commands = new DataView(clay.commandBytes.buffer, clay.commandBytes.byteOffset, clay.commandBytes.byteLength);
    const nextLines = [];
    const nextDetails = [];
    contentWidth = contentHeight = 0;
    for (let index = 0;index < count; index++) {
      const offset = index * COMMAND_STRIDE2;
      const kind = commands.getUint32(offset, true);
      if (kind === 1 /* Rectangle */) {
        const id = commands.getUint32(offset + 4, true);
        const rectangle = {
          x: commands.getFloat32(offset + 8, true),
          y: commands.getFloat32(offset + 12, true),
          width: commands.getFloat32(offset + 16, true),
          height: commands.getFloat32(offset + 20, true)
        };
        if (id === panelId) {
          contentWidth = rectangle.width;
          contentHeight = rectangle.height;
        } else {
          const detail = detailCommands.get(id);
          if (detail)
            nextDetails.push({ detail, bounds: rectangle });
        }
      } else if (kind === 3 /* Text */) {
        const start = commands.getUint32(offset + 28, true);
        const length = commands.getUint32(offset + 32, true);
        nextLines.push({
          text: decoder.decode(layout.text.subarray(start, start + length)),
          x: commands.getFloat32(offset + 8, true),
          y: commands.getFloat32(offset + 12, true),
          color: commands.getUint32(offset + 24, true)
        });
      }
    }
    lines = nextLines;
    details = nextDetails;
    layoutLabel = key;
    layoutWidth = width;
    layoutHeight = height;
  }
  function place(pointer, size, extent, margin) {
    const after = pointer + POINTER_GAP;
    const preferred = after + size <= extent - margin ? after : pointer - POINTER_GAP - size;
    return Math.max(margin, Math.min(extent - margin - size, preferred));
  }
  function paint(batch, viewWidth, viewHeight) {
    bounds.width = 0;
    if (!visible)
      return;
    const marginX = Math.min(EDGE_MARGIN, viewWidth / 4);
    const marginY = Math.min(EDGE_MARGIN, viewHeight / 4);
    const width = Math.min(MAX_WIDTH, viewWidth - marginX * 2);
    const height = viewHeight - marginY * 2;
    if (width <= (rich ? RICH_PADDING : PADDING3) * 2 || height <= PADDING3 * 2)
      return;
    batch.prepareFont();
    measure(width, height);
    if (!contentWidth || !contentHeight)
      return;
    bounds.width = Math.min(width, contentWidth);
    bounds.height = Math.min(height, contentHeight);
    bounds.x = place(x, bounds.width, viewWidth, marginX);
    bounds.y = place(y, bounds.height, viewHeight, marginY);
    const material = theme?.material;
    const style = theme?.styles?.tooltip;
    const background = style?.background ?? material?.tooltipBackground ?? BACKGROUND;
    if (material)
      batch.material(bounds, 6, background, material.grain, material.effect);
    else
      batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 6, background);
    batch.rounded(bounds.x, bounds.y, bounds.width, bounds.height, 6, style?.border ?? (material ? theme.border : 4294967104), undefined, 1);
    batch.clipToWindow(bounds, 6);
    for (const { detail, bounds: detailBounds } of details) {
      const { width, height } = detailBounds;
      const x = bounds.x + detailBounds.x, y = bounds.y + detailBounds.y;
      if (detail.kind === "divider")
        batch.quad(x, y, width, height, batch.white, DIVIDER, bounds);
      else if (detail.kind === "icon") {
        batch.rounded(x, y, width, height, 4, ICON_BACKGROUND, bounds);
        const image = detail.group === undefined ? rich?.icon : rich?.groups?.[detail.group]?.rows[detail.row]?.icon;
        image?.paint(batch, x + (detail.inset ?? 0), y + (detail.inset ?? 0), bounds);
        batch.rounded(x, y, width, height, 4, DIVIDER, bounds, 1);
      } else {
        if (detail.badge)
          batch.rounded(x, y, width, height, 3, 4294967066, bounds);
        const top = y + (detail.badge ? 2 : 0);
        const left = x + (detail.badge ? 4 : 0);
        detail.lines.forEach((line, index) => batch.text(line, left, top + index * GLYPH_HEIGHT2 * detail.scale, detail.color ?? style?.color ?? 3891198719, bounds, detail.scale));
      }
    }
    for (const line of lines) {
      if (line.y >= bounds.height)
        break;
      batch.text(line.text, bounds.x + line.x, bounds.y + line.y, style?.color ?? line.color, bounds);
    }
    batch.clipToWindow();
  }
  return {
    get bounds() {
      return visible && bounds.width > 0 ? bounds : undefined;
    },
    get title() {
      return visible ? rich?.title ?? (typeof label === "string" ? label : undefined) : undefined;
    },
    track,
    clear,
    paint
  };
}

// src/WindowAnchors.ts
function placeViewportAnchor(bounds, anchor, margin, width, height) {
  bounds.x = anchor.endsWith("left") ? margin : anchor.endsWith("right") ? width - bounds.width - margin : (width - bounds.width) / 2;
  bounds.y = anchor.startsWith("bottom") ? height - bounds.height - margin : margin + (anchor === "top-center" ? 35 : 0);
}
function placeWindowAnchor(bounds, target, anchor) {
  const { side, align, padding = 0, offset = 0 } = anchor;
  const alignment = align === "start" ? 0 : align === "center" ? 0.5 : 1;
  if (side === "top" || side === "bottom") {
    bounds.x = target.x + (target.width - bounds.width) * alignment + offset;
    bounds.y = side === "top" ? target.y - bounds.height - padding : target.y + target.height + padding;
  } else {
    bounds.x = side === "left" ? target.x - bounds.width - padding : target.x + target.width + padding;
    bounds.y = target.y + (target.height - bounds.height) * alignment + offset;
  }
}
function placeWindowAnchors(windows, lookup, width, height) {
  const visible = new Map;
  function place(entry) {
    if (entry.state !== "open")
      return false;
    const placed = visible.get(entry);
    if (placed !== undefined)
      return placed;
    visible.set(entry, false);
    if (entry.windowAnchor) {
      const target = lookup(entry.windowAnchor.targetId);
      if (!target || !place(target)) {
        entry.setAnchorVisible(false);
        return false;
      }
      if (!entry.isMaximized) {
        placeWindowAnchor(entry.bounds, target.bounds, entry.windowAnchor);
        entry.clampToViewport(width, height);
      }
    }
    entry.setAnchorVisible(true);
    visible.set(entry, true);
    return true;
  }
  for (const entry of windows)
    if (entry.windowAnchor)
      place(entry);
}
function clampWindowGroup(root, windows, width, height) {
  if (!root.id || root.isMaximized)
    return;
  let left = root.bounds.x, right = left + root.bounds.width;
  let top = root.bounds.y, bottom = top + root.bounds.height;
  function include(id, parent) {
    for (const entry of windows) {
      const anchor = entry.windowAnchor;
      if (anchor?.targetId !== id || !entry.anchorVisible || entry.state !== "open" || entry.isMaximized || entry === root)
        continue;
      const bounds = { ...entry.bounds };
      placeWindowAnchor(bounds, parent, anchor);
      left = Math.min(left, bounds.x);
      top = Math.min(top, bounds.y);
      right = Math.max(right, bounds.x + bounds.width);
      bottom = Math.max(bottom, bounds.y + bounds.height);
      if (entry.id)
        include(entry.id, bounds);
    }
  }
  include(root.id, root.bounds);
  if (right - left <= width)
    root.bounds.x += Math.max(-left, Math.min(0, width - right));
  if (bottom - top <= height)
    root.bounds.y += Math.max(-top, Math.min(0, height - bottom));
}

// src/WindowDragSparks.ts
var LIFE = 290;
var INTERVAL = 22;
var LIMIT = 45;
var GRAVITY = 460;
function createWindowDragSparks() {
  const sparks = [];
  let lastSpawn = -Infinity;
  return {
    move(bounds, dx, dy, speed, now) {
      if (now - lastSpawn < INTERVAL || speed < 0.11)
        return;
      lastSpawn = now;
      const { x, y, width, height } = bounds;
      const distance = Math.hypot(dx, dy);
      const ux = -dx / distance, uy = -dy / distance;
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      const force = 75 + 125 * speed;
      for (let i = 0;i < 5; i++) {
        const spacing = (i + 0.5 + 0.35 * Math.sin(now * 0.051 + i * 5)) / 5;
        const spread = (spacing - 0.5) * 102;
        const strength = force * (0.58 + 0.42 * Math.abs(Math.cos(now * 0.066 + i * 2)));
        if (sparks.length >= LIMIT)
          sparks.shift();
        sparks.push({
          x: horizontal ? x + (dx > 0 ? 0 : width) : x + width * spacing,
          y: horizontal ? y + height * spacing : y + (dy > 0 ? 0 : height),
          vx: ux * strength - uy * spread,
          vy: uy * strength + ux * spread - 40,
          born: now,
          size: 1.15 + spacing
        });
      }
    },
    advance(now) {
      while (sparks.length && now - sparks[0].born >= LIFE)
        sparks.shift();
      return sparks.length > 0;
    },
    paint(batch, rgb, now) {
      for (const spark of sparks) {
        const age = Math.max(0, now - spark.born) / 1000;
        const fade = Math.max(0, 1 - age * 1000 / LIFE);
        const x = spark.x + spark.vx * age;
        const y = spark.y + spark.vy * age + GRAVITY * age * age / 2;
        const tail = Math.min(age, 0.038);
        batch.line(x, y, x - spark.vx * tail, y - (spark.vy + GRAVITY * age) * tail, spark.size, rgb | Math.round(fade * 201));
        batch.burnParticle(x, y, spark.size * 2.8, spark.size * 2.8, rgb | Math.round(fade * 112));
        batch.burnParticle(x, y, spark.size, spark.size, 4294500096 | Math.round(fade * 236));
      }
    },
    includeBounds(include) {
      for (const { x, y } of sparks)
        include({ x, y, width: 0, height: 0 }, 87, 1);
    },
    clear() {
      sparks.length = 0;
      lastSpawn = -Infinity;
    }
  };
}

// src/WindowDragEffects.ts
var TRAIL_LIFE = 205;
var LANDING_LIFE = 310;
var TRAIL_LIMIT = 6;
function createWindowDragEffects() {
  const trail = [];
  const sparks = createWindowDragSparks();
  let window2;
  let mode = "off";
  let landing;
  let lastMove = 0;
  let speed = 0;
  let wobble;
  function clear() {
    window2?.setDragWobble();
    window2 = undefined;
    mode = "off";
    landing = undefined;
    trail.length = 0;
    sparks.clear();
    speed = 0;
    wobble = undefined;
  }
  function move(entry, previousX, previousY, grab, now, animation) {
    const { x, y, width, height } = entry.bounds;
    const distance = Math.hypot(x - previousX, y - previousY);
    if (!distance)
      return;
    if (entry !== window2 || landing !== undefined) {
      clear();
      window2 = entry;
      mode = animation;
      lastMove = now - 16;
      if (mode === "wobble")
        wobble = createWindowWobble(width, height, grab);
    }
    if (wobble) {
      wobble.displace(x - previousX, y - previousY);
      return;
    }
    const elapsed = Math.max(9, now - lastMove);
    speed = Math.min(1, distance / elapsed / 1.35);
    lastMove = now;
    if (mode === "sparks") {
      sparks.move(entry.bounds, x - previousX, y - previousY, speed, now);
      return;
    }
    const last = trail.at(-1);
    if (!last || Math.hypot(previousX - last.x, previousY - last.y) >= 9) {
      if (trail.length === TRAIL_LIMIT)
        trail.shift();
      trail.push({ x: previousX, y: previousY, width, height, radius: entry.radius, time: now, energy: 0.45 + speed * 0.55 });
    }
  }
  function release(entry, now, commit) {
    if (window2 !== entry || landing !== undefined)
      return false;
    if (commit) {
      landing = now;
      wobble?.release();
    } else
      clear();
    return true;
  }
  function advance(now, enabled) {
    if (!window2)
      return false;
    if (!enabled || window2.state !== "open" || !window2.anchorVisible) {
      clear();
      return false;
    }
    if (wobble) {
      const animating = wobble.advance(now);
      window2.setDragWobble(animating ? wobble : undefined);
      if (landing !== undefined && !animating)
        clear();
      return animating;
    }
    if (mode === "sparks") {
      const active = sparks.advance(now);
      if (!active && landing !== undefined)
        clear();
      return active;
    }
    while (trail.length && now - trail[0].time >= TRAIL_LIFE)
      trail.shift();
    if (landing !== undefined && now - landing >= LANDING_LIFE)
      clear();
    return trail.length > 0 || landing !== undefined;
  }
  function paint(entry, batch, theme, now) {
    if (window2 !== entry || mode === "off" || mode === "wobble")
      return;
    batch.setWindowMotion(1, 0, 0, 1);
    batch.clipToWindow();
    if (mode === "sparks") {
      sparks.paint(batch, (theme.material?.rim ?? 4289614592) & 4294967040, now);
      return;
    }
    const rgb = (theme.material?.rim ?? 2496397056) & 4294967040;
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
    batch.rounded(x - spread, y - spread, width + spread * 2, height + spread * 2, entry.radius + spread, rgb | Math.round(139 * fade), undefined, 1.7, 4.5);
  }
  return {
    move,
    release,
    advance,
    paint,
    clear,
    includeBounds(include) {
      if (mode === "sparks")
        sparks.includeBounds(include);
      else if (window2)
        include(window2.visualBounds, 29, 1);
      for (const sample of trail)
        include(sample, 4, 1);
    }
  };
}

// src/WindowGestures.ts
function createWindowGestures(pointAt) {
  const captures = new Map;
  function finish(id, phase) {
    const capture = captures.get(id);
    if (!capture)
      return;
    captures.delete(id);
    if (capture.element?.hasPointerCapture(id))
      capture.element.releasePointerCapture(id);
    capture.control.onPointer?.(phase, capture.pointer);
  }
  return {
    get active() {
      return captures.size > 0;
    },
    start(entry, hit, event) {
      if (!hit.control.onPointer || captures.has(event.pointerId))
        return false;
      const current = captures.values().next().value;
      if (current && (event.pointerType !== "touch" || current.pointer.type !== "touch" || (current.entry !== entry || current.control !== hit.control) && !(current.control.concurrentTouch && hit.control.concurrentTouch)))
        return false;
      const element = event.isTrusted && event.target instanceof Element ? event.target : undefined;
      const pointer = { ...hit.pointer, id: event.pointerId, type: event.pointerType };
      captures.set(pointer.id, { entry, control: hit.control, bounds: { ...hit.bounds }, pointer, element });
      element?.setPointerCapture(pointer.id);
      hit.control.onPointer("down", pointer);
      return true;
    },
    dispatch(event, phase) {
      const capture = captures.get(event.pointerId);
      if (!capture)
        return false;
      if (phase === "move" || phase === "up") {
        capture.pointer = { ...capture.pointer, ...pointAt(capture.entry, capture.bounds, event.clientX, event.clientY) };
      }
      if (phase === "move")
        capture.control.onPointer?.(phase, capture.pointer);
      else
        finish(event.pointerId, phase);
      return true;
    },
    cancel(entry) {
      for (const [id, capture] of captures)
        if (!entry || capture.entry === entry)
          finish(id, "cancel");
    },
    cancelHidden() {
      for (const [id, capture] of captures)
        if (!capture.entry.anchorVisible)
          finish(id, "cancel");
    }
  };
}

// src/WindowIcons.ts
function createWindowIcons(invalidate) {
  let media;
  const getMedia = () => media ??= createContextMenuMedia(invalidate, 2048);
  const icons = new WeakMap;
  const pictures = new Map;
  const labels = new Map;
  function prepareImage(image) {
    const { url, source, size = 16, background, rounded, cornerRadius, pixelArt, invert } = image;
    const key = JSON.stringify([url, source?.x, source?.y, source?.width, source?.height, size, background, rounded, cornerRadius, pixelArt, invert]);
    const existing = pictures.get(key);
    if (existing)
      return existing;
    const atlas = getMedia();
    const picture = atlas.icon(image);
    const prepared = {
      get ready() {
        return picture.ready;
      },
      size: picture.width,
      paint(batch, x, y, clip, opacity, displaySize) {
        atlas.paint(batch, picture, x, y, clip, rounded, opacity, cornerRadius, displaySize);
      }
    };
    pictures.set(key, prepared);
    return prepared;
  }
  return {
    prepareImage,
    paintArtwork(batch, image, bounds, fit, clipping) {
      return getMedia().paintArtwork(batch, image, bounds, fit, clipping);
    },
    prepareLabel(spans, color) {
      const key = JSON.stringify([spans, color]);
      const existing = labels.get(key);
      if (existing)
        return existing;
      const atlas = getMedia();
      const picture = atlas.text(spans, color);
      const label = {
        height: picture.height,
        paint(batch, x, y, clip) {
          atlas.paint(batch, picture, x, y, clip);
        }
      };
      labels.set(key, label);
      return label;
    },
    prepare(icon) {
      if (typeof icon !== "object" || icons.has(icon))
        return;
      icons.set(icon, prepareImage({ ...icon, size: 16 }));
    },
    paint(batch, icon, centerX, centerY, color, clip) {
      if (typeof icon === "string")
        batch.text(icon, centerX - [...icon].length * GLYPH_WIDTH2 / 2, centerY - 8, color, clip);
      else {
        icons.get(icon)?.paint(batch, centerX - 8, centerY - 8, clip, (color & 255) / 255);
      }
    },
    destroy() {
      media?.destroy();
    }
  };
}

// src/WindowWorkspace.ts
function isPlacement(value) {
  if (typeof value !== "object" || !value)
    return false;
  const { x, y, width, height } = value;
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
}
function createVentanaLayoutStorage(key, storage = () => window.localStorage) {
  function readLayout() {
    try {
      const data = JSON.parse(storage().getItem(key) ?? "[]");
      if (Array.isArray(data))
        return new Map(data.filter((value) => Array.isArray(value) && typeof value[0] === "string" && isPlacement(value[1])));
    } catch {}
    return new Map;
  }
  return {
    read(id) {
      return readLayout().get(id);
    },
    write(id, bounds) {
      if (!isPlacement(bounds))
        return;
      const layout = readLayout();
      layout.set(id, bounds);
      try {
        storage().setItem(key, JSON.stringify([...layout]));
      } catch {}
    },
    clear() {
      try {
        storage().removeItem(key);
      } catch {}
    }
  };
}
function snapWindowToViewport(bounds, width, height, distance) {
  const right = width - bounds.x - bounds.width;
  const bottom = height - bounds.y - bounds.height;
  if (Math.min(Math.abs(bounds.x), Math.abs(right)) <= distance)
    bounds.x = Math.abs(bounds.x) <= Math.abs(right) ? 0 : width - bounds.width;
  if (Math.min(Math.abs(bounds.y), Math.abs(bottom)) <= distance)
    bounds.y = Math.abs(bounds.y) <= Math.abs(bottom) ? 0 : height - bounds.height;
}

// src/WindowArtwork.ts
function mergeWindowImages(base, patch) {
  if (patch === undefined)
    return base;
  if (!base || !patch)
    return patch;
  return { ...base, ...patch, frame: patch.frame === undefined ? base.frame : patch.frame === null || !base.frame ? patch.frame : { ...base.frame, ...patch.frame } };
}
function paintWindowImage(batch, icons, image, bounds, fit = "stretch", clipping) {
  if (!image || bounds.width <= 0 || bounds.height <= 0 || (image.opacity ?? 1) <= 0)
    return false;
  return icons.paintArtwork(batch, image, bounds, image.fit ?? fit, clipping);
}
function paintWindowFrame(batch, icons, frame, bounds) {
  const { x, y, width, height } = bounds;
  const size = Math.min(frame.size ?? 8, width / 2, height / 2);
  if (!(size > 0))
    return;
  const innerWidth = width - 2 * size, innerHeight = height - 2 * size;
  const right = x + width - size, bottom = y + height - size;
  paintWindowImage(batch, icons, frame.topLeft, { x, y, width: size, height: size });
  paintWindowImage(batch, icons, frame.top, { x: x + size, y, width: innerWidth, height: size });
  paintWindowImage(batch, icons, frame.topRight, { x: right, y, width: size, height: size });
  paintWindowImage(batch, icons, frame.left, { x, y: y + size, width: size, height: innerHeight });
  paintWindowImage(batch, icons, frame.right, { x: right, y: y + size, width: size, height: innerHeight });
  paintWindowImage(batch, icons, frame.bottomLeft, { x, y: bottom, width: size, height: size });
  paintWindowImage(batch, icons, frame.bottom, { x: x + size, y: bottom, width: innerWidth, height: size });
  paintWindowImage(batch, icons, frame.bottomRight, { x: right, y: bottom, width: size, height: size });
}

// src/Theme.ts
var VENTANA_GLASS_THEME = Object.freeze({
  radius: 10,
  framelessRadius: 8,
  background: 252646591,
  header: 64,
  border: 4294967060,
  focusedBorder: 4294967078,
  shadow: 102,
  focusedShadow: 128,
  blur: 10,
  saturation: 1.4
});
var VENTANA_SMOKE_THEME = Object.freeze(themed({
  background: 304229560,
  header: 388971455,
  border: 2344338251,
  focusedBorder: 2446648504,
  shadow: 17305722,
  focusedShadow: 17305752,
  saturation: 1.1,
  material: { grain: 0.14, rim: 2431254509, tooltipBackground: 287583989 }
}));
var VENTANA_FIRE_THEME = themed({
  background: 454038456,
  header: 756291246,
  border: 4285153610,
  focusedBorder: 4290014667,
  shadow: 537067654,
  focusedShadow: 738459791,
  material: { effect: "fire", grain: 0.1, rim: 4285808107, tooltipBackground: 621941994 }
});
var VENTANA_GLOW_THEME = themed({
  background: 202975674,
  header: 270812084,
  border: 1893662542,
  focusedBorder: 2615869390,
  material: { effect: "glow", grain: 0.055, rim: 1725956077, tooltipBackground: 186264558 }
});
var VENTANA_PRISM_THEME = themed({
  background: 269887379,
  header: 387987846,
  border: 3033071454,
  focusedBorder: 3789094866,
  blur: 13,
  saturation: 1.55,
  material: { effect: "prism", grain: 0.075, rim: 3537960941, tooltipBackground: 387790317 }
});
var VENTANA_AURORA_THEME = themed({
  background: 119219635,
  header: 186922925,
  border: 1845284449,
  focusedBorder: 2332022726,
  blur: 14,
  material: { effect: "aurora", grain: 0.055, rim: 1979439600, tooltipBackground: 270939885 }
});
var VENTANA_STORM_THEME = themed({
  background: 269756105,
  header: 505561277,
  border: 2678783829,
  focusedBorder: 3385458639,
  saturation: 0.85,
  material: { effect: "storm", grain: 0.14, rim: 3064594414, tooltipBackground: 404501997 }
});
var VENTANA_BLUEPRINT_THEME = themed({
  radius: 5,
  framelessRadius: 5,
  background: 102446534,
  header: 136791993,
  border: 1439299182,
  focusedBorder: 2464022490,
  material: { effect: "blueprint", grain: 0.035, rim: 1775960048, tooltipBackground: 153567982 }
});
var papyrus = { url: new URL("./papyrus.webp", import.meta.url).href };
var papyrusEdge = (x, y, width, height) => ({ ...papyrus, opacity: 0.62, source: { x, y, width, height } });
var VENTANA_PAPYRUS_THEME = themed({
  radius: 5,
  framelessRadius: 5,
  background: 924980991,
  header: 1546919157,
  border: 2640849625,
  focusedBorder: 3921177311,
  shadow: 554829992,
  focusedShadow: 554830029,
  blur: 0,
  material: { effect: "papyrus", grain: 0.08, rim: 4224155632, tooltipBackground: 925046007 },
  images: {
    header: { ...papyrus, opacity: 0.29, fit: "cover" },
    body: { ...papyrus, opacity: 0.45, fit: "cover" },
    frame: {
      size: 5,
      top: papyrusEdge(20, 0, 728, 20),
      right: papyrusEdge(748, 20, 20, 728),
      bottom: papyrusEdge(20, 748, 728, 20),
      left: papyrusEdge(0, 20, 20, 728),
      topLeft: papyrusEdge(0, 0, 20, 20),
      topRight: papyrusEdge(748, 0, 20, 20),
      bottomLeft: papyrusEdge(0, 748, 20, 20),
      bottomRight: papyrusEdge(748, 748, 20, 20)
    }
  }
});
var VENTANA_DEEPSEA_THEME = themed({
  background: 52177094,
  header: 70535369,
  border: 986499959,
  focusedBorder: 2432690139,
  shadow: 1055142,
  focusedShadow: 1055169,
  blur: 12,
  saturation: 1.12,
  material: { effect: "deepsea", grain: 0.025, rim: 1677717992, tooltipBackground: 86258166 }
});
var VENTANA_ARCANE_THEME = themed({
  radius: 7,
  framelessRadius: 6,
  background: 420293072,
  header: 806702271,
  border: 2539252097,
  focusedBorder: 3516987619,
  shadow: 268705433,
  focusedShadow: 268705463,
  blur: 11,
  material: { effect: "arcane", grain: 0.04, rim: 3550019571, tooltipBackground: 537998582 }
});
var VENTANA_ECLIPSE_THEME = themed({
  radius: 12,
  background: 285873630,
  header: 621812684,
  border: 3613740146,
  focusedBorder: 4287916773,
  shadow: 335808936,
  focusedShadow: 470027208,
  saturation: 0.72,
  material: { effect: "eclipse", grain: 0.045, rim: 4289166070, tooltipBackground: 554703349 }
});
var VENTANA_FROST_THEME = themed({
  radius: 7,
  background: 237188531,
  header: 440095421,
  border: 2362638219,
  focusedBorder: 3253534693,
  blur: 16,
  saturation: 0.76,
  material: { effect: "frost", grain: 0.075, rim: 3303997429, tooltipBackground: 338707954 }
});
var VENTANA_MERCURY_THEME = themed({
  radius: 12,
  background: 370877908,
  header: 657341923,
  border: 2409609109,
  focusedBorder: 3790405608,
  blur: 5,
  saturation: 0.35,
  material: { effect: "mercury", grain: 0.055, rim: 3588882421, tooltipBackground: 472266485 }
});
function themed(preset) {
  const background = preset.background ?? VENTANA_GLASS_THEME.background;
  const header = preset.header ?? VENTANA_GLASS_THEME.header;
  const border = preset.border ?? VENTANA_GLASS_THEME.border;
  const accent = (preset.focusedBorder ?? VENTANA_GLASS_THEME.focusedBorder) & 4294967040;
  const focusBorder = accent | 192;
  return {
    ...preset,
    styles: {
      chrome: { background: header, border },
      panel: { background, border },
      button: { background: header, border, hoverBackground: accent | 86 },
      primary: { background: accent | 80, border: focusBorder, hoverBackground: accent | 121 },
      input: { background, border, hoverBackground: background, focusBorder },
      menu: { border, hoverBackground: accent | 59 },
      tooltip: { border },
      toast: { border },
      taskbar: { border }
    }
  };
}
var VENTANA_THEMES = {
  glass: { label: "Glass", theme: VENTANA_GLASS_THEME },
  smoke: { label: "Smoke", theme: VENTANA_SMOKE_THEME },
  fire: { label: "Fire", theme: VENTANA_FIRE_THEME },
  glow: { label: "Glow", theme: VENTANA_GLOW_THEME },
  prism: { label: "Prism", theme: VENTANA_PRISM_THEME },
  aurora: { label: "Aurora", theme: VENTANA_AURORA_THEME },
  storm: { label: "Storm", theme: VENTANA_STORM_THEME },
  blueprint: { label: "Blueprint", theme: VENTANA_BLUEPRINT_THEME },
  papyrus: { label: "Papyrus", theme: VENTANA_PAPYRUS_THEME },
  deepsea: { label: "Deep Sea", theme: VENTANA_DEEPSEA_THEME },
  arcane: { label: "Arcane", theme: VENTANA_ARCANE_THEME },
  eclipse: { label: "Eclipse", theme: VENTANA_ECLIPSE_THEME },
  frost: { label: "Frost", theme: VENTANA_FROST_THEME },
  mercury: { label: "Mercury", theme: VENTANA_MERCURY_THEME }
};
function resolveVentanaTheme(base, preset) {
  if (preset === undefined)
    return base;
  if (typeof preset === "string")
    base = VENTANA_GLASS_THEME;
  const patch = typeof preset === "string" ? VENTANA_THEMES[preset].theme : preset;
  let styles = base.styles;
  if (patch.styles) {
    const merged = { ...styles };
    for (const role of Object.keys(patch.styles)) {
      merged[role] = { ...styles?.[role], ...patch.styles[role] };
    }
    styles = merged;
  }
  return { ...base, ...patch, styles, images: mergeWindowImages(base.images, patch.images) };
}
var VENTANA_ANIMATIONS = {
  classic: "Classic",
  spring: "Spring",
  warp: "Warp",
  float: "Float",
  burn: "Burn",
  iris: "Iris",
  dissolve: "Dissolve",
  off: "Off"
};
var VENTANA_DRAG_ANIMATIONS = {
  wobble: "Wobble",
  trail: "Trail",
  sparks: "Sparks",
  off: "Off"
};

// src/Window.ts
import * as Phaser from "phaser";

// src/WindowMotion.ts
var WINDOW_MOTION = {
  spring: {
    openMs: 340,
    closeMs: 220,
    scaleX: 0.85,
    scaleY: 0.85,
    minimizedX: 0.72,
    minimizedY: 0.72,
    drift: 23,
    minimizedDrift: 58,
    overshoot: 1.05
  },
  warp: {
    openMs: 390,
    closeMs: 250,
    scaleX: 1.1,
    scaleY: 0.08,
    minimizedX: 0.84,
    minimizedY: 0.08,
    drift: 0,
    minimizedDrift: 46,
    overshoot: 0.48
  },
  float: {
    openMs: 410,
    closeMs: 290,
    scaleX: 0.96,
    scaleY: 0.91,
    minimizedX: 0.85,
    minimizedY: 0.82,
    drift: 46,
    minimizedDrift: 82,
    overshoot: 0
  }
};

// src/Window.ts
var VENTANA_HEADER_HEIGHT = 34;
var HEADER_HEIGHT = VENTANA_HEADER_HEIGHT;
var RESIZE_EDGE = 6;
var RESIZE_CORNER = 12;
var HEADER_PADDING = 10;
var BUTTON_SIZE = 26;
var BUTTON_GAP = 2;
var decoder2 = new TextDecoder;
function createVentanaWindow(options, clay, theme, icons) {
  const bounds = { x: options.x ?? 24, y: options.y ?? 36, width: options.width ?? 440, height: options.height ?? 310 };
  const visualBounds = { ...bounds };
  const backdropBounds = { ...bounds };
  const elementBackdrops = [];
  const closable = options.closable !== false;
  const showMinimize = options.minimizable ?? !!options.onMinimize;
  const maximizable = options.maximizable === true;
  let maximizedFrom;
  let smartAnchor = options.smartAnchor;
  let anchorVisible = options.windowAnchor === undefined;
  const closeOffset = HEADER_PADDING + BUTTON_SIZE;
  const maximizeOffset = closeOffset + (closable ? BUTTON_SIZE + BUTTON_GAP : 0);
  const minimizeOffset = maximizeOffset + (maximizable ? BUTTON_SIZE + BUTTON_GAP : 0);
  const customOffset = minimizeOffset + (showMinimize ? BUTTON_SIZE + BUTTON_GAP : 0);
  const buttonY = (HEADER_HEIGHT - BUTTON_SIZE) / 2;
  let hoveredAction = 0 /* None */;
  let pressedAction = 0 /* None */;
  let state = "open";
  let transitionStart;
  let transitionComplete = false;
  let transitionOpacity = 1;
  let appearance = options.appearance?.();
  let transitionScale = 1;
  let transitionScaleY = 1;
  let fromOpacity = 0;
  let fromScale = 0.92;
  let fromScaleY = 0.92;
  let flyOffset = 0;
  let slide = 0;
  let fromSlide = 0;
  let fromFly = 42;
  let offsetY = 0;
  let fromOffsetY;
  let boundsMotion;
  let animatedRadius;
  let restoredMinimized = false;
  let minimizedRestoreBounds;
  function transition() {
    return state === "minimized" || restoredMinimized ? "default" : options.transition ?? "default";
  }
  function flyDirection() {
    return transition() === "default" ? options.windowAnchor?.side : undefined;
  }
  let motionX = 0;
  let motionY = 0;
  let dragWobble;
  const layoutPosition = { x: 0, y: 0 };
  let burnFront = NO_WINDOW_BURN;
  let burnPhase = 0;
  let burnRevealing = false;
  let restoreBurnPhase = 0;
  let revealMask = NO_WINDOW_BURN;
  let revealVisibility = 1;
  let fromReveal = 0;
  let aimOpacity = 1;
  let baseImages;
  let localImages;
  let artwork;
  function windowImages() {
    const base = options.transparent || options.styleRole && options.styleRole !== "panel" ? undefined : theme.images;
    if (base !== baseImages || options.images !== localImages) {
      baseImages = base;
      localImages = options.images;
      artwork = mergeWindowImages(base, localImages);
    }
    return artwork;
  }
  function pack(config) {
    return packLayout2({ width: "grow", height: "grow", children: config.frameless ? config.content : [
      { width: "grow", height: HEADER_HEIGHT },
      { width: "grow", height: "grow", padding: config.bodyPadding ?? 12, gap: 12, scroll: config.scrollContent, children: config.content }
    ] });
  }
  let layout = pack(options);
  const elementNames = new Map;
  function indexElements() {
    elementNames.clear();
    for (const [name, id] of layout.ids)
      elementNames.set(id, name);
  }
  function prepareIcons() {
    icons.prepare(options.icon);
    for (const action of options.headerActions ?? [])
      icons.prepare(action.icon);
  }
  indexElements();
  prepareIcons();
  const elementBounds = { x: 0, y: 0, width: 0, height: 0 };
  const headerClip = { x: 0, y: 0, width: 0, height: HEADER_HEIGHT };
  const clip = { x: 0, y: 0, width: 0, height: 0 };
  const clips = [clip];
  let scroll = 0, scrollRange = 0, scrollTop = 0, scrollBottom = 0;
  let layoutWidth = -1, layoutHeight = -1, layoutScroll = -1;
  let count = 0;
  let cache = new DataView(new ArrayBuffer(64 * COMMAND_STRIDE2));
  let cacheBytes = new Uint8Array(cache.buffer);
  let layoutPasses = 0;
  let layoutMs = 0;
  let normalBounds = null;
  let debugWidth = 0;
  let debugDirty = false;
  let pointerX = -1, pointerY = -1, pointerPressed = false, pressQueued = false, wheelDelta = 0;
  const hitRegions = [];
  let hitCount = 0;
  let hovered = false;
  let hoveredControl;
  let keyboardControl;
  let keyboardRegion;
  let paintedMaterial = false;
  const paintContext = {
    theme,
    get hovered() {
      return hovered;
    },
    isControlHovered(control) {
      return hoveredControl === control;
    },
    paintMaterial(batch, area, clip, background, radius, region = "body") {
      const { x, y, width, height } = area;
      const material = theme.material;
      if (material) {
        paintedMaterial = true;
        batch.material(area, radius, background, material.grain, material.effect, clip);
      } else if (background) {
        batch.rounded(x, y, width, height, radius, background, clip);
      }
      const local = options.images?.[region];
      const image = options.images === null ? null : local === undefined ? theme.images?.[region] : local;
      if (image)
        paintWindowImage(batch, icons, image, area, "cover", { clip, radius });
      if (radius && material)
        batch.rim(area, radius, material.rim, material.effect, 0.55, clip);
    },
    control(area, control, clip = bounds) {
      const x = Math.max(area.x, clip.x);
      const y = Math.max(area.y, clip.y);
      const width = Math.min(area.x + area.width, clip.x + clip.width) - x;
      const height = Math.min(area.y + area.height, clip.y + clip.height) - y;
      if (width <= 0 || height <= 0 || control.disabled)
        return;
      const index = hitCount++;
      const hit = hitRegions[index] ?? (hitRegions[index] = { bounds: { ...area }, clip: new Phaser.Geom.Rectangle, control });
      Object.assign(hit.bounds, area);
      hit.clip.setTo(x, y, width, height);
      hit.control = control;
      if (keyboardControl === control)
        keyboardRegion = hit;
    }
  };
  function inspectorWidth() {
    return Math.min(debugWidth, Math.max(0, Math.floor(bounds.width - (options.minWidth ?? 220))));
  }
  function windowRadius(size) {
    if (maximizedFrom)
      return 0;
    return Math.max(0, Math.min(options.radius ?? (options.frameless ? theme.framelessRadius : theme.radius), size.width / 2, size.height / 2));
  }
  function cornerRadius() {
    return animatedRadius ?? windowRadius(bounds);
  }
  function setBurn(phase, revealing) {
    burnPhase = phase;
    burnRevealing = revealing;
    burnFront = windowBurnFront(bounds.height, burnRemaining(phase, revealing));
  }
  function advanceMotion(now, animations) {
    const flySide = flyDirection();
    const reducedMotion = animations === "off";
    const burn = animations === "burn";
    const reveal = animations === "iris" || animations === "dissolve" ? animations : undefined;
    const revealDuration = reveal ? WINDOW_REVEAL_DURATION[reveal] : 0;
    if (options.appearance)
      appearance = options.appearance();
    const { Cubic, Back, Quintic, Sine } = Phaser.Math.Easing;
    burnFront = NO_WINDOW_BURN;
    let visibility = 1;
    if (boundsMotion) {
      const { from, to, start, fromRadius } = boundsMotion;
      const duration = burn ? WINDOW_BURN_DURATION : revealDuration || 300;
      const progress = reducedMotion ? 1 : Phaser.Math.Clamp((now - start) / duration, 0, 1);
      const ignitionEnd = 0.48;
      const expansion = burn ? Math.max(0, (progress - ignitionEnd) / (1 - ignitionEnd)) : progress;
      const eased = animations === "spring" ? Quintic.Out(expansion) : Cubic.Out(expansion);
      for (const axis of ["x", "y", "width", "height"])
        bounds[axis] = Phaser.Math.Linear(from[axis], to[axis], eased);
      animatedRadius = Phaser.Math.Linear(fromRadius, windowRadius(to), eased);
      if (progress === 1) {
        boundsMotion = undefined;
        animatedRadius = undefined;
      } else if (burn) {
        if (progress < ignitionEnd)
          setBurn(progress / ignitionEnd, false);
        else
          setBurn(expansion, true);
      } else if (reveal) {
        visibility = 1 - (reveal === "iris" ? 0.65 : 0.72) * Math.sin(progress * Math.PI) ** 2;
      }
    }
    const motion = transition();
    const fade = motion === "fade";
    const slidesDown = motion === "slide-down";
    const exiting = state !== "open";
    const profile = motion === "default" && !flySide ? WINDOW_MOTION[animations] : undefined;
    const revealsWindow = reveal && motion === "default" && !flySide;
    const burningMinimize = state === "minimized" && burn;
    const burningRestore = restoredMinimized && burn;
    const fadeTiming = fade ? options.fadeTiming : undefined;
    const duration = reducedMotion || motion === "none" ? 0 : fadeTiming ? exiting ? fadeTiming.exit : fadeTiming.enter : burningMinimize || burningRestore ? WINDOW_BURN_DURATION : profile ? exiting ? profile.closeMs : profile.openMs : revealsWindow ? revealDuration : slidesDown ? 200 : flySide ? exiting ? 190 : 280 : exiting || fade ? 180 : 250;
    transitionStart ??= now;
    const delay = !exiting && fromOpacity === 0 ? fadeTiming?.delay ?? 0 : 0;
    const progress = duration && !transitionComplete ? Phaser.Math.Clamp((now - transitionStart - delay) / duration, 0, 1) : 1;
    const eased = fadeTiming ? progress : exiting || fade || flySide ? Cubic.Out(progress) : Back.Out(progress);
    if (slidesDown) {
      const slideEase = exiting ? 1 - Cubic.Out(1 - progress) : Cubic.Out(progress);
      slide = Phaser.Math.Linear(fromSlide, exiting ? 0 : 1, slideEase);
    }
    transitionOpacity = slidesDown ? 1 : Math.min(1, Phaser.Math.Linear(fromOpacity, exiting ? 0 : 1, eased));
    transitionScale = fade || flySide || slidesDown ? 1 : Phaser.Math.Linear(fromScale, exiting ? 0.95 : 1, eased);
    transitionScaleY = transitionScale;
    flyOffset = flySide ? Phaser.Math.Linear(fromFly, exiting ? 42 : 0, eased) : 0;
    if (profile) {
      const minimized = state === "minimized" || restoredMinimized;
      const scaleX = minimized ? profile.minimizedX : profile.scaleX;
      const scaleY = minimized ? profile.minimizedY : profile.scaleY;
      const travel = minimized ? profile.minimizedDrift : profile.drift;
      const scaleEase = exiting ? Cubic.In(progress) : profile.overshoot ? Back.Out(progress, profile.overshoot) : Sine.Out(progress);
      const fresh = fromOffsetY === undefined && !exiting;
      const startOffset = fromOffsetY ?? (exiting ? 0 : travel);
      const opacity = exiting ? 1 - Cubic.In(progress) : Cubic.Out(progress);
      transitionOpacity = exiting ? fromOpacity * opacity : Phaser.Math.Linear(fromOpacity, 1, opacity);
      transitionScale = Phaser.Math.Linear(fresh ? scaleX : fromScale, exiting ? scaleX : 1, scaleEase);
      transitionScaleY = Phaser.Math.Linear(fresh ? scaleY : fromScaleY, exiting ? scaleY : 1, scaleEase);
      offsetY = Phaser.Math.Linear(startOffset, exiting ? travel : 0, scaleEase);
    } else
      offsetY = 0;
    if (progress < 1 && (burningMinimize || burningRestore)) {
      setBurn(burningRestore ? Phaser.Math.Linear(restoreBurnPhase, 1, progress) : progress, burningRestore);
      transitionScale = transitionScaleY = 1;
      transitionOpacity = burningRestore ? 1 : fromOpacity;
    }
    if (revealsWindow && progress < 1) {
      const ease = reveal === "iris" ? Cubic.InOut(progress) : Sine.InOut(progress);
      visibility = Phaser.Math.Linear(fromReveal, exiting ? 0 : 1, ease);
      transitionScale = transitionScaleY = 1;
      transitionOpacity = 1;
    }
    revealVisibility = visibility;
    revealMask = reveal && visibility < 1 ? windowRevealMask(reveal, visibility, bounds) : NO_WINDOW_BURN;
    syncVisualBounds();
    if (progress === 1) {
      restoredMinimized = false;
      transitionComplete = true;
    }
    return progress < 1 || !!boundsMotion;
  }
  function syncVisualBounds() {
    const flySide = flyDirection();
    motionX = (bounds.x + bounds.width / 2) * (1 - transitionScale) + (flySide === "left" ? flyOffset : flySide === "right" ? -flyOffset : 0);
    motionY = (bounds.y + bounds.height / 2) * (1 - transitionScaleY) + (flySide === "top" ? flyOffset : flySide === "bottom" ? -flyOffset : 0) + offsetY;
    if (transition() === "slide-down")
      motionY -= (1 - slide) * bounds.height;
    backdropBounds.x = bounds.x * transitionScale + motionX;
    backdropBounds.y = bounds.y * transitionScaleY + motionY;
    backdropBounds.width = bounds.width * transitionScale;
    backdropBounds.height = bounds.height * transitionScaleY;
    const extent = dragWobble?.extent;
    visualBounds.x = backdropBounds.x + (extent?.left ?? 0) * transitionScale;
    visualBounds.y = backdropBounds.y + (extent?.top ?? 0) * transitionScaleY;
    visualBounds.width = backdropBounds.width + (extent ? extent.right - extent.left : 0) * transitionScale;
    visualBounds.height = backdropBounds.height + (extent ? extent.bottom - extent.top : 0) * transitionScaleY;
  }
  function undoWobble(x, y) {
    const baseX = (x - motionX) / transitionScale, baseY = (y - motionY) / transitionScaleY;
    let flatX = baseX, flatY = baseY;
    if (dragWobble)
      for (let iteration = 0;iteration < 8; iteration++) {
        const u = (flatX - bounds.x) / bounds.width;
        const v = (flatY - bounds.y) / bounds.height;
        flatX = baseX - dragWobble.offsetX(u, v);
        flatY = baseY - dragWobble.offsetY(u, v);
      }
    layoutPosition.x = flatX;
    layoutPosition.y = flatY;
    return layoutPosition;
  }
  function layoutX(x, y) {
    return dragWobble ? undoWobble(x, y).x : (x - motionX) / transitionScale;
  }
  function layoutY(x, y) {
    return dragWobble ? undoWobble(x, y).y : (y - motionY) / transitionScaleY;
  }
  function actionAt(x, y) {
    if (options.frameless || y < buttonY || y >= buttonY + BUTTON_SIZE)
      return 0 /* None */;
    const offset = bounds.width - inspectorWidth() - x;
    if (closable && offset <= closeOffset && offset > closeOffset - BUTTON_SIZE)
      return 1 /* Close */;
    if (maximizable && offset <= maximizeOffset && offset > maximizeOffset - BUTTON_SIZE)
      return 3 /* Maximize */;
    if (showMinimize && offset <= minimizeOffset && offset > minimizeOffset - BUTTON_SIZE)
      return 2 /* Minimize */;
    for (let i = 0;i < (options.headerActions?.length ?? 0); i++) {
      const right = customOffset + i * (BUTTON_SIZE + BUTTON_GAP);
      if (offset <= right && offset > right - BUTTON_SIZE)
        return 4 /* Custom */ + i;
    }
    return 0 /* None */;
  }
  function scrollTo(value) {
    scroll = Math.max(0, Math.min(scrollRange, value));
    return scroll !== layoutScroll;
  }
  function paintHeaderAction(batch, action, x, y, images) {
    const highlighted = hoveredAction === action && (pressedAction === 0 /* None */ || pressedAction === action);
    const close = action === 1 /* Close */;
    const maximize = action === 3 /* Maximize */;
    const image = close ? images?.close : maximize ? maximizedFrom && images?.restore !== undefined ? images.restore : images?.maximize : images?.minimize;
    const painted = image && paintWindowImage(batch, icons, image, { x, y, width: BUTTON_SIZE, height: BUTTON_SIZE }, "contain");
    const chrome = theme.styles?.chrome;
    const color = chrome?.color ?? (highlighted ? close ? 4014228735 : maximize ? 2263854335 : 4291310335 : 4294967155);
    if (highlighted)
      batch.rounded(x, y, BUTTON_SIZE, BUTTON_SIZE, 6, chrome?.hoverBackground ?? (close ? 4014228557 : maximize ? 2263854131 : 4291310131), headerClip);
    if (painted && image?.replaceGlyph)
      return;
    const cx = x + BUTTON_SIZE / 2, cy = y + BUTTON_SIZE / 2;
    if (close) {
      batch.line(cx - 3, cy - 3, cx + 3, cy + 3, 1.3, color, headerClip);
      batch.line(cx + 3, cy - 3, cx - 3, cy + 3, 1.3, color, headerClip);
    } else if (maximize) {
      if (maximizedFrom)
        batch.rounded(cx - 2, cy - 5, 7, 7, 0, color, headerClip, 1);
      batch.rounded(cx - 4, cy - (maximizedFrom ? 2 : 4), maximizedFrom ? 7 : 8, maximizedFrom ? 7 : 8, 0, color, headerClip, 1);
    } else {
      batch.line(cx - 4, cy + 1, cx + 4, cy + 1, 1.2, color, headerClip);
    }
  }
  function restoreWindowBounds() {
    if (normalBounds)
      Object.assign(bounds, normalBounds);
    normalBounds = null;
    debugWidth = 0;
  }
  function clampToViewport(viewWidth, viewHeight) {
    if (maximizedFrom) {
      Object.assign(bounds, { x: 0, y: 0, width: viewWidth, height: viewHeight });
      return;
    }
    clampSize(bounds, viewWidth, viewHeight);
    if (smartAnchor && !options.windowAnchor)
      placeViewportAnchor(bounds, smartAnchor, options.anchorMargin ?? 10, viewWidth, viewHeight);
    bounds.x = Math.round(Math.max(0, Math.min(viewWidth - bounds.width, bounds.x)));
    bounds.y = Math.round(Math.max(0, Math.min(viewHeight - bounds.height, bounds.y)));
  }
  function clampSize(target, viewWidth, viewHeight) {
    target.width = Math.min(viewWidth, Math.max(options.minWidth ?? 220, Math.min(options.maxWidth ?? Infinity, target.width)));
    target.height = Math.min(viewHeight, Math.max(options.minHeight ?? 120, Math.min(options.maxHeight ?? Infinity, target.height)));
  }
  function update(patch, width, height) {
    const next = { ...options, ...patch };
    const relayout = next.content !== options.content || next.frameless !== options.frameless || next.scrollContent !== options.scrollContent || next.bodyPadding !== options.bodyPadding;
    if (relayout) {
      layout = pack(next);
      indexElements();
      lines.clear();
      layoutWidth = -1;
      hitCount = 0;
    }
    const changesBounds = patch.x !== undefined || patch.y !== undefined || patch.width !== undefined || patch.height !== undefined || next.minWidth !== options.minWidth || next.minHeight !== options.minHeight || next.maxWidth !== options.maxWidth || next.maxHeight !== options.maxHeight || "smartAnchor" in patch || next.anchorMargin !== options.anchorMargin;
    const changesInteraction = relayout || changesBounds || next.draggable !== options.draggable || next.resizable !== options.resizable || next.clickThrough !== options.clickThrough || next.headerActions !== options.headerActions || next.windowAnchor !== options.windowAnchor;
    if (next.windowAnchor !== options.windowAnchor)
      anchorVisible = next.windowAnchor === undefined;
    options = next;
    if (changesBounds) {
      const target = maximizedFrom ?? bounds;
      if (boundsMotion && !maximizedFrom)
        Object.assign(target, boundsMotion.to);
      boundsMotion = undefined;
      animatedRadius = undefined;
      const { x = target.x, y = target.y, width: w = target.width, height: h = target.height } = patch;
      if (patch.x !== undefined || patch.y !== undefined)
        smartAnchor = undefined;
      if ("smartAnchor" in patch)
        smartAnchor = patch.smartAnchor;
      Object.assign(target, { x, y, width: w, height: h });
      clampToViewport(width, height);
    }
    appearance = options.appearance?.();
    prepareIcons();
    return changesInteraction;
  }
  function setMaximized(value, width, height, start) {
    if (!maximizable || !!maximizedFrom === value)
      return false;
    const from = { ...bounds };
    const fromRadius = cornerRadius();
    const normal = boundsMotion?.to;
    restoreWindowBounds();
    if (value)
      maximizedFrom = { ...normal ?? bounds };
    else {
      Object.assign(bounds, maximizedFrom);
      maximizedFrom = undefined;
    }
    clampToViewport(width, height);
    boundsMotion = undefined;
    animatedRadius = undefined;
    if (start !== undefined) {
      boundsMotion = { from, to: { ...bounds }, start, fromRadius };
      animatedRadius = fromRadius;
      Object.assign(bounds, from);
    }
    return true;
  }
  function resizeFrom(start, area, dx, dy, viewWidth, viewHeight) {
    const { minWidth = 220, minHeight = 120, maxWidth = Infinity, maxHeight = Infinity } = options;
    const west = area & 32 /* West */, north = area & 4 /* North */;
    const right = start.x + start.width, bottom = start.y + start.height;
    if (area & (32 /* West */ | 8 /* East */)) {
      const limit = Math.max(0, Math.min(maxWidth, west ? right : viewWidth - start.x));
      bounds.width = Phaser.Math.Clamp(start.width + (west ? -dx : dx), Math.min(minWidth, limit), limit);
      if (west)
        bounds.x = right - bounds.width;
    }
    if (area & (4 /* North */ | 16 /* South */)) {
      const limit = Math.max(0, Math.min(maxHeight, north ? bottom : viewHeight - start.y));
      bounds.height = Phaser.Math.Clamp(start.height + (north ? -dy : dy), Math.min(minHeight, limit), limit);
      if (north)
        bounds.y = bottom - bounds.height;
    }
    if (smartAnchor && !options.windowAnchor)
      clampToViewport(viewWidth, viewHeight);
  }
  function reflow() {
    if (!debugDirty && bounds.width === layoutWidth && bounds.height === layoutHeight && scroll === layoutScroll)
      return;
    const start = performance.now();
    const debug = inspectorWidth();
    const released = pressQueued && !pointerPressed;
    count = clay.run(layout, bounds.width, bounds.height, scroll, debug, pointerX, pointerY, pointerPressed || pressQueued, wheelDelta);
    pressQueued = false;
    wheelDelta = 0;
    debugDirty = released;
    if (debug && !clay.inspectorOpen()) {
      restoreWindowBounds();
      count = clay.run(layout, bounds.width, bounds.height, scroll);
    }
    scrollRange = clay.scrollRange(layout.scrollId);
    if (scroll > scrollRange) {
      scroll = scrollRange;
      count = clay.run(layout, bounds.width, bounds.height, scroll, debugWidth ? debug : 0, pointerX, pointerY, pointerPressed);
      layoutPasses++;
    }
    layoutPasses++;
    const byteCount = count * COMMAND_STRIDE2;
    if (cache.byteLength < byteCount) {
      cache = new DataView(new ArrayBuffer(byteCount * 2));
      cacheBytes = new Uint8Array(cache.buffer);
    }
    cacheBytes.set(clay.commandBytes.subarray(0, byteCount));
    layoutWidth = bounds.width;
    layoutHeight = bounds.height;
    layoutScroll = scroll;
    layoutMs = performance.now() - start;
  }
  const lines = new Map;
  function textLine(start, length) {
    if (inspectorWidth())
      return decoder2.decode(clay.debugText.subarray(start, start + length));
    let byLength = lines.get(start);
    if (!byLength)
      lines.set(start, byLength = new Map);
    let line = byLength.get(length);
    if (line === undefined) {
      line = decoder2.decode(layout.text.subarray(start, start + length));
      byLength.set(length, line);
    }
    return line;
  }
  function paint(batch, focused) {
    reflow();
    hitCount = 0;
    keyboardRegion = undefined;
    paintedMaterial = false;
    elementBackdrops.length = 0;
    batch.prepareFont();
    const { x, y, width, height } = bounds;
    const chromeRight = x + width - inspectorWidth();
    const radius = cornerRadius();
    const shell = options.styleRole && theme.styles?.[options.styleRole];
    const chrome = theme.styles?.chrome;
    const images = windowImages();
    const bodyVisible = appearance?.bodyBackground !== false;
    headerClip.x = x;
    headerClip.y = y;
    headerClip.width = chromeRight - x;
    batch.setWindowMotion(transitionScale, motionX, motionY, windowOpacity(), transitionScaleY);
    if (dragWobble)
      batch.setWindowWobble(bounds, dragWobble);
    const burning = burnFront !== NO_WINDOW_BURN;
    const revealing = revealMask !== NO_WINDOW_BURN;
    const iris = windowIrisRadius(revealMask) !== undefined;
    if (burning || revealing)
      batch.setWindowMask(burning ? burnFront : revealMask, x + (iris ? width / 2 : 0), y + (iris ? height / 2 : 0));
    if (!options.transparent) {
      batch.clipToWindow(bounds, radius, true);
      batch.rounded(x, y + 8, width, height, radius, focused ? theme.focusedShadow : theme.shadow, undefined, 0, 13);
      batch.clipToWindow();
      const background = shell?.background ?? theme.background;
      if (bodyVisible) {
        if (theme.material)
          batch.material(bounds, radius, background, theme.material.grain, theme.material.effect);
        else
          batch.rounded(x, y, width, height, radius, background);
      } else if (!options.frameless)
        batch.rounded(x, y, width, height, radius, background, headerClip);
    }
    batch.clipToWindow(bounds, radius);
    if (images) {
      if (bodyVisible)
        paintWindowImage(batch, icons, images.window, bounds, "cover");
      const header = options.frameless ? 0 : HEADER_HEIGHT;
      const body = { x, y: y + header, width, height: height - header };
      const padding = options.frameless ? 0 : options.bodyPadding ?? 12;
      if (bodyVisible) {
        paintWindowImage(batch, icons, images.body, body, "cover");
        paintWindowImage(batch, icons, images.content, {
          x: x + padding,
          y: body.y + padding,
          width: width - 2 * padding,
          height: body.height - 2 * padding
        }, "cover");
      }
    }
    if (!options.frameless) {
      if (!options.transparent) {
        const header = chrome?.background ?? theme.header;
        if (theme.material)
          batch.material(headerClip, 0, header, theme.material.grain * 0.65, theme.material.effect);
        else
          batch.quad(x, y, width, HEADER_HEIGHT, batch.white, header, headerClip);
      }
      paintWindowImage(batch, icons, images?.header, headerClip, "cover");
      const titleX = x + (options.icon || options.chartIcon ? 33 : HEADER_PADDING);
      const custom = options.headerActions?.length ?? 0;
      const titleRight = chromeRight - (custom ? customOffset + (custom - 1) * (BUTTON_SIZE + BUTTON_GAP) + BUTTON_GAP : showMinimize ? minimizeOffset + BUTTON_GAP : maximizable ? maximizeOffset + BUTTON_GAP : closable ? closeOffset + BUTTON_GAP : HEADER_PADDING);
      if (images?.title)
        paintWindowImage(batch, icons, images.title, { ...headerClip, width: titleRight - x }, "cover");
      if (!options.transparent)
        batch.quad(x + 1, y + HEADER_HEIGHT - 1, headerClip.width - 2, 1, batch.white, chrome?.border ?? 4294967055);
      if (images?.frame)
        paintWindowFrame(batch, icons, images.frame, bounds);
      if (options.icon)
        icons.paint(batch, options.icon, x + 20, y + 17, chrome?.color ?? 3941727487, headerClip);
      else if (options.chartIcon) {
        batch.line(x + 12, y + 12, x + 12, y + 22, 1, 4294967193);
        batch.line(x + 12, y + 22, x + 24, y + 22, 1, 4294967193);
        batch.line(x + 14, y + 19, x + 17, y + 16, 1.3, 4294967193);
        batch.line(x + 17, y + 16, x + 20, y + 18, 1.3, 4294967193);
        batch.line(x + 20, y + 18, x + 24, y + 13, 1.3, 4294967193);
      }
      batch.title(options.title, titleX, y + 5, titleRight - titleX, chrome?.color);
    } else if (images?.frame)
      paintWindowFrame(batch, icons, images.frame, bounds);
    clip.x = bounds.x;
    clip.y = bounds.y;
    clip.width = bounds.width;
    clip.height = bounds.height;
    let depth = 0;
    for (let index = 0;index < count; index++) {
      const offset = index * COMMAND_STRIDE2;
      const type = cache.getUint32(offset, true);
      if (type === 6 /* ClipEnd */) {
        depth--;
        continue;
      }
      const x = bounds.x + cache.getFloat32(offset + 8, true);
      const y = bounds.y + cache.getFloat32(offset + 12, true);
      const width = cache.getFloat32(offset + 16, true);
      const height = cache.getFloat32(offset + 20, true);
      const parent = clips[depth];
      if (type === 5 /* ClipStart */) {
        if (cache.getUint32(offset + 4, true) === layout.scrollId) {
          scrollTop = y - bounds.y;
          scrollBottom = scrollTop + height;
        }
        const clipped = clips[++depth] ?? (clips[depth] = { x: 0, y: 0, width: 0, height: 0 });
        clipped.x = Math.max(x, parent.x);
        clipped.y = Math.max(y, parent.y);
        clipped.width = Math.max(0, Math.min(x + width, parent.x + parent.width) - clipped.x);
        clipped.height = Math.max(0, Math.min(y + height, parent.y + parent.height) - clipped.y);
        continue;
      }
      const color = cache.getUint32(offset + 24, true);
      if (type === 1 /* Rectangle */) {
        const radius = cache.getFloat32(offset + 36, true);
        if (radius)
          batch.rounded(x, y, width, height, radius, color, parent);
        else
          batch.quad(x, y, width, height, batch.white, color, parent);
        const name = elementNames.get(cache.getUint32(offset + 4, true));
        const glassRadius = name === undefined ? undefined : options.backdropElements?.[name];
        if (glassRadius !== undefined) {
          const left = Math.max(x, parent.x), top = Math.max(y, parent.y);
          const w = Math.min(x + width, parent.x + parent.width) - left;
          const h = Math.min(y + height, parent.y + parent.height) - top;
          if (w > 0 && h > 0)
            elementBackdrops.push({
              bounds: {
                x: left * transitionScale + motionX,
                y: top * transitionScaleY + motionY,
                width: w * transitionScale,
                height: h * transitionScaleY
              },
              radius: Math.min(glassRadius, w / 2, h / 2) * Math.min(transitionScale, transitionScaleY)
            });
        }
        if (name && options.paintElement) {
          elementBounds.x = x;
          elementBounds.y = y;
          elementBounds.width = width;
          elementBounds.height = height;
          options.paintElement(name, batch, elementBounds, parent, paintContext);
        }
      } else if (type === 2 /* Border */) {
        const widths = cache.getUint32(offset + 40, true);
        const left = widths & 255, right = widths >>> 8 & 255, top = widths >>> 16 & 255, bottom = widths >>> 24;
        if (left === right && left === top && left === bottom) {
          batch.rounded(x, y, width, height, cache.getFloat32(offset + 36, true), color, parent, left);
        } else {
          if (left)
            batch.quad(x, y, left, height, batch.white, color, parent);
          if (right)
            batch.quad(x + width - right, y, right, height, batch.white, color, parent);
          if (top)
            batch.quad(x, y, width, top, batch.white, color, parent);
          if (bottom)
            batch.quad(x, y + height - bottom, width, bottom, batch.white, color, parent);
        }
      } else if (type === 3 /* Text */ && color & 255 && y + height > parent.y && y < parent.y + parent.height) {
        batch.text(textLine(cache.getUint32(offset + 28, true), cache.getUint32(offset + 32, true)), x, y, color, parent);
      }
    }
    options.paintContent?.(batch, bounds);
    paintKeyboardFocus(batch);
    if (!options.frameless) {
      if (closable)
        paintHeaderAction(batch, 1 /* Close */, chromeRight - closeOffset, y + buttonY, images);
      if (maximizable)
        paintHeaderAction(batch, 3 /* Maximize */, chromeRight - maximizeOffset, y + buttonY, images);
      if (showMinimize)
        paintHeaderAction(batch, 2 /* Minimize */, chromeRight - minimizeOffset, y + buttonY, images);
      options.headerActions?.forEach((action, index) => {
        const left = chromeRight - customOffset - index * (BUTTON_SIZE + BUTTON_GAP);
        const image = action.image === undefined ? images?.headerAction : action.image;
        const painted = image && paintWindowImage(batch, icons, image, { x: left, y: y + buttonY, width: BUTTON_SIZE, height: BUTTON_SIZE }, "contain");
        if (!action.disabled && hoveredAction === 4 /* Custom */ + index) {
          batch.rounded(left, y + buttonY, BUTTON_SIZE, BUTTON_SIZE, 6, chrome?.hoverBackground ?? 2209143616, headerClip);
        }
        if (!painted || !image?.replaceGlyph) {
          const color = chrome?.color ?? 3941727487;
          icons.paint(batch, action.icon ?? action.label.slice(0, 1), left + BUTTON_SIZE / 2, y + HEADER_HEIGHT / 2, action.disabled ? color & 4294967040 | 101 : color, headerClip);
        }
      });
    }
    if (scrollRange > 0 && options.scrollbar !== false) {
      const track = scrollBottom - scrollTop;
      const height = Math.min(track, Math.max(12, track * track / (track + scrollRange)));
      const top = y + scrollTop + (track - height) * scroll / scrollRange;
      if (typeof options.scrollbar === "object") {
        const { width, color, radius, showOnHover } = options.scrollbar;
        if (!showOnHover || hovered)
          batch.rounded(chromeRight - width - 1, top, width, height, radius, color);
      } else
        batch.quad(chromeRight - 7, top, 3, height, batch.white, 4294967091);
    }
    batch.clipToWindow();
    if (!options.transparent) {
      if (theme.material && (focused || theme.material.effect)) {
        batch.rim(bounds, radius, shell?.border ?? theme.material.rim, theme.material.effect, focused ? 1 : 0.62);
      } else
        batch.rounded(x, y, width, height, radius, focused ? shell?.focusBorder ?? shell?.border ?? theme.focusedBorder : shell?.border ?? theme.border, undefined, 1);
    }
    if (burning)
      paintWindowBurn(batch, bounds, burnFront, burnPhase, burnRevealing);
    if (revealing) {
      batch.clipToWindow(bounds, radius);
      const accent = (theme.material?.rim ?? (iris ? 3219717888 : 2363293440)) & 4294967040;
      batch.revealEdge(bounds, accent | (iris ? 159 : 149));
      batch.clipToWindow();
    }
    if (burning || revealing)
      batch.setWindowMask();
    batch.setWindowMotion(1, 0, 0, 1);
    if (dragWobble)
      batch.setWindowWobble();
  }
  function windowOpacity() {
    return transitionOpacity * (appearance?.opacity ?? 1) * aimOpacity;
  }
  function paintKeyboardFocus(batch) {
    if (!keyboardRegion || keyboardRegion.control.disabled)
      return;
    const { clip } = keyboardRegion;
    batch.rounded(clip.x, clip.y, clip.width, clip.height, 4, theme.styles?.input?.focusBorder ?? 2782199807, clip, 2);
  }
  return {
    id: options.id,
    persistent: options.persistent === true,
    get canRememberLayout() {
      return !!options.id && options.rememberLayout !== false && options.layer !== "background" && options.layer !== "overlay" && !options.transparent && !options.dismissOnOutside && !options.windowAnchor && (options.draggable !== false || options.resizable !== false);
    },
    get canSnap() {
      return options.snap !== false && options.layer !== "background" && options.layer !== "overlay" && !options.dismissOnOutside && !options.windowAnchor;
    },
    get keyboardNavigation() {
      return options.keyboardNavigation;
    },
    get title() {
      return options.title;
    },
    get icon() {
      return options.icon;
    },
    get clickThrough() {
      return options.clickThrough === true;
    },
    closable,
    layer: options.layer,
    scrim: options.scrim,
    viewportBackdrop: options.backdrop === "viewport",
    popupBackdrop: options.backdrop === "popup",
    setAimOpacity(value) {
      aimOpacity = value;
    },
    update,
    get windowAnchor() {
      return options.windowAnchor;
    },
    touchGestures: options.touchGestures === true,
    maximizable,
    get isMaximized() {
      return !!maximizedFrom;
    },
    get animatingBounds() {
      return !!boundsMotion;
    },
    stopBoundsMotion() {
      if (!boundsMotion)
        return;
      Object.assign(bounds, boundsMotion.to);
      boundsMotion = undefined;
      animatedRadius = undefined;
    },
    get anchorVisible() {
      return anchorVisible;
    },
    setAnchorVisible(value) {
      anchorVisible = value;
    },
    detachViewportAnchor() {
      smartAnchor = undefined;
    },
    setMaximized,
    bounds,
    visualBounds,
    backdropBounds,
    elementBackdrops,
    get dragWobble() {
      return dragWobble;
    },
    get burnFront() {
      return burnFront;
    },
    get transitionMask() {
      return burnFront === NO_WINDOW_BURN ? revealMask : burnFront;
    },
    get revealVisibility() {
      return revealVisibility;
    },
    setDragWobble(wobble) {
      if (dragWobble === wobble)
        return;
      dragWobble = wobble;
      syncVisualBounds();
    },
    get scalesOnOpen() {
      return !options.windowAnchor && transition() === "default";
    },
    get radius() {
      return cornerRadius() * Math.min(transitionScale, transitionScaleY);
    },
    get opacity() {
      return windowOpacity();
    },
    get state() {
      return state;
    },
    startExit(next, now) {
      if (state === "open") {
        fromOpacity = transitionStart === undefined ? 0 : transitionOpacity;
        fromReveal = transitionStart === undefined ? 0 : revealVisibility;
        fromScale = transitionScale;
        fromScaleY = transitionScaleY;
        fromFly = flyOffset;
        fromOffsetY = offsetY;
        fromSlide = slide;
        if (next === "minimized" && !maximizedFrom)
          minimizedRestoreBounds = boundsMotion?.to;
        restoredMinimized = false;
        boundsMotion = undefined;
        animatedRadius = undefined;
        transitionStart = now;
        transitionComplete = false;
      }
      state = next;
      return fromOpacity > 0;
    },
    restore(wasVisible) {
      restoredMinimized = state === "minimized";
      restoreBurnPhase = wasVisible && restoredMinimized && burnFront !== NO_WINDOW_BURN ? burnRevealProgress(bounds.height, burnFront) : 0;
      if (minimizedRestoreBounds)
        Object.assign(bounds, minimizedRestoreBounds);
      minimizedRestoreBounds = undefined;
      state = "open";
      fromOpacity = wasVisible ? transitionOpacity : 0;
      fromReveal = wasVisible ? revealVisibility : 0;
      fromSlide = wasVisible ? slide : 0;
      fromScale = wasVisible ? transitionScale : 0.92;
      fromScaleY = wasVisible ? transitionScaleY : 0.92;
      fromFly = wasVisible ? flyOffset : 42;
      fromOffsetY = wasVisible ? offsetY : undefined;
      transitionStart = undefined;
      transitionComplete = false;
    },
    advanceMotion,
    syncVisualBounds,
    get canDrawBackdrop() {
      return options.backdrop !== false && (!options.transparent || !!options.backdropElements);
    },
    get hasMaterialSurface() {
      return !options.transparent || paintedMaterial;
    },
    get backdrop() {
      return options.backdrop !== false && !options.transparent && appearance?.backdrop !== false;
    },
    paint,
    setHovered(value) {
      if (hovered === value)
        return false;
      hovered = value;
      return true;
    },
    setHoveredControl(control) {
      if (hoveredControl === control)
        return false;
      hoveredControl = control;
      return true;
    },
    stepKeyboardFocus(direction) {
      const choices = hitRegions.slice(0, hitCount).filter(({ control }) => !control.disabled && control.focusable !== false && (control.onActivate || control.onKey || control.focusable));
      if (!choices.length)
        return false;
      const index = choices.findIndex(({ control }) => control === keyboardControl);
      keyboardRegion = choices[index < 0 ? direction > 0 ? 0 : choices.length - 1 : (index + direction + choices.length) % choices.length];
      keyboardControl = keyboardRegion.control;
      return true;
    },
    get keyboardRegion() {
      return keyboardRegion?.control === keyboardControl && !keyboardRegion?.control.disabled ? keyboardRegion : undefined;
    },
    clearKeyboardFocus() {
      if (!keyboardControl)
        return false;
      keyboardControl = keyboardRegion = undefined;
      return true;
    },
    controlAt(x, y) {
      const localX = layoutX(x, y);
      const localY = layoutY(x, y);
      for (let i = hitCount - 1;i >= 0; i--) {
        const region = hitRegions[i];
        if (region.clip.contains(localX, localY))
          return region;
      }
      return;
    },
    dismissedOnOutside: options.dismissOnOutside,
    contextMenu: options.contextMenu,
    key: options.onKey,
    closed: options.onClose,
    minimizable: options.minimizable === true,
    minimizedChanged: options.onMinimizedChange,
    legacyMinimize: options.onMinimize,
    get layoutPending() {
      return debugDirty;
    },
    get inspectorOpen() {
      return debugWidth > 0;
    },
    get hasRefresh() {
      return !!(options.refresh || options.appearance);
    },
    get animatingContent() {
      return state === "open" && !!options.animate?.();
    },
    refresh() {
      const next = options.appearance?.();
      const changed = next?.opacity !== appearance?.opacity || next?.backdrop !== appearance?.backdrop || next?.bodyBackground !== appearance?.bodyBackground;
      appearance = next;
      return options.refresh?.() || changed;
    },
    actionAt(x, y) {
      return actionAt(layoutX(x, y) - bounds.x, layoutY(x, y) - bounds.y);
    },
    headerAction(action) {
      return options.headerActions?.[action - 4 /* Custom */];
    },
    titleBarAt(x, y) {
      const localX = layoutX(x, y) - bounds.x;
      const localY = layoutY(x, y) - bounds.y;
      return !options.frameless && localX >= 0 && localX < bounds.width - inspectorWidth() && localY >= 0 && localY < HEADER_HEIGHT && !actionAt(localX, localY);
    },
    setHeaderState(hovered, pressed = pressedAction) {
      if (hoveredAction === hovered && pressedAction === pressed)
        return false;
      hoveredAction = hovered;
      pressedAction = pressed;
      return true;
    },
    layoutX,
    layoutY,
    clampToViewport,
    resizeFrom,
    toggleInspector(viewWidth, viewHeight) {
      if (debugWidth) {
        restoreWindowBounds();
      } else if (maximizedFrom) {
        debugWidth = 400;
      } else {
        normalBounds = { ...bounds };
        debugWidth = 400;
        const expandedWidth = Math.min(viewWidth, options.maxWidth ?? Infinity, bounds.width + debugWidth);
        bounds.x -= (expandedWidth - bounds.width) / 2;
        bounds.width = expandedWidth;
        bounds.height = Math.max(bounds.height, Math.min(600, viewHeight - 24));
        bounds.y = Math.min(bounds.y, Math.max(0, (viewHeight - bounds.height) / 2));
      }
      debugDirty = true;
      clampToViewport(viewWidth, viewHeight);
    },
    inspect(x, y, pressed = pointerPressed, delta = 0) {
      if (!debugWidth)
        return false;
      const localX = layoutX(x, y) - bounds.x;
      const localY = layoutY(x, y) - bounds.y;
      const panelX = bounds.width - inspectorWidth();
      const over = localX >= panelX && localX < bounds.width && localY >= 0 && localY < bounds.height;
      if (!over && pointerX < 0 && !pointerPressed)
        return false;
      pointerX = over ? localX : -1;
      pointerY = over ? localY : -1;
      if (over && pressed && !pointerPressed)
        pressQueued = true;
      pointerPressed = over && pressed;
      wheelDelta -= delta / 30;
      debugDirty = true;
      return over || delta === 0;
    },
    area(x, y) {
      if (state !== "open" || !anchorVisible || options.clickThrough || options.layer === "background" && transitionOpacity <= 0)
        return 0 /* None */;
      const localX = layoutX(x, y) - bounds.x;
      y = layoutY(x, y) - bounds.y;
      x = localX;
      if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height)
        return 0 /* None */;
      const radius = cornerRadius();
      const cornerX = Math.max(0, radius - Math.min(x, bounds.width - x));
      const cornerY = Math.max(0, radius - Math.min(y, bounds.height - y));
      if (cornerX * cornerX + cornerY * cornerY > radius * radius)
        return 0 /* None */;
      if (!maximizedFrom && options.resizable !== false) {
        const horizontal = x < RESIZE_CORNER ? 32 /* West */ : x >= bounds.width - RESIZE_CORNER ? 8 /* East */ : 0;
        const vertical = y < RESIZE_CORNER ? 4 /* North */ : y >= bounds.height - RESIZE_CORNER ? 16 /* South */ : 0;
        if (horizontal && vertical)
          return horizontal | vertical;
        if (x < RESIZE_EDGE)
          return 32 /* West */;
        if (x >= bounds.width - RESIZE_EDGE)
          return 8 /* East */;
        if (y < RESIZE_EDGE)
          return 4 /* North */;
        if (y >= bounds.height - RESIZE_EDGE)
          return 16 /* South */;
      }
      if (!options.frameless && y < HEADER_HEIGHT) {
        const chromeWidth = bounds.width - inspectorWidth();
        if (x >= chromeWidth)
          return 1 /* Body */;
        if (actionAt(x, y))
          return 1 /* Body */;
        return options.draggable !== false && !maximizedFrom && !options.windowAnchor ? 2 /* Header */ : 1 /* Body */;
      }
      if (options.frameless && options.draggable !== false && !maximizedFrom && !options.windowAnchor && x < bounds.width - inspectorWidth())
        return 2 /* Header */;
      return 1 /* Body */;
    },
    scrollBy(x, y, delta) {
      const localY = layoutY(x, y) - bounds.y;
      if (localY < scrollTop || localY >= scrollBottom || scrollRange <= 0)
        return false;
      return scrollTo(scroll + delta);
    },
    scrollTo,
    diagnostics: () => ({
      ...bounds,
      visualBounds: { ...visualBounds },
      opacity: windowOpacity(),
      layoutPasses,
      layoutMs,
      commandCount: count,
      scroll,
      scrollRange,
      inspector: debugWidth > 0
    })
  };
}
// src/FormControls.ts
function createVentanaToggle(options) {
  return {
    get disabled() {
      return options.disabled?.() ?? false;
    },
    tooltip: options.tooltip,
    onActivate() {
      if (options.disabled?.())
        return;
      options.write(!options.read());
      options.invalidate?.();
    }
  };
}
function createVentanaSlider(options) {
  const { min, max, step } = options;
  function change(value) {
    const rounded = step > 0 && value !== max ? min + Math.round((value - min) / step) * step : value;
    options.write(Math.min(max, Math.max(min, Number(rounded.toFixed(12)))));
    options.invalidate?.();
  }
  return {
    get disabled() {
      return options.disabled?.() ?? false;
    },
    tooltip: options.tooltip,
    onPointer(phase, pointer) {
      if (options.disabled?.())
        return;
      if (phase !== "cancel")
        change(min + Math.max(0, Math.min(1, pointer.x / pointer.width)) * (max - min));
      if (phase === "up" || phase === "cancel")
        options.commit?.(options.read());
    },
    onKey(event) {
      const current = options.read();
      switch (event.key) {
        case "ArrowLeft":
        case "ArrowDown":
          change(current - step);
          break;
        case "ArrowRight":
        case "ArrowUp":
          change(current + step);
          break;
        case "Home":
          change(min);
          break;
        case "End":
          change(max);
          break;
        default:
          return false;
      }
      options.commit?.(options.read());
      return true;
    }
  };
}
function paintButton(batch, bounds, clip, context, label, control, style = "default", align = "left") {
  const { x, y, width, height } = bounds;
  const enabled = control && !control.disabled;
  const themed = style === "danger" || !enabled ? undefined : context.theme.styles?.[style === "selected" ? "primary" : "button"];
  const color = style === "danger" ? 2234467037 : style === "selected" ? 1162249710 : 641092010;
  batch.rounded(x, y, width, height, 5, enabled && context.isControlHovered(control) ? themed?.hoverBackground ?? 1365214190 : themed?.background ?? color, clip);
  batch.rounded(x, y, width, height, 5, themed?.border ?? 4294967081, clip, 1);
  const labelClip = { ...clip, width: Math.min(clip.width, Math.max(0, x + width - 8 - clip.x)) };
  const scale = 0.88;
  const labelX = align === "center" ? x + (width - Array.from(label).length * GLYPH_WIDTH2 * scale) / 2 : x + 8;
  batch.text(label, labelX, y + (height - GLYPH_HEIGHT2 * scale) / 2, themed?.color ?? (enabled ? UI_TEXT2 : UI_MUTED2), labelClip, scale);
  if (enabled)
    context.control(bounds, control, clip);
}
function paintToggle(batch, bounds, clip, value, theme, scale = 1) {
  const x = bounds.x + bounds.width - 35 * scale, y = bounds.y + (bounds.height - 16 * scale) / 2;
  batch.rounded(x, y, 31 * scale, 16 * scale, 8 * scale, value ? theme?.styles?.primary?.border ?? 1667691007 : theme?.styles?.input?.background ?? 1196780031, clip);
  batch.rounded(x + (value ? 17 : 3) * scale, y + 2 * scale, 12 * scale, 12 * scale, 6 * scale, UI_TEXT2, clip);
}
function paintSlider(batch, bounds, clip, value, min, max, theme) {
  bar2(batch, bounds, clip, value - min, max - min, theme?.styles?.primary?.border ?? 2173499647);
}

// src/LayoutElements.ts
function uiBox(id, width, height, background = 1) {
  return { id, width, height, background };
}

// src/PageArt.ts
function createPageArt(invalidate) {
  const images = new Map;
  const mask = document.createElement("canvas");
  const maskContext = mask.getContext("2d");
  function image(url) {
    const existing = images.get(url);
    if (existing)
      return existing;
    const next = new Image;
    next.crossOrigin = "anonymous";
    next.addEventListener("load", invalidate, { once: true });
    next.addEventListener("error", invalidate, { once: true });
    images.set(url, next);
    next.src = url;
    return next;
  }
  function cover(context, source, bounds, zoom) {
    const { x, y, width, height } = bounds;
    const scale = zoom * Math.max(width / source.naturalWidth, height / source.naturalHeight);
    const w = source.naturalWidth * scale, h = source.naturalHeight * scale;
    context.drawImage(source, x + (width - w) / 2, y + (height - h) / 2, w, h);
  }
  return {
    image,
    paint(context, source, bounds, clip, art, radius) {
      if (!source.complete || !source.naturalWidth)
        return;
      const { x, y, width, height } = bounds;
      context.save();
      context.beginPath();
      context.rect(clip.x, clip.y, clip.width, clip.height);
      context.clip();
      context.beginPath();
      context.roundRect(x, y, width, height, Math.min(radius, width / 2, height / 2));
      context.clip();
      const zoom = art.zoom ?? 1.02;
      if (art.treatment === "vignette") {
        const density = context.getTransform();
        mask.width = Math.ceil(width * density.a);
        mask.height = Math.ceil(height * density.d);
        maskContext.filter = "saturate(1.08) contrast(1.04)";
        cover(maskContext, source, { x: 0, y: 0, width: mask.width, height: mask.height }, zoom);
        maskContext.filter = "none";
        maskContext.save();
        maskContext.scale(mask.width, mask.height);
        maskContext.globalCompositeOperation = "destination-in";
        const fade = maskContext.createRadialGradient(0.5, 0.5, 0.125, 0.5, 0.5, 0.5);
        fade.addColorStop(0, "rgba(0,0,0,0.6)");
        fade.addColorStop(1, "transparent");
        maskContext.fillStyle = fade;
        maskContext.fillRect(0, 0, 1, 1);
        maskContext.restore();
        context.drawImage(mask, x, y, width, height);
      } else {
        cover(context, source, bounds, zoom);
        if (art.treatment === "shade") {
          const vertical = context.createLinearGradient(x, y, x, y + height);
          vertical.addColorStop(0, "#00000014");
          vertical.addColorStop(1, "#000000c7");
          context.fillStyle = vertical;
          context.fillRect(x, y, width, height);
          const horizontal = context.createLinearGradient(x, y, x + width, y);
          horizontal.addColorStop(0, "#0000002e");
          horizontal.addColorStop(1, "transparent");
          context.fillStyle = horizontal;
          context.fillRect(x, y, width, height);
        }
      }
      context.restore();
    }
  };
}

// src/PageSurface.ts
var DEFAULT_PAGE_FADE = { enter: 400, exit: 300, delay: 100 };
function openPageSurface(ui, view, options, build) {
  let handle = null, disposed = false;
  let frame = readFrame();
  let content;
  let layoutKey = "";
  let backdropElements = {};
  let painting = new Map;
  let fittedText = [];
  const scrollAreas = new Map;
  const controlsById = new Map;
  const raster = createTextRaster2();
  const measureContext = document.createElement("canvas").getContext("2d");
  let art;
  let textKey = "";
  const labels = [];
  let hover = "";
  let notifyPainted = options.onPainted;
  let gesture;
  function readFrame() {
    const viewport = view();
    const designWidth = options.designWidth;
    const window2 = options.window;
    if (!designWidth || !window2)
      return viewport;
    const bounds = handle?.diagnostics() ?? window2;
    const width = Math.min(bounds.width ?? viewport.width, designWidth * viewport.scale);
    const height = (bounds.height ?? viewport.height) - (window2.frameless ? 0 : VENTANA_HEADER_HEIGHT) - (window2.bodyPadding ?? 12) * 2;
    return { ...viewport, width, height: Math.max(1, height), scale: width / designWidth };
  }
  const measure = (value, visual = {}) => measureText(measureContext, value, visual, 1);
  const lines = (value, width, visual = {}) => wrapText2(value, width, (line) => measure(line, visual));
  const px = (value) => Math.max(0, Math.round(value * frame.scale));
  const size = (value) => typeof value === "number" ? px(value) : value;
  const box = (id, width, height, visual, layout) => {
    if (visual) {
      painting.set(id, visual);
      const register = (layers) => {
        for (const layer of layers) {
          painting.set(layer.id, layer.style);
          if (layer.style.layers)
            register(layer.style.layers);
        }
      };
      if (visual.layers)
        register(visual.layers);
      if (visual.glass)
        backdropElements[id] = (visual.radius ?? 0) * frame.scale;
    }
    return {
      ...visual ? uiBox(id, size(width), size(height)) : { width: size(width), height: size(height) },
      ...layout,
      padding: layout?.padding === undefined ? undefined : px(layout.padding),
      gap: layout?.gap === undefined ? undefined : px(layout.gap)
    };
  };
  const group = (direction, children, layout) => box("", layout?.width ?? "grow", layout?.height ?? "fit", undefined, { direction, children, padding: layout?.padding, gap: layout?.gap });
  const layout = {
    box,
    row: (children, options) => group("row", children, options),
    column: (children, options) => group("column", children, options),
    text: (id, text, height, visual, width = "grow") => {
      if (height !== "fit")
        return box(id, width, height, { ...visual, text });
      const style = { ...visual, text, fitText: true, wrap: visual?.wrap ?? true };
      const scale = frame.scale;
      const natural = width === "fit" ? Math.ceil(text.split(`
`).reduce((widest, line) => Math.max(widest, measure(line, style)), 0) + labelInset(style, 1) * 2) : width;
      const element = box(id, natural, "fit", style);
      fittedText.push([
        id,
        text,
        style.size,
        style.font,
        style.weight,
        style.letterSpacing,
        style.lineHeight,
        style.inset,
        style.image?.size,
        style.paddingY,
        style.wrap,
        !!style.background,
        !!style.spans?.length
      ]);
      return { ...element, measureHeight(width) {
        const lines = style.spans?.length ? 1 : labelLines(measureContext, style, width, scale).length;
        return Math.ceil(lines * labelLineHeight(style, scale) + 2 * (style.paddingY ?? 0) * scale);
      } };
    },
    measure,
    lines,
    button: (id, text, action, width = "grow", visual, height = 38) => {
      const control = action ? { onActivate: action, ...visual?.control } : visual?.control;
      const enabled = !!control?.onActivate && !control.disabled;
      return box(id, width, height, {
        text,
        size: 14,
        weight: 600,
        align: "center",
        radius: 6,
        background: 4294967053,
        border: 4294967078,
        color: enabled ? "#fff" : "#94a3b8",
        ...visual,
        themeRole: enabled ? visual?.themeRole ?? (visual?.background === undefined ? "button" : false) : false,
        control
      });
    },
    toggle: (id, title, binding, width = "grow") => box(id, width, 32, {
      control: createVentanaToggle({ ...binding, invalidate() {
        binding.invalidate?.();
        handle?.invalidate();
      } })
    }, { direction: "row", children: [
      layout.text(id + "/label", title, 32),
      box(id + "/track", 40, 32, { paint(batch, bounds, clip, scale, context) {
        paintToggle(batch, bounds, clip, binding.read(), context.theme, scale);
      } })
    ] }),
    slider: (id, title, binding, width = "grow") => layout.column([
      layout.text(id + "/label", title, 20),
      box(id, "grow", 23, {
        control: createVentanaSlider({ ...binding, invalidate() {
          binding.invalidate?.();
          handle?.invalidate();
        } }),
        paint(batch, bounds, clip, scale, context) {
          paintSlider(batch, { ...bounds, y: bounds.y + 7 * scale, height: 9 * scale }, clip, binding.read(), binding.min, binding.max, context.theme);
        }
      })
    ], { width }),
    tabs: (id, items, selected, select, width = "grow") => layout.row(items.map((item) => layout.button(`${id}/${item.id}`, item.label, item.disabled ? undefined : () => select(item.id), "grow", item.id === selected ? { themeRole: "primary", background: 1382458996 } : undefined, 32)), { width, gap: 4 })
  };
  function rebuild() {
    painting = new Map;
    fittedText = [];
    backdropElements = {};
    content = build(layout, frame);
    for (const [id, entry] of controlsById) {
      const visual = painting.get(id);
      if (visual?.control || visual?.scrollLayers)
        entry.source = visual.control ?? {};
      else
        controlsById.delete(id);
    }
  }
  function sync() {
    if (disposed)
      return;
    frame = readFrame();
    rebuild();
    const title = options.readTitle?.() ?? options.title;
    const key = JSON.stringify([frame.width, frame.height, frame.scale, content, backdropElements, fittedText, title]);
    if (key !== layoutKey) {
      layoutKey = key;
      handle?.update({ ...options.window ? {} : { width: frame.width, height: frame.height }, content, backdropElements, title });
    } else
      handle?.invalidate();
  }
  function refresh() {
    const current = readFrame();
    if (frame.width === current.width && frame.height === current.height && frame.scale === current.scale && frame.viewportWidth === current.viewportWidth && frame.portrait === current.portrait)
      return false;
    sync();
    return true;
  }
  function scrollBy(area, delta) {
    area.top = Math.max(0, Math.min(area.limit, area.top + delta / area.scale));
    handle?.invalidate();
  }
  function paint(id, batch, bounds, clip, controls, inheritedScale = frame.scale, parentScroll) {
    const visual = painting.get(id);
    if (!visual)
      return;
    const zoom = visual.zoom ?? 1;
    const offsetY = (visual.offsetY ?? 0) * inheritedScale;
    if (zoom !== 1 || offsetY)
      bounds = {
        x: bounds.x + bounds.width * (1 - zoom) / 2,
        y: bounds.y + bounds.height * (1 - zoom) / 2 + offsetY,
        width: bounds.width * zoom,
        height: bounds.height * zoom
      };
    const { x, y, width, height } = bounds;
    if (width < 1 || height < 1 || x >= clip.x + clip.width || y >= clip.y + clip.height || x + width <= clip.x || y + height <= clip.y)
      return;
    const scale = inheritedScale * zoom;
    const scrollStyle = visual.scrollLayers;
    let scroll = parentScroll;
    if (scrollStyle) {
      const key = scrollStyle.key === undefined ? id : id + "/" + scrollStyle.key;
      scroll = scrollAreas.get(key);
      const limit = Math.max(0, scrollStyle.height - height / scale);
      if (!scroll)
        scrollAreas.set(key, scroll = { top: 0, limit, scale });
      scroll.scale = scale;
      scroll.limit = limit;
      scroll.top = Math.min(scroll.top, limit);
    }
    const radius = (visual.radius ?? 0) * scale;
    const role = visual.themeRole ?? (visual.field ? "input" : visual.glass ? "panel" : visual.color === undefined && (visual.text || visual.spans?.length) ? "text" : false);
    const style = role ? controls.theme.styles?.[role] : undefined;
    if (visual.shadow) {
      const shadow = visual.shadow;
      batch.roundedShadow(bounds, radius, (shadow.y ?? 0) * scale, shadow.blur * scale, shadow.color, clip);
    }
    const fill = style?.background ?? visual.background;
    const hoverFill = style?.hoverBackground ?? visual.hoverBackground;
    const background = hover === id ? hoverFill ?? fill : fill;
    if (visual.glass)
      controls.paintMaterial(batch, bounds, clip, background ?? 0, radius, role === "chrome" ? "header" : "body");
    else if (background)
      batch.rounded(x, y, width, height, radius, background, clip);
    if (visual.progress && visual.progress > 0)
      batch.rounded(x, y, width * visual.progress, height, radius, 1725544703, clip);
    const border = style?.border ?? visual.border;
    const stroke = visual.field?.focused ? style?.focusBorder ?? visual.focusBorder ?? border : border;
    if (stroke)
      batch.rounded(x, y, width, height, radius, stroke, clip, scale);
    if (visual.topBorder)
      batch.quad(x, y, width, scale, batch.white, style?.border ?? visual.topBorder, clip);
    if (visual.bottomBorder)
      batch.quad(x, y + height - scale, width, scale, batch.white, style?.border ?? visual.bottomBorder, clip);
    if (visual.rightBorder)
      batch.quad(x + width - scale, y, scale, height, batch.white, style?.border ?? visual.rightBorder, clip);
    if (visual.control || scrollStyle) {
      if (hover === id && fill && hoverFill === undefined)
        batch.rounded(x, y, width, height, radius, 4294967058, clip);
      let entry = controlsById.get(id);
      if (!entry) {
        const source = visual.control ?? {};
        const routing = (phase, pointer) => {
          const target = controlsById.get(id);
          if (!target?.scroll)
            return;
          if (phase === "down") {
            gesture = { pointerId: pointer.id, controlId: id, y: pointer.y, previousY: pointer.y, moved: false };
            return;
          }
          if (!gesture || gesture.pointerId !== pointer.id || gesture.controlId !== id)
            return;
          if (phase === "move") {
            if (pointer.type === "touch" && Math.abs(pointer.y - gesture.y) > 4 * target.scroll.scale)
              gesture.moved = true;
            if (gesture.moved)
              scrollBy(target.scroll, gesture.previousY - pointer.y);
            gesture.previousY = pointer.y;
          } else {
            if (phase === "up" && !gesture.moved && pointer.x >= 0 && pointer.x < pointer.width && pointer.y >= 0 && pointer.y < pointer.height) {
              target.source.onActivate?.(pointer);
            }
            gesture = undefined;
          }
        };
        const bound = {
          ...source,
          get disabled() {
            return controlsById.get(id)?.source.disabled;
          },
          get focusable() {
            return controlsById.get(id)?.source.focusable;
          },
          get onKey() {
            return controlsById.get(id)?.source.onKey;
          },
          get onDrag() {
            return controlsById.get(id)?.source.onDrag;
          },
          get cursor() {
            return controlsById.get(id)?.source.cursor;
          },
          get tooltip() {
            return controlsById.get(id)?.source.tooltip;
          },
          get contextMenu() {
            return controlsById.get(id)?.source.contextMenu;
          },
          get onWheel() {
            const target = controlsById.get(id);
            const scroll = target?.scroll;
            return target?.source.onWheel ?? (scroll ? (_pointer, delta) => scrollBy(scroll, delta) : undefined);
          },
          get onActivate() {
            return controlsById.get(id)?.source.onActivate;
          },
          get onPointer() {
            const target = controlsById.get(id);
            return target?.source.onPointer ?? (target?.scroll?.limit ? routing : undefined);
          },
          onHover(pointer) {
            const next = pointer ? id : hover === id ? "" : hover;
            if (hover !== next) {
              hover = next;
              handle?.invalidate();
            }
            controlsById.get(id)?.source.onHover?.(pointer);
          }
        };
        controlsById.set(id, entry = { source, bound });
      }
      entry.scroll = scroll;
      controls.control(bounds, entry.bound, clip);
    }
    visual.field?.paint(batch, bounds, clip, scale, style?.color);
    visual.paint?.(batch, bounds, clip, scale, controls);
    const pic = visual.image;
    if (pic) {
      const size = Math.min(width, height, pic.size * scale);
      const copy = visual.text ?? visual.spans;
      const left = copy && pic.inline ? x + (width - size - 6 * scale - measure(copy, visual) * scale) / 2 : copy ? x + 8 * scale : x + (width - size) / 2;
      const media = { ...pic, size: Math.round(size), cornerRadius: pic.cornerRadius === undefined ? undefined : pic.cornerRadius * scale };
      const image = ui.prepareImage(media);
      const draw = !image.ready && pic.fallback ? ui.prepareImage({ ...media, url: pic.fallback }) : image;
      draw.paint(batch, left, y + (height - size) / 2, clip, pic.opacity);
    }
    if (visual.badge) {
      const badge = { x: x + 2 * scale, y: y + 2 * scale, width: 13 * scale, height: 9 * scale };
      batch.rounded(badge.x, badge.y, badge.width, badge.height, 2 * scale, 204, clip);
      labels.push({ visual: { text: visual.badge, color: "#fff", size: 8, lineHeight: 8, align: "center" }, bounds: badge, clip: { ...clip }, scale });
    }
    if (visual.art)
      art ??= createPageArt(() => handle?.invalidate());
    if (visual.text || visual.spans?.length || visual.art) {
      const color = style?.color;
      const label = color === undefined || visual.gradient ? visual : { ...visual, color: `#${(color >>> 0).toString(16).padStart(8, "0")}` };
      labels.push({
        visual: label,
        bounds: { ...bounds },
        clip: { ...clip },
        scale,
        source: visual.art ? art?.image(visual.art.url) : undefined
      });
    }
    if (!visual.layers?.length)
      return;
    const innerX = Math.max(x, clip.x), innerY = Math.max(y, clip.y);
    const innerClip = {
      x: innerX,
      y: innerY,
      width: Math.min(x + width, clip.x + clip.width) - innerX,
      height: Math.min(y + height, clip.y + clip.height) - innerY
    };
    for (const layer of visual.layers) {
      paint(layer.id, batch, {
        x: x + layer.x * scale,
        y: y + (layer.y - (scrollStyle ? scroll?.top ?? 0 : 0)) * scale,
        width: layer.width * scale,
        height: layer.height * scale
      }, innerClip, controls, scale, scroll);
    }
    if (scrollStyle && scroll?.limit) {
      const track = scrollStyle.height * scale;
      const thumb = Math.max(12 * scale, height * height / track);
      batch.rounded(x + width - 4 * scale, y + (height - thumb) * scroll.top / scroll.limit, 3 * scale, thumb, 2 * scale, 4294967091, innerClip);
    }
  }
  rebuild();
  const ready = ui.openWindow({
    x: 0,
    y: 0,
    width: frame.width,
    height: frame.height,
    minWidth: 1,
    minHeight: 1,
    radius: 0,
    bodyPadding: 0,
    frameless: true,
    transparent: true,
    closable: false,
    resizable: false,
    draggable: false,
    ...options.window ? { transition: "none" } : { transition: "fade", fadeTiming: options.fadeTiming ?? DEFAULT_PAGE_FADE },
    touchGestures: true,
    layer: "background",
    ...options.window,
    id: options.id,
    title: options.readTitle?.() ?? options.title,
    onClose() {
      options.onClose?.();
      if (!disposed)
        options.onUserClose?.();
    },
    contextMenu: options.contextMenu,
    scrollbar: options.scrollbar,
    content,
    backdropElements,
    refresh,
    paintElement: paint,
    paintContent(batch, bounds) {
      if (!labels.length)
        return;
      const key = frame.scale + JSON.stringify(labels.map(({ visual, bounds: label, clip, scale, source }) => [
        scale,
        visual.text,
        visual.spans,
        visual.color,
        visual.gradient,
        visual.align,
        visual.size,
        visual.weight,
        visual.wrap,
        visual.inset,
        visual.image?.size,
        visual.image?.inline,
        visual.lineHeight,
        visual.letterSpacing,
        visual.font,
        visual.paddingY,
        visual.fitText,
        visual.art,
        source?.naturalWidth,
        visual.art ? visual.radius : undefined,
        label.x - bounds.x,
        label.y - bounds.y,
        label.width,
        label.height,
        clip.x - bounds.x,
        clip.y - bounds.y,
        clip.width,
        clip.height,
        !!visual.background
      ]));
      const resolution = Math.min(2, ui.outputPixelScale()?.x ?? window.devicePixelRatio * 1.25);
      raster.draw(bounds, resolution, textKey !== key, (context) => {
        const local = (rect) => ({ ...rect, x: rect.x - bounds.x, y: rect.y - bounds.y });
        for (const label of labels) {
          if (label.source && label.visual.art)
            art?.paint(context, label.source, local(label.bounds), local(label.clip), label.visual.art, (label.visual.radius ?? 0) * label.scale);
          if (label.visual.text || label.visual.spans?.length)
            paintLabel(context, bounds, label.bounds, label.clip, label.visual, label.scale);
        }
      });
      labels.length = 0;
      textKey = key;
      raster.paint(batch, bounds, bounds);
      notifyPainted?.();
      notifyPainted = undefined;
    }
  }).then((opened) => {
    if (disposed)
      opened?.close();
    else {
      handle = opened;
      layoutKey = "";
      sync();
      if (document.fonts.status === "loading")
        document.fonts.ready.then(() => {
          if (!disposed) {
            textKey = "";
            if (fittedText.length)
              layoutKey = "";
            sync();
          }
        });
    }
    return disposed ? null : opened;
  }).catch((error) => {
    console.error(`Could not open ${options.title}`, error);
    return null;
  });
  return {
    ready,
    sync,
    invalidate() {
      if (!disposed)
        handle?.invalidate();
    },
    close() {
      disposed = true;
      handle?.close();
      labels.length = 0;
      controlsById.clear();
    }
  };
}
function setFont(context, visual, scale, weight) {
  const family = visual.font === "mono" ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" : "Inter, -apple-system, BlinkMacSystemFont, sans-serif";
  context.font = `${weight ?? visual.weight ?? 400} ${(visual.size ?? 14) * scale}px ${family}`;
  context.letterSpacing = `${(visual.letterSpacing ?? 0) * scale}px`;
}
function measureText(context, value, visual, scale) {
  if (typeof value === "string") {
    setFont(context, visual, scale);
    return context.measureText(value).width;
  }
  return value.reduce((width, span) => {
    setFont(context, visual, scale, span.weight);
    return width + context.measureText(span.text).width;
  }, 0);
}
function wrapText2(value, width, measure, breakLongWords = false) {
  return value.split(`
`).flatMap((paragraph) => {
    const result = [];
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next) > width) {
        result.push(line);
        line = word;
      } else
        line = next;
      if (breakLongWords && line && measure(line) > width) {
        const chars = Array.from(line);
        let start = 0;
        while (start < chars.length) {
          let low = start + 1, high = Math.min(chars.length, start + 2);
          while (high < chars.length && measure(chars.slice(start, high).join("")) <= width) {
            low = high;
            high = Math.min(chars.length, start + (high - start) * 2);
          }
          while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (measure(chars.slice(start, middle).join("")) <= width)
              low = middle;
            else
              high = middle - 1;
          }
          line = chars.slice(start, low).join("");
          start = low;
          if (start < chars.length)
            result.push(line);
        }
      }
    }
    result.push(line);
    return result;
  });
}
function labelInset(visual, scale) {
  return (visual.inset ?? (visual.background ? 10 : 0)) * scale + (visual.image ? (visual.image.size + 6) * scale : 0);
}
function labelLineHeight(visual, scale) {
  return (visual.lineHeight ?? (visual.size ?? 14) * 1.28) * scale;
}
function labelTextWidth(visual, width, scale) {
  return Math.max(1, width - labelInset(visual, scale) * (visual.fitText || visual.align === "center" ? 2 : 1));
}
function labelLines(context, visual, width, scale) {
  const value = visual.text ?? "";
  if (!visual.wrap)
    return value.split(`
`);
  setFont(context, visual, scale);
  return wrapText2(value, labelTextWidth(visual, width, scale), (line) => context.measureText(line).width, visual.fitText);
}
function paintLabel(context, window2, bounds, clip, visual, scale) {
  const { width, height } = bounds;
  const x = bounds.x - window2.x, y = bounds.y - window2.y;
  const inset = labelInset(visual, scale);
  const lineHeight = labelLineHeight(visual, scale);
  const textWidth = labelTextWidth(visual, width, scale);
  context.save();
  context.beginPath();
  const leftClip = Math.max(bounds.x, clip.x), topClip = Math.max(bounds.y, clip.y);
  context.rect(leftClip - window2.x, topClip - window2.y, Math.min(bounds.x + width, clip.x + clip.width) - leftClip, Math.min(bounds.y + height, clip.y + clip.height) - topClip);
  context.clip();
  setFont(context, visual, scale);
  context.textAlign = "left";
  context.fillStyle = visual.color ?? "#e2e8f0";
  if (visual.gradient) {
    const gradient = context.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, visual.gradient[0]);
    gradient.addColorStop(1, visual.gradient[1]);
    context.fillStyle = gradient;
  }
  const inline = visual.image?.inline ? Math.min(width, height, visual.image.size * scale) + 6 * scale : 0;
  const offset = (lineWidth) => x + (visual.align === "center" ? (width + inline - lineWidth) / 2 : visual.align === "right" ? width - inset - lineWidth : inset);
  if (visual.spans?.length) {
    let left = Math.max(x + inset, offset(measureText(context, visual.spans, visual, scale)));
    for (const span of visual.spans) {
      setFont(context, visual, scale, span.weight);
      context.fillStyle = span.color ?? visual.color ?? "#e2e8f0";
      context.fillText(span.text, left, y + height / 2);
      left += context.measureText(span.text).width;
    }
    context.restore();
    return;
  }
  const lines = labelLines(context, visual, width, scale);
  const maxLines = Math.max(1, Math.floor((height - 2 * (visual.paddingY ?? 0) * scale + 0.001) / lineHeight));
  const top = y + (height - Math.min(lines.length, maxLines) * lineHeight) / 2 + lineHeight / 2;
  for (let i = 0;i < Math.min(lines.length, maxLines); i++) {
    let line = lines[i];
    if (i === maxLines - 1 && lines.length > maxLines)
      line += "…";
    if (!visual.fitText && context.measureText(line).width > textWidth) {
      let low = 0, high = line.length;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (context.measureText(line.slice(0, mid) + "…").width <= textWidth)
          low = mid;
        else
          high = mid - 1;
      }
      line = line.slice(0, low) + "…";
    }
    context.fillText(line, offset(context.measureText(line).width), top + i * lineHeight);
  }
  context.restore();
}
var glassPanel = { background: 252646591, border: 4294967066, radius: 12, glass: true };
var mutedText = { color: "#9ca3af" };

// src/phaser.ventana.ts
var ARROW_KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];
var GESTURE_DEAD_ZONE_SQUARED = 14 ** 2;
var WINDOW_SHADOW_MARGIN = 22;
var WINDOW_INTRO_MAX_SCALE = 1.01;
var MAX_PIXEL_RATIO = 2;
var CONTENT_REFRESH_MS = 150;
var RESIZE_CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];
var gameWindowHitTests = new WeakMap;
var sharedSurfaces = new WeakMap;
function enableSharedPhaserVentana(game, viewport) {
  const surface = { outgoing: new Set, viewport };
  sharedSurfaces.set(game, surface);
  return (output) => {
    if (surface.outgoing.size)
      for (const draw of surface.outgoing)
        draw(output);
    surface.draw?.(output);
    surface.viewportBlocker?.(output);
  };
}
function setSharedVentanaViewportBlocker(game, draw) {
  const surface = sharedSurfaces.get(game);
  if (!surface || surface.viewportBlocker === draw)
    return;
  surface.viewportBlocker = draw;
  surface.resetInput?.(Boolean(draw));
}
function usesSharedPhaserVentana(game) {
  return !!game && sharedSurfaces.has(game);
}
function isPhaserVentanaWindowAt(canvas, x, y, space = "client") {
  return gameWindowHitTests.get(canvas)?.(x, y, space) ?? false;
}
function createPhaserVentana(hostOrOptions, themeOptions) {
  const options = typeof hostOrOptions === "function" ? { host: hostOrOptions } : hostOrOptions ?? {};
  return createVentanaManager(options, false, themeOptions);
}
var installations = new WeakMap;
function installVentana(game, options = {}) {
  const existing = installations.get(game);
  if (existing)
    return existing;
  if (game.renderer?.type !== Phaser2.WEBGL || !game.scene.scenes.length) {
    throw new Error("Install Ventana from the create() method of a Phaser WebGL scene.");
  }
  if (sharedSurfaces.has(game))
    throw new Error("This game already has a Ventana render hook.");
  const renderer = game.renderer;
  const draw = enableSharedPhaserVentana(game);
  let installed = true;
  const ui = createVentanaManager({ ...options, host: () => installed ? game : null }, true);
  const destroy = ui.destroy;
  const textField = ui.textField;
  const fields = new Set;
  const present = () => draw(renderer.baseDrawingContext);
  ui.textField = (options) => {
    if (!installed)
      throw new Error("This Ventana installation has been destroyed.");
    const field = textField(options);
    const destroy = field.destroy;
    field.destroy = () => {
      fields.delete(field);
      destroy();
    };
    fields.add(field);
    return field;
  };
  ui.destroy = () => {
    if (!installed)
      return;
    installed = false;
    installations.delete(game);
    renderer.off(Phaser2.Renderer.Events.POST_RENDER, present);
    game.events.off(Phaser2.Core.Events.DESTROY, ui.destroy);
    sharedSurfaces.delete(game);
    for (const field of fields)
      field.destroy();
    destroy();
  };
  installations.set(game, ui);
  renderer.on(Phaser2.Renderer.Events.POST_RENDER, present);
  game.events.once(Phaser2.Core.Events.DESTROY, ui.destroy);
  return ui;
}
function createVentanaManager(options, sharedOnly, themeOptions) {
  const { host, tooltipDelay } = options;
  const textFormatter = options.textFormatter ?? plainTextFormatter;
  const counters = createVentanaCounters();
  const hostFrames = createVentanaFrameTiming();
  const initialTheme = resolveVentanaTheme(VENTANA_GLASS_THEME, options.theme ?? themeOptions);
  const theme = { ...initialTheme };
  let windowAnimations = options.animations ?? "classic";
  let dragAnimation = options.dragAnimation ?? (options.dragEffects === false ? "off" : "wobble");
  let snapDistance = snapThreshold(options.windowSnapping ?? false);
  let rememberWindowLayout = options.rememberWindowLayout === true;
  const defaultPlacement = new WeakMap;
  let keyboardWindow;
  const dragEffects = createWindowDragEffects();
  let game = null;
  let canvas = null;
  let batch = null;
  let sharedSurface;
  let sharedAtlasKey = "phaser.ventana";
  let backdrop;
  let popupBackdrop;
  let popupBatch;
  let popupWindows = [];
  const foregroundBackdrops = host ? undefined : createForegroundBackdrops(theme);
  let backdropRenderer;
  let sharedDirty = true;
  let outputWidth = 0, outputHeight = 0;
  let menu = null;
  let radialMenuBatch;
  let active = null;
  let listeners = null;
  let windowListeners = null;
  let clay;
  let tooltips;
  const externalTooltipOwner = {};
  let externalTooltip = null;
  let externalTooltipBoot;
  let { NaN: tooltipClientX, NaN: tooltipClientY } = Number;
  let sharedOverlay;
  const windows = [];
  let lowerWindows = windows;
  const minimizedWindows = new Set;
  const namedWindows = new Map;
  const pendingWindows = new Set;
  const contextMenuWindows = new WeakSet;
  const taskbarWindows = new WeakSet;
  const attention = new WeakSet;
  let icons = createWindowIcons(requestDraw);
  function makeTaskbar() {
    return createVentanaTaskbar(options.taskbar ?? {}, icons, (options) => mountWindow(options, false, true), viewWidth, textFormatter);
  }
  let taskbar = makeTaskbar();
  let crosshair = null;
  let pointerPreview = null;
  const windowGestures = createWindowGestures(controlPointer);
  const contextMenus = createContextMenus((options) => mountWindow(options, true), () => ({ width: viewWidth(), height: viewHeight() }));
  let drag = null;
  let cursorTarget;
  let previousCursor = "";
  let previousCursorPriority = "";
  let previousTouchAction;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function animationStyle() {
    return reducedMotion.matches ? "off" : windowAnimations;
  }
  let hoveredWindow;
  let hoveredControl;
  let generation = 0;
  let selected = 0;
  let surfaceReady = false;
  let camera = null;
  let worldCanvas = null;
  let surfaceListeners = null;
  let refreshTimer = 0;
  let maxBackingSize = Infinity;
  let gameToClient = new DOMMatrix;
  let clientToGame = gameToClient;
  let viewportDirty = false;
  let frame = 0;
  let left = 0;
  let top = 0;
  let menuSize = RADIAL_MENU_SIZE;
  let inputScale = 1;
  let pressedPointer = -1;
  let pressedItem = -1;
  let sharedViewport;
  function viewWidth() {
    return sharedViewport?.width ?? host?.()?.scale.gameSize.width ?? window.innerWidth;
  }
  function viewHeight() {
    return sharedViewport?.height ?? host?.()?.scale.gameSize.height ?? window.innerHeight;
  }
  function snapThreshold(value) {
    return value === true ? 12 : typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
  }
  function restoreSavedPlacement(entry) {
    if (!entry.id || !entry.canRememberLayout)
      return;
    const placement = options.layoutStorage?.read(entry.id);
    if (placement)
      entry.update(placement, viewWidth(), viewHeight());
  }
  function xAt(x, y) {
    return clientToGame.a * x + clientToGame.c * y + clientToGame.e;
  }
  function yAt(x, y) {
    return clientToGame.b * x + clientToGame.d * y + clientToGame.f;
  }
  function syncWorldBounds() {
    if (!worldCanvas)
      return;
    sharedViewport = sharedSurface?.viewport?.();
    const width = worldCanvas.clientWidth;
    const height = worldCanvas.clientHeight;
    if (!width || !height)
      return;
    const rect = worldCanvas.getBoundingClientRect();
    const transform = getComputedStyle(worldCanvas).transform;
    const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
    const scaleX = width / viewWidth();
    const scaleY = height / viewHeight();
    const x = rect.left - Math.min(0, matrix.a * width) - Math.min(0, matrix.c * height);
    const y = rect.top - Math.min(0, matrix.b * width) - Math.min(0, matrix.d * height);
    gameToClient = new DOMMatrix([matrix.a * scaleX, matrix.b * scaleX, matrix.c * scaleY, matrix.d * scaleY, x, y]);
    clientToGame = gameToClient.inverse();
  }
  function placeMenu() {
    if (!active)
      return;
    const viewport = sharedSurface && worldCanvas?.getBoundingClientRect();
    const minX = Math.max(0, Math.ceil(viewport?.left ?? 0));
    const minY = Math.max(0, Math.ceil(viewport?.top ?? 0));
    const maxX = Math.min(window.innerWidth, Math.floor(viewport?.right ?? window.innerWidth));
    const maxY = Math.min(window.innerHeight, Math.floor(viewport?.bottom ?? window.innerHeight));
    menuSize = Math.max(1, Math.min(RADIAL_MENU_SIZE, maxX - minX, maxY - minY));
    left = Math.max(minX, Math.min(maxX - menuSize, Math.round(active.anchor.x - menuSize / 2)));
    top = Math.max(minY, Math.min(maxY - menuSize, Math.round(active.anchor.y - menuSize / 2)));
    inputScale = RADIAL_MENU_SIZE / menuSize;
  }
  function placeCanvas() {
    if (!canvas || !game || !camera || !batch)
      return;
    foregroundBackdrops?.sync(windows);
    let minX = active ? left : Infinity;
    let minY = active ? top : Infinity;
    let maxX = active ? left + menuSize : -Infinity;
    let maxY = active ? top + menuSize : -Infinity;
    const { a, b, c, d, e, f } = gameToClient;
    function includeBounds(bounds, margin, scale) {
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      const screenX = a * centerX + c * centerY + e;
      const screenY = b * centerX + d * centerY + f;
      const halfWidth = (bounds.width / 2 + margin) * scale;
      const halfHeight = (bounds.height / 2 + margin) * scale;
      const extentX = Math.abs(a) * halfWidth + Math.abs(c) * halfHeight;
      const extentY = Math.abs(b) * halfWidth + Math.abs(d) * halfHeight;
      minX = Math.min(minX, screenX - extentX);
      minY = Math.min(minY, screenY - extentY);
      maxX = Math.max(maxX, screenX + extentX);
      maxY = Math.max(maxY, screenY + extentY);
    }
    for (const { bounds, visualBounds, windowAnchor, scalesOnOpen, anchorVisible, scrim, burnFront } of windows) {
      if (!anchorVisible)
        continue;
      if (scrim) {
        includeBounds({ x: 0, y: 0, width: viewWidth(), height: viewHeight() }, 0, 1);
        break;
      }
      const scale = scalesOnOpen && animationStyle() !== "off" ? WINDOW_INTRO_MAX_SCALE : 1;
      includeBounds(bounds, WINDOW_SHADOW_MARGIN, scale);
      if (burnFront !== NO_WINDOW_BURN)
        includeBounds(visualBounds, WINDOW_BURN_MARGIN, 1);
      else if (windowAnchor || windowAnimations !== "classic" && windowAnimations !== "off")
        includeBounds(visualBounds, WINDOW_SHADOW_MARGIN, 1);
    }
    dragEffects.includeBounds(includeBounds);
    const tooltipBounds = tooltips?.bounds;
    if (tooltipBounds)
      includeBounds(tooltipBounds, 0, 1);
    if (pointerPreview && "paint" in pointerPreview) {
      includeBounds({ x: 0, y: 0, width: viewWidth(), height: viewHeight() }, 0, 1);
    } else if (pointerPreview) {
      const { x, y, size } = pointerPreview;
      includeBounds({ x: xAt(x, y) - size / 2, y: yAt(x, y) - size / 2, width: size, height: size }, 0, 1);
    }
    if (!Number.isFinite(minX)) {
      canvas.style.display = "none";
      return;
    }
    const x = Math.floor(Math.max(0, minX));
    const y = Math.floor(Math.max(0, minY));
    const width = Math.max(1, Math.ceil(Math.min(window.innerWidth, maxX)) - x);
    const height = Math.max(1, Math.ceil(Math.min(window.innerHeight, maxY)) - y);
    const density = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO, maxBackingSize / Math.max(width, height));
    const pixelWidth = Math.max(1, Math.round(width * density));
    const pixelHeight = Math.max(1, Math.round(height * density));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight)
      game.scale.resize(pixelWidth, pixelHeight);
    camera.setZoom(pixelWidth / width, pixelHeight / height);
    batch.setProjection(x, y, gameToClient);
    canvas.style.left = `${x}px`;
    canvas.style.top = `${y}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.pointerEvents = active && !windows.length ? "auto" : "none";
    canvas.style.zIndex = !host || active ? "10000" : "5";
    canvas.style.display = "block";
  }
  function paint(time) {
    if (!batch)
      return;
    const buildStart = performance.now();
    if (viewportDirty) {
      viewportDirty = false;
      syncWorldBounds();
    }
    let animating = false;
    let movingBounds = false;
    const animations = animationStyle();
    const dragAnimating = dragEffects.advance(time, dragAnimation !== "off" && !reducedMotion.matches);
    for (let index = windows.length - 1;index >= 0; index--) {
      const entry = windows[index];
      if (!entry)
        continue;
      movingBounds ||= entry.animatingBounds;
      if (entry.advanceMotion(time, animations))
        animating = true;
      else if (entry.state !== "open")
        finishExit(entry);
    }
    if (movingBounds) {
      placeAnchoredWindows();
      for (const entry of windows)
        entry.syncVisualBounds();
    }
    if (!batch || !hasContent())
      return;
    const focused = windows.findLast((entry) => entry.state === "open" && entry.anchorVisible && !entry.clickThrough && !taskbarWindows.has(entry));
    const aimX = crosshair ? xAt(crosshair.x, crosshair.y) : NaN;
    const aimY = crosshair ? yAt(crosshair.x, crosshair.y) : NaN;
    let layoutPending = false;
    let sharedLayerPainted = false;
    const popupStart = sharedSurface && theme.blur > 0 ? windows.findIndex((entry) => entry.popupBackdrop && entry.backdrop && entry.anchorVisible) : -1;
    if (popupStart >= 0) {
      popupBatch ??= createVentanaBatch2(game.scene.scenes[0], false, `${sharedAtlasKey}.popups`, counters, textFormatter);
      lowerWindows = windows.slice(0, popupStart);
      popupWindows = windows.slice(popupStart);
    } else {
      lowerWindows = windows;
      clearPopupBatch();
    }
    let drawing = batch;
    drawing.begin();
    drawing.useWindowCoordinates(true);
    for (const [index, entry] of windows.entries()) {
      if (!entry.anchorVisible)
        continue;
      if (!sharedLayerPainted && windowLayer(entry) >= 2) {
        paintSharedLayer(drawing);
        sharedLayerPainted = true;
      }
      if (index === popupStart) {
        drawing.finish();
        drawing = popupBatch;
        drawing.begin();
        drawing.setProjection(0, 0, gameToClient);
        drawing.useWindowCoordinates(true);
      }
      const { x, y, width, height } = entry.visualBounds;
      entry.setAimOpacity(entry.layer !== "overlay" && crosshair && aimX >= x && aimY >= y && aimX < x + width && aimY < y + height ? crosshair.opacity : 1);
      if (entry.scrim) {
        drawing.clipToWindow();
        drawing.setWindowMotion(1, 0, 0, entry.opacity * entry.revealVisibility);
        drawing.quad(0, 0, viewWidth(), viewHeight(), drawing.white, entry.scrim);
      }
      dragEffects.paint(entry, drawing, theme, time);
      entry.paint(drawing, entry === focused);
      animating ||= entry.animatingContent;
      layoutPending ||= entry.layoutPending;
    }
    if (!sharedLayerPainted)
      paintSharedLayer(drawing);
    if (Number.isFinite(tooltipClientX)) {
      const x = xAt(tooltipClientX, tooltipClientY), y = yAt(tooltipClientX, tooltipClientY);
      const target = tooltipWindowAt(x, y);
      if (target && target === hoveredWindow && target.controlAt(x, y)?.control !== hoveredControl) {
        updateHover(target, tooltipClientX, tooltipClientY);
      }
      trackTooltip(target, x, y);
    } else if (externalTooltip && !pointerPreview && !active && !contextMenus.isOpen && !sharedOverlay?.view.visible) {
      const { clientX, clientY, content } = externalTooltip;
      tooltips?.track(externalTooltipOwner, 0, content, xAt(clientX, clientY), yAt(clientX, clientY), true);
    } else {
      tooltips?.clear();
    }
    tooltips?.paint(drawing, viewWidth(), viewHeight());
    if (active) {
      if (!menu || radialMenuBatch !== drawing) {
        radialMenuBatch = drawing;
        menu = createRadialMenu(drawing);
      }
      drawing.useWindowCoordinates(false);
      menu.setItems(active.items);
      menu.draw(left, top, 1 / inputScale, selected);
    }
    let previewAnimating = false;
    if (pointerPreview) {
      drawing.useWindowCoordinates(true);
      drawing.setWindowMotion(1, 0, 0, "paint" in pointerPreview ? 1 : 0.85);
      drawing.clipToWindow();
      if ("paint" in pointerPreview) {
        const state = pointerPreview.paint(drawing, { x: 0, y: 0, width: viewWidth(), height: viewHeight() }, time);
        previewAnimating = state === "active";
        if (state === "finished")
          pointerPreview = null;
      } else {
        const { image, text, size } = pointerPreview;
        const x = xAt(pointerPreview.x, pointerPreview.y) - size / 2;
        const y = yAt(pointerPreview.x, pointerPreview.y) - size / 2;
        const bounds = { x, y, width: size, height: size };
        drawing.rounded(x, y, size, size, 5, 506018798);
        drawing.rounded(x, y, size, size, 5, 2479226316, undefined, 1);
        if (image?.ready)
          image.paint(drawing, x, y, bounds);
        else
          drawing.text(text, x + 4, y + 10, 4294967295, bounds, 0.8);
      }
    }
    const animateRim = animations !== "off" && !!theme.material && (theme.material.effect ? windows.some((entry) => entry.anchorVisible && entry.hasMaterialSurface) : !!focused?.hasMaterialSurface && !contextMenuWindows.has(focused));
    batch.setRimMotion(animateRim);
    if (drawing !== batch)
      drawing.setRimMotion(animateRim);
    drawing.finish();
    placeCanvas();
    counters.builds++;
    counters.lastBuildMs = performance.now() - buildStart;
    counters.buildMs += counters.lastBuildMs;
    if (animating || dragAnimating || previewAnimating || layoutPending || animateRim && !sharedSurface)
      requestDraw();
  }
  function clearPopupBatch() {
    if (!popupWindows.length)
      return;
    popupWindows = [];
    popupBatch?.begin();
    popupBatch?.finish();
  }
  function paintSharedLayer(batch) {
    if (!sharedOverlay?.view.visible || !worldCanvas)
      return;
    batch.useWindowCoordinates(false);
    batch.clipToWindow();
    batch.setWindowMotion(1, 0, 0, 1);
    sharedOverlay.view.paint(batch, sharedOverlay.layout, worldCanvas.getBoundingClientRect());
    batch.useWindowCoordinates(true);
  }
  function requestDraw() {
    sharedDirty = true;
    if (!hasContent()) {
      lowerWindows = windows;
      clearPopupBatch();
      foregroundBackdrops?.clear();
      if (frame)
        window.cancelAnimationFrame(frame);
      frame = 0;
      if (canvas)
        canvas.style.display = "none";
      batch?.begin();
      batch?.finish();
      surfaceListeners?.abort();
      surfaceListeners = null;
      return;
    }
    if (sharedSurface || !surfaceReady || frame)
      return;
    frame = window.requestAnimationFrame((time) => {
      frame = 0;
      if (!hasContent() || !game || !canvas)
        return;
      paint(time);
      if (!game || !canvas || !hasContent())
        return;
      game.step(time, 0);
      canvas.style.visibility = "visible";
    });
  }
  function hasContent() {
    return !!(active || windows.length || sharedOverlay?.view.visible || externalTooltip || pointerPreview);
  }
  function watchSurface() {
    if (surfaceListeners)
      return;
    const controller = new AbortController;
    surfaceListeners = controller;
    const { signal } = controller;
    window.addEventListener("resize", resizeViewport, { signal });
    reducedMotion.addEventListener("change", requestDraw, { signal });
    window.visualViewport?.addEventListener("resize", resizeViewport, { signal });
    const observeDensity = () => {
      const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      query.addEventListener("change", () => {
        resizeViewport();
        observeDensity();
      }, { once: true, signal });
    };
    observeDensity();
    if (worldCanvas) {
      const observer = new ResizeObserver(resizeViewport);
      observer.observe(worldCanvas);
      signal.addEventListener("abort", () => observer.disconnect(), { once: true });
    }
  }
  function drawBackdrop(output, entries = lowerWindows, popups = false) {
    if (!worldCanvas || theme.blur <= 0 || !entries.some((entry) => entry.backdrop || entry.elementBackdrops.length))
      return;
    const renderer = output.renderer;
    const effect = popups ? popupBackdrop ??= createVentanaBackdrop2(renderer, theme, counters) : backdrop ??= createVentanaBackdrop2(renderer, theme, counters);
    effect?.draw(output, entries, viewWidth(), viewHeight(), worldCanvas.clientWidth, worldCanvas.clientHeight);
  }
  function drawHostedBackdrop() {
    if (backdropRenderer)
      drawBackdrop(backdropRenderer.baseDrawingContext);
  }
  function updateBackdropListener() {
    const renderer = host?.()?.renderer;
    const next = !sharedSurface && theme.blur > 0 && renderer?.type === Phaser2.WEBGL && windows.some((entry) => entry.canDrawBackdrop) ? renderer : undefined;
    if (next === backdropRenderer)
      return;
    backdropRenderer?.off(Phaser2.Renderer.Events.POST_RENDER, drawHostedBackdrop);
    backdropRenderer = next;
    backdropRenderer?.on(Phaser2.Renderer.Events.POST_RENDER, drawHostedBackdrop);
  }
  function drawShared(output) {
    if (!camera || !batch)
      return;
    if (sharedOverlay?.view.update(performance.now())) {
      if (sharedOverlay.view.visible)
        watchSurface();
      requestDraw();
    }
    if (!hasContent() || document.hidden) {
      hostFrames.pause();
      if (!hasContent())
        return;
    } else
      hostFrames.sample(performance.now());
    if (sharedDirty || output.width !== outputWidth || output.height !== outputHeight) {
      sharedDirty = false;
      outputWidth = output.width;
      outputHeight = output.height;
      viewportDirty = false;
      syncWorldBounds();
      placeMenu();
      const sx = output.width / viewWidth(), sy = output.height / viewHeight();
      const { a, b, c, d, e, f } = clientToGame;
      camera.matrixCombined.setTransform(a * sx, b * sy, c * sx, d * sy, e * sx, f * sy);
      batch.setProjection(0, 0, gameToClient);
      paint(performance.now());
    }
    if (!camera || !batch || !hasContent())
      return;
    drawBackdrop(output);
    const previousCamera = output.camera;
    output.setCamera(camera);
    batch.draw(output);
    if (popupWindows.length && popupBatch) {
      drawBackdrop(output, popupWindows, true);
      popupBatch.draw(output);
    }
    output.setCamera(previousCamera);
  }
  function trackWorldCanvas(currentGame) {
    worldCanvas = currentGame.canvas;
    syncWorldBounds();
    gameWindowHitTests.set(worldCanvas, windowHitTest);
  }
  const windowHitTest = (x, y, space) => {
    if (space === "game") {
      if (!sharedViewport || !game)
        return windowAt(x, y) >= 0;
      const { canvasBounds, displayScale } = game.scale;
      x = canvasBounds.x - window.scrollX + x / displayScale.x;
      y = canvasBounds.y - window.scrollY + y / displayScale.y;
    }
    return windowAt(xAt(x, y), yAt(x, y)) >= 0;
  };
  function bootSurface() {
    const currentGame = host?.();
    const shared = currentGame && sharedSurfaces.get(currentGame);
    if (shared) {
      const scene = currentGame.scene.scenes[0];
      if (!scene)
        return false;
      game = currentGame;
      sharedSurface = shared;
      trackWorldCanvas(currentGame);
      sharedAtlasKey = "phaser.ventana";
      for (let suffix = 1;scene.textures.exists(sharedAtlasKey); suffix++)
        sharedAtlasKey = `phaser.ventana.${suffix}`;
      batch = createVentanaBatch2(scene, false, sharedAtlasKey, counters, textFormatter);
      camera = new Phaser2.Cameras.Scene2D.Camera(0, 0, 1, 1).setScene(scene, false);
      shared.draw = drawShared;
      shared.resetInput = resetViewportInput;
      return true;
    }
    if (sharedOnly)
      return false;
    const element = document.createElement("canvas");
    const attributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: true, preserveDrawingBuffer: true };
    const context = element.getContext("webgl2", attributes) ?? element.getContext("webgl", attributes);
    if (!context)
      return false;
    const [maxWidth, maxHeight] = context.getParameter(context.MAX_VIEWPORT_DIMS);
    maxBackingSize = Math.min(context.getParameter(context.MAX_TEXTURE_SIZE), maxWidth, maxHeight);
    if (currentGame)
      trackWorldCanvas(currentGame);
    canvas = element;
    canvas.dataset["phaserVentana"] = "";
    Object.assign(canvas.style, { position: "fixed", display: "none", visibility: "hidden", touchAction: "none", imageRendering: "auto" });
    canvas.addEventListener("webglcontextlost", closeRadialMenu);
    const config = {
      type: Phaser2.WEBGL,
      width: 1,
      height: 1,
      canvas,
      context,
      parent: document.body,
      transparent: true,
      banner: false,
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      audio: { noAudio: true },
      scene: {
        create() {
          batch = createVentanaBatch2(this, true, undefined, counters, textFormatter);
          camera = this.cameras.main.setOrigin(0, 0);
          this.renderer.on(Phaser2.Renderer.Events.RESTORE_WEBGL, requestDraw);
          surfaceReady = true;
          if (hasContent())
            paint(performance.now());
          this.game.events.once(Phaser2.Core.Events.POST_RENDER, () => {
            this.game.loop.sleep();
            if (canvas && hasContent())
              canvas.style.visibility = "visible";
          });
        }
      }
    };
    game = new Phaser2.Game(config);
    return true;
  }
  function select(index) {
    if (index === selected)
      return;
    selected = index;
    requestDraw();
  }
  function commit(index) {
    const onSelect = active?.onSelect;
    closeRadialMenu();
    onSelect?.(index);
  }
  function consume(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  function consumePointerRelease(event) {
    consume(event);
    const controller = new AbortController;
    window.addEventListener("click", (click) => {
      if (click.pointerId === event.pointerId)
        consume(click);
    }, { capture: true, signal: controller.signal });
    window.setTimeout(() => controller.abort(), 0);
  }
  function pointerItem(event) {
    return radialMenuHit((event.clientX - left) * inputScale, (event.clientY - top) * inputScale);
  }
  function overRadial(event) {
    return event.clientX >= left && event.clientX < left + menuSize && event.clientY >= top && event.clientY < top + menuSize;
  }
  function onPointerMove(event) {
    if (!active || !event.isPrimary)
      return;
    if (active.holdKey) {
      const dx = event.clientX - active.anchor.x;
      const dy = event.clientY - active.anchor.y;
      if (dx * dx + dy * dy >= GESTURE_DEAD_ZONE_SQUARED)
        select(radialMenuDirection(dx, dy));
      return;
    }
    if (overRadial(event)) {
      const item = pointerItem(event);
      if (item >= 0)
        select(item);
    }
  }
  function onPointerDown(event) {
    if (!event.isPrimary || event.button !== 0)
      return;
    if (!overRadial(event)) {
      if (!active?.holdKey)
        closeRadialMenu();
      return;
    }
    consume(event);
    pressedPointer = event.pointerId;
    pressedItem = pointerItem(event);
  }
  function onPointerUp(event) {
    if (event.pointerId !== pressedPointer)
      return;
    pressedPointer = -1;
    consumePointerRelease(event);
    const item = pointerItem(event);
    if (item !== pressedItem || item === -1)
      return;
    if (item === -2)
      closeRadialMenu();
    else
      commit(item);
  }
  function onPointerCancel(event) {
    if (event.pointerId === pressedPointer)
      pressedPointer = -1;
  }
  function onKeyDown(event) {
    if (event.key === "Escape") {
      consume(event);
      closeRadialMenu();
      return;
    }
    const direction = ARROW_KEYS.indexOf(event.key);
    if (direction >= 0 || event.key === "Tab") {
      consume(event);
      select(direction >= 0 ? direction : (selected + (event.shiftKey ? 3 : 1)) % 4);
    } else if (event.key === "Enter" || event.key === " ") {
      consume(event);
      if (!event.repeat)
        commit(selected);
    }
  }
  function onKeyUp(event) {
    if (event.code !== active?.holdKey)
      return;
    consume(event);
    commit(selected);
  }
  function listen() {
    listeners = new AbortController;
    const { signal } = listeners;
    const capture = { signal, capture: true };
    window.addEventListener("pointermove", onPointerMove, capture);
    window.addEventListener("pointerdown", onPointerDown, capture);
    window.addEventListener("pointerup", onPointerUp, capture);
    window.addEventListener("pointercancel", onPointerCancel, capture);
    window.addEventListener("keydown", onKeyDown, capture);
    window.addEventListener("keyup", onKeyUp, capture);
    window.addEventListener("blur", closeRadialMenu, { signal });
  }
  function resizeViewport() {
    viewportDirty = true;
    if (sharedSurface?.viewport)
      syncWorldBounds();
    dragEffects.clear();
    windowGestures.cancel();
    placeMenu();
    const width = viewWidth(), height = viewHeight();
    contextMenus.resize(width, height);
    for (const entry of windows)
      if (entry.state === "open") {
        entry.stopBoundsMotion();
        entry.clampToViewport(width, height);
      }
    placeAnchoredWindows();
    syncTaskbar();
    requestDraw();
  }
  function resetViewportInput(blocked) {
    if (blocked) {
      contextMenus.close();
      closeRadialMenu();
      windowGestures.cancel();
      releaseDrag();
      dragEffects.clear();
      pointerPreview = null;
      externalTooltip = null;
      clearTooltip();
      updateHover(undefined);
      setCursor();
    }
    syncWorldBounds();
    resizeViewport();
  }
  function placeAnchoredWindows() {
    placeWindowAnchors(windows, (id) => namedWindows.get(id)?.entry, viewWidth(), viewHeight());
    if (windowGestures.active)
      windowGestures.cancelHidden();
    if (drag && !drag.entry.anchorVisible)
      releaseDrag();
    if (hoveredWindow && !hoveredWindow.anchorVisible)
      updateHover(undefined);
    syncTouchAction();
  }
  function syncTouchAction() {
    if (!worldCanvas)
      return;
    const style = worldCanvas.style;
    const needsTouchAction = windows.some((entry) => entry.state === "open" && entry.anchorVisible && entry.touchGestures && !entry.clickThrough);
    if (needsTouchAction && !previousTouchAction) {
      previousTouchAction = { value: style.getPropertyValue("touch-action"), priority: style.getPropertyPriority("touch-action") };
      style.setProperty("touch-action", "none");
    } else if (!needsTouchAction && previousTouchAction) {
      style.setProperty("touch-action", previousTouchAction.value, previousTouchAction.priority);
      previousTouchAction = undefined;
    }
  }
  function windowAt(x, y) {
    for (let index = windows.length - 1;index >= 0; index--) {
      if (windows[index].area(x, y) !== 0 /* None */)
        return index;
    }
    return -1;
  }
  function tooltipWindowAt(x, y) {
    for (let index = windows.length - 1;index >= 0; index--) {
      const entry = windows[index];
      if (entry.area(x, y) !== 0 /* None */)
        return entry;
      if (entry.clickThrough && entry.state === "open" && entry.anchorVisible && entry.controlAt(x, y)?.control.tooltip)
        return entry;
    }
    return;
  }
  function focusWindow(entry) {
    const index = windows.indexOf(entry);
    if (entry.state !== "open" || !entry.anchorVisible || entry.clickThrough || taskbarWindows.has(entry) || index < 0)
      return;
    const layer = windowLayer(entry);
    const top = windows.findLastIndex((window2) => windowLayer(window2) === layer);
    if (index === top)
      return;
    windows.splice(index, 1);
    windows.splice(top, 0, entry);
    requestDraw();
  }
  function hitControl(entry, clientX, clientY) {
    const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
    const hit = entry?.controlAt(x, y);
    if (!entry || !hit)
      return;
    const { bounds, control } = hit;
    return { control, bounds, pointer: controlPointer(entry, bounds, clientX, clientY) };
  }
  function controlPointer(entry, bounds, clientX, clientY) {
    const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
    return {
      x: entry.layoutX(x, y) - bounds.x,
      y: entry.layoutY(x, y) - bounds.y,
      width: bounds.width,
      height: bounds.height,
      clientX,
      clientY
    };
  }
  function clearTooltip() {
    const owned = Number.isFinite(tooltipClientX);
    tooltipClientX = tooltipClientY = Number.NaN;
    if (owned || !externalTooltip)
      tooltips?.clear();
  }
  function setExternalTooltip(next) {
    if (!next && !externalTooltip)
      return;
    externalTooltip = next;
    if (!next) {
      if (!Number.isFinite(tooltipClientX))
        tooltips?.clear();
      requestDraw();
      return;
    }
    if (tooltips) {
      requestDraw();
      return;
    }
    if (externalTooltipBoot)
      return;
    const start = generation;
    externalTooltipBoot = getClayLayout().then((layout) => {
      if (start !== generation || !externalTooltip)
        return;
      if (!game && !bootSurface())
        return;
      tooltips ??= createVentanaTooltips(layout, requestDraw, tooltipDelay, theme);
      watchSurface();
      requestDraw();
    }).catch((error) => console.error("Could not open the Phaser tooltip surface", error)).finally(() => {
      if (start === generation)
        externalTooltipBoot = undefined;
    });
  }
  function trackTooltip(entry, x, y) {
    if (!tooltips)
      return;
    if (!entry || active || sharedOverlay?.view.visible && entry.layer !== "overlay" || windows.some((window2) => window2.state === "open" && window2.dismissedOnOutside)) {
      tooltips.clear();
      return;
    }
    const area = entry.area(x, y);
    const action = area === 1 /* Body */ ? entry.actionAt(x, y) : 0 /* None */;
    if (action) {
      const label = entry.headerAction(action)?.label ?? (action === 1 /* Close */ ? "Close" : action === 2 /* Minimize */ ? "Minimize" : entry.isMaximized ? "Restore" : "Maximize");
      tooltips.track(entry, action, label, x, y);
      return;
    }
    const region = area < 4 /* North */ ? entry.controlAt(x, y) : undefined;
    if (region?.control.tooltip)
      tooltips.track(entry, region, region.control.tooltip, x, y);
    else
      tooltips.clear();
  }
  function updateHover(entry, clientX = NaN, clientY = NaN) {
    if (!entry && !Number.isFinite(clientX))
      clearTooltip();
    if (entry !== hoveredWindow) {
      hoveredWindow?.setHovered(false);
      hoveredWindow?.setHoveredControl();
      hoveredWindow?.setHeaderState(0 /* None */);
      entry?.setHovered(true);
      hoveredWindow = entry;
      requestDraw();
    }
    const hit = hitControl(entry, clientX, clientY);
    if (entry?.setHoveredControl(hit?.control))
      requestDraw();
    if (hoveredControl !== hit?.control) {
      hoveredControl?.onHover?.(null);
      hoveredControl = hit?.control;
    }
    hit?.control.onHover?.(hit.pointer);
  }
  function exitWindow(entry, state) {
    if (entry.state === "closing" || entry.state === state)
      return;
    if (state === "minimized" && !entry.minimizable)
      return;
    if (entry === keyboardWindow)
      clearKeyboardFocus();
    contextMenus.closeFor(entry);
    windowGestures.cancel(entry);
    if (minimizedWindows.delete(entry)) {
      entry.startExit("closing", performance.now());
      forgetWindow(entry);
      closeAnchoredChildren(entry);
      syncTaskbar();
      entry.closed?.();
      return;
    }
    if (!windows.includes(entry))
      return;
    const wasMinimized = entry.state === "minimized";
    const now = performance.now();
    const visible = entry.startExit(state, now);
    if (state === "closing")
      closeAnchoredChildren(entry);
    placeAnchoredWindows();
    if (entry === hoveredWindow) {
      updateHover(undefined);
      setCursor();
    }
    if (drag?.entry === entry) {
      releaseDrag();
      entry.inspect(-1, -1, false);
      setCursor();
    }
    if (wasMinimized || !visible || !entry.advanceMotion(now, animationStyle()))
      finishExit(entry);
    else {
      updateRefreshTimer();
      requestDraw();
    }
    if (state === "minimized" && entry.state === "minimized")
      entry.minimizedChanged?.(true);
    if (!taskbarWindows.has(entry))
      syncTaskbar();
  }
  function closeWindow(entry) {
    exitWindow(entry, "closing");
  }
  function forgetWindow(entry) {
    if (entry.id && namedWindows.get(entry.id)?.entry === entry)
      namedWindows.delete(entry.id);
    attention.delete(entry);
  }
  function syncTaskbar() {
    if (!taskbar)
      return;
    const minimized = [...windows.filter((entry) => entry.state === "minimized"), ...minimizedWindows];
    taskbar.update(minimized.map((entry) => ({
      title: entry.title,
      icon: entry.icon,
      attention: attention.has(entry),
      action: () => restoreWindow(entry)
    })));
  }
  function closeAnchoredChildren(entry) {
    if (!entry.id)
      return;
    for (const child of [...windows, ...minimizedWindows]) {
      if (child.windowAnchor?.targetId === entry.id)
        closeWindow(child);
    }
  }
  function finishExit(entry) {
    const index = windows.indexOf(entry);
    if (index < 0)
      return;
    windows.splice(index, 1);
    if (entry.state === "minimized")
      minimizedWindows.add(entry);
    updateBackdropListener();
    updateRefreshTimer();
    if (windows.length === 0) {
      windowListeners?.abort();
      windowListeners = null;
    }
    requestDraw();
    if (entry.state === "closing") {
      forgetWindow(entry);
      entry.closed?.();
    }
  }
  function restoreWindow(entry) {
    if (entry.state === "open") {
      setMaximized(entry, false);
      return;
    }
    if (entry.state !== "minimized")
      return;
    const wasHidden = minimizedWindows.delete(entry);
    if (!wasHidden && !windows.includes(entry))
      return;
    const width = viewWidth(), height = viewHeight();
    attention.delete(entry);
    entry.restore(!wasHidden);
    entry.setMaximized(false, width, height);
    entry.clampToViewport(width, height);
    if (wasHidden)
      insertWindow(entry);
    placeAnchoredWindows();
    if (entry.inspectorOpen)
      closeOtherInspectors(entry, width, height);
    focusWindow(entry);
    syncWorldBounds();
    updateBackdropListener();
    entry.refresh();
    updateRefreshTimer();
    watchSurface();
    listenForWindows();
    requestDraw();
    entry.minimizedChanged?.(false);
    syncTaskbar();
  }
  function reopenWindow(entry) {
    if (!windows.includes(entry))
      return;
    entry.restore(true);
    placeAnchoredWindows();
    updateBackdropListener();
    updateRefreshTimer();
    focusWindow(entry);
    requestDraw();
  }
  function setMaximized(entry, value) {
    if (entry.state !== "open" || !entry.anchorVisible || !entry.setMaximized(value, viewWidth(), viewHeight(), animationStyle() === "off" ? undefined : performance.now()))
      return;
    windowGestures.cancel(entry);
    if (drag?.entry === entry)
      releaseDrag();
    placeAnchoredWindows();
    focusWindow(entry);
    clearTooltip();
    requestDraw();
  }
  function updateRefreshTimer() {
    if (windows.some((entry) => entry.state === "open" && entry.hasRefresh)) {
      if (!refreshTimer)
        refreshTimer = window.setInterval(() => {
          let changed = false;
          for (const entry of windows)
            if (entry.state === "open" && entry.refresh())
              changed = true;
          if (changed)
            requestDraw();
        }, CONTENT_REFRESH_MS);
    } else if (refreshTimer) {
      window.clearInterval(refreshTimer);
      refreshTimer = 0;
    }
  }
  function setCursor(target, cursor) {
    const next = cursor && (target instanceof HTMLElement || target instanceof SVGElement) ? target : undefined;
    if (next !== cursorTarget) {
      cursorTarget?.style.setProperty("cursor", previousCursor, previousCursorPriority);
      cursorTarget = next;
      previousCursor = next?.style.getPropertyValue("cursor") ?? "";
      previousCursorPriority = next?.style.getPropertyPriority("cursor") ?? "";
    }
    if (next && cursor && next.style.cursor !== cursor)
      next.style.cursor = cursor;
  }
  function windowCursor(area, action, dragging) {
    if (area >= 4 /* North */) {
      const x = area & 32 /* West */ ? -1 : area & 8 /* East */ ? 1 : 0;
      const y = area & 4 /* North */ ? -1 : area & 16 /* South */ ? 1 : 0;
      const { a, b, c, d } = gameToClient;
      const angle = Math.atan2(b * x + d * y, a * x + c * y);
      return RESIZE_CURSORS[(Math.round(angle / (Math.PI / 4)) + 4) % 4];
    }
    if (action)
      return "pointer";
    if (area === 2 /* Header */)
      return dragging ? "grabbing" : "grab";
    return;
  }
  function updateWindowPointer(event, entry) {
    const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
    const area = entry?.area(x, y) ?? 0 /* None */;
    const action = area === 1 /* Body */ && entry ? entry.actionAt(x, y) : 0 /* None */;
    if (entry?.setHeaderState(action))
      requestDraw();
    if (event.pointerType !== "touch") {
      const gesture = drag && (drag.capture || drag.action) ? drag : null;
      const control = entry && entry === hoveredWindow ? hoveredControl : undefined;
      const cursor = gesture ? windowCursor(gesture.area, gesture.action, true) : area < 4 /* North */ && control?.cursor ? control.cursor : area < 4 /* North */ && control?.onActivate ? "pointer" : area === 1 /* Body */ && control?.contextMenu && !control.onDrag ? "context-menu" : area < 4 /* North */ && control?.onPointer ? "grab" : area === 2 /* Header */ && control?.onDrag ? undefined : windowCursor(area, action, false);
      setCursor(event.target, cursor);
    }
  }
  function releaseDrag(commit = false) {
    const gesture = drag;
    drag = null;
    if (gesture?.capture?.hasPointerCapture(gesture.pointer))
      gesture.capture.releasePointerCapture(gesture.pointer);
    if (gesture) {
      const effectChanged = dragEffects.release(gesture.entry, performance.now(), commit);
      if (gesture.entry.setHeaderState(0 /* None */, 0 /* None */) || effectChanged)
        requestDraw();
    }
    return gesture;
  }
  function onWindowDown(event) {
    if (event.isPrimary)
      clearTooltip();
    if (active && overRadial(event) || event.button !== 0 || drag)
      return;
    const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
    const entry = !worldCanvas || event.target === worldCanvas ? windows[windowAt(x, y)] : undefined;
    if (windowGestures.active) {
      const hit = hitControl(entry, event.clientX, event.clientY);
      if (entry && hit)
        windowGestures.start(entry, hit, event);
      consume(event);
      return;
    }
    if (!event.isPrimary)
      return;
    clearKeyboardFocus();
    const inMenu = !!entry && contextMenuWindows.has(entry);
    if (!inMenu)
      contextMenus.close();
    const index = entry ? windows.indexOf(entry) : -1;
    for (let i = windows.length - 1;i > index; i--) {
      const above = windows[i];
      if (!contextMenuWindows.has(above) && above.state === "open" && above.dismissedOnOutside)
        closeWindow(above);
    }
    if (!entry || index < 0)
      return;
    if (!inMenu)
      focusWindow(entry);
    const hit = entry.area(x, y);
    const action = hit === 1 /* Body */ ? entry.actionAt(x, y) : 0 /* None */;
    const target = action || hit >= 4 /* North */ ? undefined : hitControl(entry, event.clientX, event.clientY);
    if (target && windowGestures.start(entry, target, event)) {
      if (event.pointerType !== "touch")
        setCursor(event.target, target.control.cursor ?? "grabbing");
      consume(event);
      requestDraw();
      return;
    }
    const control = target?.control.disabled ? undefined : target?.control;
    const activate = control?.onActivate || control?.onDrag;
    const area = activate || !action && hit < 4 /* North */ && entry.inspect(x, y, true) ? 1 /* Body */ : hit;
    const capture = (area >= 4 /* North */ || area === 2 /* Header */) && event.isTrusted && event.target instanceof Element ? event.target : undefined;
    capture?.setPointerCapture(event.pointerId);
    drag = {
      entry,
      pointer: event.pointerId,
      area,
      action,
      control: activate ? control : undefined,
      controlBounds: target ? { ...target.bounds } : undefined,
      capture,
      x,
      y,
      grab: area === 2 /* Header */ ? { x: entry.layoutX(x, y) - entry.bounds.x, y: entry.layoutY(x, y) - entry.bounds.y } : undefined,
      start: { ...entry.bounds }
    };
    entry.setHeaderState(action, action);
    updateWindowPointer(event, entry);
    if (activate && target)
      control?.onDrag?.(target.pointer);
    consume(event);
    requestDraw();
  }
  function onWindowMove(event) {
    if (windowGestures.dispatch(event, "move")) {
      consume(event);
      requestDraw();
      return;
    }
    const pointerX = xAt(event.clientX, event.clientY), pointerY = yAt(event.clientX, event.clientY);
    if (event.isPrimary) {
      if (event.pointerType === "mouse")
        contextMenus.move(pointerX, pointerY);
      const onSurface = !active && (!worldCanvas || event.target === worldCanvas);
      const entry = onSurface ? windows[windowAt(pointerX, pointerY)] : undefined;
      updateHover(event.pointerType === "touch" ? undefined : entry, event.clientX, event.clientY);
      updateWindowPointer(event, entry);
      const target = onSurface && !drag && !event.buttons && event.pointerType !== "touch" ? tooltipWindowAt(pointerX, pointerY) : undefined;
      if (target) {
        tooltipClientX = event.clientX;
        tooltipClientY = event.clientY;
        trackTooltip(target, pointerX, pointerY);
      } else {
        clearTooltip();
      }
      for (const window2 of windows)
        if (window2.state === "open" && window2.inspect(pointerX, pointerY))
          requestDraw();
    }
    if (drag?.pointer !== event.pointerId)
      return;
    const { entry, area, action, control, controlBounds, x, y, grab, start } = drag;
    if (control?.onDrag && controlBounds) {
      control.onDrag(controlPointer(entry, controlBounds, event.clientX, event.clientY));
    } else if (area >= 4 /* North */) {
      entry.resizeFrom(start, area, pointerX - x, pointerY - y, viewWidth(), viewHeight());
      placeAnchoredWindows();
    } else if (area === 2 /* Header */) {
      if (pointerX === x && pointerY === y && entry.bounds.x === start.x && entry.bounds.y === start.y)
        return;
      const previousX = entry.bounds.x, previousY = entry.bounds.y;
      entry.detachViewportAnchor();
      entry.bounds.x = start.x + pointerX - x;
      entry.bounds.y = start.y + pointerY - y;
      if (snapDistance && entry.canSnap)
        snapWindowToViewport(entry.bounds, viewWidth(), viewHeight(), snapDistance);
      entry.clampToViewport(viewWidth(), viewHeight());
      clampWindowGroup(entry, windows, viewWidth(), viewHeight());
      placeAnchoredWindows();
      if (grab && dragAnimation !== "off" && !reducedMotion.matches) {
        dragEffects.move(entry, previousX, previousY, grab, performance.now(), dragAnimation);
      }
    } else if (area === 1 /* Body */ && !drag.control && !action && event.pointerType === "touch") {
      entry.scrollBy(x, y, y - pointerY);
      drag.y = pointerY;
    } else
      return;
    consume(event);
    requestDraw();
  }
  function onWindowUp(event) {
    if (windowGestures.dispatch(event, event.type === "pointerup" ? "up" : "cancel")) {
      if (event.type === "pointerup")
        consumePointerRelease(event);
      else
        consume(event);
      updateHover(undefined);
      setCursor();
      requestDraw();
      return;
    }
    if (drag?.pointer !== event.pointerId)
      return;
    const { entry, action, area, start, control, controlBounds } = releaseDrag(event.type === "pointerup");
    const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
    if (entry.inspect(x, y, false))
      requestDraw();
    if (event.type !== "pointerup") {
      updateHover(undefined);
      setCursor();
      if (event.type === "pointercancel")
        consume(event);
      return;
    }
    consumePointerRelease(event);
    if (rememberWindowLayout && entry.id && entry.canRememberLayout && (area === 2 /* Header */ || area >= 4 /* North */)) {
      const { x, y, width, height } = entry.bounds;
      if (x !== start.x || y !== start.y || width !== start.width || height !== start.height) {
        options.layoutStorage?.write(entry.id, { x, y, width, height });
      }
    }
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const top = !worldCanvas || target === worldCanvas ? windows[windowAt(x, y)] : undefined;
    const overEntry = top === entry;
    if (control) {
      const hit = hitControl(entry, event.clientX, event.clientY);
      if (control.onDrag && controlBounds) {
        control.onDrag(controlPointer(entry, controlBounds, event.clientX, event.clientY));
      } else if (hit?.control === control && overEntry && !control.disabled) {
        control.onActivate?.(hit.pointer);
      }
      requestDraw();
    } else if (action && overEntry && entry.area(x, y) === 1 /* Body */ && entry.actionAt(x, y) === action) {
      if (action === 1 /* Close */)
        closeWindow(entry);
      else if (action === 3 /* Maximize */)
        setMaximized(entry, !entry.isMaximized);
      else if (action >= 4 /* Custom */) {
        const custom = entry.headerAction(action);
        if (!custom?.disabled)
          custom?.onActivate();
      } else if (entry.minimizable)
        exitWindow(entry, "minimized");
      else
        entry.legacyMinimize?.();
    }
    if (event.pointerType === "touch") {
      updateHover(undefined);
    } else {
      const hovered = top?.state === "open" ? top : undefined;
      updateHover(hovered, event.clientX, event.clientY);
      updateWindowPointer(event, hovered);
    }
  }
  function onWindowWheel(event) {
    if (active || worldCanvas && event.target !== worldCanvas)
      return;
    const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
    const entry = windows[windowAt(x, y)];
    if (!entry)
      return;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? entry.bounds.height : 1);
    const hit = hitControl(entry, event.clientX, event.clientY);
    if (hit?.control.onWheel) {
      hit.control.onWheel(hit.pointer, delta);
      requestDraw();
    } else if (entry.inspect(x, y, false, delta) || entry.scrollBy(x, y, delta)) {
      if (contextMenuWindows.has(entry))
        contextMenus.scrolled(x, y);
      requestDraw();
    }
    consume(event);
  }
  function onWindowContext(event) {
    if (event instanceof PointerEvent && event.pointerType && event.pointerType !== "mouse")
      return;
    if (active)
      return;
    if (worldCanvas && event.target !== worldCanvas) {
      contextMenus.close();
      return;
    }
    const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
    const entry = windows[windowAt(x, y)];
    if (contextMenus.openedAt(x, y) || entry && contextMenuWindows.has(entry)) {
      consume(event);
      return;
    }
    contextMenus.close();
    if (!entry)
      return;
    const hit = hitControl(entry, event.clientX, event.clientY);
    if (hit?.control.onContextMenu && !hit.control.contextMenu) {
      consume(event);
      hit.control.onContextMenu(hit.pointer);
      return;
    }
    const source = hit?.control.contextMenu ?? entry.contextMenu;
    if (!source)
      return;
    const pointer = hit?.control.contextMenu ? hit.pointer : controlPointer(entry, entry.bounds, event.clientX, event.clientY);
    const items = typeof source === "function" ? source(pointer) : source;
    if (!items?.length)
      return;
    focusWindow(entry);
    consume(event);
    openMenu(event.clientX, event.clientY, items).catch((error) => console.error("Could not open the Ventana context menu", error));
  }
  function listenForWindows() {
    if (windowListeners)
      return;
    windowListeners = new AbortController;
    const { signal } = windowListeners;
    const capture = { signal, capture: true };
    window.addEventListener("pointerdown", onWindowDown, capture);
    window.addEventListener("pointermove", onWindowMove, capture);
    window.addEventListener("pointerup", onWindowUp, capture);
    window.addEventListener("pointercancel", onWindowUp, capture);
    window.addEventListener("lostpointercapture", onWindowUp, capture);
    window.addEventListener("pointerout", (event) => {
      if (event.relatedTarget || drag || windowGestures.active)
        return;
      updateHover(undefined);
      setCursor();
    }, capture);
    window.addEventListener("wheel", onWindowWheel, { ...capture, passive: false });
    window.addEventListener("contextmenu", onWindowContext, capture);
    window.addEventListener("dblclick", (event) => {
      if (active || worldCanvas && event.target !== worldCanvas)
        return;
      const x = xAt(event.clientX, event.clientY), y = yAt(event.clientX, event.clientY);
      const entry = windows[windowAt(x, y)];
      if (entry?.maximizable && entry.titleBarAt(x, y)) {
        setMaximized(entry, !entry.isMaximized);
        consume(event);
      }
    }, capture);
    window.addEventListener("keydown", (event) => {
      const top = windows.findLast((entry) => entry.state === "open" && entry.anchorVisible && !entry.clickThrough && !taskbarWindows.has(entry));
      const target = event.target;
      if (active || !top || target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select")))
        return;
      if (contextMenus.key(event) || top.key?.(event) || keyboardControlKey(top, event))
        consume(event);
      else if (event.key === "Escape" && top.dismissedOnOutside) {
        consume(event);
        closeWindow(top);
      }
    }, capture);
    window.addEventListener("blur", () => {
      clearKeyboardFocus();
      contextMenus.close();
      windowGestures.cancel();
      releaseDrag();
      updateHover(undefined);
      setCursor();
    }, { signal });
  }
  function clearKeyboardFocus() {
    if (keyboardWindow?.clearKeyboardFocus())
      requestDraw();
    keyboardWindow = undefined;
  }
  function keyboardControlKey(entry, event) {
    if (!(entry.keyboardNavigation ?? options.keyboardNavigation))
      return false;
    if (event.target instanceof Element && event.target.closest("button, a[href], [tabindex]:not(canvas)"))
      return false;
    if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (entry !== keyboardWindow)
        clearKeyboardFocus();
      if (!entry.stepKeyboardFocus(event.shiftKey ? -1 : 1))
        return false;
      keyboardWindow = entry;
      requestDraw();
      return true;
    }
    if (entry !== keyboardWindow)
      return false;
    if (event.key === "Escape" && entry.keyboardRegion) {
      clearKeyboardFocus();
      return true;
    }
    const hit = entry.keyboardRegion;
    if (!hit)
      return false;
    if (hit.control.onKey?.(event)) {
      requestDraw();
      return true;
    }
    if (!hit.control.onActivate || event.key !== "Enter" && event.key !== " ")
      return false;
    if (!event.repeat) {
      const { x, y } = clientPoint(hit.clip.centerX, hit.clip.centerY);
      hit.control.onActivate(controlPointer(entry, hit.bounds, x, y));
    }
    requestDraw();
    return true;
  }
  function closeRadialMenu() {
    if (!active)
      return;
    active = null;
    pressedPointer = -1;
    if (frame)
      window.cancelAnimationFrame(frame);
    frame = 0;
    listeners?.abort();
    listeners = null;
    requestDraw();
  }
  function closeOtherInspectors(entry, width, height) {
    for (const other of windows) {
      if (other !== entry && other.state === "open" && other.inspectorOpen)
        other.toggleInspector(width, height);
    }
  }
  function toggleWindowInspector(entry) {
    const width = viewWidth(), height = viewHeight();
    closeOtherInspectors(entry, width, height);
    entry.toggleInspector(width, height);
    placeAnchoredWindows();
    requestDraw();
  }
  function getClayLayout() {
    return clay ??= createClayLayout2(undefined, counters).catch((error) => {
      clay = undefined;
      throw error;
    });
  }
  async function attachSharedOverlay(view) {
    const start = generation;
    if (!usesSharedPhaserVentana(host?.() ?? null))
      throw new Error("Shared Phaser Ventana is unavailable");
    const layout = await getClayLayout();
    if (start !== generation)
      return;
    if (!game && !bootSurface())
      throw new Error("Could not attach the Phaser Ventana overlay");
    sharedOverlay = { view, layout };
    sharedDirty = true;
  }
  function windowLayer(entry) {
    return contextMenuWindows.has(entry) ? 3 : entry.layer === "overlay" ? 2 : taskbarWindows.has(entry) ? 1 : entry.layer === "background" ? -1 : 0;
  }
  function insertWindow(entry) {
    const layer = windowLayer(entry);
    const index = windows.findIndex((window2) => windowLayer(window2) > layer);
    if (index < 0)
      windows.push(entry);
    else
      windows.splice(index, 0, entry);
  }
  async function mountWindow(options, menuPanel, taskbarPanel = false) {
    const start = generation;
    const pending = { options, cancelled: false };
    if (!menuPanel && !taskbarPanel)
      pendingWindows.add(pending);
    let layout;
    try {
      layout = await getClayLayout();
    } finally {
      pendingWindows.delete(pending);
    }
    if (start !== generation || pending.cancelled)
      return null;
    const named = !menuPanel && !taskbarPanel && options.id ? namedWindows.get(options.id) : undefined;
    if (!menuPanel && !taskbarPanel && options.id && named?.options !== options)
      return null;
    if (!game && !bootSurface())
      return null;
    const entry = createVentanaWindow(options, layout, theme, icons);
    if (named)
      named.entry = entry;
    if (menuPanel)
      contextMenuWindows.add(entry);
    else if (taskbarPanel)
      taskbarWindows.add(entry);
    else {
      contextMenus.close();
      windowGestures.cancel();
    }
    tooltips ??= createVentanaTooltips(layout, requestDraw, tooltipDelay, theme);
    entry.clampToViewport(viewWidth(), viewHeight());
    if (!menuPanel && !taskbarPanel && entry.canRememberLayout) {
      defaultPlacement.set(entry, { ...entry.bounds, smartAnchor: options.smartAnchor });
      if (rememberWindowLayout)
        restoreSavedPlacement(entry);
    }
    insertWindow(entry);
    placeAnchoredWindows();
    updateBackdropListener();
    syncWorldBounds();
    updateRefreshTimer();
    watchSurface();
    listenForWindows();
    requestDraw();
    const handle = {
      id: entry.id,
      get isOpen() {
        return entry.state !== "closing" && (minimizedWindows.has(entry) || windows.includes(entry));
      },
      get isMinimized() {
        return entry.state === "minimized" && handle.isOpen;
      },
      get isMaximized() {
        return entry.isMaximized && handle.isOpen;
      },
      close: () => closeWindow(entry),
      minimize: () => exitWindow(entry, "minimized"),
      maximize: () => setMaximized(entry, true),
      restore: () => restoreWindow(entry),
      focus() {
        if (entry.state === "minimized")
          restoreWindow(entry);
        else if (entry.state === "closing")
          reopenWindow(entry);
        else
          focusWindow(entry);
      },
      update(patch) {
        if (!handle.isOpen)
          return;
        if (entry.update(patch, viewWidth(), viewHeight())) {
          if (drag?.entry === entry)
            releaseDrag();
          windowGestures.cancel(entry);
          contextMenus.closeFor(entry);
          if (hoveredWindow === entry)
            updateHover(undefined);
          placeAnchoredWindows();
        }
        updateBackdropListener();
        updateRefreshTimer();
        if (entry.state === "minimized")
          syncTaskbar();
        requestDraw();
      },
      signalAttention() {
        if (!handle.isMinimized || attention.has(entry))
          return;
        attention.add(entry);
        syncTaskbar();
      },
      diagnostics: entry.diagnostics,
      invalidate() {
        if (entry.state === "open" && windows.includes(entry))
          requestDraw();
      },
      scrollTo(scroll) {
        if (entry.state === "open" && windows.includes(entry) && entry.scrollTo(scroll))
          requestDraw();
      },
      controlAt(clientX, clientY) {
        if (worldCanvas && document.elementFromPoint(clientX, clientY) !== worldCanvas)
          return;
        if (entry !== windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))])
          return;
        return hitControl(entry, clientX, clientY);
      },
      toggleInspector() {
        if (entry.state === "open" && windows.includes(entry))
          toggleWindowInspector(entry);
      }
    };
    if (named)
      named.handle = handle;
    return handle;
  }
  function openWindow(options) {
    const id = options.id;
    if (!id)
      return mountWindow(options, false);
    const existing = namedWindows.get(id);
    if (existing && options.layer !== "background") {
      if (existing.entry?.state === "closing")
        existing.handle?.focus();
      return existing.ready.then((handle) => {
        handle?.focus();
        return handle;
      });
    }
    existing?.handle?.close();
    const request = { ...options };
    const ready = mountWindow(request, false);
    const entry = { options: request, ready };
    namedWindows.set(id, entry);
    const forget = () => {
      if (namedWindows.get(id) === entry)
        namedWindows.delete(id);
    };
    ready.then((handle) => {
      if (!handle)
        forget();
    }, forget);
    return ready;
  }
  function openMenu(clientX, clientY, items) {
    const current = game ?? host?.();
    if (!items.length || current && sharedSurfaces.get(current)?.viewportBlocker || !game && !bootSurface())
      return Promise.resolve(null);
    clearTooltip();
    closeRadialMenu();
    contextMenus.close();
    for (const entry of windows.slice()) {
      if (entry.state === "open" && entry.dismissedOnOutside)
        closeWindow(entry);
    }
    syncWorldBounds();
    const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
    const owner = windows[windowAt(x, y)];
    return contextMenus.open(x, y, items, owner);
  }
  function setDragAnimation(animation) {
    if (dragAnimation === animation)
      return;
    dragAnimation = animation;
    dragEffects.clear();
    requestDraw();
  }
  function drawOutgoing(output) {
    drawShared(output);
    if (!windows.length)
      destroy();
  }
  function finishPageTransitions() {
    const surface = sharedSurface;
    if (!surface || animationStyle() === "off" || !windows.some((entry) => entry.layer === "background")) {
      destroy();
      return;
    }
    generation++;
    contextMenus.close();
    closeRadialMenu();
    taskbar?.destroy();
    taskbar = undefined;
    for (const entry of [...windows, ...minimizedWindows]) {
      closeWindow(entry);
      if (entry.layer !== "background")
        finishExit(entry);
    }
    if (!windows.length) {
      destroy();
      return;
    }
    if (worldCanvas && gameWindowHitTests.get(worldCanvas) === windowHitTest)
      gameWindowHitTests.delete(worldCanvas);
    windowListeners?.abort();
    windowListeners = null;
    if (surface.draw === drawShared)
      delete surface.draw;
    if (surface.resetInput === resetViewportInput)
      delete surface.resetInput;
    surface.outgoing.add(drawOutgoing);
  }
  function destroy() {
    generation++;
    hostFrames.pause();
    clearKeyboardFocus();
    taskbar?.destroy();
    taskbar = undefined;
    icons.destroy();
    crosshair = null;
    pointerPreview = null;
    externalTooltip = null;
    externalTooltipBoot = undefined;
    pendingWindows.clear();
    contextMenus.close();
    clay = undefined;
    clearTooltip();
    tooltips = undefined;
    sharedOverlay = undefined;
    windowGestures.cancel();
    releaseDrag();
    dragEffects.clear();
    const entries = windows.splice(0);
    entries.push(...minimizedWindows);
    minimizedWindows.clear();
    namedWindows.clear();
    icons = createWindowIcons(requestDraw);
    taskbar = makeTaskbar();
    syncTouchAction();
    for (const entry of entries)
      entry.closed?.();
    updateBackdropListener();
    backdrop?.destroy();
    backdrop = undefined;
    popupBackdrop?.destroy();
    popupBackdrop = undefined;
    popupBatch?.destroy();
    popupBatch = undefined;
    popupWindows = [];
    lowerWindows = windows;
    foregroundBackdrops?.clear();
    updateHover(undefined);
    setCursor();
    updateRefreshTimer();
    windowListeners?.abort();
    windowListeners = null;
    closeRadialMenu();
    if (frame)
      window.cancelAnimationFrame(frame);
    frame = 0;
    if (!game)
      return;
    surfaceListeners?.abort();
    surfaceListeners = null;
    if (worldCanvas && gameWindowHitTests.get(worldCanvas) === windowHitTest)
      gameWindowHitTests.delete(worldCanvas);
    worldCanvas = null;
    gameToClient = clientToGame = new DOMMatrix;
    sharedViewport = undefined;
    canvas?.removeEventListener("webglcontextlost", closeRadialMenu);
    batch?.destroy();
    if (sharedSurface) {
      if (sharedSurface.draw === drawShared)
        delete sharedSurface.draw;
      if (sharedSurface.resetInput === resetViewportInput)
        delete sharedSurface.resetInput;
      sharedSurface.outgoing.delete(drawOutgoing);
      sharedSurface = undefined;
      camera?.destroy();
    } else {
      game.destroy(true);
      if (game.isRunning)
        game.loop.wake();
    }
    game = null;
    canvas = null;
    batch = null;
    camera = null;
    menu = null;
    radialMenuBatch = undefined;
    surfaceReady = false;
  }
  function clientPoint(x, y) {
    return gameToClient.transformPoint({ x, y });
  }
  function outputPixelScale() {
    if (!sharedSurface || !outputWidth || !outputHeight)
      return;
    return { x: outputWidth / viewWidth(), y: outputHeight / viewHeight() };
  }
  return {
    textFormatter,
    get radialMenuOpen() {
      return active !== null;
    },
    get contextMenuOpen() {
      return contextMenus.isOpen;
    },
    closeContextMenu: () => contextMenus.close(),
    isContextMenuAt(clientX, clientY) {
      const entry = windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))];
      return !!entry && contextMenuWindows.has(entry);
    },
    openRadialMenu(options) {
      closeRadialMenu();
      if (!game && !bootSurface())
        return false;
      if (sharedSurface?.viewportBlocker)
        return false;
      contextMenus.close();
      windowGestures.cancel();
      active = options;
      updateHover(undefined);
      setCursor();
      selected = 0;
      placeMenu();
      watchSurface();
      listen();
      requestDraw();
      return true;
    },
    closeRadialMenu,
    diagnostics() {
      let openWindows = 0, minimized = minimizedWindows.size;
      for (const entry of windows) {
        if (entry.state === "minimized")
          minimized++;
        else if (entry.state === "open")
          openWindows++;
      }
      return { ...counters, openWindows, minimizedWindows: minimized, hostFrames: hostFrames.snapshot() };
    },
    attachSharedOverlay,
    openWindow,
    setAnimations(next) {
      if (windowAnimations === next)
        return;
      windowAnimations = next;
      requestDraw();
    },
    animationsEnabled: () => animationStyle() !== "off",
    setDragAnimation,
    setDragEffects(enabled) {
      setDragAnimation(enabled ? "wobble" : "off");
    },
    setWindowSnapping(value) {
      snapDistance = snapThreshold(value);
    },
    setLayoutPersistence(enabled) {
      if (enabled === rememberWindowLayout)
        return;
      rememberWindowLayout = enabled;
      if (enabled) {
        for (const entry of [...windows, ...minimizedWindows])
          restoreSavedPlacement(entry);
        placeAnchoredWindows();
        requestDraw();
      }
    },
    resetWindowLayout() {
      options.layoutStorage?.clear();
      for (const entry of [...windows, ...minimizedWindows]) {
        const placement = defaultPlacement.get(entry);
        if (placement)
          entry.update(placement, viewWidth(), viewHeight());
      }
      placeAnchoredWindows();
      requestDraw();
    },
    get theme() {
      return theme;
    },
    setTheme(preset) {
      const next = resolveVentanaTheme(initialTheme, preset);
      Object.assign(theme, next, { material: next.material, styles: next.styles, images: next.images });
      backdrop?.setSaturation(theme.saturation);
      popupBackdrop?.setSaturation(theme.saturation);
      updateBackdropListener();
      requestDraw();
    },
    prepareImage: (image) => icons.prepareImage(image),
    prepareLabel: (label, color) => icons.prepareLabel(label, color),
    clientPoint,
    gamePoint(x, y) {
      return clientToGame.transformPoint({ x, y });
    },
    outputPixelScale,
    async prepareLayout() {
      await getClayLayout();
    },
    textField: (options) => createVentanaTextField({
      clientPoint,
      outputPixelScale,
      animationsEnabled: () => animationStyle() !== "off",
      invalidate: requestDraw
    }, options),
    setExternalTooltip,
    get tooltipTitle() {
      return tooltips?.bounds ? tooltips.title : undefined;
    },
    isTooltipAt(clientX, clientY) {
      const bounds = tooltips?.bounds;
      if (!bounds)
        return false;
      const x = xAt(clientX, clientY), y = yAt(clientX, clientY);
      return x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height;
    },
    controlAt(clientX, clientY) {
      if (worldCanvas && document.elementFromPoint(clientX, clientY) !== worldCanvas)
        return;
      return hitControl(windows[windowAt(xAt(clientX, clientY), yAt(clientX, clientY))], clientX, clientY);
    },
    isWindowAt(clientX, clientY) {
      return windowAt(xAt(clientX, clientY), yAt(clientX, clientY)) >= 0;
    },
    setPointerPreview(preview) {
      pointerPreview = preview;
      requestDraw();
    },
    registerTaskbarAction: (action) => {
      taskbar ??= makeTaskbar();
      const unregister = taskbar.register(action);
      syncTaskbar();
      return unregister;
    },
    clearTransientWindows(clearAll = false) {
      for (const pending of pendingWindows)
        if (!pending.cancelled && (clearAll || !pending.options.persistent)) {
          pending.cancelled = true;
          const id = pending.options.id;
          if (id && !namedWindows.get(id)?.entry)
            namedWindows.delete(id);
        }
      for (const entry of [...windows, ...minimizedWindows]) {
        if (!taskbarWindows.has(entry) && (clearAll || !entry.persistent))
          closeWindow(entry);
      }
    },
    setCrosshair(next) {
      if (next?.x === crosshair?.x && next?.y === crosshair?.y && next?.opacity === crosshair?.opacity)
        return;
      crosshair = next;
      if (windows.length)
        requestDraw();
    },
    getWindow: (id) => namedWindows.get(id)?.handle,
    closeTopWindow(exclude = []) {
      const entry = windows.findLast((window2) => window2.state === "open" && window2.anchorVisible && window2.closable && !window2.clickThrough && !taskbarWindows.has(window2) && !contextMenuWindows.has(window2) && (window2.id === undefined || !exclude.includes(window2.id)));
      if (!entry)
        return false;
      closeWindow(entry);
      return true;
    },
    openMenu,
    toggleInspector() {
      const entry = windows.findLast((window2) => window2.state === "open" && !window2.dismissedOnOutside && !taskbarWindows.has(window2));
      if (!entry)
        return false;
      toggleWindowInspector(entry);
      return true;
    },
    destroy,
    finishPageTransitions
  };
}
// src/ColoredText.ts
function wrapVentanaText(segments, width, fallback = UI_TEXT2) {
  const lines = [[]];
  let length = 0;
  for (const segment of segments) {
    const color = segment.color && /^#[\da-f]{6}$/i.test(segment.color) ? parseInt(segment.color.slice(1), 16) * 256 + 255 : fallback;
    for (const word of segment.text.split(/(\n|[^\S\n]+)/)) {
      if (word === `
` || length && length + Array.from(word).length > width) {
        lines.push([]);
        length = 0;
      }
      if (word === `
` || !length && !word.trim())
        continue;
      for (const char of word) {
        if (length === width) {
          lines.push([]);
          length = 0;
        }
        const line = lines[lines.length - 1];
        const previous = line.at(-1);
        if (previous?.color === color)
          previous.text += char;
        else
          line.push({ text: char, color });
        length++;
      }
    }
  }
  return lines;
}

// src/NotificationStack.ts
var DISMISS_SIZE = 27;
var MESSAGE_SCALE = 0.85;
var MESSAGE_LINE_HEIGHT = 15;
var TITLE_SCALE = 0.9;
var TITLE_LINE_HEIGHT = 18;
function createNotificationStack(ui, id, placement) {
  const cards = new Map;
  function sync(items, view, avoid = []) {
    const width = Math.min(placement === "top" ? 544 : 320, view.width - 24);
    if (!items.length || width < 130) {
      clear();
      return;
    }
    const wanted = new Set;
    let y = placement === "top" ? Math.round(view.height * 0.14) : view.height - 16;
    const center = (view.width - width) / 2;
    let x = placement === "top" ? center : view.width - width - 16;
    function aboveWindows(left, bottom, height) {
      for (const box of avoid) {
        if (left < box.x + box.width && left + width > box.x && bottom > box.y && bottom - height < box.y + box.height) {
          bottom = box.y - 8;
        }
      }
      return bottom;
    }
    for (const item of placement === "top" ? items : [...items].reverse()) {
      const images = item.images ?? [];
      const messageWidth = Math.max(60, width - 24 - images.length * 46 - (item.dismiss ? 30 : 0));
      const lineWidth = Math.max(1, Math.floor(messageWidth / 7.5));
      const textColor = ui.theme.styles?.toast?.color;
      const lines = wrapVentanaText(ui.textFormatter.segments(item.message), lineWidth, textColor);
      const height = Math.max(placement === "top" ? 65 : 48, lines.length * MESSAGE_LINE_HEIGHT + (item.title ? TITLE_LINE_HEIGHT + 17 : 18));
      if (placement === "bottom") {
        let bottom = aboveWindows(x, y, height);
        if (!wanted.size && bottom < y) {
          for (const left of [center, 16]) {
            const available = aboveWindows(left, y, height);
            if (available > bottom) {
              x = left;
              bottom = available;
            }
          }
        }
        y = bottom;
      }
      if (placement === "top" ? y + height > view.height - 12 : y - height < 12)
        break;
      const bounds = { x, y: placement === "top" ? y : y - height, width, height };
      wanted.add(item.id);
      y += (height + 8) * (placement === "top" ? 1 : -1);
      const existing = cards.get(item.id);
      if (existing) {
        const before = existing.bounds;
        if (before.x !== bounds.x || before.y !== bounds.y || before.width !== bounds.width || before.height !== bounds.height) {
          existing.bounds = bounds;
          existing.lines = lines;
          existing.lineWidth = lineWidth;
          existing.textColor = textColor;
          existing.handle?.update(bounds);
        }
        continue;
      }
      const entry = { bounds, lines, lineWidth, textColor };
      cards.set(item.id, entry);
      const media = images.map((image) => ui.prepareImage(image));
      images.forEach((image, index) => {
        image.load?.().then((loaded) => {
          if (!loaded || cards.get(item.id) !== entry)
            return;
          media[index] = ui.prepareImage(loaded);
          entry.handle?.invalidate();
        }).catch(() => {});
      });
      const dismiss = item.dismiss ? { onActivate: item.dismiss } : undefined;
      ui.openWindow({
        id: `${id}:${item.id}`,
        title: "",
        ...bounds,
        minWidth: 120,
        minHeight: 40,
        bodyPadding: 0,
        frameless: true,
        styleRole: "toast",
        draggable: false,
        resizable: false,
        closable: false,
        clickThrough: !dismiss,
        transition: "fade",
        backdrop: "popup",
        layer: "overlay",
        scrollContent: false,
        content: [{ width: "grow", height: "grow", direction: "row", gap: 5, padding: 7, children: [
          ...media.map((_, index) => uiBox(`image:${index}`, 41, "grow")),
          uiBox("copy", "grow", "grow"),
          ...dismiss ? [uiBox("dismiss", DISMISS_SIZE, "grow")] : []
        ] }],
        paintElement(part, batch, area, clip, context) {
          if (part === "dismiss") {
            const button = { ...area, y: area.y + (area.height - DISMISS_SIZE) / 2, height: DISMISS_SIZE };
            paintButton(batch, button, clip, context, "×", dismiss, "default", "center");
          } else if (part.startsWith("image:")) {
            batch.rounded(area.x, area.y, area.width, area.height, 5, 102, clip);
            const icon = media[Number(part.slice(6))];
            icon?.paint(batch, area.x + (area.width - icon.size) / 2, area.y + (area.height - icon.size) / 2, clip);
          } else {
            const color = context.theme.styles?.toast?.color;
            if (color !== entry.textColor) {
              entry.textColor = color;
              entry.lines = wrapVentanaText(ui.textFormatter.segments(item.message), entry.lineWidth, color);
            }
            batch.rounded(area.x, area.y, 2, area.height, 1, item.accent, clip);
            const left = area.x + 7;
            const copyHeight = (entry.lines.length - 1) * MESSAGE_LINE_HEIGHT + GLYPH_HEIGHT2 * MESSAGE_SCALE;
            const titleHeight = item.title ? TITLE_LINE_HEIGHT : 0;
            let lineY = area.y + (area.height - copyHeight - titleHeight) / 2;
            if (item.title) {
              batch.text(item.title.toUpperCase(), left, lineY, item.accent, clip, TITLE_SCALE);
              lineY += titleHeight;
            }
            for (const line of entry.lines) {
              let lineX = left;
              for (const run of line) {
                batch.text(run.text, lineX, lineY, run.color, clip, MESSAGE_SCALE);
                lineX += Array.from(run.text).length * GLYPH_WIDTH2 * MESSAGE_SCALE;
              }
              lineY += MESSAGE_LINE_HEIGHT;
            }
          }
        }
      }).then((handle) => {
        if (!handle) {
          if (cards.get(item.id) === entry)
            cards.delete(item.id);
        } else if (cards.get(item.id) !== entry) {
          if (!cards.has(item.id))
            handle.close();
        } else {
          entry.handle = handle;
          if (entry.bounds !== bounds)
            handle.update(entry.bounds);
        }
      }).catch((error) => {
        if (cards.get(item.id) === entry)
          cards.delete(item.id);
        console.error("Could not open Clay notification", error);
      });
    }
    for (const [key, entry] of cards) {
      if (wanted.has(key))
        continue;
      entry.handle?.close();
      cards.delete(key);
    }
  }
  function clear() {
    for (const entry of cards.values())
      entry.handle?.close();
    cards.clear();
  }
  return { sync, clear };
}
export {
  DEFAULT_PAGE_FADE,
  VENTANA_ANIMATIONS,
  VENTANA_ARCANE_THEME,
  VENTANA_AURORA_THEME,
  VENTANA_BLUEPRINT_THEME,
  VENTANA_DEEPSEA_THEME,
  VENTANA_DRAG_ANIMATIONS,
  VENTANA_ECLIPSE_THEME,
  VENTANA_FIRE_THEME,
  VENTANA_FROST_THEME,
  VENTANA_GLASS_THEME,
  VENTANA_GLOW_THEME,
  VENTANA_MERCURY_THEME,
  VENTANA_PAPYRUS_THEME,
  VENTANA_PRISM_THEME,
  VENTANA_SMOKE_THEME,
  VENTANA_STORM_THEME,
  VENTANA_THEMES,
  createNotificationStack,
  createPhaserVentana,
  createVentanaLayoutStorage,
  createVentanaSlider,
  createVentanaTextInput,
  createVentanaToggle,
  enableSharedPhaserVentana,
  glassPanel,
  installVentana,
  isPhaserVentanaWindowAt,
  mutedText,
  openPageSurface,
  openVentanaDiagnostics,
  paintButton,
  paintSlider,
  paintToggle,
  setSharedVentanaViewportBlocker,
  uiBox,
  usesSharedPhaserVentana
};
