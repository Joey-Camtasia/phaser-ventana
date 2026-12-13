import { cp, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const root = import.meta.dir;
const source = join(root, 'src');
const outdir = join(root, 'dist');
await rm(outdir, { recursive: true, force: true });

await Bun.build({
    entrypoints: [join(source, 'index.ts'), join(source, 'rendering.ts')],
    outdir,
    target: 'browser',
    format: 'esm',
    splitting: true,
    external: ['phaser'],
});

await mkdir(join(outdir, 'clay'), { recursive: true });
await cp(join(source, 'clay/layout.wasm'), join(outdir, 'clay/layout.wasm'));
await cp(join(source, 'papyrus.webp'), join(outdir, 'papyrus.webp'));
