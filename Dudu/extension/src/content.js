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
    if (/^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\/[^/]+\/status\/\d+/.test(location.href)) return location.href.split('?')[0];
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

function intercept(v, why) {
  if (!cfg.autoOpen) return;
  const now = Date.now();
  if (v.__duduBusy || (v.__duduSkipUntil && now < v.__duduSkipUntil)) return;
  const ua = navigator.userActivation;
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
  const at = v.currentTime || 0;
  v.__duduBusy = true;
  v.pause();
  const resume = () => {
    v.__duduBusy = false;
    v.__duduSkipUntil = Date.now() + 4000; // let it play here; a later play is intercepted again
    v.play().catch(() => {});
  };
  toNative({
    type: 'play', why, src, pageUrl: location.href, title: document.title,
    tweet: tweetOf(v), reelPage: isReelPage(), reel: why === 'reel',
    time: at, width: v.videoWidth || 0, height: v.videoHeight || 0,
    poster: v.poster || '', sources: sourcesOf(v), next: isTop ? findNext() : '',
  }).then((res) => {
    if (res && res.intercept) {
      v.__duduBusy = false;
      v.__duduSkipUntil = Date.now() + 1200; // ignore the player's own retry right after
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } else resume();
  }).catch(resume);
}

const isVideo = (t) => t instanceof HTMLVideoElement;

document.addEventListener('play', (e) => { if (isVideo(e.target)) intercept(e.target, 'play'); }, true);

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
  browser.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'dudu-reel') return;
    if (msg.url && msg.url.split('#')[0] !== location.href.split('#')[0]) return;
    const dir = msg.dir > 0 ? 1 : -1;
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
    const cur = centered();
    const all = Array.from(document.querySelectorAll('video')).filter((x) => x.getBoundingClientRect().height >= 100);
    const i = cur ? all.indexOf(cur) : -1;
    const tgt = i >= 0 ? all[i + dir] : null;
    if (tgt) tgt.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else window.scrollBy({ top: dir * innerHeight * 0.9, behavior: 'smooth' });
    // sites with their own pager react to keys
    try { document.dispatchEvent(new KeyboardEvent('keydown', { key: dir > 0 ? 'ArrowDown' : 'ArrowUp', bubbles: true })); } catch (e) { /* ignore */ }
    let tries = 0;
    const pick = () => {
      const n = centered();
      if (n && n !== cur) { n.__duduBusy = false; n.__duduSkipUntil = 0; intercept(n, 'reel'); return; }
      if (++tries < 6) setTimeout(pick, 450);
    };
    setTimeout(pick, 700);
  });
}
