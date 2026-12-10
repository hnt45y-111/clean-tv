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
      if (m && m.type === 'current') {
        browser.tabs.query({}).then((ts) => ts.forEach((t) => browser.tabs.sendMessage(t.id, { type: 'dudu-current', url: m.url }, { frameId: 0 }).catch(() => {}))).catch(() => {});
        return;
      }
      if (m && m.type === 'reel') {
        browser.tabs.query({}).then((ts) => ts.forEach((t) => browser.tabs.sendMessage(t.id, { type: 'dudu-reel', dir: m.dir, url: m.url, quiet: !!m.quiet }, { frameId: 0 }).catch(() => {}))).catch(() => {});
        return;
      }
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
  // <video src> served with a generic type (octet-stream, no extension)
  if (d.type === 'media' && !ct.startsWith('text') && !ct.includes('json') && !ct.startsWith('image')) return 'video';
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

// Some sites cut one file into ranges with query parameters (Facebook: bytestart/byteend):
// drop them so the item is the whole file.
function wholeFile(url) {
  try {
    const u = new URL(url);
    let changed = false;
    for (const k of ['bytestart', 'byteend', 'range']) {
      if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
    }
    return changed ? u.toString() : url;
  } catch (e) { return url; }
}

// sites that send the picture and the sound of a video as two files
const SPLIT = /^https?:\/\/([^/]*\.)?(fbcdn\.net|cdninstagram\.com|v\.redd\.it)\//i;

function report(d, hdr, kind, headers, piece) {
  const url = wholeFile(d.url);
  let m = tabMedia.get(d.tabId);
  if (!m) { m = new Map(); tabMedia.set(d.tabId, m); }
  if (m.has(url)) return;
  const item = {
    url,
    kind,
    mime: (hdr['content-type'] || '').split(';')[0].trim(),
    size: piece ? -1 : sizeOf(hdr),
    fileName: fileNameOf(hdr),
    headers,
    topUrl: topUrlOf(d),
    time: Date.now(),
  };
  m.set(url, item);
  browser.tabs.sendMessage(d.tabId, { type: 'dudu-media', item }, { frameId: 0 }).catch(() => {});
  post({ type: 'media', item });
}

