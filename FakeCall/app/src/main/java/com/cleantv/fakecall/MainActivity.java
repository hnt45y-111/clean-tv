package com.cleantv.fakecall;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.AssetFileDescriptor;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.util.Locale;

/** «اتصل بي»: the page (assets/index.html) is the whole app; this host gives it a voice —
 *  a recorded clip from assets/voices/ when one exists, otherwise the device's text-to-speech. */
public class MainActivity extends Activity {
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private MediaPlayer player;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#120B24"));
        getWindow().setNavigationBarColor(Color.parseColor("#120B24"));
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tts = new TextToSpeech(this, st -> ttsReady = st == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { done(id); }
            @Override public void onError(String id) { done(id); }
        });
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#120B24"));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient());
        web.loadUrl("file:///android_asset/index.html");
    }

    private void done(final String id) {
        runOnUiThread(() -> web.evaluateJavascript("window.onSpoken&&window.onSpoken('" + id.replaceAll("[^A-Za-z0-9_]", "") + "')", null));
    }

    private void stopAll() {
        if (tts != null) tts.stop();
        if (player != null) { try { player.stop(); } catch (Throwable t) {} player.release(); player = null; }
    }

    public class Bridge {
        /** Is there a recorded clip for this line? (assets/voices/<key>.mp3 or .ogg) */
        @JavascriptInterface public String clipFile(String key) {
            if (!key.matches("[A-Za-z0-9_]+")) return "";
            for (String ext : new String[]{".mp3", ".ogg", ".m4a", ".wav"}) {
                try { getAssets().openFd("voices/" + key + ext).close(); return key + ext; } catch (Throwable t) { /* next */ }
            }
            return "";
        }
        /** Speak one line: the clip if given, else TTS in lang ("ar"/"en") with the character's pitch and rate. */
        @JavascriptInterface public void speak(final String id, final String text, final String lang, final float pitch, final float rate, final String clip) {
            runOnUiThread(() -> {
                stopAll();
                if (clip != null && clip.length() > 0) {
                    try {
                        AssetFileDescriptor fd = getAssets().openFd("voices/" + clip);
                        player = new MediaPlayer();
                        player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                        player.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
                        fd.close();
                        player.setOnCompletionListener(m -> done(id));
                        player.setOnErrorListener((m, w, e) -> { done(id); return true; });
                        player.prepare();
                        player.start();
                        return;
                    } catch (Throwable t) { /* fall back to TTS */ }
                }
                if (!ttsReady) { done(id); return; }
                int r = tts.setLanguage("ar".equals(lang) ? new Locale("ar") : Locale.US);
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) { done(id); return; }
                tts.setPitch(pitch);
                tts.setSpeechRate(rate);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
            });
        }
        /** Does the device have a voice for this language? */
        @JavascriptInterface public boolean hasVoice(String lang) {
            if (!ttsReady) return false;
            int r = tts.isLanguageAvailable("ar".equals(lang) ? new Locale("ar") : Locale.US);
            return r >= TextToSpeech.LANG_AVAILABLE;
        }
        @JavascriptInterface public void stop() { runOnUiThread(MainActivity.this::stopAll); }
        @JavascriptInterface public void quit() { runOnUiThread(MainActivity.this::finish); }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?window.onBack():false", v -> { if (!"true".equals(v)) finish(); });
    }

    @Override protected void onPause() { super.onPause(); stopAll(); }

    @Override protected void onDestroy() {
        stopAll();
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }
}
