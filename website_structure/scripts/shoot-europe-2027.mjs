#!/usr/bin/env node
/**
 * Take the 15 map pictures and the share card for /europe-2027 from the live app, showing plants under construction.
 *   node website_structure/scripts/shoot-europe-2027.mjs <empty output folder>
 * Needs Google Chrome. Writes PNG files; convert them to WebP at quality 82 into assets/img/europe-2027/.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = process.argv[2];
const snap = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'europe-2027-snapshot.json'), 'utf8'));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const EUROPE = 'https://app.connecting-energy.com/?area=EU&layers=generation';
const shots = [
  ['europe-building-2027', EUROPE, null],
  ...Object.entries(snap.deepLinks).filter(([key]) => key !== 'europe').map(([key, url]) => [key + '-building', url, null, snap.mapViews[key.slice(8)]]),
  ...[['solar', 'Solar'], ['onshore-wind', 'Onshore wind'], ['offshore-wind', 'Offshore wind'], ['battery-storage', 'Battery storage'], ['gas-oil', 'Gas and oil'], ['nuclear', 'Nuclear']]
    .map(([slug, name]) => ['tech-' + slug + '-building', EUROPE, name]),
].filter(([name]) => !process.argv[3] || name.includes(process.argv[3]));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'e27-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9377', '--user-data-dir=' + profile, '--hide-scrollbars', '--no-first-run', '--window-size=1200,800', 'about:blank'], { stdio: 'ignore' });

async function open() {
  for (let i = 0; i < 40; i++) {
    try { return await (await fetch('http://127.0.0.1:9377/json/new?about:blank', { method: 'PUT' })).json(); } catch { await wait(250); }
  }
  throw new Error('Chrome did not start');
}

async function shoot([name, url, tech, view]) {
  const tab = await open(), socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
  await new Promise((done) => { socket.onopen = done; });
  let id = 0;
  socket.onmessage = ({ data }) => { const message = JSON.parse(data); waiting.get(message.id)?.(message); };
  const send = (method, params = {}) => new Promise((done) => { waiting.set(++id, done); socket.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Network.enable');
  await send('Network.setBlockedURLs', { urls: ['*googletagmanager*', '*google-analytics*', '*hs-scripts*', '*hs-analytics*', '*hs-banner*'] });
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  const state = await prepare(run, tech, view || [14, 52.2, 3.45]);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(shot.result.data, 'base64'));
  await fetch('http://127.0.0.1:9377/json/close/' + tab.id);
  socket.close();
  console.log(name, JSON.stringify(state));
}
// Runs in the page: wait for the map, choose the stage and technology, then let the map alone fill the picture.
async function prepare(run, tech, [lon, lat, zoom]) {
  const until = async (expression, seconds = 40) => {
    for (let i = 0; i < seconds * 4; i++) { if (await run(expression)) return true; await wait(250); }
    throw new Error('Timed out: ' + expression);
  };
  await until("typeof map !== 'undefined' && map.loaded && map.loaded() && typeof ConnectingEnergySetCountryStage === 'function'");
  await wait(2500);
  const openedOn = await run("document.body.dataset.area === 'GB' ? [...st.stage].join() : euStage");
  await run("(async () => { if (document.body.dataset.area !== 'GB') await ConnectingEnergySetCountryStage('Building'); })()");
  await until("document.body.dataset.area === 'GB' || !euStageLoading");
  const groups = { 'Gas and oil': ['CCGT (gas)', 'OCGT (gas)', 'Other gas', 'Oil and diesel'] };
  if (tech) await run('(() => { euTechSelectionExplicit = true; euTechSel.clear(); for (const name of ' + JSON.stringify(groups[tech] || [tech]) + ') euTechSel.add(name); applyEuFilters(); })()');
  await run(`(() => {
    const style = document.createElement('style');
    style.textContent = '#map{position:fixed!important;inset:0!important;width:1200px!important;height:800px!important;z-index:2147483000!important;border-radius:0!important} .maplibregl-ctrl-top-right,.maplibregl-ctrl-top-left,.maplibregl-popup{display:none!important}';
    document.head.append(style);
    for (let node = document.getElementById('map').parentElement; node && node !== document.body; node = node.parentElement) { node.style.transform = 'none'; node.style.overflow = 'visible'; node.style.zIndex = 'auto'; node.style.contain = 'none'; }
    document.body.append(document.getElementById('map'));
    map.resize();
    map.jumpTo({ center: [${lon}, ${lat}], zoom: ${zoom} });
  })()`);
  await wait(1500);
  await until("map.loaded() && !map.isMoving()");
  await wait(1500);
  return { openedOn, ...await run("({area: document.body.dataset.area, country: document.body.dataset.country, stage: euStage,  sites: (window.ConnectingEnergyCountryAssets || { features: [] }).features.length})") };
}
try {
  for (let i = 0; i < shots.length; i += 3) await Promise.all(shots.slice(i, i + 3).map(shoot));
} finally {
  chrome.kill();
  await wait(500);
  fs.rmSync(profile, { recursive: true, force: true });
}