// Playlists served with a generic type and no .m3u8 / .mpd in the URL: peek at the first bytes.
const SNIFF_TYPES = new Set(['', 'text/plain', 'application/octet-stream', 'binary/octet-stream', 'application/x-www-form-urlencoded', 'text/html']);
const SNIFF_REQ = new Set(['xmlhttprequest', 'media', 'other']);
function sniff(d, hdr, headers) {
  if (!browser.webRequest.filterResponseData) return;
  const ct = (hdr['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (!SNIFF_TYPES.has(ct) || !SNIFF_REQ.has(d.type)) return;
  const size = sizeOf(hdr);
  if (size > 4 * 1024 * 1024) return;
  let f;
  try { f = browser.webRequest.filterResponseData(d.requestId); } catch (e) { return; }
  let done = false;
  const dec = new TextDecoder('utf-8');
  f.ondata = (ev) => {
    f.write(ev.data);
    if (done) return;
    done = true;
    try {
      const head = dec.decode(ev.data.slice(0, 600)).replace(/^﻿/, '').trimStart();
      const kind = head.startsWith('#EXTM3U') ? 'hls' : (/<MPD[\s>]/.test(head) ? 'dash' : null);
      if (kind) report(d, hdr, kind, headers);
    } catch (e) { /* ignore */ }
    try { f.disconnect(); } catch (e) { /* ignore */ }
  };
  f.onstop = () => { if (!done) { try { f.close(); } catch (e) { /* ignore */ } } };
  f.onerror = () => { /* the request goes on without us */ };
}

// ---------- X: the videos of the feeds the page loads, in order ----------
// Lets the dudu player move to the next / previous video of an X feed without the page
// having to scroll (it is hidden behind the player and loads nothing new then).
const X_API = /^https:\/\/(x|twitter)\.com\/i\/api\/(graphql|2|1\.1)\//;
function xVideos(json) {
  const out = []; const seen = new Set();
  const walk = (o, tweet, text, depth) => {
    if (!o || typeof o !== 'object' || depth > 60) return;
    if (Array.isArray(o)) { for (const x of o) walk(x, tweet, text, depth + 1); return; }
    if (typeof o.rest_id === 'string' && o.legacy) { tweet = o.rest_id; text = o.legacy.full_text || text; }
    else if (typeof o.id_str === 'string' && (o.full_text !== undefined || o.extended_entities)) { tweet = o.id_str; text = o.full_text || text; }
    const media = o.extended_entities && o.extended_entities.media;
    if (Array.isArray(media)) {
      for (const m of media) {
        const vi = m && m.video_info;
        if (!vi || !Array.isArray(vi.variants) || seen.has(m.id_str)) continue;
        seen.add(m.id_str);
        out.push({
          mid: m.id_str, tweet: tweet || '', text: (text || '').replace(/https?:\/\/t\.co\/\S+/g, '').trim().slice(0, 80),
          variants: vi.variants.map((v) => ({ url: v.url, bitrate: v.bitrate || 0, type: v.content_type || '' })),
        });
      }
    }
    for (const k in o) { if (k !== 'extended_entities') walk(o[k], tweet, text, depth + 1); }
  };
  walk(json, '', '', 0);
  return out;
}
function sniffX(d) {
  if (!browser.webRequest.filterResponseData) return;
  let f;
  try { f = browser.webRequest.filterResponseData(d.requestId); } catch (e) { return; }
  const parts = [];
  let size = 0;
  f.ondata = (ev) => { f.write(ev.data); if (size < 8 * 1024 * 1024) { parts.push(ev.data); size += ev.data.byteLength; } };
  f.onstop = () => {
    try { f.close(); } catch (e) { /* ignore */ }
    if (size >= 8 * 1024 * 1024) return;
    try {
      const buf = new Uint8Array(size); let at = 0;
      for (const p of parts) { buf.set(new Uint8Array(p), at); at += p.byteLength; }
      const t = new TextDecoder('utf-8').decode(buf);
      if (t.indexOf('video_info') < 0) return;
      const list = xVideos(JSON.parse(t));
      if (list.length) post({ type: 'xfeed', topUrl: topUrlOf(d), list });
    } catch (e) { /* not JSON */ }
  };
  f.onerror = () => { /* the request goes on without us */ };
}

browser.webRequest.onHeadersReceived.addListener((d) => {
  try {
    if (d.tabId < 0 || d.statusCode >= 400) return {};
    if (X_API.test(d.url) && d.type === 'xmlhttprequest') { sniffX(d); return {}; }
    const hdr = {};
    for (const x of d.responseHeaders || []) hdr[x.name.toLowerCase()] = x.value;
    const headers = reqHeaders.get(d.requestId) || {};
    const kind = classify(d, hdr);
    if (!kind) { sniff(d, hdr, headers); return {}; }
    // a piece cut by query parameters (Instagram, Facebook: bytestart/byteend) says nothing about the whole file
    const piece = wholeFile(d.url) !== d.url;
    const size = piece ? -1 : sizeOf(hdr);
    if (kind === 'video' && size > 0 && size < 150 * 1024) return {};
    if (kind === 'audio' && size > 0 && size < 600 * 1024 && !SPLIT.test(d.url)) return {};
    report(d, hdr, kind, headers, piece);
  } catch (e) { /* ignore */ } finally {
    reqHeaders.delete(d.requestId);
  }
  return {};
}, URLS, ['responseHeaders', 'blocking']);

browser.webRequest.onErrorOccurred.addListener((d) => reqHeaders.delete(d.requestId), URLS);
