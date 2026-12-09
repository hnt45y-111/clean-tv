// dudu shield: ad blocking (Ghostery engine with uBlock / EasyList lists),
// media detection and the bridge to the Android app.
import { WebExtensionBlocker } from '@ghostery/adblocker-webextension';

const URLS = { urls: ['http://*/*', 'https://*/*'] };
const LEVEL = { OFF: 0, WEAK: 1, MEDIUM: 2, STRONG: 3 };

const state = {
  level: LEVEL.MEDIUM,
  exceptions: new Set(),
  autoOpen: true,
  engines: {},
  port: null,
  blockedDelta: 0,
  blockedByHost: {},
};

// ---------- engines ----------
async function loadEngine(name) {
  if (state.engines[name]) return state.engines[name];
  const res = await fetch(browser.runtime.getURL(`engine-${name}.bin`));
  const engine = WebExtensionBlocker.deserialize(new Uint8Array(await res.arrayBuffer()));
  state.engines[name] = engine;
  return engine;
}
function engineFor(level) {
  if (level === LEVEL.MEDIUM) return state.engines.medium || null;
  if (level === LEVEL.STRONG) return state.engines.strong || null;
  return null;
}
async function ensureEngine() {
  try {
    if (state.level === LEVEL.MEDIUM) await loadEngine('medium');
    if (state.level === LEVEL.STRONG) await loadEngine('strong');
  } catch (e) { console.error('dudu engine', e); }
}

// ---------- helpers ----------
function hostOf(u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } }
function isExempt(url) {
  const h = hostOf(url);
  if (!h) return false;
  for (const ex of state.exceptions) if (h === ex || h.endsWith('.' + ex)) return true;
  return false;
}
function topUrlOf(d) {
  if (d.type === 'main_frame') return d.url;
  if (d.frameAncestors && d.frameAncestors.length) return d.frameAncestors[d.frameAncestors.length - 1].url;
  return d.documentUrl || d.originUrl || '';
}
function post(msg) { try { if (state.port) state.port.postMessage(msg); } catch (e) { /* ignore */ } }

// ---------- native bridge ----------
function connect() {
  try {
    const port = browser.runtime.connectNative('dudu');
    state.port = port;
    port.onMessage.addListener((m) => {
      if (!m || m.type !== 'config') return;
      if (typeof m.level === 'number') state.level = m.level;
      if (Array.isArray(m.exceptions)) state.exceptions = new Set(m.exceptions.map((x) => String(x).toLowerCase()));
      if (typeof m.autoOpen === 'boolean') state.autoOpen = m.autoOpen;
      ensureEngine();
    });
    port.onDisconnect.addListener(() => { state.port = null; setTimeout(connect, 1000); });
    post({ type: 'hello' });
  } catch (e) { setTimeout(connect, 2000); }
}
connect();
ensureEngine();

setInterval(() => {
  if (state.blockedDelta > 0) {
    post({ type: 'stats', blocked: state.blockedDelta, byHost: state.blockedByHost });
    state.blockedDelta = 0;
    state.blockedByHost = {};
  }
}, 1500);

// ---------- network blocking ----------
browser.webRequest.onBeforeRequest.addListener((d) => {
  if (d.type === 'main_frame') clearTabMedia(d.tabId);
  if (state.level < LEVEL.MEDIUM) return {};
  if (d.type === 'main_frame' && state.level < LEVEL.STRONG) return {};
  const engine = engineFor(state.level);
  if (!engine) return {};
  const top = topUrlOf(d);
  if (isExempt(top)) return {};
  let r = {};
  try { r = engine.onBeforeRequest(browser, d) || {}; } catch (e) { return {}; }
  if (r.cancel || r.redirectUrl) {
    state.blockedDelta++;
    const h = hostOf(top);
    if (h) state.blockedByHost[h] = (state.blockedByHost[h] || 0) + 1;
  }
  return r;
}, URLS, ['blocking']);

// cosmetic filtering (requested by the content script)
browser.runtime.onMessage.addListener((msg, sender) => {
  if (!msg) return undefined;
  if (msg.action === 'getCosmeticsFilters') {
    const url = (sender.tab && sender.tab.url) || sender.url || '';
    const engine = engineFor(state.level);
    if (!engine || state.level < LEVEL.MEDIUM || isExempt(url)) return Promise.resolve({ active: false });
    return engine.onRuntimeMessage(browser, msg, sender);
  }
  if (msg.type === 'dudu-cfg') {
    const url = (sender.tab && sender.tab.url) || sender.url || '';
    return Promise.resolve({ level: state.level, autoOpen: state.autoOpen, exempt: isExempt(url) });
  }
  if (msg.type === 'dudu-media-list') {
    const id = sender.tab ? sender.tab.id : -1;
    const m = tabMedia.get(id);
    return Promise.resolve(m ? Array.from(m.values()) : []);
  }
  return undefined;
});

