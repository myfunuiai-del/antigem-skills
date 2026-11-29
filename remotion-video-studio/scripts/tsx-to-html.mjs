#!/usr/bin/env node
/**
 * tsx-to-html.mjs — Zero-rewrite, zero-token bundler for Remotion .tsx templates.
 * Compiles any .tsx React/Remotion component into a standalone browser-ready scene.html
 * with window.setFrame(frame) wired for the Live Studio Player.
 *
 * Usage:
 *   node tsx-to-html.mjs <input.tsx> [output.html] [--width=720] [--height=1280] [--fps=24] [--duration=300]
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('/data/user/0/ai.antigem/files/home/remotion-studio/node_modules/.pnpm/node_modules/esbuild');

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
  console.log('Usage: node tsx-to-html.mjs <input.tsx> [output.html] [--width=720] [--height=1280] [--fps=24] [--duration=300]');
  process.exit(0);
}

let inputFile = '';
let outputFile = '';
let width = 720;
let height = 1280;
let fps = 24;
let durationInFrames = 300;

for (const arg of args) {
  if (arg.startsWith('--width=')) width = parseInt(arg.split('=')[1], 10) || 720;
  else if (arg.startsWith('--height=')) height = parseInt(arg.split('=')[1], 10) || 1280;
  else if (arg.startsWith('--fps=')) fps = parseInt(arg.split('=')[1], 10) || 24;
  else if (arg.startsWith('--duration=')) durationInFrames = parseInt(arg.split('=')[1], 10) || 300;
  else if (!inputFile) inputFile = arg;
  else if (!outputFile) outputFile = arg;
}

const inputAbs = path.resolve(inputFile);
if (!fs.existsSync(inputAbs)) {
  console.error(`❌ Input file not found: ${inputAbs}`);
  process.exit(1);
}

const outAbs = outputFile
  ? path.resolve(outputFile)
  : path.join(path.dirname(inputAbs), 'scene.html');

const studioNodeModules = '/data/user/0/ai.antigem/files/home/remotion-studio/node_modules';

// Virtual Remotion bridge plugin so useCurrentFrame() & useVideoConfig() react to window.setFrame(f)
const remotionBridgePlugin = {
  name: 'remotion-bridge',
  setup(build) {
    build.onResolve({ filter: /^remotion$/ }, () => ({
      path: 'remotion-bridge',
      namespace: 'remotion-bridge-ns',
    }));

    build.onLoad({ filter: /.*/, namespace: 'remotion-bridge-ns' }, () => ({
      contents: `
        import React, { useState, useEffect } from 'react';
        export * from '${studioNodeModules}/remotion/dist/esm/index.mjs';

        let globalFrame = 0;
        const listeners = new Set();
        window.__setRemotionFrame = (f) => {
          globalFrame = Math.max(0, Math.round(f));
          listeners.forEach(fn => fn(globalFrame));
        };

        export function useCurrentFrame() {
          const [frame, setFrame] = useState(globalFrame);
          useEffect(() => {
            listeners.add(setFrame);
            return () => listeners.delete(setFrame);
          }, []);
          return frame;
        }

        export function useVideoConfig() {
          return {
            width: ${width},
            height: ${height},
            fps: ${fps},
            durationInFrames: ${durationInFrames},
            id: 'scene',
            defaultProps: {},
            props: {},
          };
        }
      `,
      loader: 'js',
      resolveDir: studioNodeModules,
    }));
  },
};

const entrySource = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import * as Mod from './${path.basename(inputAbs)}';

  const Comp = Mod.default || Object.values(Mod).find(v => typeof v === 'function');
  if (!Comp) {
    document.getElementById('root').innerHTML = '<div style="color:#f87171;padding:24px;font-family:sans-serif;">No React component exported from ${path.basename(inputAbs)}</div>';
  } else {
    const root = createRoot(document.getElementById('root'));
    root.render(React.createElement(Comp));
  }

  window.setFrame = (f) => {
    if (window.__setRemotionFrame) window.__setRemotionFrame(f);
  };
  window.readyPromise = document.fonts ? document.fonts.ready : Promise.resolve();
`;

async function run() {
  const result = await esbuild.build({
    stdin: {
      contents: entrySource,
      resolveDir: path.dirname(inputAbs),
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    nodePaths: [studioNodeModules],
    plugins: [remotionBridgePlugin],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  const bundledJs = result.outputFiles[0].text;
  const html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <title>${path.basename(inputAbs, path.extname(inputAbs))} — Live Scene</title>
  <style>
    @font-face {
      font-family: 'HindSiliguriFixed';
      src: url('/fonts/HindSiliguriFixed-Regular.ttf') format('truetype');
      font-weight: 400;
    }
    @font-face {
      font-family: 'HindSiliguriFixed';
      src: url('/fonts/HindSiliguriFixed-SemiBold.ttf') format('truetype');
      font-weight: 600;
    }
    @font-face {
      font-family: 'HindSiliguriFixed';
      src: url('/fonts/HindSiliguriFixed-Bold.ttf') format('truetype');
      font-weight: 700;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #root {
      width: ${width}px;
      height: ${height}px;
      overflow: hidden;
      background: #050f3d;
      font-family: 'HindSiliguriFixed', sans-serif;
    }
  </style>
</head>
<body>
  <div id="root"></div>
  <script>${bundledJs}</script>
</body>
</html>`;

  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  fs.writeFileSync(outAbs, html, 'utf-8');
  console.log(`✓ Bundled ${path.basename(inputAbs)} -> ${outAbs} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}

run().catch((err) => {
  console.error('❌ Bundle failed:', err);
  process.exit(1);
});
