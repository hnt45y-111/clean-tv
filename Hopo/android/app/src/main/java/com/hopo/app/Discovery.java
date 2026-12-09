package com.hopo.app;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Finds the other Hopo apps on the same Wi-Fi (UDP broadcast beacons) and agrees on one hub: a TV first
 * (it is always on), then the smallest id. Every device computes the same answer, so no negotiation is needed.
 */
final class Discovery {
    interface Listener { void onHub(String hubWsUrl, String hubHttpBase); } // hubWsUrl == null: this device is the hub

    static final int PORT = 47809;
    private final String hid, kind; private final int hubPort; private final Listener listener;
    private DatagramSocket sock;
    private volatile boolean running = false;
    private String lastKey = "";
    private volatile String httpBase = "";

    static final class Peer { String hid, kind, ip; int port; long seen; }
    private final Map<String, Peer> peers = new HashMap<>();

    Discovery(String hid, String kind, int hubPort, Listener l) { this.hid = hid; this.kind = kind; this.hubPort = hubPort; this.listener = l; }

    String httpBase() { return httpBase; }

    void start() {
        running = true;
        try {
            sock = new DatagramSocket(null);
            sock.setReuseAddress(true); sock.setBroadcast(true);
            sock.bind(new InetSocketAddress(PORT));
        } catch (Throwable e) { sock = null; }
        if (sock != null) { Thread r = new Thread(this::recvLoop, "hopo-disc-r"); r.setDaemon(true); r.start(); }
        Thread s = new Thread(this::sendLoop, "hopo-disc-s"); s.setDaemon(true); s.start();
    }
    void stop() { running = false; try { if (sock != null) sock.close(); } catch (Throwable ignored) { } }

    private void recvLoop() {
        byte[] buf = new byte[512];
        while (running) {
            try {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                sock.receive(p);
                String[] f = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8).split("\\|");
                if (f.length < 4 || !"HOPO1".equals(f[0]) || f[1].equals(hid) || !f[1].matches("[a-f0-9]{8,40}")) continue;
                Peer x = new Peer(); x.hid = f[1]; x.kind = f[2]; x.port = Integer.parseInt(f[3]); x.ip = p.getAddress().getHostAddress(); x.seen = System.currentTimeMillis();
                if (x.port < 1 || x.port > 65535 || !(p.getAddress() instanceof Inet4Address)) continue;
                boolean isNew;
                synchronized (peers) { isNew = !peers.containsKey(x.hid); peers.put(x.hid, x); }
                if (isNew) decide();
            } catch (Throwable e) { if (!running) return; try { Thread.sleep(300); } catch (InterruptedException ie) { return; } }
        }
    }
    private void sendLoop() {
        while (running) {
            try {
                byte[] b = ("HOPO1|" + hid + "|" + kind + "|" + hubPort).getBytes(StandardCharsets.UTF_8);
                DatagramSocket s = sock;
                if (s != null) for (InetAddress a : broadcasts()) { try { s.send(new DatagramPacket(b, b.length, a, PORT)); } catch (Throwable ignored) { } }
            } catch (Throwable ignored) { }
            decide();
            try { Thread.sleep(2000); } catch (InterruptedException e) { return; }
        }
    }

    static String rank(String kind, String hid) { return ("tv".equals(kind) ? "0" : "1") + hid; }

    /** Re-elects the hub; tells the listener when the answer changes. */
    synchronized void decide() {
        long now = System.currentTimeMillis();
        Peer best = null; String bestRank = rank(kind, hid);
        synchronized (peers) {
            peers.values().removeIf(p -> now - p.seen > 9000);
            for (Peer p : peers.values()) { String r = rank(p.kind, p.hid); if (r.compareTo(bestRank) < 0) { bestRank = r; best = p; } }
        }
        String ws = best == null ? null : "ws://" + best.ip + ":" + best.port + "/ws";
        String ip = best == null ? myIp() : best.ip;
        httpBase = ip == null ? "" : "http://" + ip + ":" + (best == null ? hubPort : best.port);
        String key = ws == null ? "" : ws;
        if (!key.equals(lastKey) || "".equals(lastKey) && listenerNeverCalled) { lastKey = key; listenerNeverCalled = false; listener.onHub(ws, httpBase); }
    }
    private boolean listenerNeverCalled = true;

    int peerCount() { synchronized (peers) { return peers.size(); } }

    static List<InetAddress> broadcasts() {
        List<InetAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) { InetAddress b = ia.getBroadcast(); if (b != null && !out.contains(b)) out.add(b); }
            }
        } catch (Throwable ignored) { }
        try { InetAddress all = InetAddress.getByName("255.255.255.255"); if (!out.contains(all)) out.add(all); } catch (Throwable ignored) { }
        return out;
    }
    /** This device's address on the local network (Wi-Fi / Ethernet), for links shown to computers. */
    static String myIp() {
        String fallback = null;
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String n = ni.getName().toLowerCase(Locale.ROOT);
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (n.startsWith("wlan") || n.startsWith("eth") || n.startsWith("en") || n.startsWith("ap")) return a.getHostAddress();
                    if (fallback == null) fallback = a.getHostAddress();
                }
            }
        } catch (Throwable ignored) { }
        return fallback;
    }
}
