# Phaser Ventana

Phaser Ventana draws windows, menus, tooltips, and HUD controls into a Phaser game's WebGL canvas. Clay handles layout, including content-sized text. The package includes the compiled Clay WebAssembly and built-in theme artwork. Phaser 4.3.0 is a peer dependency.

Call `installVentana(this.game)` from a Phaser scene's `create()` method. The installation is shared across scenes in that game and cleans up when the game is destroyed. Call `ui.destroy()` to remove it earlier.

```ts
import { installVentana } from 'phaser-ventana';

const ui = installVentana(this.game, { keyboardNavigation: true });

await ui.openWindow({
    id: 'help',
    title: 'Help',
    width: 320,
    height: 200,
    content: [{ text: 'Open the map to see nearby landmarks.' }],
    minimizable: true,
});
```

Use `openPageSurface` for declarative controls and content-sized layouts. Pass a `layoutStorage` adapter to remember placements. Use `ui.setTheme()` to switch themes and `openVentanaDiagnostics(ui)` to inspect UI work and host frame timing. You can pass `textFormatter` to adapt application-specific markup in titles and notifications. The default formatter treats strings as plain text.

If your game already owns final frame composition, call `enableSharedPhaserVentana(game)` and invoke its returned draw function after you present the world. Create the manager with `createPhaserVentana({ host: () => game })`. That path leaves render and manager teardown with the host.

## Build and pack locally

Run these from the workspace root. The resulting archive installs like an ESM package in a browser project. The consuming project needs a bundler that handles `new URL(asset, import.meta.url)` so it can serve the included WASM and artwork.

```sh
bun run --filter phaser-ventana --bun build
bun pm --cwd packages/phaser-ventana pack --destination /tmp
```

To rebuild the Clay module after changing its source, run `bun run --filter phaser-ventana --bun build:clay`. This requires Clang with WASM support or a Zig executable specified by `VENTANA_ZIG`. Consumers use the compiled module in the archive.
