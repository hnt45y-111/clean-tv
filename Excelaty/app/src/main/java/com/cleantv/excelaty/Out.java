package com.cleantv.excelaty;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Lends one file at a time to another app: the finished table when it is shared or opened, and an empty file to the camera for its picture. */
public class Out extends ContentProvider {
    static final String XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    static File dir(Context c) { File d = new File(c.getCacheDir(), "out"); d.mkdirs(); return d; }
    static Uri uri(File f) { return new Uri.Builder().scheme("content").authority("com.cleantv.excelaty.out").appendPath(f.getName()).build(); }
    private File file(Uri u) throws FileNotFoundException { String n = u.getLastPathSegment(); if (n == null || n.contains("/") || n.contains("..")) throw new FileNotFoundException(); return new File(dir(getContext()), n); }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { String n = String.valueOf(u.getLastPathSegment()); return n.endsWith(".xlsx") ? XLSX : n.endsWith(".docx") ? DOCX : "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.parseMode(mode)); }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        try { File f = file(u); String[] c = p == null ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : p; Object[] v = new Object[c.length]; for (int i = 0; i < c.length; i++) v[i] = OpenableColumns.DISPLAY_NAME.equals(c[i]) ? f.getName() : OpenableColumns.SIZE.equals(c[i]) ? f.length() : null; MatrixCursor m = new MatrixCursor(c); m.addRow(v); return m; } catch (FileNotFoundException e) { return null; }
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
