#!/usr/bin/env node
// 시나리오 파일을 실행해 화면 스크린샷(PNG)과 영상(webm)을 만든다.
// 사용: node capture-screen.mjs <시나리오.mjs> <출력 폴더> [--video]
// frontend/web에서 실행한다. 개발 서버(USE_MSW=true pnpm dev)가 떠 있어야 한다.
//
// 시나리오 파일 형식:
//   export const loggedIn = true;                      // 선택. e2e/auth.ts의 로그인 상태를 쓴다.
//   export const viewport = { width: 390, height: 844 }; // 선택.
//   export default async ({ page, shot }) => {
//     await page.goto('/mypage');
//     await shot('mypage');                            // <출력 폴더>/mypage.png
//   };
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_VIEWPORT = { width: 390, height: 844 };
const BASE_URL = process.env.CAPTURE_BASE_URL ?? 'http://localhost:5173';

const args = process.argv.slice(2);
const video = args.includes('--video');
const [scenarioPath, outputDir] = args.filter((arg) => arg !== '--video');
if (!scenarioPath || !outputDir) {
  console.error('사용: node capture-screen.mjs <시나리오.mjs> <출력 폴더> [--video]');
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

try {
  await fetch(BASE_URL);
} catch {
  console.error(`${BASE_URL}에 연결하지 못했습니다. frontend/web에서 USE_MSW=true pnpm dev로 개발 서버를 먼저 켜세요.`);
  process.exit(1);
}

const scenario = await import(pathToFileURL(resolve(scenarioPath)).href);
const viewport = scenario.viewport ?? DEFAULT_VIEWPORT;
const outDir = resolve(outputDir);
await mkdir(outDir, { recursive: true });

// e2e/auth.ts의 로그인 상태는 출처가 고정돼 있어 접속할 주소의 출처로 바꿔 쓴다.
async function loadStorageState() {
  const { AUTHENTICATED_STORAGE_STATE } = await import(
    pathToFileURL(join(process.cwd(), 'e2e/auth.ts')).href
  );
  return {
    ...AUTHENTICATED_STORAGE_STATE,
    origins: AUTHENTICATED_STORAGE_STATE.origins.map((entry) => ({
      ...entry,
      origin: new URL(BASE_URL).origin,
    })),
  };
}

// 영상에는 포인터가 보이지 않으므로 누른 위치에 점을 잠깐 표시한다.
function showTaps() {
  addEventListener(
    'pointerdown',
    ({ clientX, clientY }) => {
      const dot = document.createElement('div');
      dot.style.cssText = `position:fixed;left:${clientX - 18}px;top:${clientY - 18}px;width:36px;height:36px;border-radius:50%;background:rgba(255,80,80,.45);border:2px solid rgba(255,80,80,.9);z-index:2147483647;pointer-events:none;transition:opacity .5s,transform .5s;`;
      document.documentElement.append(dot);
      requestAnimationFrame(() => {
        dot.style.opacity = '0';
        dot.style.transform = 'scale(1.6)';
      });
      setTimeout(() => dot.remove(), 600);
    },
    true,
  );
}

const browser = await chromium.launch({ slowMo: video ? 350 : 0 });
const outputs = [];
try {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport,
    deviceScaleFactor: 2,
    ...(scenario.loggedIn ? { storageState: await loadStorageState() } : {}),
    ...(video ? { recordVideo: { dir: outDir, size: viewport } } : {}),
  });
  if (video) await context.addInitScript(showTaps);
  const page = await context.newPage();
  const shot = async (name, options = {}) => {
    const path = join(outDir, `${name}.png`);
    await page.screenshot({ path, ...options });
    outputs.push(path);
  };

  let failure;
  try {
    await scenario.default({ page, shot });
    // 마지막 상태가 영상에 남도록 잠깐 기다린다.
    if (video) await page.waitForTimeout(800);
  } catch (error) {
    failure = error;
    await shot('failed').catch(() => {});
  }

  // 컨텍스트를 닫아야 영상 파일이 완성된다.
  const recorded = video ? await page.video().path() : null;
  await context.close();
  if (failure) {
    if (recorded) await rm(recorded, { force: true });
    console.error(`시나리오가 실패했습니다. 실패 시점의 화면: ${join(outDir, 'failed.png')}`);
    console.error(failure.message.split('\n').slice(0, 12).join('\n'));
    process.exitCode = 1;
  } else if (recorded) {
    const path = join(outDir, `${basename(scenarioPath).replace(/\.[^.]+$/, '')}.webm`);
    await rename(recorded, path);
    outputs.push(path);
    // 영상 내용을 한눈에 확인할 수 있게 0.5초 간격의 장면 모음을 만든다. ffmpeg가 없으면 건너뛴다.
    const frames = path.replace(/\.webm$/, '-frames.png');
    const sheet = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path, '-vf', 'fps=2,scale=240:-1,tile=6x4', '-frames:v', '1', frames]);
    if (sheet.status === 0) outputs.push(frames);
  }
} finally {
  await browser.close();
}

for (const path of outputs) {
  if (process.exitCode) break;
  const { size } = await stat(path);
  console.log(`${path} (${(size / 1024 / 1024).toFixed(2)}MB)`);
}
