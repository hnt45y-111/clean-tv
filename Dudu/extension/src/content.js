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

// When the user presses play on a real video, hand it to the dudu player.
document.addEventListener('play', (e) => {
  const v = e.target;
  if (!(v instanceof HTMLVideoElement)) return;
  if (!cfg.autoOpen) return;
  if (v.dataset.duduSkip === '1') return;
  const ua = navigator.userActivation;
  if (ua && !ua.isActive && !ua.hasBeenActive) return; // autoplay without the user: ignore
  if (v.muted && ua && !ua.isActive) return; // muted background / preview videos
  const dur = v.duration;
  if (isFinite(dur) && dur > 0 && dur < 25) return; // short clips and ads
  let src = v.currentSrc || v.src || '';
  if (!/^https?:/i.test(src)) src = '';
  const at = v.currentTime || 0;
  v.pause();
  toNative({
    type: 'play', src, pageUrl: location.href, title: document.title,
    time: at, width: v.videoWidth || 0, height: v.videoHeight || 0, next: isTop ? findNext() : '',
  }).then((r) => {
    if (r && r.intercept) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    } else {
      v.dataset.duduSkip = '1';
      v.play().catch(() => {});
    }
  }).catch(() => {
    v.dataset.duduSkip = '1';
    v.play().catch(() => {});
  });
}, true);
