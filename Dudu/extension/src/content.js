// dudu content script: cosmetic filtering, media forwarding and the
// "open in dudu player" hook for <video> elements.
import { injectCosmetics } from '@ghostery/adblocker-webextension-cosmetics';

const isTop = window === window.top;
let cfg = { level: 2, autoOpen: true, exempt: false };

injectCosmetics(window, true);

browser.runtime.sendMessage({ type: 'dudu-cfg' }).then((c) => { if (c) cfg = c; }).catch(() => {});

function toNative(msg) {
  try { return browser.runtime.sendNativeMessage('dudu', msg); } catch (e) { return Promise.resolve(null); }
}

if (isTop) {
  browser.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'dudu-media') {
      toNative({ type: 'media', item: msg.item, pageUrl: location.href, title: document.title });
    }
  });
}

// Best guess for the "next episode" link on the page.
function findNext() {
  try {
    const rel = document.querySelector('link[rel="next"], a[rel="next"]');
    if (rel && rel.href) return rel.href;
    const re = /(الحلقة\s*(التالية|القادمة)|التالي|التالية|next\s*episode|next\s*ep|^next$|^›$|^»$)/i;
    const links = Array.from(document.querySelectorAll('a[href]'));
    for (const a of links) {
      const t = (a.textContent || a.getAttribute('title') || a.getAttribute('aria-label') || '').trim();
      if (t && t.length < 40 && re.test(t) && /^https?:/.test(a.href) && a.href !== location.href) return a.href;
    }
  } catch (e) { /* ignore */ }
  return '';
}

// Alternative qualities offered by the page itself (<source label="720p"> and friends).
function sourcesOf(v) {
  try {
    return Array.from(v.querySelectorAll('source'))
      .map((s) => ({
        src: s.src,
        type: s.type || '',
        label: s.getAttribute('label') || s.getAttribute('title') || s.getAttribute('data-quality') ||
          s.getAttribute('res') || s.getAttribute('size') || s.getAttribute('data-res') || '',
      }))
      .filter((s) => /^https?:/i.test(s.src));
  } catch (e) { return []; }
}

// Hand a video the user is watching to the dudu player.
// why: 'play' (pressed play), 'unmute' (tapped a muted autoplaying video), 'fullscreen'.
// The id of the X post a video belongs to (timeline card, or the post page itself).
function tweetOf(v) {
  try {
    const art = v.closest('article');
    if (art) {
      const links = Array.from(art.querySelectorAll('a[href*="/status/"]'));
      const l = links.find((a) => a.querySelector('time')) || links[0];
      if (l && l.href) return l.href.split('?')[0];
    }
    // immersive / reels viewers: the nearest container that holds only this video and a post link
    let el = v.parentElement;
    for (let d = 0; el && d < 14; d++, el = el.parentElement) {
      if (el.querySelectorAll('video').length > 1) break;
      const a = el.querySelector('a[href*="/status/"]');
      if (a && a.href) return a.href.split('?')[0].replace(/\/(video|photo|analytics).*$/, '');
    }
    if (/^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\/[^/]+\/status\/\d+/.test(location.href)) return location.href.split('?')[0];
  } catch (e) { /* ignore */ }
  return '';
}

// The poster of a video, or a thumbnail drawn next to it (X drops the poster once playing).
function posterOf(v) {
  if (v.poster) return v.poster;
  try {
    let el = v.parentElement;
    for (let d = 0; el && d < 6; d++, el = el.parentElement) {
      if (el.querySelectorAll('video').length > 1) break;
      const img = el.querySelector('img[src*="video_thumb"], img[src*="/media/"]');
      if (img && img.src) return img.src;
    }
  } catch (e) { /* ignore */ }
  return '';
}

// Is this page a vertical feed of full-height videos (reels / shorts / immersive viewers)?
function isReelPage() {
  try {
    const vs = Array.from(document.querySelectorAll('video'));
    const tall = vs.filter((x) => { const r = x.getBoundingClientRect(); return r.height >= innerHeight * 0.7 && r.width >= innerWidth * 0.6; });
    if (!tall.length) return false;
    return vs.length >= 2 || /reel|short|immersive|video|watch|tiktok|clip/i.test(location.href);
  } catch (e) { return false; }
}

