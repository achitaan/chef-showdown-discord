import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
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
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(),'chef-e2e-'));
  process.once('exit',() => fs.rmSync(dataDir,{recursive:true,force:true}));
  const { server } = createServer({
    leaderboardFile:path.join(dataDir,'scores.json'),
    progressionFile:path.join(dataDir,'progress.json'),
  });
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
    // 1. Load 120-Level / 10-World Campaign Lobby
    await cdp.send('Page.navigate', { url: appUrl });
    await sleep(1700);
    const lobbyAudit = await cdp.eval(`({
      levelCards: document.querySelectorAll('.level-card').length,
      worldTabs: document.querySelectorAll('.world-tab').length,
      tierPills: document.querySelectorAll('.tier-pill').length,
      modeCards: document.querySelectorAll('.mode-card').length,
      activeMode: document.querySelector('.mode-card.active')?.dataset?.mode,
      starPill: document.querySelector('.star-counter-pill')?.textContent?.trim(),
    })`);
    console.log('120-Level Lobby audit:', lobbyAudit);
    if (lobbyAudit.levelCards !== 120 || lobbyAudit.worldTabs !== 11 || lobbyAudit.tierPills !== 4 || lobbyAudit.modeCards !== 4 || lobbyAudit.activeMode !== 'showdown_classic') {
      throw new Error('Unexpected lobby audit: ' + JSON.stringify(lobbyAudit));
    }
    await cdp.screenshot('20_lobby_120_levels');

    // 2. Filter to Ramen House & launch Level 24 — Tonkotsu Grand Hall (Discord Classic + AI Sous-Chef)
    await cdp.eval(`document.querySelector('[data-world="ramen_house"]').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-level="lv24_tonkotsu_grand_hall"]').click()`);
    await sleep(450);
    await cdp.eval(`
      const cb = document.getElementById('ai-helper-toggle');
      if (cb && !cb.checked) cb.click();
    `);
    await sleep(250);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4800);
    const hudAudit = await cdp.eval(`({
      scoreText: document.querySelector('.score-val')?.textContent?.trim(),
      heartsCount: document.querySelectorAll('.hearts-pill .heart-on').length,
      levelPill: document.querySelector('.hud-level-pill')?.textContent?.trim(),
      modPill: document.querySelector('.hud-mod-pill')?.textContent?.trim(),
    })`);
    console.log('Showdown Classic HUD audit (Lv 24 Ramen):', hudAudit);
    if (!hudAudit.scoreText?.startsWith('$') || hudAudit.heartsCount !== 3) {
      throw new Error('Expected $ cash HUD and 3 hearts in showdown_classic: ' + JSON.stringify(hudAudit));
    }
    await cdp.screenshot('21_gameplay_lv24_ramen_classic');

    // 3. Return to Lobby -> Filter Donut Bakery -> Launch Lv 28 Sprinkle Gala Bakery
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-world="donut_bakery"]').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-level="lv28_sprinkle_gala_bakery"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200);
    await cdp.screenshot('22_gameplay_lv28_donut_bakery');

    // 4. Return to Lobby -> Filter Dim Sum -> Launch Lv 36 Imperial Dim Sum Hall
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-world="dim_sum"]').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-level="lv36_imperial_dim_sum_hall"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200);
    await cdp.screenshot('23_gameplay_lv36_dim_sum');

    // 5. Return to Lobby -> Filter Master Tier + Gelato -> Launch LEVEL 120 Grand Discord Showdown!
    await cdp.eval(`document.querySelector('[data-hud="leave"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-tier="master"]').click()`);
    await sleep(250);
    await cdp.eval(`document.querySelector('[data-world="gelato_parlor"]').click()`);
    await sleep(300);
    await cdp.eval(`document.querySelector('[data-level="lv120_grand_discord_showdown"]').click()`);
    await sleep(450);
    await cdp.eval(`document.querySelector('[data-action="start-game"]').click()`);
    await sleep(4200);
    await cdp.screenshot('24_gameplay_lv120_gelato_finale');

    // 6. Open 10-World Recipe Book & view BBQ Smokehouse tab
    await cdp.eval(`document.querySelector('[data-hud="recipes"]').click()`);
    await sleep(350);
    await cdp.eval(`document.querySelector('[data-rtab="bbq_smokehouse"]').click()`);
    await sleep(350);
    await cdp.screenshot('25_recipe_book_bbq_10worlds');

    if (cdp.consoleErrors.length > 0 || cdp.pageErrors.length > 0) {
      console.error('CONSOLE ERRORS:', cdp.consoleErrors);
      console.error('PAGE ERRORS:', cdp.pageErrors);
      process.exitCode = 1;
    } else {
      console.log('ZERO console errors and ZERO page errors across all 120-level & Discord Classic scenes!');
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
