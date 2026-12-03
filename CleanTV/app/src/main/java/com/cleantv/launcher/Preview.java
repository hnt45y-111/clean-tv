package com.cleantv.launcher;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Outline;
import android.view.TextureView;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;

import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;

import org.json.JSONObject;

/**
 * «قنواتي» → بث مباشر: the channel under the focus plays by itself in the preview box of the page.
 * A small native player sits exactly over the box (the page gives its place as fractions of the screen),
 * so every kind of stream plays the same as in the full player. OK on the channel opens the full player.
 */
final class Preview {
    private static final String UA = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 Chrome/120 Safari/537.36";
    private final Activity act;
    private FrameLayout box;
    private TextureView tex;
    private ExoPlayer player;
    private DefaultHttpDataSource.Factory http;
    private String cur = "";

    Preview(Activity a) { act = a; }

    /** {u, ua, r, x, y, w, h, rad}: x / y / w / h are fractions of the screen, rad the corner radius as a fraction of the width */
    void play(final String json) {
        act.runOnUiThread(new Runnable() { public void run() {
            try {
                JSONObject o = new JSONObject(json);
                final String u = o.optString("u");
                if (u.length() == 0) { stop(); return; }
                ViewGroup root = act.findViewById(android.R.id.content);
                int W = root.getWidth(), H = root.getHeight();
                if (W <= 0 || H <= 0) return;
                if (box == null) {
                    box = new FrameLayout(act);
                    box.setBackgroundColor(Color.BLACK);
                    tex = new TextureView(act);
                    box.addView(tex, new FrameLayout.LayoutParams(-1, -1));
                    root.addView(box, new FrameLayout.LayoutParams(1, 1));
                }
                final float rad = (float) o.optDouble("rad", 0.006) * W;
                box.setOutlineProvider(new ViewOutlineProvider() { @Override public void getOutline(View v, Outline ol) { ol.setRoundRect(0, 0, v.getWidth(), v.getHeight(), rad); } });
                box.setClipToOutline(true);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.round((float) o.optDouble("w") * W), Math.round((float) o.optDouble("h") * H));
                lp.leftMargin = Math.round((float) o.optDouble("x") * W); lp.topMargin = Math.round((float) o.optDouble("y") * H);
                lp.gravity = android.view.Gravity.TOP | android.view.Gravity.LEFT;
                box.setLayoutParams(lp);
                box.setVisibility(View.VISIBLE);
                if (player == null) {
                    http = new DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true).setConnectTimeoutMs(10000).setReadTimeoutMs(10000).setUserAgent(UA);
                    player = new ExoPlayer.Builder(act).setMediaSourceFactory(new DefaultMediaSourceFactory(act).setDataSourceFactory(http)).build();
                    player.setVideoTextureView(tex);
                    player.addListener(new Player.Listener() {
                        @Override public void onPlaybackStateChanged(int s) {
                            if (s == Player.STATE_READY && player != null) {
                                Format f = player.getVideoFormat();
                                String q = f == null || f.height <= 0 ? "" : (f.height >= 2000 ? "4K" : f.height >= 1000 ? "FHD" : f.height >= 700 ? "HD" : "SD") + (f.frameRate > 0 ? " · " + Math.round(f.frameRate) + "fps" : "");
                                MainActivity.js("window.__pvState && window.__pvState('ok'," + JSONObject.quote(q) + ")");
                            } else if (s == Player.STATE_BUFFERING) MainActivity.js("window.__pvState && window.__pvState('load','')");
                        }
                        @Override public void onPlayerError(PlaybackException e) { MainActivity.js("window.__pvState && window.__pvState('err','')"); }
                    });
                }
                if (u.equals(cur)) return;
                cur = u;
                java.util.Map<String, String> hd = new java.util.HashMap<>();
                if (o.optString("r").length() > 0) hd.put("Referer", o.optString("r"));
                http.setDefaultRequestProperties(hd);
                http.setUserAgent(o.optString("ua").length() > 0 ? o.optString("ua") : UA);
                player.setMediaItem(MediaItem.fromUri(u));
                player.prepare();
                player.setPlayWhenReady(true);
            } catch (Throwable ignored) { }
        } });
    }

    void stop() {
        act.runOnUiThread(new Runnable() { public void run() {
            cur = "";
            if (player != null) { try { player.release(); } catch (Throwable ignored) { } player = null; }
            if (box != null) box.setVisibility(View.GONE);
        } });
    }
}