// Where the user last touched: only the video under the finger is "the one being watched".
// (X autoplays other videos in view right after a tap; those must not steal the player.)
let lastTap = null;
const rememberTap = (e) => {
  const p = (e.touches && e.touches[0]) || e;
  lastTap = { x: p.clientX, y: p.clientY, t: Date.now(), href: location.href };
};
document.addEventListener('pointerdown', rememberTap, true);
document.addEventListener('touchstart', rememberTap, true);
document.addEventListener('click', (e) => { if (!lastTap || Date.now() - lastTap.t > 1500) rememberTap(e); }, true);

function areaVisible(x) {
  const r = x.getBoundingClientRect();
  const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
  const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  return w * h;
}

function isTheTapped(v) {
  if (!lastTap || Date.now() - lastTap.t > 6000) return false;
  const r = v.getBoundingClientRect();
  const m = 12;
  if (lastTap.x >= r.left - m && lastTap.x <= r.right + m && lastTap.y >= r.top - m && lastTap.y <= r.bottom + m) return true;
  // the tap opened another view of the same app (SPA): take the biggest visible video
  if (lastTap.href !== location.href) {
    let best = null; let ba = 0;
    for (const x of document.querySelectorAll('video')) { const a = areaVisible(x); if (a > ba) { ba = a; best = x; } }
    return best === v;
  }
  return false;
}

// ---------- the inline dudu player follows the page video ----------
// Every frame reports where the handed-over video is; iframes pass it up to the top page,
// which sends it (in screen pixels) to the app. The app draws its player exactly there.
let tracked = null; // { v, token }
const handed = new Map(); // token -> video dudu is playing in its place
let lastKey = '';
const newToken = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

function emitRect(token, r) {
  if (!isTop) { try { window.parent.postMessage({ __dudu: 'rect', token, r }, '*'); } catch (e) { /* ignore */ } return; }
  const vv = window.visualViewport;
  const s = vv ? vv.scale : 1;
  const ox = vv ? vv.offsetLeft : 0;
  const oy = vv ? vv.offsetTop : 0;
  const k = (window.devicePixelRatio || 1) * s;
  const m = r && r.w > 1 && r.h > 1 ? { x: (r.x - ox) * k, y: (r.y - oy) * k, w: r.w * k, h: r.h * k } : null;
  const key = token + ':' + (m ? [m.x, m.y, m.w, m.h].map(Math.round).join(',') : 'gone');
  if (key === lastKey) return;
  lastKey = key;
  toNative(m ? { type: 'rect', token, x: m.x, y: m.y, w: m.w, h: m.h } : { type: 'rect', token, gone: true });
}

function trackLoop() {
  if (!tracked) return;
  const { v, token } = tracked;
  let r = null;
  if (v.isConnected) {
    const b = v.getBoundingClientRect();
    if (b.width > 1 && b.height > 1) r = { x: b.left, y: b.top, w: b.width, h: b.height };
  }
  emitRect(token, r);
  requestAnimationFrame(trackLoop);
}

function track(v, token) {
  const running = !!tracked;
  tracked = { v, token };
  lastKey = '';
  if (!running) requestAnimationFrame(trackLoop);
}

function untrack(token) {
  if (!tracked || (token && tracked.token !== token)) return null;
  const v = tracked.v;
  tracked = null;
  return v;
}

// a child frame reports its video: add the iframe's own position and pass it on
window.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.__dudu !== 'rect') return;
  let fr = null;
  for (const f of document.querySelectorAll('iframe, frame')) { if (f.contentWindow === e.source) { fr = f; break; } }
  if (!fr) return;
  let r = null;
  if (d.r && fr.isConnected) {
    const b = fr.getBoundingClientRect();
    if (b.width > 1 && b.height > 1) r = { x: b.left + fr.clientLeft + d.r.x, y: b.top + fr.clientTop + d.r.y, w: d.r.w, h: d.r.h };
  }
  emitRect(d.token, r);
});