// ---------- media detection ----------
const reqHeaders = new Map();
const tabMedia = new Map();
const KEEP = ['referer', 'cookie', 'user-agent', 'origin', 'authorization'];

function clearTabMedia(tabId) { tabMedia.delete(tabId); }

browser.webRequest.onBeforeSendHeaders.addListener((d) => {
  if (d.tabId < 0) return;
  const h = {};
  for (const x of d.requestHeaders || []) {
    if (KEEP.includes(x.name.toLowerCase())) h[x.name] = x.value;
  }
  reqHeaders.set(d.requestId, h);
  if (reqHeaders.size > 3000) reqHeaders.delete(reqHeaders.keys().next().value);
}, URLS, ['requestHeaders']);

const VIDEO_EXT = /\.(mp4|m4v|webm|mkv|mov|flv|3gp|avi)(\?|$)/i;
const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|opus|flac|wav)(\?|$)/i;
const SEGMENT = /\.(ts|m4s|cmfv|cmfa)(\?|$)/i;

function classify(d, hdr) {
  const url = d.url;
  const path = (() => { try { return new URL(url).pathname.toLowerCase(); } catch (e) { return url.toLowerCase(); } })();
  const ct = (hdr['content-type'] || '').split(';')[0].trim().toLowerCase();
  const cd = hdr['content-disposition'] || '';
  if (SEGMENT.test(path) || ct === 'video/mp2t' || ct.includes('iso.segment')) return null;
  if (path.endsWith('.m3u8') || ct.includes('mpegurl')) return 'hls';
  if (path.endsWith('.mpd') || ct.includes('dash+xml')) return 'dash';
  if (ct.startsWith('video/') || VIDEO_EXT.test(path)) return 'video';
  if (ct.startsWith('audio/') || AUDIO_EXT.test(path)) return 'audio';
  if (/attachment/i.test(cd)) return 'file';
  return null;
}

function sizeOf(hdr) {
  const cr = hdr['content-range'];
  if (cr && cr.includes('/')) { const t = parseInt(cr.split('/')[1], 10); if (t > 0) return t; }
  const cl = parseInt(hdr['content-length'] || '-1', 10);
  return cl > 0 ? cl : -1;
}

function fileNameOf(hdr) {
  const cd = hdr['content-disposition'] || '';
  let m = cd.match(/filename\*=(?:UTF-8'')?([^;]+)/i);
  if (m) { try { return decodeURIComponent(m[1].replace(/"/g, '')); } catch (e) { /* ignore */ } }
  m = cd.match(/filename="?([^";]+)"?/i);
  return m ? m[1] : '';
}

browser.webRequest.onHeadersReceived.addListener((d) => {
  try {
    if (d.tabId < 0 || d.statusCode >= 400) return;
    const hdr = {};
    for (const x of d.responseHeaders || []) hdr[x.name.toLowerCase()] = x.value;
    const kind = classify(d, hdr);
    if (!kind) return;
    const size = sizeOf(hdr);
    if (kind === 'video' && size > 0 && size < 150 * 1024) return;
    if (kind === 'audio' && size > 0 && size < 600 * 1024) return;
    let m = tabMedia.get(d.tabId);
    if (!m) { m = new Map(); tabMedia.set(d.tabId, m); }
    if (m.has(d.url)) return;
    const item = {
      url: d.url,
      kind,
      mime: (hdr['content-type'] || '').split(';')[0].trim(),
      size,
      fileName: fileNameOf(hdr),
      headers: reqHeaders.get(d.requestId) || {},
      topUrl: topUrlOf(d),
      time: Date.now(),
    };
    m.set(d.url, item);
    browser.tabs.sendMessage(d.tabId, { type: 'dudu-media', item }, { frameId: 0 }).catch(() => {});
    post({ type: 'media', item });
  } catch (e) { /* ignore */ } finally {
    reqHeaders.delete(d.requestId);
  }
}, URLS, ['responseHeaders']);

browser.webRequest.onErrorOccurred.addListener((d) => reqHeaders.delete(d.requestId), URLS);
