const { chromium } = require('../node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const output = path.resolve(__dirname, '../../output/arcade-transition-20261205');
const framesDir = path.join(output, 'preview-frames');
fs.mkdirSync(framesDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true,
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--mute-audio', '--ignore-gpu-blocklist'] });
  let frames = [], finished = false;
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.route('https://magic-castle-h5.yanxin1813.workers.dev/', route => {
      finished = true;
      return route.fulfill({ contentType: 'text/html', body: '<body style="background:#29223f"></body>' });
    });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__stationDebug);
    // Chrome's screencast encoder produced white WebGL frames in this setup.
    // Capture actual page screenshots instead, including the real DOM veil,
    // then resample their wall-clock timestamps without slowing the animation.
    const recording = (async () => {
      while (!finished) {
        const start = Date.now();
        const data = await page.screenshot({ type: 'jpeg', quality: 88 });
        if (finished) break;
        const file = path.join(framesDir, `source-${String(frames.length).padStart(4, '0')}.jpg`);
        fs.writeFileSync(file, data);
        frames.push({ file, time: (start + Date.now()) / 2 });
      }
    })();
    const screen = await page.evaluate(() => window.__stationDebug.project(window.__stationDebug.interactions()[0].surfaceCenter));
    await page.mouse.click(screen.x, screen.y);
    await page.waitForURL('https://magic-castle-h5.yanxin1813.workers.dev/', { timeout: 30000 });
    await recording;
  } finally { finished = true; await browser.close(); }
  if (frames.length < 15) throw Error('Insufficient actual scene frames');
  const first = frames[0].time, duration = (frames.at(-1).time - first) / 1000, fps = 20;
  let source = 0; const encoded = [];
  for (let i = 0; i <= Math.ceil(duration * fps); i++) {
    const time = first + i / fps * 1000;
    while (source + 1 < frames.length && frames[source + 1].time <= time) source++;
    fs.copyFileSync(frames[source].file, path.join(framesDir, `encode-${String(i).padStart(4, '0')}.jpg`));
    encoded.push(fs.readFileSync(frames[source].file));
  }
  const ffmpeg = path.resolve(__dirname, '../../output/browser-runtime/ffmpeg-1013/ffmpeg-win64.exe');
  // Playwright's small FFmpeg build accepts image streams rather than an
  // image-sequence demuxer. Feed the timestamp-resampled JPEGs over stdin.
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
    '-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '4', '-b:v', '0', '-crf', '32', '-pix_fmt', 'yuv420p', '-an', path.join(output, 'transition-preview.webm')],
    { input: Buffer.concat(encoded) });
  fs.writeFileSync(path.join(output, 'preview-timing.json'), JSON.stringify({ duration, capturedFrames: frames.length, encodedFps: fps }, null, 2));
  fs.copyFileSync(frames.at(-1).file, path.join(output, '03-fade.jpg'));
  console.log(JSON.stringify({ duration, capturedFrames: frames.length, video: path.join(output, 'transition-preview.webm') }));
})().catch(error => { console.error(error); process.exitCode = 1; });