// the app closed its player: give the video back to the page at the second it reached
browser.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'dudu-release') return;
  const t = untrack(msg.token);
  const v = handed.get(msg.token) || t;
  handed.delete(msg.token);
  if (!v) return;
  v.__duduHanded = null;
  v.__duduSkipUntil = Date.now() + 1500;
  if (typeof msg.time === 'number' && msg.time >= 0) { try { v.currentTime = msg.time; } catch (e) { /* ignore */ } }
});

let lastSent = 0;
let lastVideo = null;
function intercept(v, why) {
  if (!cfg.autoOpen) return;
  const now = Date.now();
  if (v.__duduBusy || v.__duduHanded || (v.__duduSkipUntil && now < v.__duduSkipUntil)) return;
  const ua = navigator.userActivation;
  if (why === 'play' || why === 'unmute') {
    if (!isTheTapped(v)) return; // not the video the user touched: let it play where it is
  }
  if (why === 'play') {
    if (ua && !ua.isActive && !ua.hasBeenActive) return; // autoplay without the user
    if (v.muted && ua && !ua.isActive) return; // muted background / preview videos
  } else if (why === 'unmute' && ua && !ua.isActive) return;
  const dur = v.duration;
  if (isFinite(dur) && dur > 0 && dur < 25) return; // short clips and ads
  const r = v.getBoundingClientRect();
  if (r.width > 0 && r.width < 100 && r.height < 70) return; // tiny previews
  let src = v.currentSrc || v.src || '';
  if (!/^https?:/i.test(src)) src = '';
  const reelPage = isReelPage();
  const token = newToken();
  // the page keeps playing while dudu loads the same video; it hands over once dudu has a picture
  const inline = why !== 'fullscreen' && why !== 'reel' && !reelPage;
  if (inline) track(v, token);
  v.__duduBusy = true;
  lastSent = Date.now();
  lastVideo = v;
  toNative({
    type: 'play', why, src, token, pageUrl: location.href, title: document.title,
    tweet: tweetOf(v), reelPage, reel: why === 'reel',
    time: v.currentTime || 0, width: v.videoWidth || 0, height: v.videoHeight || 0,
    poster: posterOf(v), sources: sourcesOf(v), next: isTop ? findNext() : '',
  }).then((res) => {
    v.__duduBusy = false;
    if (res && res.intercept) {
      v.__duduSkipUntil = Date.now() + 1200; // ignore the page's own retry right after
      v.pause();
      if (inline) { v.__duduHanded = token; handed.set(token, v); } else untrack(token);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } else {
      untrack(token);
      v.__duduSkipUntil = Date.now() + 4000; // let it play here; a later play is intercepted again
    }
  }).catch(() => { v.__duduBusy = false; untrack(token); });
}

const isVideo = (t) => t instanceof HTMLVideoElement;

document.addEventListener('play', (e) => {
  const v = e.target;
  if (!isVideo(v)) return;
  if (v.__duduHanded) { v.pause(); return; } // dudu is playing it in place
  intercept(v, 'play');
}, true);

// muted autoplay (X, Instagram, Facebook...): tapping to turn the sound on means "watch this"
document.addEventListener('volumechange', (e) => {
  const v = e.target;
  if (!isVideo(v)) return;
  if (v.__duduWasMuted && !v.muted && !v.paused) intercept(v, 'unmute');
  v.__duduWasMuted = v.muted;
}, true);
document.addEventListener('playing', (e) => { if (isVideo(e.target)) e.target.__duduWasMuted = e.target.muted; }, true);

// going full screen on a playing video
document.addEventListener('fullscreenchange', () => {
  const el = document.fullscreenElement;
  if (!el) return;
  const v = isVideo(el) ? el : el.querySelector('video');
  if (v && !v.paused) intercept(v, 'fullscreen');
}, true);

