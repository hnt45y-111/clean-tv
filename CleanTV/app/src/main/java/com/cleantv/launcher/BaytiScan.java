package com.cleantv.launcher;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

/** «بيتي»: يبحث عن سيرفر البيت (برنامج بيتي / HomeServer) على نفس الشبكة.
 *  يسأل كل عنوان بالشبكة عن /api/app-info ويرجع أول سيرفر يرد بأنه HomeServer، مثل http://10.116.1.127 */
final class BaytiScan {
    private BaytiScan() { }

    static String probe(String base, int connectMs, int readMs) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + "/api/app-info").openConnection();
            c.setConnectTimeout(connectMs);
            c.setReadTimeout(readMs);
            c.setInstanceFollowRedirects(false);
            if (c.getResponseCode() != 200) return null;
            StringBuilder sb = new StringBuilder();
            byte[] b = new byte[2048];
            int n;
            InputStream in = c.getInputStream();
            while ((n = in.read(b)) > 0 && sb.length() < 8192) sb.append(new String(b, 0, n, "UTF-8"));
            return sb.indexOf("\"app\":\"HomeServer\"") >= 0 ? base : null;
        } catch (Throwable t) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** الرابط بدون رمز الدخول، حتى يبقى موضع المشاهدة محفوظاً بعد تسجيل دخول جديد */
    static String stable(String url) { return url.replaceFirst("[?&]k=[0-9a-f]+$", ""); }

    static String login(String base, String name, String pass) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(base + "/api/login").openConnection();
            c.setConnectTimeout(6000);
            c.setReadTimeout(10000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            byte[] body = new org.json.JSONObject().put("name", name).put("password", pass).put("wantToken", true).toString().getBytes("UTF-8");
            c.getOutputStream().write(body);
            InputStream in = c.getResponseCode() < 400 ? c.getInputStream() : c.getErrorStream();
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[2048];
            int n;
            while ((n = in.read(b)) > 0 && o.size() < 8192) o.write(b, 0, n);
            return o.toString("UTF-8");
        } catch (Throwable t) {
            return "";
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** يرجع عنوان السيرفر أو "" إذا ما لقاه (أقصى انتظار 20 ثانية). */
    static String find() {
        String ip = RemoteServer.ip();
        if (ip.isEmpty() || ip.lastIndexOf('.') < 0) return "";
        final String pre = ip.substring(0, ip.lastIndexOf('.') + 1);
        final AtomicReference<String> found = new AtomicReference<>("");
        ExecutorService ex = Executors.newFixedThreadPool(48);
        for (int i = 1; i < 255; i++) {
            final String host = pre + i;
            for (final int port : new int[]{80, 8080}) {
                ex.submit(new Runnable() {
                    @Override public void run() {
                        if (!found.get().isEmpty()) return;
                        String b = probe("http://" + host + (port == 80 ? "" : ":" + port), 450, 1200);
                        if (b != null) found.compareAndSet("", b);
                    }
                });
            }
        }
        ex.shutdown();
        long end = System.currentTimeMillis() + 20000;
        try {
            while (found.get().isEmpty() && !ex.isTerminated() && System.currentTimeMillis() < end) Thread.sleep(100);
        } catch (InterruptedException ignored) { }
        ex.shutdownNow();
        return found.get();
    }
}
