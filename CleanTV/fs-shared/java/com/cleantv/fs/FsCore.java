package com.cleantv.fs;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Matrix;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.media.ExifInterface;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.MimeTypeMap;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** «مدير الملفات»: everything the screen and the phone app do with files (the same code on both). Every answer is JSON. */
public final class FsCore {
    public final Context ctx;
    public FsCore(Context c) { ctx = c.getApplicationContext(); }

    public SharedPreferences prefs() { return ctx.getSharedPreferences("cleanfiles", Context.MODE_PRIVATE); }

    /* ================================================================ permissions */
    public boolean allAccess() {
        if (Build.VERSION.SDK_INT >= 30) return Environment.isExternalStorageManager();
        return ctx.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
            && (Build.VERSION.SDK_INT >= 29 || ctx.checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED);
    }
    public boolean mediaAccess() {
        if (allAccess()) return true;
        if (Build.VERSION.SDK_INT >= 33) return ctx.checkSelfPermission("android.permission.READ_MEDIA_IMAGES") == PackageManager.PERMISSION_GRANTED
            || ctx.checkSelfPermission("android.permission.READ_MEDIA_VIDEO") == PackageManager.PERMISSION_GRANTED;
        return ctx.checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }
    /** «اسمح بالوصول لكل الملفات»: the system page for this app (Android 11+), or the old storage permission */
    public void askAll(Activity a) {
        if (Build.VERSION.SDK_INT >= 30) {
            try { a.startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + ctx.getPackageName()))); return; } catch (Throwable ignored) { }
            try { a.startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)); return; } catch (Throwable ignored) { }
            try { a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()))); return; } catch (Throwable ignored) { }
        }
        askMedia(a);
    }
    public void askMedia(Activity a) {
        try {
            if (Build.VERSION.SDK_INT >= 33) a.requestPermissions(new String[]{"android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_AUDIO"}, 7701);
            else a.requestPermissions(new String[]{Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE}, 7701);
        } catch (Throwable ignored) { }
    }

    /* ================================================================ kinds */
    static final Set<String> VID = set("mp4", "mkv", "avi", "mov", "webm", "ts", "m4v", "3gp", "flv", "wmv", "mpg", "mpeg", "m2ts", "vob");
    static final Set<String> AUD = set("mp3", "m4a", "aac", "flac", "wav", "ogg", "opus", "wma", "amr", "mka");
    static final Set<String> IMG = set("jpg", "jpeg", "png", "gif", "webp", "bmp", "heic", "heif");
    static final Set<String> DOC = set("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "rtf", "odt", "ods", "csv", "epub", "md", "json", "xml", "html", "htm");
    static final Set<String> ARC = set("zip", "rar", "7z", "tar", "gz", "bz2", "xz");
    static Set<String> set(String... a) { Set<String> s = new HashSet<>(); for (String x : a) s.add(x); return s; }
    public static String ext(String n) { int i = n.lastIndexOf('.'); return i < 0 ? "" : n.substring(i + 1).toLowerCase(Locale.ROOT); }
    public static String kind(String n) {
        String e = ext(n);
        if (VID.contains(e)) return "video"; if (AUD.contains(e)) return "audio"; if (IMG.contains(e)) return "image";
        if (e.equals("apk") || e.equals("apks") || e.equals("xapk")) return "apk"; if (DOC.contains(e)) return "doc"; if (ARC.contains(e)) return "zip";
        return "file";
    }
    public static String mime(String n) {
        String e = ext(n);
        if (e.equals("apk")) return "application/vnd.android.package-archive";
        if (e.equals("mkv")) return "video/x-matroska"; if (e.equals("ts")) return "video/mp2t";
        String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(e);
        if (m != null) return m;
        String k = kind(n);
        return k.equals("video") ? "video/*" : k.equals("audio") ? "audio/*" : k.equals("image") ? "image/*" : "application/octet-stream";
    }

    /* ================================================================ storage */
    public JSONArray roots() {
        JSONArray out = new JSONArray(); Set<String> seen = new HashSet<>();
        try {
            StorageManager sm = (StorageManager) ctx.getSystemService(Context.STORAGE_SERVICE);
            List<StorageVolume> vs = sm.getStorageVolumes(); int usb = 0;
            for (StorageVolume v : vs) {
                if (!Environment.MEDIA_MOUNTED.equals(v.getState()) && !Environment.MEDIA_MOUNTED_READ_ONLY.equals(v.getState())) continue;
                File d = volDir(v); if (d == null || !seen.add(d.getAbsolutePath())) continue;
                String k = v.isPrimary() ? "int" : "usb";
                String n = v.isPrimary() ? "" : String.valueOf(v.getDescription(ctx));
                out.put(rootJson(k + (k.equals("usb") ? usb++ : 0), k, n, d));
            }
        } catch (Throwable ignored) { }
        if (out.length() == 0) { try { out.put(rootJson("int0", "int", "", Environment.getExternalStorageDirectory())); } catch (Throwable ignored) { } }
        return out;
    }
    static File volDir(StorageVolume v) {
        try { if (Build.VERSION.SDK_INT >= 30) return v.getDirectory(); } catch (Throwable ignored) { }
        try { return (File) v.getClass().getMethod("getPathFile").invoke(v); } catch (Throwable ignored) { }
        try { return new File((String) v.getClass().getMethod("getPath").invoke(v)); } catch (Throwable ignored) { }
        return null;
    }
    JSONObject rootJson(String id, String k, String n, File d) throws Exception {
        JSONObject o = new JSONObject().put("id", id).put("kind", k).put("n", n).put("p", d.getAbsolutePath());
        try { StatFs s = new StatFs(d.getPath()); long t = s.getTotalBytes(), f = s.getAvailableBytes(); o.put("total", t).put("used", t - f); } catch (Throwable ignored) { }
        return o;
    }
    /** the storage a path lives on (its top folder) */
    public File rootOf(File f) {
        String p = f.getAbsolutePath(), best = "";
        JSONArray r = roots();
        for (int i = 0; i < r.length(); i++) { String q = r.optJSONObject(i).optString("p"); if ((p.equals(q) || p.startsWith(q + "/")) && q.length() > best.length()) best = q; }
        return best.length() > 0 ? new File(best) : Environment.getExternalStorageDirectory();
    }

    /* ================================================================ folders */
    public JSONObject list(String path, boolean hidden) throws Exception {
        File d = new File(path); JSONObject o = new JSONObject().put("p", d.getAbsolutePath());
        File[] fs = d.listFiles();
        if (fs == null) return o.put("err", d.exists() ? "denied" : "missing").put("items", new JSONArray());
        JSONArray a = new JSONArray();
        for (File f : fs) {
            String n = f.getName();
            if (!hidden && n.startsWith(".")) continue;
            a.put(entry(f, hidden));
        }
        return o.put("items", a);
    }
    JSONObject entry(File f, boolean hidden) throws Exception {
        JSONObject e = new JSONObject().put("n", f.getName()).put("p", f.getAbsolutePath()).put("t", f.lastModified());
        if (f.isDirectory()) {
            String[] c = f.list(); int k = 0;
            if (c != null) for (String x : c) if (hidden || !x.startsWith(".")) k++;
            e.put("d", 1).put("c", k);
        } else e.put("s", f.length()).put("k", kind(f.getName()));
        return e;
    }
    /** folder sizes for the cards («12 عنصر • 1.2 GB»): walked with a budget so a huge folder never blocks the screen */
    public JSONObject sizes(JSONArray ps) throws Exception {
        JSONObject o = new JSONObject();
        for (int i = 0; i < ps.length(); i++) { long[] b = {0, 6000}; walkSize(new File(ps.getString(i)), b, 0); o.put(ps.getString(i), new JSONArray().put(b[0]).put(b[1] <= 0 ? 1 : 0)); }
        return o;
    }
    void walkSize(File d, long[] b, int depth) {
        File[] fs = d.listFiles(); if (fs == null) return;
        for (File f : fs) { if (--b[1] <= 0) return; if (f.isDirectory()) { if (depth < 12) walkSize(f, b, depth + 1); } else b[0] += f.length(); }
    }
    public JSONArray search(String root, String q, int max) throws Exception {
        JSONArray out = new JSONArray(); String ql = q.toLowerCase(Locale.ROOT);
        int[] budget = {40000};
        searchIn(new File(root), ql, out, max, budget, 0);
        return out;
    }
    void searchIn(File d, String q, JSONArray out, int max, int[] budget, int depth) throws Exception {
        File[] fs = d.listFiles(); if (fs == null) return;
        for (File f : fs) {
            if (out.length() >= max || --budget[0] <= 0) return;
            String n = f.getName(); if (n.startsWith(".")) continue;
            if (n.toLowerCase(Locale.ROOT).contains(q)) out.put(entry(f, false));
            if (f.isDirectory() && depth < 10 && !n.equals("Android")) searchIn(f, q, out, max, budget, depth + 1);
        }
    }

    /* ================================================================ categories and recent files (the media index) */
    static final String DOC_SEL = "(" + MediaStore.Files.FileColumns.MIME_TYPE + " IN ('application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','text/plain','application/rtf','text/csv','application/epub+zip'))";
    static final String APK_SEL = "(" + MediaStore.Files.FileColumns.DATA + " LIKE '%.apk')";
    Uri filesUri() { return MediaStore.Files.getContentUri("external"); }
    String[] catQuery(String c) {
        String mt = MediaStore.Files.FileColumns.MEDIA_TYPE;
        switch (c) {
            case "video": return new String[]{mt + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO};
            case "image": return new String[]{mt + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE};
            case "audio": return new String[]{mt + "=" + MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO};
            case "apk": return new String[]{APK_SEL};
            default: return new String[]{DOC_SEL};
        }
    }
    int count(String sel) {
        try (Cursor c = ctx.getContentResolver().query(filesUri(), new String[]{MediaStore.Files.FileColumns._ID}, sel + " AND " + MediaStore.Files.FileColumns.DATA + " NOT LIKE '%/.%'", null, null)) { return c == null ? 0 : c.getCount(); }
        catch (Throwable t) { return 0; }
    }
    public JSONObject cats() throws Exception {
        JSONObject o = new JSONObject();
        for (String c : new String[]{"video", "apk", "image", "audio", "doc"}) o.put(c, count(catQuery(c)[0]));
        return o;
    }
    JSONArray query(String sel, int limit) throws Exception {
        JSONArray out = new JSONArray();
        String[] cols = {MediaStore.Files.FileColumns.DATA, MediaStore.Files.FileColumns.SIZE, MediaStore.Files.FileColumns.DATE_MODIFIED};
        try (Cursor c = ctx.getContentResolver().query(filesUri(), cols, sel + " AND " + MediaStore.Files.FileColumns.DATA + " NOT LIKE '%/.%'", null, MediaStore.Files.FileColumns.DATE_MODIFIED + " DESC")) {
            while (c != null && c.moveToNext() && out.length() < limit) {
                String p = c.getString(0); if (p == null) continue;
                File f = new File(p); if (!f.isFile()) continue;
                out.put(new JSONObject().put("n", f.getName()).put("p", p).put("s", c.getLong(1)).put("t", c.getLong(2) * 1000).put("k", kind(f.getName())));
            }
        }
        return out;
    }
    public JSONArray catList(String c, int limit) throws Exception { return query(catQuery(c)[0], limit); }
    public JSONArray recent(int n) throws Exception {
        String mt = MediaStore.Files.FileColumns.MEDIA_TYPE;
        return query("(" + mt + " IN (" + MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO + "," + MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE + "," + MediaStore.Files.FileColumns.MEDIA_TYPE_AUDIO + ") OR " + APK_SEL + ")", n);
    }

    /* ================================================================ thumbnails (cached jpg / png) */
    public File thumb(String path, int size) {
        try {
            File f = new File(path); if (!f.isFile()) return null;
            size = Math.max(64, Math.min(size, 1920));
            String k = kind(f.getName());
            File dir = new File(ctx.getCacheDir(), "fsthumbs"); dir.mkdirs();
            File out = new File(dir, Integer.toHexString((f.getAbsolutePath() + "|" + size + "|" + f.lastModified() + "|" + f.length()).hashCode()) + (k.equals("apk") ? ".png" : ".jpg"));
            if (out.isFile() && out.length() > 0) return out;
            Bitmap b = null;
            if (k.equals("image")) b = image(f, size);
            else if (k.equals("video")) {
                MediaMetadataRetriever r = new MediaMetadataRetriever();
                try { r.setDataSource(f.getAbsolutePath()); b = Build.VERSION.SDK_INT >= 27 ? r.getScaledFrameAtTime(3_000_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, size, size * 9 / 16) : r.getFrameAtTime(3_000_000); }
                finally { try { r.release(); } catch (Throwable ignored) { } }
            } else if (k.equals("audio")) {
                MediaMetadataRetriever r = new MediaMetadataRetriever();
                try { r.setDataSource(f.getAbsolutePath()); byte[] art = r.getEmbeddedPicture(); if (art != null) b = BitmapFactory.decodeByteArray(art, 0, art.length); }
                finally { try { r.release(); } catch (Throwable ignored) { } }
            } else if (k.equals("apk")) {
                PackageManager pm = ctx.getPackageManager(); PackageInfo pi = pm.getPackageArchiveInfo(f.getAbsolutePath(), 0);
                if (pi != null && pi.applicationInfo != null) { pi.applicationInfo.sourceDir = f.getAbsolutePath(); pi.applicationInfo.publicSourceDir = f.getAbsolutePath(); b = toBitmap(pi.applicationInfo.loadIcon(pm), 192); }
            }
            if (b == null) return null;
            if (b.getWidth() > size || b.getHeight() > size) { float s = (float) size / Math.max(b.getWidth(), b.getHeight()); b = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * s)), Math.max(1, Math.round(b.getHeight() * s)), true); }
            try (OutputStream os = new FileOutputStream(out)) { b.compress(k.equals("apk") ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 82, os); }
            return out;
        } catch (Throwable t) { return null; }
    }
    static Bitmap image(File f, int size) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        int s = 1; while (Math.max(o.outWidth, o.outHeight) / (s * 2) >= size) s *= 2;
        o = new BitmapFactory.Options(); o.inSampleSize = s; Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath(), o);
        if (b == null) return null;
        try {
            int r = new ExifInterface(f.getAbsolutePath()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
            int deg = r == 6 ? 90 : r == 3 ? 180 : r == 8 ? 270 : 0;
            if (deg != 0) { Matrix m = new Matrix(); m.postRotate(deg); b = Bitmap.createBitmap(b, 0, 0, b.getWidth(), b.getHeight(), m, true); }
        } catch (Throwable ignored) { }
        return b;
    }
    static Bitmap toBitmap(Drawable d, int px) {
        if (d instanceof BitmapDrawable && ((BitmapDrawable) d).getBitmap() != null) return ((BitmapDrawable) d).getBitmap();
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888); Canvas c = new Canvas(b); d.setBounds(0, 0, px, px); d.draw(c); return b;
    }

    /* ================================================================ apps (APK files) */
    public JSONObject apkInfo(String path) throws Exception {
        JSONObject o = new JSONObject();
        PackageManager pm = ctx.getPackageManager(); PackageInfo pi = pm.getPackageArchiveInfo(path, 0);
        if (pi == null) return o.put("err", "bad");
        ApplicationInfo ai = pi.applicationInfo; ai.sourceDir = path; ai.publicSourceDir = path;
        o.put("label", String.valueOf(ai.loadLabel(pm))).put("pkg", pi.packageName).put("ver", pi.versionName == null ? "" : pi.versionName).put("code", Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
        try { PackageInfo in = pm.getPackageInfo(pi.packageName, 0); o.put("inst", in.versionName == null ? "" : in.versionName).put("instCode", Build.VERSION.SDK_INT >= 28 ? in.getLongVersionCode() : in.versionCode); } catch (Throwable ignored) { }
        return o;
    }
    /** installs an APK (the system asks first); "perm" = the user has to allow this app to install apps */
    public String install(Activity a, String path) {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
                try { a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()))); } catch (Throwable ignored) { }
                return "perm";
            }
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(FsProvider.uri(ctx, new File(path)), "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i); return "ok";
        } catch (Throwable t) { return "fail"; }
    }
    /** opens a file in another app (PDF, Word…) */
    public String open(Activity a, String path) {
        try {
            File f = new File(path);
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(FsProvider.uri(ctx, f), mime(f.getName()));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (i.resolveActivity(ctx.getPackageManager()) == null) return "none";
            a.startActivity(Intent.createChooser(i, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return "ok";
        } catch (Throwable t) { return "none"; }
    }
    public String share(Activity a, JSONArray ps) {
        try {
            ArrayList<Uri> us = new ArrayList<>(); String m = null;
            for (int k = 0; k < ps.length(); k++) { File f = new File(ps.getString(k)); us.add(FsProvider.uri(ctx, f)); String mm = mime(f.getName()); m = m == null ? mm : m.equals(mm) ? m : "*/*"; }
            Intent i = us.size() == 1 ? new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, us.get(0)) : new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, us);
            i.setType(m == null ? "*/*" : m).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            a.startActivity(Intent.createChooser(i, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return "ok";
        } catch (Throwable t) { return "fail"; }
    }

    /* ================================================================ changes */
    static String clean(String n) { return n.replaceAll("[/\\\\:*?\"<>|\\u0000]", "_").trim(); }
    public static File unique(File dir, String name) {
        File f = new File(dir, name); if (!f.exists()) return f;
        String b = name, e = ""; int i = name.lastIndexOf('.'); if (i > 0) { b = name.substring(0, i); e = name.substring(i); }
        for (int k = 1; k < 9999; k++) { f = new File(dir, b + " (" + k + ")" + e); if (!f.exists()) return f; }
        return new File(dir, b + "-" + System.currentTimeMillis() + e);
    }
    public JSONObject mkdir(String dir, String name) throws Exception {
        name = clean(name); if (name.length() == 0) return new JSONObject().put("err", "name");
        File f = unique(new File(dir), name); return new JSONObject().put("ok", f.mkdirs() ? 1 : 0).put("p", f.getAbsolutePath());
    }
    public JSONObject rename(String path, String name) throws Exception {
        name = clean(name); File f = new File(path), g = new File(f.getParentFile(), name);
        if (name.length() == 0 || g.exists()) return new JSONObject().put("err", name.length() == 0 ? "name" : "exists");
        return new JSONObject().put("ok", f.renameTo(g) ? 1 : 0).put("p", g.getAbsolutePath());
    }
    public interface Progress { void at(long done, long total, String name); }
    public JSONObject copy(JSONArray ps, String dest, boolean move, Progress pr) throws Exception {
        File d = new File(dest); d.mkdirs(); long[] tot = {0}; int ok = 0;
        for (int i = 0; i < ps.length(); i++) tot[0] += du(new File(ps.getString(i)));
        long[] done = {0};
        for (int i = 0; i < ps.length(); i++) {
            File s = new File(ps.getString(i));
            if (d.getAbsolutePath().startsWith(s.getAbsolutePath() + "/") || d.getAbsolutePath().equals(s.getAbsolutePath())) continue;
            File t = unique(d, s.getName());
            if (move && s.renameTo(t)) { ok++; done[0] += du(t); if (pr != null) pr.at(done[0], tot[0], s.getName()); continue; }
            if (copyTree(s, t, done, tot[0], pr)) { ok++; if (move) delTree(s); }
        }
        return new JSONObject().put("ok", ok);
    }
    static long du(File f) { if (f.isFile()) return f.length(); long s = 0; File[] c = f.listFiles(); if (c != null) for (File x : c) s += du(x); return s; }
    boolean copyTree(File s, File t, long[] done, long tot, Progress pr) {
        try {
            if (s.isDirectory()) { t.mkdirs(); File[] c = s.listFiles(); boolean ok = true; if (c != null) for (File x : c) ok &= copyTree(x, new File(t, x.getName()), done, tot, pr); return ok; }
            try (InputStream in = new FileInputStream(s); OutputStream out = new FileOutputStream(t)) {
                byte[] b = new byte[131072]; int n; long last = 0;
                while ((n = in.read(b)) > 0) { out.write(b, 0, n); done[0] += n; if (pr != null && done[0] - last > 2_000_000) { last = done[0]; pr.at(done[0], tot, s.getName()); } }
            }
            t.setLastModified(s.lastModified());
            if (pr != null) pr.at(done[0], tot, s.getName());
            return true;
        } catch (Throwable e) { return false; }
    }
    public static boolean delTree(File f) { if (f.isDirectory()) { File[] c = f.listFiles(); if (c != null) for (File x : c) delTree(x); } return f.delete(); }

    /* ---------------- سلة المحذوفات: deleted files wait in a hidden folder on their own storage, so restoring is instant */
    JSONArray trashIdx() { try { return new JSONArray(prefs().getString("trash", "[]")); } catch (Throwable t) { return new JSONArray(); } }
    void trashSave(JSONArray a) { prefs().edit().putString("trash", a.toString()).apply(); }
    public JSONObject del(JSONArray ps, boolean trash) throws Exception {
        int ok = 0; JSONArray idx = trashIdx();
        for (int i = 0; i < ps.length(); i++) {
            File f = new File(ps.getString(i)); if (!f.exists()) continue;
            if (trash) {
                File bin = new File(rootOf(f), ".trash-cleanfiles"); bin.mkdirs();
                String id = Long.toString(System.currentTimeMillis(), 36) + i;
                File t = new File(bin, id + "_" + f.getName());
                long sz = du(f);
                if (f.renameTo(t)) { idx.put(new JSONObject().put("id", id).put("n", f.getName()).put("o", f.getAbsolutePath()).put("p", t.getAbsolutePath()).put("t", System.currentTimeMillis()).put("s", sz).put("d", t.isDirectory() ? 1 : 0)); ok++; continue; }
            }
            if (delTree(f)) ok++;
        }
        if (trash) trashSave(idx);
        return new JSONObject().put("ok", ok);
    }
    public JSONArray trashList() {
        JSONArray a = trashIdx(), out = new JSONArray(), keep = new JSONArray();
        for (int i = 0; i < a.length(); i++) { JSONObject o = a.optJSONObject(i); if (o != null && new File(o.optString("p")).exists()) { out.put(o); keep.put(o); } }
        if (keep.length() != a.length()) trashSave(keep);
        return out;
    }
    public JSONObject trashRestore(JSONArray ids, boolean drop) throws Exception {
        JSONArray a = trashIdx(), keep = new JSONArray(); Set<String> w = new HashSet<>(); int ok = 0;
        for (int i = 0; i < ids.length(); i++) w.add(ids.getString(i));
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i);
            if (!w.contains(o.optString("id")) && !(drop && ids.length() == 0)) { keep.put(o); continue; }
            File f = new File(o.optString("p"));
            if (drop) { if (delTree(f) || !f.exists()) ok++; continue; }
            File back = new File(o.optString("o")); back.getParentFile().mkdirs(); if (back.exists()) back = unique(back.getParentFile(), back.getName());
            if (f.renameTo(back)) ok++; else keep.put(o);
        }
        trashSave(keep);
        return new JSONObject().put("ok", ok);
    }

    /* ================================================================ المنظّف */
    private JSONObject lastScan;
    public JSONObject scan() throws Exception {
        JSONArray apk = new JSONArray(), tmp = new JSONArray(), empty = new JSONArray(), big = new JSONArray();
        long[] sz = new long[4]; int[] budget = {60000};
        PackageManager pm = ctx.getPackageManager();
        JSONArray rs = roots();
        for (int i = 0; i < rs.length(); i++) scanIn(new File(rs.getJSONObject(i).getString("p")), 0, budget, pm, apk, tmp, empty, big, sz);
        long trash = 0; JSONArray tl = trashList(); for (int i = 0; i < tl.length(); i++) trash += tl.getJSONObject(i).optLong("s");
        long cache = du(ctx.getCacheDir());
        JSONObject o = new JSONObject()
            .put("apk", new JSONObject().put("s", sz[0]).put("items", apk))
            .put("tmp", new JSONObject().put("s", sz[1]).put("items", tmp))
            .put("empty", new JSONObject().put("s", 0).put("items", empty))
            .put("big", new JSONObject().put("s", sz[3]).put("items", big))
            .put("trash", new JSONObject().put("s", trash).put("c", tl.length()))
            .put("cache", new JSONObject().put("s", cache));
        lastScan = o;
        return o;
    }
    static final Set<String> TMP = set("tmp", "temp", "log", "bak", "part", "crdownload", "partial", "dmp", "old");
    void scanIn(File d, int depth, int[] budget, PackageManager pm, JSONArray apk, JSONArray tmp, JSONArray empty, JSONArray big, long[] sz) throws Exception {
        File[] fs = d.listFiles(); if (fs == null) return;
        for (File f : fs) {
            if (--budget[0] <= 0) return;
            String n = f.getName();
            if (f.isDirectory()) {
                if (depth == 0 && n.equals("Android")) continue;
                if (n.equals(".trash-cleanfiles")) continue;
                if (n.equals(".thumbnails") || n.equals(".Thumbnails")) { long s = du(f); if (s > 0) { tmp.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", n).put("s", s)); sz[1] += s; } continue; }
                String[] c = f.list();
                if (c != null && c.length == 0 && depth > 0) { empty.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", n)); continue; }
                if (depth < 9 && !n.startsWith(".")) scanIn(f, depth + 1, budget, pm, apk, tmp, empty, big, sz);
                continue;
            }
            long s = f.length(); String e = ext(n);
            if (e.equals("apk")) {
                try {
                    PackageInfo pi = pm.getPackageArchiveInfo(f.getAbsolutePath(), 0);
                    if (pi != null) { PackageInfo in = pm.getPackageInfo(pi.packageName, 0); if (in.versionCode >= pi.versionCode) { apk.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", n).put("s", s)); sz[0] += s; } }
                } catch (Throwable ignored) { }
            } else if (TMP.contains(e)) { tmp.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", n).put("s", s)); sz[1] += s; }
            if (s > 300L * 1024 * 1024 && big.length() < 60) { big.put(new JSONObject().put("p", f.getAbsolutePath()).put("n", n).put("s", s).put("k", kind(n))); sz[3] += s; }
        }
    }
    /** removes the chosen groups of the last scan; answers how much was freed */
    public JSONObject cleanDo(JSONArray groups) throws Exception {
        if (lastScan == null) scan();
        long freed = 0;
        for (int i = 0; i < groups.length(); i++) {
            String g = groups.getString(i);
            if (g.equals("trash")) { JSONArray tl = trashList(); for (int k = 0; k < tl.length(); k++) freed += tl.getJSONObject(k).optLong("s"); trashRestore(new JSONArray(), true); continue; }
            if (g.equals("cache")) { File t = new File(ctx.getCacheDir(), "fsthumbs"); freed += du(t); delTree(t); continue; }
            JSONObject o = lastScan.optJSONObject(g); if (o == null || g.equals("big")) continue;
            JSONArray it = o.optJSONArray("items");
            for (int k = 0; it != null && k < it.length(); k++) { File f = new File(it.getJSONObject(k).getString("p")); long s = du(f); if (delTree(f)) freed += s; }
        }
        lastScan = null;
        return new JSONObject().put("freed", freed);
    }

    /* ================================================================ the one entry for the page and for the other device */
    public Object call(String m, JSONObject a, Progress pr) throws Exception {
        switch (m) {
            case "roots": return roots();
            case "list": return list(a.getString("p"), a.optBoolean("h"));
            case "sizes": return sizes(a.getJSONArray("ps"));
            case "search": return search(a.getString("root"), a.getString("q"), a.optInt("max", 300));
            case "cats": return cats();
            case "catList": return catList(a.getString("c"), a.optInt("max", 600));
            case "recent": return recent(a.optInt("n", 12));
            case "apkInfo": return apkInfo(a.getString("p"));
            case "mkdir": return mkdir(a.getString("d"), a.getString("n"));
            case "rename": return rename(a.getString("p"), a.getString("n"));
            case "copy": return copy(a.getJSONArray("ps"), a.getString("d"), a.optBoolean("move"), pr);
            case "del": return del(a.getJSONArray("ps"), a.optBoolean("trash", true));
            case "trashList": return trashList();
            case "trashRestore": return trashRestore(a.optJSONArray("ids") == null ? new JSONArray() : a.getJSONArray("ids"), a.optBoolean("drop"));
            case "scan": return scan();
            case "clean": return cleanDo(a.getJSONArray("g"));
            case "perm": return new JSONObject().put("all", allAccess()).put("media", mediaAccess());
            default: throw new IllegalArgumentException("unknown " + m);
        }
    }
    /** what a paired device may ask for over the network (no cleaning of this device's junk from far away) */
    public static boolean remoteOk(String m) {
        return m.equals("roots") || m.equals("list") || m.equals("sizes") || m.equals("search") || m.equals("cats") || m.equals("catList") || m.equals("recent")
            || m.equals("apkInfo") || m.equals("mkdir") || m.equals("rename") || m.equals("del") || m.equals("copy");
    }

    public static ContentResolver cr(Context c) { return c.getContentResolver(); }
}