// The dudu player asked for the next / previous video of a vertical feed: move the page there.
if (isTop) {
  const keyOf = (x) => (x ? (posterOf(x) || '') + '|' + (x.currentSrc || x.src || '') : '');
  const centered = () => {
    let best = null; let bd = Infinity;
    for (const x of document.querySelectorAll('video')) {
      const r = x.getBoundingClientRect();
      if (r.height < 100 || r.bottom < 0 || r.top > innerHeight) continue;
      const dd = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      if (dd < bd) { bd = dd; best = x; }
    }
    return best;
  };
  // the element that actually scrolls the feed (often a div with scroll-snap, not the window)
  const scroller = (v) => {
    for (let el = v && v.parentElement; el && el !== document.body; el = el.parentElement) {
      const st = getComputedStyle(el);
      if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 20) return el;
    }
    return null;
  };
  let reelBusy = 0;
  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'dudu-reel') return;
    // only the tab whose video is in the player (X changes its address as you move, so match loosely)
    let host = '';
    try { host = new URL(msg.url).hostname; } catch (e) { /* ignore */ }
    const same = msg.url && msg.url.split('#')[0] === location.href.split('#')[0];
    if (!same && !(host === location.hostname && Date.now() - lastSent < 30 * 60 * 1000)) return;
    const dir = msg.dir > 0 ? 1 : -1;
    const now = Date.now();
    if (now - reelBusy < 600) return;
    reelBusy = now;
    // the video dudu is showing now (handed over) or the one in the middle of the screen
    let cur = null;
    for (const v of handed.values()) if (v.isConnected) cur = v;
    if (!cur) cur = centered();
    const curKey = keyOf(cur);
    const all = Array.from(document.querySelectorAll('video')).filter((x) => x.getBoundingClientRect().height >= 100);
    const i = cur ? all.indexOf(cur) : -1;
    const tgt = i >= 0 ? all[i + dir] : null;
    if (tgt) tgt.scrollIntoView({ block: 'center' });
    else {
      const sc = scroller(cur);
      if (sc) sc.scrollBy({ top: dir * sc.clientHeight });
      else window.scrollBy({ top: dir * innerHeight });
    }
    // sites with their own pager react to keys / wheel
    try {
      const t = cur || document.body;
      t.dispatchEvent(new WheelEvent('wheel', { deltaY: dir * 600, bubbles: true, cancelable: true }));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: dir > 0 ? 'ArrowDown' : 'ArrowUp', code: dir > 0 ? 'ArrowDown' : 'ArrowUp', bubbles: true }));
      if (/(x|twitter)\.com$/.test(location.hostname)) document.dispatchEvent(new KeyboardEvent('keydown', { key: dir > 0 ? 'j' : 'k', bubbles: true }));
    } catch (e) { /* ignore */ }
    if (msg.quiet) return; // dudu already has the next video: the page only follows along
    let tries = 0;
    const pick = () => {
      const n = centered();
      // a new element, or the same element now showing another video (players that reuse one <video>)
      if (n && (n !== cur || keyOf(n) !== curKey) && (posterOf(n) || n.currentSrc || tries > 4)) {
        n.__duduBusy = false; n.__duduSkipUntil = 0; n.__duduHanded = null;
        intercept(n, 'reel');
        return;
      }
      if (++tries < 14) setTimeout(pick, 300);
      else toNative({ type: 'reel-fail' });
    };
    setTimeout(pick, 350);
  });
}

