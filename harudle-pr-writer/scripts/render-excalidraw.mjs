#!/usr/bin/env node
// 도형 목록(JSON)을 Excalidraw 장면(.excalidraw)과 PNG로 만든다.
// 사용: node render-excalidraw.mjs <입력.json> <출력 경로(확장자 제외)>
// Playwright는 현재 디렉터리(frontend/web)의 node_modules에서 찾는다.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const EXCALIDRAW_VERSION = '0.18.0';
const CDN = `https://esm.sh/@excalidraw/excalidraw@${EXCALIDRAW_VERSION}`;

const [inputPath, outputBase] = process.argv.slice(2);
if (!inputPath || !outputBase) {
  console.error('사용: node render-excalidraw.mjs <입력.json> <출력 경로(확장자 제외)>');
  process.exit(1);
}

const require = createRequire(join(process.cwd(), 'package.json'));
let chromium;
try {
  ({ chromium } = require('@playwright/test'));
} catch {
  console.error('@playwright/test를 찾지 못했습니다. frontend/web에서 pnpm install 후 실행하세요.');
  process.exit(1);
}

// 도형은 기본으로 색을 채우지 않는다. 강조할 도형에만 파스텔 색 하나를 쓴다.
const POINT_COLOR = '#e5dbff';
const SHAPES = new Set(['rectangle', 'ellipse', 'diamond']);

// 도형에는 공통 모양을 입히고, 좌표가 없는 화살표는 두 도형의 마주 보는 변을 잇는다.
function applyDefaults(elements) {
  const shapes = new Map(elements.filter((el) => SHAPES.has(el.type)).map((el) => [el.id, el]));
  return elements.map(({ tone, ...el }) => {
    if (tone !== undefined && tone !== 'point') {
      throw new Error(`tone은 "point"만 쓸 수 있습니다: ${JSON.stringify(tone)}`);
    }
    if (SHAPES.has(el.type)) {
      return {
        fillStyle: 'solid',
        backgroundColor: tone === 'point' ? POINT_COLOR : 'transparent',
        ...(el.type === 'rectangle' ? { roundness: { type: 3 } } : {}),
        ...el,
      };
    }
    if (el.type === 'arrow' && el.x === undefined) {
      const from = shapes.get(el.start?.id);
      const to = shapes.get(el.end?.id);
      if (!from || !to) throw new Error(`화살표가 가리키는 도형 id를 찾지 못했습니다: ${JSON.stringify(el)}`);
      return { ...el, ...connect(from, to) };
    }
    return el;
  });
}

function connect(from, to) {
  const center = (el) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
  const a = center(from);
  const b = center(to);
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const start = horizontal
    ? { x: b.x > a.x ? from.x + from.width : from.x, y: a.y }
    : { x: a.x, y: b.y > a.y ? from.y + from.height : from.y };
  const end = horizontal
    ? { x: b.x > a.x ? to.x : to.x + to.width, y: b.y }
    : { x: b.x, y: b.y > a.y ? to.y : to.y + to.height };
  const width = end.x - start.x;
  const height = end.y - start.y;
  // 너비가 0이면 Excalidraw가 기본 너비 100을 넣으므로 끝점을 직접 넘긴다.
  return { x: start.x, y: start.y, width, height, points: [[0, 0], [width, height]] };
}

const input = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
input.elements = applyDefaults(input.elements);

const html = `<!doctype html>
<meta charset="utf-8">
<script>window.EXCALIDRAW_ASSET_PATH = '${CDN}/dist/prod/';</script>
<script type="importmap">
{ "imports": {
  "react": "https://esm.sh/react@19.0.0",
  "react/jsx-runtime": "https://esm.sh/react@19.0.0/jsx-runtime",
  "react-dom": "https://esm.sh/react-dom@19.0.0"
} }
</script>
<script type="module">
  import * as lib from '${CDN}/dist/dev/index.js?external=react,react-dom';
  window.renderScene = async ({ elements: skeleton, background = '#ffffff', padding = 24, scale = 2 }) => {
    const elements = lib.convertToExcalidrawElements(skeleton);
    const appState = { exportBackground: true, viewBackgroundColor: background };
    const blob = await lib.exportToBlob({
      elements, appState, files: null, exportPadding: padding, mimeType: 'image/png',
      getDimensions: (width, height) => ({ width: width * scale, height: height * scale, scale }),
    });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return { png: btoa(binary), scene: lib.serializeAsJSON(elements, appState, {}, 'local') };
  };
  window.libReady = true;
</script>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(`페이지 오류: ${error.message}`));
  // about:blank에서는 모듈 import가 막힐 수 있어 가짜 출처로 HTML을 내려준다.
  await page.route('https://excalidraw.local/', (route) =>
    route.fulfill({ contentType: 'text/html', body: html }),
  );
  await page.goto('https://excalidraw.local/');
  await page.waitForFunction('window.libReady === true', null, { timeout: 60_000 });
  const { png, scene } = await page.evaluate((scene) => window.renderScene(scene), input);
  await writeFile(`${outputBase}.png`, Buffer.from(png, 'base64'));
  await writeFile(`${outputBase}.excalidraw`, scene);
  console.log(`${resolve(outputBase)}.png`);
  console.log(`${resolve(outputBase)}.excalidraw`);
} finally {
  await browser.close();
}
