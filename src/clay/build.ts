import { join } from 'node:path';

const folder = import.meta.dir;
const compiler = Bun.env['VENTANA_CLANG'] ?? 'clang';
const args = Bun.env['VENTANA_ZIG'] ? [Bun.env['VENTANA_ZIG'], 'cc'] : [compiler];
const result = Bun.spawnSync([
    ...args, '--target=wasm32-freestanding', '-std=c11', '-Oz', '-fno-builtin', '-nostdlib',
    '-Wl,--no-entry,--export-memory,--strip-all',
    ...['layout_abi', 'layout_nodes', 'layout_text', 'layout_debug_text', 'layout_debug_enabled', 'layout_commands', 'layout_run', 'layout_scroll_range']
        .map(symbol => '-Wl,--export=' + symbol),
    join(folder, 'layout.c'), '-o', join(folder, 'layout.wasm'),
], { stdout: 'inherit', stderr: 'inherit' });

if (!result.success) process.exit(result.exitCode ?? 1);
