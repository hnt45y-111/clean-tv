package com.cleantv.excelaty;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import com.cleantv.excelaty.core.Arabic;
import com.cleantv.excelaty.core.Engine;
import com.cleantv.excelaty.core.Im;
import com.cleantv.excelaty.core.Reader;
import com.cleantv.excelaty.core.Table;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.ObjectInputStream;
import java.io.ObjectOutputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/** «اكسلاتي»: a picture of a table becomes a real table. The page (index.html) shows it, the engine in core/ does the work, and nothing leaves the phone. */
public class MainActivity extends Activity {
    private static final int CAMERA = 1, PICK = 2, SAVE = 3;
    private int longest = 3200;                    // of a picture's sides, in pixels
    private WebView web; private boolean ready; private Uri waiting; private File toSave;
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private volatile Im im; private volatile double[][] found; private volatile Table table; private volatile Bitmap flat; private boolean small;
    /** every request gets a number; a newer one, or «إلغاء», ends the older ones */
    private final AtomicInteger job = new AtomicInteger(); private Reader reader;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); long mb = Runtime.getRuntime().maxMemory() >> 20; Engine.memory(mb); if (mb < 240) longest = 2400; getWindow().setStatusBarColor(Color.parseColor("#15181B")); getWindow().setNavigationBarColor(Color.parseColor("#15181B"));
        web = new WebView(this); web.setBackgroundColor(Color.parseColor("#15181B")); setContentView(web); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setAllowFileAccess(true); s.setTextZoom(100); s.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(), "Native"); web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() { @Override public void onPageFinished(WebView v, String u) { ready = true; if (waiting != null) { Uri w = waiting; waiting = null; take(w); } } @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return true; } });
        shared(getIntent()); web.loadUrl("file:///android_asset/index.html");
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); shared(i); }
    @SuppressWarnings("deprecation") private void shared(Intent i) { if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return; try { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) take(u); } catch (Exception e) { say("ما گدرت أفتح الصورة"); } i.setAction(Intent.ACTION_MAIN); }
    @Override public void onBackPressed() { web.evaluateJavascript("window.App&&App.back()?1:0", v -> { if (!"1".equals(v)) moveTaskToBack(true); }); }
    @Override protected void onDestroy() { super.onDestroy(); job.incrementAndGet(); work.shutdownNow(); }

    private boolean over(int mine) { return mine != job.get(); }
    private void fail(int mine, String t) { if (!over(mine)) js("fail", JSONObject.quote(t)); }
    private void js(String f, String a) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.App&&App." + f + "(" + a + ")", null); }); }
    private void say(String t) { runOnUiThread(() -> Toast.makeText(this, t, Toast.LENGTH_LONG).show()); }

    // ---------- the picture ----------
    private void take(Uri u) {
        if (!ready) { waiting = u; return; }      // the page is still opening: it is taken right after
        int mine = job.incrementAndGet(); js("wait", "'open'"); work.execute(() -> {
            if (over(mine)) return; try { im = null; System.gc(); im = decode(u); found = Engine.corners(im); if (!over(mine)) picture(); }
            catch (OutOfMemoryError e) { fail(mine, "الصورة كلش كبيرة على ذاكرة الموبايل"); } catch (Exception e) { fail(mine, "ما گدرت أفتح هاي الصورة"); }
        });
    }
    private Im decode(Uri u) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; try (InputStream in = getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, o); } int big = Math.max(o.outWidth, o.outHeight); if (big <= 0) throw new Exception("no picture");
        o = new BitmapFactory.Options(); o.inSampleSize = 1; while (big / (o.inSampleSize * 2) >= longest - 200) o.inSampleSize *= 2; Bitmap b; try (InputStream in = getContentResolver().openInputStream(u)) { b = BitmapFactory.decodeStream(in, null, o); } if (b == null) throw new Exception("no picture");
        int turn = 0; boolean flip = false; try (InputStream in = getContentResolver().openInputStream(u)) { int e = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1); turn = e == 3 || e == 4 ? 180 : e == 6 || e == 7 ? 90 : e == 5 || e == 8 ? 270 : 0; flip = e == 2 || e == 4 || e == 5 || e == 7; } catch (Exception | NoClassDefFoundError e) { /* a picture without this note stands upright */ }
        double k = Math.min(1, longest / (double) Math.max(b.getWidth(), b.getHeight())); int w = (int) Math.round(b.getWidth() * k), h = (int) Math.round(b.getHeight() * k); boolean side = turn == 90 || turn == 270; Bitmap c = Bitmap.createBitmap(side ? h : w, side ? w : h, Bitmap.Config.ARGB_8888); Matrix m = new Matrix(); m.postScale((float) (w / (double) b.getWidth()), (float) (h / (double) b.getHeight())); m.postTranslate(-w / 2f, -h / 2f); if (flip) m.postScale(-1, 1); m.postRotate(turn); m.postTranslate(c.getWidth() / 2f, c.getHeight() / 2f);
        Canvas z = new Canvas(c); z.drawColor(Color.WHITE); z.drawBitmap(b, m, new Paint(Paint.FILTER_BITMAP_FLAG)); b.recycle(); Im o2 = image(c); c.recycle(); return o2;
    }
    private static Im image(Bitmap b) { int w = b.getWidth(), h = b.getHeight(); int[] p = new int[w * h]; b.getPixels(p, 0, w, 0, 0, w, h); return new Im(w, h, p); }
    private static String data(Bitmap b, boolean jpeg) { ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(jpeg ? Bitmap.CompressFormat.JPEG : Bitmap.CompressFormat.PNG, 86, o); return "data:image/" + (jpeg ? "jpeg" : "png") + ";base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP); }
    private void picture() throws Exception {
        Im m = im; Bitmap b = Bitmap.createBitmap(m.p, m.w, m.h, Bitmap.Config.ARGB_8888); double k = Math.min(1, 1600.0 / Math.max(m.w, m.h)); Bitmap s = k < 1 ? Bitmap.createScaledBitmap(b, (int) Math.round(m.w * k), (int) Math.round(m.h * k), true) : b;
        JSONObject o = new JSONObject().put("w", m.w).put("h", m.h).put("url", data(s, true)); if (found != null) { JSONArray q = new JSONArray(); for (double[] c : found) q.put(new JSONArray().put(c[0]).put(c[1])); o.put("q", q); } js("picture", o.toString());
    }

    // ---------- the table ----------
    private Reader reader() throws Exception { if (reader == null) reader = new Reader(asset("read/ar.onnx"), new String(asset("read/ar.txt"), "UTF-8"), asset("read/digits.onnx")); return reader; }
    private byte[] asset(String n) throws Exception { try (InputStream in = getAssets().open(n)) { ByteArrayOutputStream o = new ByteArrayOutputStream(1 << 20); byte[] b = new byte[1 << 16]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); return o.toByteArray(); } }
    private void make(double[][] q, boolean auto) { int mine = job.incrementAndGet(); work.execute(() -> make(q, auto, mine)); }
    private void make(double[][] q, boolean auto, int mine) {
        if (over(mine)) return; if (im == null || q == null) { fail(mine, "افتح الصورة من جديد"); return; }
        try {
            long[] last = {0}; Engine.Made m = Engine.make(im, q, auto, reader(), (what, d, n) -> { if (over(mine)) throw new IllegalStateException("stopped"); long t = System.currentTimeMillis(); if (n == 0 || d == n || t - last[0] > 120) { last[0] = t; js("step", JSONObject.quote(what) + "," + d + "," + n); } });
            if (over(mine)) return; if (m == null) { fail(mine, "ما لقيت جدول بين هاي الزوايا"); return; } flat = Bitmap.createBitmap(m.flat.p, m.flat.w, m.flat.h, Bitmap.Config.ARGB_8888); table = m.table; js("table", table.json()); keep(true);
        } catch (OutOfMemoryError e) { if (small) fail(mine, "ذاكرة الموبايل ما كفت، جرّب صورة أصغر"); else { small = true; Engine.memory(100); make(q, auto, mine); } }
        catch (Throwable e) { fail(mine, "صار خلل وأنا أحوّل الجدول: " + e.getClass().getSimpleName()); }
    }
    /** the last table stays on the phone, so that it can be continued later */
    private void keep(boolean picture) { try { try (ObjectOutputStream o = new ObjectOutputStream(new FileOutputStream(new File(getFilesDir(), "last.table")))) { o.writeObject(table); } if (picture && flat != null) try (OutputStream o = new FileOutputStream(new File(getFilesDir(), "last.jpg"))) { flat.compress(Bitmap.CompressFormat.JPEG, 88, o); } } catch (Exception e) { /* only a convenience */ } }

    // ---------- files ----------
    private File write(boolean word, String name) throws Exception {
        StringBuilder ok = new StringBuilder(); for (char c : String.valueOf(name).toCharArray()) ok.append(c < 32 || "\\/:*?\"<>|".indexOf(c) >= 0 ? ' ' : c); name = ok.toString().trim(); if (name.isEmpty() || name.startsWith(".")) name = "جدول"; if (name.length() > 80) name = name.substring(0, 80); File d = Out.dir(this); File[] old = d.listFiles(); if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600000) f.delete();      // another app may still be reading a fresh one
        File f = new File(d, name + (word ? ".docx" : ".xlsx")); try (OutputStream o = new FileOutputStream(f)) { Engine.save(table, word, o); } return f;
    }
    private static void copy(File f, OutputStream o) throws Exception { try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[1 << 16]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); } }
    private void save(boolean word, String name) throws Exception {
        File f = write(word, name); String mime = word ? Out.DOCX : Out.XLSX;
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName()); v.put(MediaStore.MediaColumns.MIME_TYPE, mime); v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/اكسلاتي"); Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u == null) throw new Exception("no place"); try (OutputStream o = getContentResolver().openOutputStream(u)) { copy(f, o); } js("saved", JSONObject.quote("انحفظ بالتنزيلات، بمجلد «اكسلاتي»"));
        } else { toSave = f; Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, f.getName()); runOnUiThread(() -> { try { startActivityForResult(i, SAVE); } catch (Exception e) { say("ما گدرت أفتح مكان الحفظ"); } }); }
    }

    @Override protected void onActivityResult(int code, int ok, Intent d) {
        super.onActivityResult(code, ok, d); if (ok != RESULT_OK) return;
        if (code == CAMERA) { File f = new File(Out.dir(this), "shot.jpg"); if (f.length() > 0) take(Uri.fromFile(f)); else say("الكاميرا ما رجّعت صورة"); }
        else if (code == PICK && d != null && d.getData() != null) take(d.getData());
        else if (code == SAVE && d != null && d.getData() != null && toSave != null) { File f = toSave; Uri u = d.getData(); work.execute(() -> { try (OutputStream o = getContentResolver().openOutputStream(u)) { copy(f, o); js("saved", JSONObject.quote("انحفظ الملف")); } catch (Exception e) { say("ما انحفظ الملف"); } }); }
    }

    /** what the page can ask for */
    final class Bridge {
        @JavascriptInterface public void camera() { runOnUiThread(() -> { try { File f = new File(Out.dir(MainActivity.this), "shot.jpg"); f.delete(); f.createNewFile(); Uri u = Out.uri(f); Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u)); startActivityForResult(i, CAMERA); } catch (Exception e) { say("ما لقيت تطبيق كاميرا بالموبايل"); } }); }
        @JavascriptInterface public void pick() { runOnUiThread(() -> { try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK); } catch (Exception e) { say("ما لقيت تطبيق صور بالموبايل"); } }); }
        @JavascriptInterface public void stop() { job.incrementAndGet(); }
        @JavascriptInterface public String licences() { try { return new String(asset("licences.txt"), "UTF-8"); } catch (Exception e) { return ""; } }
        @JavascriptInterface public void turn() { int mine = job.incrementAndGet(); js("wait", "'open'"); work.execute(() -> { if (over(mine)) return; try { im = im.turn(1); found = Engine.corners(im); if (!over(mine)) picture(); } catch (Throwable e) { fail(mine, "ما گدرت أدوّر الصورة"); } }); }
        /** @param q the four corners, or empty when they were not moved */
        @JavascriptInterface public void make(String q) { try { if (q == null || q.isEmpty()) { MainActivity.this.make(found, true); return; } JSONArray a = new JSONArray(q); double[][] c = new double[4][]; for (int i = 0; i < 4; i++) c[i] = new double[]{a.getJSONArray(i).getDouble(0), a.getJSONArray(i).getDouble(1)}; MainActivity.this.make(c, false); } catch (Exception e) { fail(job.get(), "الزوايا مو واضحة"); } }
        @JavascriptInterface public boolean hasLast() { return new File(getFilesDir(), "last.table").length() > 0; }
        @JavascriptInterface public void last() { int mine = job.incrementAndGet(); js("wait", "'last'"); work.execute(() -> { if (over(mine)) return; try (ObjectInputStream in = new ObjectInputStream(new FileInputStream(new File(getFilesDir(), "last.table")))) { table = (Table) in.readObject(); flat = BitmapFactory.decodeFile(new File(getFilesDir(), "last.jpg").getPath()); js("table", table.json()); } catch (Throwable e) { new File(getFilesDir(), "last.table").delete(); fail(mine, "آخر جدول ما ينفتح"); } }); }
        /** the piece of the picture a cell was read from */
        @JavascriptInterface public String cell(int i) { try { Table.Cell c = table.cells.get(i); Bitmap f = flat; int m = 6, x = Math.max(0, c.box[0] - m), y = Math.max(0, c.box[1] - m), r = Math.min(f.getWidth(), c.box[2] + m), b = Math.min(f.getHeight(), c.box[3] + m); return data(Bitmap.createBitmap(f, x, y, Math.max(1, r - x), Math.max(1, b - y)), true); } catch (Throwable e) { return ""; } }
        /** the straightened picture, cut to the table */
        @JavascriptInterface public String flat() { try { Bitmap f = flat; int x = f.getWidth(), y = f.getHeight(), r = 0, b = 0; for (Table.Cell c : table.cells) { x = Math.min(x, c.box[0]); y = Math.min(y, c.box[1]); r = Math.max(r, c.box[2]); b = Math.max(b, c.box[3]); } x = Math.max(0, x); y = Math.max(0, y); f = Bitmap.createBitmap(f, x, y, Math.min(f.getWidth(), r) - x, Math.min(f.getHeight(), b) - y); double k = Math.min(1, 1600.0 / f.getWidth()); return data(k < 1 ? Bitmap.createScaledBitmap(f, 1600, (int) Math.round(f.getHeight() * k), true) : f, true); } catch (Throwable e) { return ""; } }
        /** one changed cell */
        @JavascriptInterface public void set(int i, String text, boolean bold, String al, String fill, String ink) { try { Table.Cell c = table.cells.get(i); if (!c.text.equals(text)) c.wide = 0; c.text = text.trim(); c.right = Arabic.right(c.text, c.right); c.bold = bold; c.al = al; c.fill = Integer.parseInt(fill, 16); c.ink = Integer.parseInt(ink, 16); c.doubt = false; work.execute(() -> keep(false)); } catch (Exception e) { /* the page only sends cells it was given */ } }
        @JavascriptInterface public void save(boolean word, String name) { work.execute(() -> { try { MainActivity.this.save(word, name); } catch (Throwable e) { say("ما انحفظ الملف"); } }); }
        @JavascriptInterface public void share(boolean word, String name) { send(word, name, true); }
        @JavascriptInterface public void open(boolean word, String name) { send(word, name, false); }
        private void send(boolean word, String name, boolean share) { work.execute(() -> { try { Uri u = Out.uri(write(word, name)); String m = word ? Out.DOCX : Out.XLSX; Intent i = share ? new Intent(Intent.ACTION_SEND).setType(m).putExtra(Intent.EXTRA_STREAM, u) : new Intent(Intent.ACTION_VIEW).setDataAndType(u, m); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); i.setClipData(ClipData.newRawUri("", u)); runOnUiThread(() -> { try { startActivity(share ? Intent.createChooser(i, "شارك الملف").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) : i); } catch (Exception e) { say("ما عندك تطبيق يفتح هذا الملف، احفظه أو شاركه"); } }); } catch (Throwable e) { say("ما طلع الملف"); } }); }
    }
}
