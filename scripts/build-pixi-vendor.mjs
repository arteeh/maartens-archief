#!/usr/bin/env node
/**
 * Reproducible tree-shaken PixiJS v8 vendor bundle builder for Maartens Archief.
 *
 * Produces:
 *   - public/vendor/pixi-v8.24.0.min.mjs  (ESM bundle with WebGPU + WebGL2 + Canvas2D + unsafe-eval CSP polyfill)
 *   - public/vendor/PIXI-LICENSE.txt
 *
 * Usage:
 *   node scripts/build-pixi-vendor.mjs --deps-dir /path/to/dir-with-node_modules
 *
 * Keep node_modules outside the repo (e.g. in a scratch folder) so zero dependencies
 * are committed or installed inside the container.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

let depsDir = '';
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--deps-dir') depsDir = path.resolve(process.argv[++i]);
}
if (!depsDir) {
  depsDir = REPO_ROOT;
}

const nodeModules = path.join(depsDir, 'node_modules');
const pixiRoot = path.join(nodeModules, 'pixi.js');
const esbuildBin = path.join(nodeModules, '.bin', 'esbuild');

if (!fs.existsSync(path.join(pixiRoot, 'package.json'))) {
  console.error(`pixi.js not found in ${pixiRoot}. Install pixi.js@8.24.0 and esbuild in a temp/scratch folder and pass --deps-dir.`);
  process.exit(1);
}
if (!fs.existsSync(esbuildBin)) {
  console.error(`esbuild binary not found at ${esbuildBin}.`);
  process.exit(1);
}

const pixiPkg = JSON.parse(fs.readFileSync(path.join(pixiRoot, 'package.json'), 'utf8'));
const version = pixiPkg.version;
const outDir = path.join(REPO_ROOT, 'public', 'vendor');
fs.mkdirSync(outDir, { recursive: true });

const outFile = path.join(outDir, `pixi-v${version}.min.mjs`);
const licenseOut = path.join(outDir, 'PIXI-LICENSE.txt');

const p = (sub) => JSON.stringify(path.join(pixiRoot, 'lib', sub));

// Custom lean ESM entry point:
// 1) Runs pixi.js/unsafe-eval FIRST so WebGPU/WebGL2 work under strict CSP (`script-src 'self'`, zero 'unsafe-eval').
// 2) Includes all 3 renderers (WebGPU -> WebGL2 -> Canvas2D) and only the scene pipes we actually use
//    (Container, Sprite, TilingSprite, Graphics, CanvasSource, RenderTexture).
// 3) Excludes unused modules (events, accessibility, filters, DOM, HTMLText, BitmapText, compressed textures, loaders).
const entrySource = `
import ${p('unsafe-eval/init.mjs')};
import ${p('scene/graphics/init.mjs')};
import ${p('scene/sprite-tiling/init.mjs')};
import { extensions } from ${p('extensions/Extensions.mjs')};
import { CanvasSource } from ${p('rendering/renderers/shared/texture/sources/CanvasSource.mjs')};
import { ImageSource } from ${p('rendering/renderers/shared/texture/sources/ImageSource.mjs')};
import { BufferImageSource } from ${p('rendering/renderers/shared/texture/sources/BufferImageSource.mjs')};
import ${p('rendering/renderers/shared/texture/utils/textureFrom.mjs')};

extensions.add(CanvasSource, ImageSource, BufferImageSource);

export { WebGPURenderer } from ${p('rendering/renderers/gpu/WebGPURenderer.mjs')};
export { WebGLRenderer } from ${p('rendering/renderers/gl/WebGLRenderer.mjs')};
export { CanvasRenderer } from ${p('rendering/renderers/canvas/CanvasRenderer.mjs')};
export { RendererType } from ${p('rendering/renderers/types.mjs')};
export { isWebGPUSupported } from ${p('utils/browser/isWebGPUSupported.mjs')};
export { isWebGLSupported } from ${p('utils/browser/isWebGLSupported.mjs')};
export { Container } from ${p('scene/container/Container.mjs')};
export { Sprite } from ${p('scene/sprite/Sprite.mjs')};
export { TilingSprite } from ${p('scene/sprite-tiling/TilingSprite.mjs')};
export { Graphics } from ${p('scene/graphics/shared/Graphics.mjs')};
export { GraphicsContext } from ${p('scene/graphics/shared/GraphicsContext.mjs')};
export { Texture } from ${p('rendering/renderers/shared/texture/Texture.mjs')};
export { RenderTexture } from ${p('rendering/renderers/shared/texture/RenderTexture.mjs')};
export { TextureStyle } from ${p('rendering/renderers/shared/texture/TextureStyle.mjs')};
export { Rectangle } from ${p('maths/shapes/Rectangle.mjs')};
export { Matrix } from ${p('maths/matrix/Matrix.mjs')};
export { Color } from ${p('color/Color.mjs')};
export { Ticker } from ${p('ticker/Ticker.mjs')};
export { VERSION } from ${p('utils/const.mjs')};
export { CanvasSource, ImageSource, BufferImageSource };
`;

const tmpEntry = path.join(depsDir, '.pixi-vendor-entry.mjs');
fs.writeFileSync(tmpEntry, entrySource, 'utf8');

try {
  execFileSync(esbuildBin, [
    tmpEntry,
    '--bundle',
    '--format=esm',
    '--minify',
    '--tree-shaking=true',
    '--target=es2022',
    `--banner:js=/*! PixiJS v${version} (MIT License) - Tree-shaken CSP-safe ESM bundle with WebGPU, WebGL2, Canvas2D & unsafe-eval polyfill */`,
    `--outfile=${outFile}`,
  ], { stdio: 'inherit' });
} finally {
  try { fs.unlinkSync(tmpEntry); } catch { /* ignore */ }
}

const licenseSrc = path.join(pixiRoot, 'LICENSE');
if (fs.existsSync(licenseSrc)) {
  fs.copyFileSync(licenseSrc, licenseOut);
}

const rawBuf = fs.readFileSync(outFile);
const gzBuf = zlib.gzipSync(rawBuf, { level: 9 });
console.log(`Built ${path.relative(REPO_ROOT, outFile)}`);
console.log(`  Raw size:  ${(rawBuf.length / 1024).toFixed(1)} KB (${rawBuf.length} bytes)`);
console.log(`  Gzip size: ${(gzBuf.length / 1024).toFixed(1)} KB (${gzBuf.length} bytes)`);