// ---------- the site's own buttons (like, repost, save) for the video in the dudu player ----------
// The player shows them and asks the page to press them on the right post.
if (isTop) {
  const lab = (...l) => l.map((x) => `[aria-label="${x}"]`).join(',');
  const SITES = [
    { host: /(^|\.)(x|twitter)\.com$/, acts: {
      like: { sel: '[data-testid="like"],[data-testid="unlike"]', on: (b) => b.getAttribute('data-testid') === 'unlike' },
      repost: { sel: '[data-testid="retweet"],[data-testid="unretweet"]', on: (b) => b.getAttribute('data-testid') === 'unretweet',
        confirm: '[data-testid="retweetConfirm"],[data-testid="unretweetConfirm"]' },
      save: { sel: '[data-testid="bookmark"],[data-testid="removeBookmark"]', on: (b) => b.getAttribute('data-testid') === 'removeBookmark' },
    } },
    { host: /(^|\.)instagram\.com$/, acts: {
      like: { sel: lab('Like', 'Unlike', 'أعجبني', 'إلغاء الإعجاب'), up: true, on: (b) => /unlike|إلغاء/i.test(b.getAttribute('aria-label') || '') },
      save: { sel: lab('Save', 'Remove', 'حفظ', 'إزالة'), up: true, on: (b) => /remove|إزالة/i.test(b.getAttribute('aria-label') || '') },
    } },
    { host: /(^|\.)tiktok\.com$/, acts: {
      like: { sel: '[data-e2e="like-icon"],[data-e2e="browse-like-icon"],[data-e2e="video-player-like"]', up: true, on: (b) => b.getAttribute('aria-pressed') === 'true' },
      save: { sel: '[data-e2e="undefined-icon"],[data-e2e="favorite-icon"]', up: true, on: (b) => b.getAttribute('aria-pressed') === 'true' },
    } },
    { host: /(^|\.)facebook\.com$/, acts: {
      like: { sel: lab('Like', 'Remove Like', 'أعجبني', 'إزالة الإعجاب', 'إزالة أعجبني'), on: (b) => /remove|إزالة/i.test(b.getAttribute('aria-label') || '') },
    } },
  ];
  const site = () => SITES.find((x) => x.host.test(location.hostname));
  const btnOf = (el, up) => (up ? (el.closest('button,[role="button"]') || el) : el);

  // the video playing in dudu: by its media id, its post, or the last one handed over
  const videoFor = (msg) => {
    const vs = Array.from(document.querySelectorAll('video'));
    if (msg.mid) { const v = vs.find((x) => (posterOf(x) + ' ' + (x.currentSrc || '')).includes(msg.mid)); if (v) return v; }
    if (msg.tweet) {
      const a = document.querySelector(`a[href*="/status/${msg.tweet}"]`);
      const art = a && (a.closest('article') || a.parentElement);
      if (art) return art.querySelector('video') || art;
    }
    // asked for a precise video that is not on the page: never press a button on another post
    if (msg.mid || msg.tweet) return null;
    for (const v of handed.values()) if (v.isConnected) return v;
    return (lastVideo && lastVideo.isConnected) ? lastVideo : null;
  };
  // the smallest box around the video that also holds the site's button
  const buttonNear = (v, a) => {
    for (let el = v, d = 0; el && d < 22; d++, el = el.parentElement) {
      if (d > 0 && el.querySelectorAll('video').length > 1) return null;
      const b = el.querySelector(a.sel);
      if (b) return btnOf(b, a.up);
    }
    return null;
  };
  const linkOf = (v) => {
    const t = tweetOf(v);
    if (t) return t;
    for (let el = v, d = 0; el && d < 14; d++, el = el.parentElement) {
      const a = el.querySelector && el.querySelector('a[href*="/reel/"],a[href*="/p/"],a[href*="/video/"],a[href*="/videos/"]');
      if (a && a.href) return a.href.split('?')[0];
    }
    return location.href;
  };
  const report = (v, s) => {
    const state = {};
    if (v && s) for (const k in s.acts) { const b = buttonNear(v, s.acts[k]); if (b) state[k] = !!s.acts[k].on(b); }
    toNative({ type: 'acts', state, link: v ? linkOf(v) : location.href });
  };

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'dudu-act') return;
    let host = '';
    try { host = new URL(msg.url).hostname; } catch (e) { /* ignore */ }
    if (host !== location.hostname || Date.now() - lastSent > 60 * 60 * 1000) return;
    const s = site();
    const v = videoFor(msg);
    if (msg.act === 'state' || !s || !v) { report(v, s); return; }
    const a = s.acts[msg.act];
    const b = a && buttonNear(v, a);
    if (!b) { report(v, s); return; }
    b.click();
    // X asks "Repost / Quote": take the plain repost
    if (a.confirm) setTimeout(() => { const c = document.querySelector(a.confirm); if (c) c.click(); }, 350);
    setTimeout(() => report(v, s), a.confirm ? 900 : 500);
  });
}
