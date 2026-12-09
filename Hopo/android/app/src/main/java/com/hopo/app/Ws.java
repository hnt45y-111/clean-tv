package com.hopo.app;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/** A minimal server-side WebSocket (RFC 6455): text/binary messages, fragmentation, ping/pong, close. */
final class Ws {
    static final class Msg {
        final boolean text; final byte[] data;
        Msg(boolean text, byte[] data) { this.text = text; this.data = data; }
        String str() { return new String(data, StandardCharsets.UTF_8); }
    }

    final Socket sock;
    private final DataInputStream in;
    private final OutputStream out;
    private final int maxMsg;
    volatile boolean closed = false;
    volatile long lastSeen = System.currentTimeMillis();

    Ws(Socket s, InputStream rawIn, int maxMsg) throws IOException {
        this.sock = s; this.maxMsg = maxMsg;
        this.in = new DataInputStream(rawIn instanceof BufferedInputStream ? rawIn : new BufferedInputStream(rawIn, 65536));
        this.out = new BufferedOutputStream(s.getOutputStream(), 65536);
    }

    /** Blocks until a full data message arrives; throws when the socket closes. */
    Msg read() throws IOException {
        int op = -1; byte[] buf = null; int have = 0;
        while (true) {
            int b0 = in.read();
            if (b0 < 0) throw new EOFException();
            int b1 = in.readUnsignedByte();
            boolean fin = (b0 & 0x80) != 0; int code = b0 & 0x0F;
            boolean masked = (b1 & 0x80) != 0; long len = b1 & 0x7F;
            if (len == 126) len = in.readUnsignedShort(); else if (len == 127) len = in.readLong();
            if (!masked) { close(1002, "mask"); throw new EOFException(); }
            byte[] mask = new byte[4]; in.readFully(mask);
            if (code >= 0x8) { // control frame
                if (len > 125) { close(1002, "ctl"); throw new EOFException(); }
                byte[] p = new byte[(int) len]; in.readFully(p); unmask(p, 0, p.length, mask);
                lastSeen = System.currentTimeMillis();
                if (code == 0x8) { close(1000, ""); throw new EOFException(); }
                if (code == 0x9) send(0xA, p, 0, p.length);
                continue;
            }
            if (len < 0 || have + len > maxMsg) { close(1009, "big"); throw new EOFException(); }
            if (code != 0) { op = code; have = 0; buf = new byte[(int) Math.max(len, 16)]; }
            else if (op < 0) { close(1002, "cont"); throw new EOFException(); }
            if (have + len > buf.length) { byte[] nb = new byte[(int) Math.min(maxMsg, Math.max(buf.length * 2L, have + len))]; System.arraycopy(buf, 0, nb, 0, have); buf = nb; }
            in.readFully(buf, have, (int) len); unmask(buf, have, (int) len, mask); have += (int) len;
            lastSeen = System.currentTimeMillis();
            if (fin) {
                byte[] d = new byte[have]; System.arraycopy(buf, 0, d, 0, have);
                return new Msg(op == 0x1, d);
            }
        }
    }

    private static void unmask(byte[] b, int off, int len, byte[] m) { for (int i = 0; i < len; i++) b[off + i] ^= m[i & 3]; }

    synchronized void send(int op, byte[] d, int off, int len) throws IOException {
        if (closed && op != 0x8) throw new IOException("closed");
        out.write(0x80 | op);
        if (len < 126) out.write(len);
        else if (len < 65536) { out.write(126); out.write(len >>> 8); out.write(len & 0xFF); }
        else { out.write(127); for (int i = 7; i >= 0; i--) out.write((int) (((long) len >>> (8 * i)) & 0xFF)); }
        out.write(d, off, len);
        out.flush();
    }
    void sendText(String s) throws IOException { byte[] b = s.getBytes(StandardCharsets.UTF_8); send(0x1, b, 0, b.length); }
    void sendMsg(Msg m) throws IOException { send(m.text ? 0x1 : 0x2, m.data, 0, m.data.length); }
    void ping() throws IOException { send(0x9, new byte[0], 0, 0); }

    void close(int code, String reason) {
        synchronized (this) {
            if (closed) return;
            closed = true;
            try {
                byte[] r = reason.getBytes(StandardCharsets.UTF_8);
                byte[] p = new byte[2 + Math.min(r.length, 120)];
                p[0] = (byte) (code >>> 8); p[1] = (byte) code; System.arraycopy(r, 0, p, 2, p.length - 2);
                send(0x8, p, 0, p.length);
            } catch (Throwable ignored) { }
        }
        try { sock.close(); } catch (Throwable ignored) { }
    }
}
