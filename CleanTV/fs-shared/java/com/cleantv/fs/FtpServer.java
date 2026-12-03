package com.cleantv.fs;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * FTP for computers on the same Wi-Fi (Windows: ftp://<ip>:2121 in the file explorer, or FileZilla).
 * User: any name, password: the device's 6-digit code. The top folder lists the storages (Internal, USB1…).
 */
final class FtpServer extends Thread {
    static final int PORT = 2121;
    private final FsServer fs;
    private FtpServer(FsServer f) { super("cleanfiles-ftp"); fs = f; setDaemon(true); }
    static void start(FsServer f) { new FtpServer(f).start(); }

    @Override public void run() {
        ServerSocket ss = null;
        for (int i = 0; i < 20 && ss == null; i++) { try { ss = new ServerSocket(); ss.setReuseAddress(true); ss.bind(new java.net.InetSocketAddress(PORT)); } catch (Throwable t) { ss = null; try { Thread.sleep(3000); } catch (Throwable ignored) { } } }
        if (ss == null) return;
        while (true) { try { final Socket s = ss.accept(); new Thread(() -> session(s), "ftp-session").start(); } catch (Throwable t) { try { Thread.sleep(300); } catch (Throwable ignored) { } } }
    }

    /* virtual tree: "/" = the storages, "/Internal/…" = a real folder */
    String[][] roots() {
        JSONArray r = fs.core.roots(); String[][] out = new String[r.length()][2]; int usb = 0;
        for (int i = 0; i < r.length(); i++) { JSONObject o = r.optJSONObject(i); out[i][0] = o.optString("kind").equals("int") ? "Internal" : "USB" + (++usb); out[i][1] = o.optString("p"); }
        return out;
    }
    File real(String v) {
        if (v.equals("/") || v.length() == 0) return null;
        String[] seg = v.substring(1).split("/", 2);
        for (String[] r : roots()) if (r[0].equals(seg[0])) return seg.length > 1 && seg[1].length() > 0 ? new File(r[1], seg[1]) : new File(r[1]);
        return null;
    }
    static String norm(String cwd, String arg) {
        String p = arg.startsWith("/") ? arg : (cwd.endsWith("/") ? cwd : cwd + "/") + arg;
        java.util.ArrayList<String> st = new java.util.ArrayList<>();
        for (String s : p.split("/")) { if (s.length() == 0 || s.equals(".")) continue; if (s.equals("..")) { if (!st.isEmpty()) st.remove(st.size() - 1); } else st.add(s); }
        StringBuilder b = new StringBuilder(); for (String s : st) b.append('/').append(s);
        return b.length() == 0 ? "/" : b.toString();
    }

    void session(Socket c) {
        String cwd = "/", user = null, rnfr = null; boolean auth = false; ServerSocket pasv = null; long rest = 0;
        try {
            c.setSoTimeout(600000);
            BufferedReader in = new BufferedReader(new InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8));
            OutputStream out = c.getOutputStream();
            say(out, "220 " + fs.name() + " — مدير الملفات");
            String l;
            while ((l = in.readLine()) != null) {
                int sp = l.indexOf(' '); String cmd = (sp < 0 ? l : l.substring(0, sp)).toUpperCase(Locale.ROOT), arg = sp < 0 ? "" : l.substring(sp + 1);
                if (cmd.equals("USER")) { user = arg; say(out, "331 Password: the 6-digit code on the screen"); continue; }
                if (cmd.equals("PASS")) { auth = user != null && fs.code().equals(arg.trim()); say(out, auth ? "230 OK" : "530 Wrong code"); continue; }
                if (cmd.equals("QUIT")) { say(out, "221 Bye"); break; }
                if (cmd.equals("FEAT")) { out.write("211-Features\r\n UTF8\r\n SIZE\r\n MDTM\r\n PASV\r\n EPSV\r\n REST STREAM\r\n211 End\r\n".getBytes(StandardCharsets.UTF_8)); continue; }
                if (cmd.equals("OPTS") || cmd.equals("NOOP") || cmd.equals("MODE") || cmd.equals("STRU") || cmd.equals("ALLO")) { say(out, "200 OK"); continue; }
                if (cmd.equals("SYST")) { say(out, "215 UNIX Type: L8"); continue; }
                if (!auth) { say(out, "530 Login first"); continue; }
                switch (cmd) {
                    case "PWD": case "XPWD": say(out, "257 \"" + cwd + "\""); break;
                    case "TYPE": say(out, "200 OK"); break;
                    case "CWD": case "XCWD": { String n = norm(cwd, arg); File f = real(n); if (n.equals("/") || (f != null && f.isDirectory())) { cwd = n; say(out, "250 OK"); } else say(out, "550 No such folder"); break; }
                    case "CDUP": case "XCUP": cwd = norm(cwd, ".."); say(out, "250 OK"); break;
                    case "PASV": case "EPSV": {
                        if (pasv != null) try { pasv.close(); } catch (Throwable ignored) { }
                        pasv = new ServerSocket(0); pasv.setSoTimeout(30000); int p = pasv.getLocalPort();
                        if (cmd.equals("EPSV")) say(out, "229 Entering Extended Passive Mode (|||" + p + "|)");
                        else { InetAddress a = c.getLocalAddress(); String ip = a.getHostAddress().replace('.', ','); say(out, "227 Entering Passive Mode (" + ip + "," + (p >> 8) + "," + (p & 255) + ")"); }
                        break;
                    }
                    case "LIST": case "NLST": case "MLSD": {
                        if (pasv == null) { say(out, "425 Use PASV"); break; }
                        String a2 = arg.startsWith("-") ? "" : arg; String n = norm(cwd, a2); File f = real(n);
                        say(out, "150 Here it comes");
                        try (Socket d = pasv.accept(); OutputStream o = d.getOutputStream()) {
                            StringBuilder b = new StringBuilder();
                            if (n.equals("/")) { for (String[] r : roots()) b.append(row(cmd, r[0], new File(r[1]))); }
                            else if (f != null) { File[] fs2 = f.isDirectory() ? f.listFiles() : new File[]{f}; if (fs2 != null) for (File x : fs2) b.append(row(cmd, x.getName(), x)); }
                            o.write(b.toString().getBytes(StandardCharsets.UTF_8));
                        }
                        pasv.close(); pasv = null; say(out, "226 Done"); break;
                    }
                    case "SIZE": { File f = real(norm(cwd, arg)); if (f != null && f.isFile()) say(out, "213 " + f.length()); else say(out, "550 No file"); break; }
                    case "MDTM": { File f = real(norm(cwd, arg)); if (f != null && f.exists()) say(out, "213 " + stamp(f.lastModified())); else say(out, "550 No file"); break; }
                    case "REST": try { rest = Long.parseLong(arg.trim()); say(out, "350 OK"); } catch (Throwable t) { say(out, "501 Bad"); } break;
                    case "RETR": {
                        File f = real(norm(cwd, arg)); if (f == null || !f.isFile() || pasv == null) { say(out, "550 No file"); break; }
                        say(out, "150 Sending");
                        try (Socket d = pasv.accept(); OutputStream o = d.getOutputStream(); InputStream i2 = new FileInputStream(f)) {
                            if (rest > 0) i2.skip(rest); byte[] b = new byte[131072]; int k; while ((k = i2.read(b)) > 0) o.write(b, 0, k);
                        }
                        rest = 0; pasv.close(); pasv = null; say(out, "226 Done"); break;
                    }
                    case "STOR": case "APPE": {
                        File f = real(norm(cwd, arg)); if (f == null || pasv == null || f.getParentFile() == null) { say(out, "553 Not allowed here"); break; }
                        say(out, "150 Receiving");
                        try (Socket d = pasv.accept(); InputStream i2 = d.getInputStream(); OutputStream o = new FileOutputStream(f, cmd.equals("APPE") || rest > 0)) {
                            byte[] b = new byte[131072]; int k; while ((k = i2.read(b)) > 0) o.write(b, 0, k);
                        }
                        rest = 0; pasv.close(); pasv = null;
                        java.util.List<String> one = new java.util.ArrayList<>(); one.add(f.getAbsolutePath()); fs.scan(one);
                        FsServer.ev("recv", new JSONObject().put("n", f.getName()).put("p", f.getAbsolutePath()).put("s", f.length()).put("from", "FTP"));
                        say(out, "226 Done"); break;
                    }
                    case "DELE": { File f = real(norm(cwd, arg)); say(out, f != null && f.isFile() && f.delete() ? "250 Deleted" : "550 Failed"); break; }
                    case "MKD": case "XMKD": { File f = real(norm(cwd, arg)); say(out, f != null && f.mkdirs() ? "257 \"" + norm(cwd, arg) + "\" created" : "550 Failed"); break; }
                    case "RMD": case "XRMD": { File f = real(norm(cwd, arg)); say(out, f != null && f.isDirectory() && FsCore.delTree(f) ? "250 Removed" : "550 Failed"); break; }
                    case "RNFR": { rnfr = norm(cwd, arg); File f = real(rnfr); say(out, f != null && f.exists() ? "350 Ready" : "550 No file"); break; }
                    case "RNTO": { File a = rnfr == null ? null : real(rnfr), b = real(norm(cwd, arg)); say(out, a != null && b != null && a.renameTo(b) ? "250 Renamed" : "550 Failed"); rnfr = null; break; }
                    default: say(out, "502 Not implemented");
                }
            }
        } catch (Throwable ignored) { }
        try { if (pasv != null) pasv.close(); } catch (Throwable ignored) { }
        try { c.close(); } catch (Throwable ignored) { }
    }
    static void say(OutputStream o, String s) throws Exception { o.write((s + "\r\n").getBytes(StandardCharsets.UTF_8)); o.flush(); }
    static String stamp(long t) { SimpleDateFormat f = new SimpleDateFormat("yyyyMMddHHmmss", Locale.US); f.setTimeZone(TimeZone.getTimeZone("UTC")); return f.format(new Date(t)); }
    static String row(String cmd, String n, File f) {
        if (cmd.equals("NLST")) return n + "\r\n";
        if (cmd.equals("MLSD")) return "type=" + (f.isDirectory() ? "dir" : "file") + ";size=" + f.length() + ";modify=" + stamp(f.lastModified()) + "; " + n + "\r\n";
        SimpleDateFormat d = new SimpleDateFormat("MMM dd HH:mm", Locale.US);
        return (f.isDirectory() ? "drwxr-xr-x" : "-rw-r--r--") + " 1 tv tv " + f.length() + " " + d.format(new Date(f.lastModified())) + " " + n + "\r\n";
    }
}
