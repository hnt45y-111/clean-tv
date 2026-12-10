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

// ---------- the full dudu player opens only from the site's own full screen button ----------
// Playing a video in the page stays in the page: nothing is drawn over the site's player.
let lastSent = 0;
let lastVideo = null;
function intercept(v, why) {
  if (!cfg.autoOpen) return;
  const now = Date.now();
  if (v.__duduBusy || (v.__duduSkipUntil && now < v.__duduSkipUntil)) return;
  let src = v.currentSrc || v.src || '';
  if (!/^https?:/i.test(src)) src = '';
  // in full screen every video fills the screen: only real reels / shorts pages count as a feed
  const reelPage = why === 'fullscreen' ? /(\/reels?\/|\/shorts\/|tiktok\.com)/i.test(location.href) : isReelPage();
  v.__duduBusy = true;
  lastSent = now;
  lastVideo = v;
  toNative({
    type: 'play', why, src, token: '', pageUrl: location.href, title: document.title,
    tweet: tweetOf(v), reelPage, reel: why === 'reel',
    time: v.currentTime || 0, width: v.videoWidth || 0, height: v.videoHeight || 0,
    poster: posterOf(v), sources: sourcesOf(v), next: isTop ? findNext() : '',
  }).then((res) => {
    v.__duduBusy = false;
    v.__duduSkipUntil = Date.now() + 1500; // ignore the page's own retry right after
    if (res && res.intercept) {
      v.pause();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }).catch(() => { v.__duduBusy = false; });
}

const isVideo = (t) => t instanceof HTMLVideoElement;
const fsVideo = () => {
  const el = document.fullscreenElement;
  if (!el) return null;
  return isVideo(el) ? el : el.querySelector('video');
};

// the site's full screen button
document.addEventListener('fullscreenchange', () => {
  const v = fsVideo();
  if (v) intercept(v, 'fullscreen');
}, true);
// full screen pressed before the video had started: open it once it plays
document.addEventListener('play', (e) => {
  const v = e.target;
  if (isVideo(v) && fsVideo() === v) intercept(v, 'fullscreen');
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
    if (lastVideo && lastVideo.isConnected) cur = lastVideo;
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
        n.__duduBusy = false; n.__duduSkipUntil = 0;
        intercept(n, 'reel');
        return;
      }
      if (++tries < 14) setTimeout(pick, 300);
      else toNative({ type: 'reel-fail' });
    };
    setTimeout(pick, 350);
  });
}

// ---------- the download button asks which video is on screen now ----------
function areaVisible(x) {
  const r = x.getBoundingClientRect();
  const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
  const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  return w * h;
}
if (isTop) {
  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'dudu-current') return;
    if (!msg.url || msg.url.split('#')[0] !== location.href.split('#')[0]) {
      let host = '';
      try { host = new URL(msg.url).hostname; } catch (e) { /* ignore */ }
      if (host !== location.hostname) return;
    }
    // the playing video that shows the most of itself; else the most visible one
    let best = null; let score = 0;
    for (const v of document.querySelectorAll('video')) {
      const a = areaVisible(v);
      if (a < 2000) continue;
      const s = a * (!v.paused ? 4 : 1);
      if (s > score) { score = s; best = v; }
    }
    if (!best) { toNative({ type: 'current' }); return; }
    let src = best.currentSrc || best.src || '';
    if (!/^https?:/i.test(src)) src = '';
    toNative({ type: 'current', src, poster: posterOf(best), tweet: tweetOf(best), title: document.title });
  });
}

