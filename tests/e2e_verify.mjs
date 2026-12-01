import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import { createServer } from '../server/index.js';

const SCREENSHOT_DIR = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/3d23b43e-dc0d-462c-bcd6-ec11f6bbf441/scratch/screenshots';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.consoleErrors = [];
    this.pageErrors = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
    this.ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Exception';
        this.pageErrors.push(desc);
      } else if (msg.method === 'Console.messageAdded') {
        if (msg.params?.message?.level === 'error') {
          this.consoleErrors.push(msg.params.message.text);
        }
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Console.enable');
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || 'Eval error');
    }
    return res.result?.value;
  }

  async screenshot(name) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    const out = path.join(SCREENSHOT_DIR, `${name}.png`);
    fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
    console.log('Saved screenshot:', out);
    return out;
  }

  close() {
    this.ws?.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const { server } = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const appUrl = `http://127.0.0.1:${port}/`;
  console.log('Server ready at', appUrl);

  const debugPort = 9229;
  const chrome = spawn('/usr/bin/google-chrome', [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--window-size=1280,800',
    `--remote-debugging-port=${debugPort}`,
    'about:blank',
  ], { stdio: 'ignore' });

  let targets = [];
  for (let i = 0; i < 40; i++) {
    try {
      targets = await fetch(`http://127.0.0.1:${debugPort}/json`).then((r) => r.json());
      if (targets.some((t) => t.type === 'page')) break;
    } catch {
      // wait
    }
    await sleep(200);
  }
  const pageTarget = targets.find((t) => t.type === 'page');
  if (!pageTarget) throw new Error('Chrome CDP page target not found');

  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  try {
    // 1. Load Lobby
    await cdp.send('Page.navigate', { url: appUrl });
    await sleep(1600);
    await cdp.screenshot('01_lobby_burger');

    // 2. Open Recipe Book Modal
    await cdp.eval(`document.querySelector('[data-action="open-recipes"]').click()`);
    await sleep(400);
    await cdp.screenshot('02_recipe_book');
    await cdp.eval(`document.querySelector('.modal-backdrop [data-close]').click()`);
    await sleep(250);

    // 3. Open Leaderboard Modal
    await cdp.eval(`document.querySelector('[data-action="open-leaderboard"]').click()`);
    await sleep(500);
    await cdp.screenshot('03_leaderboard');
    await cdp.eval(`document.querySelector('.modal-backdrop [data-close]').click()`);
    await sleep(250);

    // 4. Enable AI Sous-Chef & Launch Burger Diner Solo Shift!
    await cdp.eval(`
      const cb = document.getElementById('ai-helper-toggle');
      if (cb && !cb.checked) cb.click();
    `);
    await sleep(250);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200); // wait past 2.4s countdown + AI starts cooking + customers arrive!
    await cdp.screenshot('04_gameplay_burger_diner');

    // Verify order tickets rendered & 3D canvas active
    const burgerCheck = await cdp.eval(`({
      tickets: document.querySelectorAll('.order-ticket').length,
      chefs: document.querySelectorAll('.chef-tag').length,
      canvasW: document.getElementById('game-canvas').width,
    })`);
    console.log('Burger Diner live check:', burgerCheck);

    // Press callout '1' and click a ticket to verify action queue!
    await cdp.eval(`document.querySelector('.callout-btn')?.click();`);
    await sleep(300);

    // Return to Lobby -> Test Sushi Bar!
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(400);
    await cdp.eval(`document.querySelector('[data-restaurant="sushi_bar"]').click()`);
    await sleep(500);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200);
    await cdp.screenshot('05_gameplay_sushi_bar');

    // Return to Lobby -> Test Showdown PvP (Brick Oven Pizzeria)!
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(400);
    await cdp.eval(`document.querySelector('[data-mode="versus"]').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-restaurant="pizzeria"]').click()`);
    await sleep(400);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200);
    await cdp.screenshot('06_gameplay_pvp_pizzeria');

    // Return to Lobby -> Test Waffle Bistro Endless Shift!
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(400);
    await cdp.eval(`document.querySelector('[data-mode="endless"]').click()`);
    await sleep(250);
    await cdp.eval(`document.querySelector('[data-restaurant="waffle_bistro"]').click()`);
    await sleep(350);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4000);
    await cdp.screenshot('06b_endless_waffle_bistro');

    // Return to Lobby -> Test Friends Room Creation
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(400);
    await cdp.eval(`document.querySelector('[data-action="create-room"]').click()`);
    await sleep(600);
    const roomCode = await cdp.eval(`document.querySelector('.room-code-pill strong')?.textContent || ''`);
    console.log('Created live WebSocket Friends Room:', roomCode);
    await cdp.screenshot('07_friends_room_lobby');

    if (cdp.consoleErrors.length > 0 || cdp.pageErrors.length > 0) {
      console.error('CONSOLE ERRORS:', cdp.consoleErrors);
      console.error('PAGE ERRORS:', cdp.pageErrors);
      process.exitCode = 1;
    } else {
      console.log('ZERO console errors and ZERO page errors across all scenes!');
    }
  } finally {
    cdp.close();
    chrome.kill('SIGKILL');
    await new Promise((r) => server.close(r));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
