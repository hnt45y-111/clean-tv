package com.cleantv.launcher;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Method;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * «البلوتوث» on the car screen: the unit's own Bluetooth (its name, on/off), the phones it knows (paired, connected, battery),
 * finding and pairing a new phone, connecting to the chosen one, and the phone's calls through the hands-free link
 * (the car is the hands-free side: Android's «HEADSET_CLIENT» profile). Calls on units whose own Bluetooth app keeps the
 * link to itself come from that app's call notification instead (MediaListener). Every change is pushed to the page
 * as window.__btEv(state).
 */
@SuppressLint("MissingPermission")
final class BtHub {
    private BtHub() { }

    /* hidden profile ids (stable since Android 5) */
    private static final int A2DP_SINK = 11, HEADSET_CLIENT = 16;
    private static final String AG_CALL_CHANGED = "android.bluetooth.headsetclient.profile.action.AG_CALL_CHANGED";
    private static final String HFC_CONN = "android.bluetooth.headsetclient.profile.action.CONNECTION_STATE_CHANGED";
    private static final String HFC_AG_EVENT = "android.bluetooth.headsetclient.profile.action.AG_EVENT";
    private static final String BATTERY_CHANGED = "android.bluetooth.device.action.BATTERY_LEVEL_CHANGED";

    private static Context app;
    private static boolean started, scanning;
    private static final Map<String, JSONObject> found = new LinkedHashMap<>();
    private static final Map<String, Integer> battery = new LinkedHashMap<>();
    private static final Map<String, Integer> conn = new LinkedHashMap<>();
    private static BluetoothProfile hfc, a2dp, sink, headset;
    /* the current call through the hands-free link */
    private static Object callObj; private static String callNo = "", callState = "", callAddr = ""; private static long callAt;
    private static boolean callIn;
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static Runnable pushQ;

    static BluetoothAdapter ad(Context c) {
        try { BluetoothManager m = (BluetoothManager) c.getSystemService(Context.BLUETOOTH_SERVICE); return m != null ? m.getAdapter() : BluetoothAdapter.getDefaultAdapter(); }
        catch (Throwable t) { return null; }
    }

    /** the permissions Android 12+ asks the user for (older units have them at install) */
    static String[] perms() {
        if (Build.VERSION.SDK_INT >= 31) return new String[]{"android.permission.BLUETOOTH_CONNECT", "android.permission.BLUETOOTH_SCAN"};
        return new String[]{android.Manifest.permission.ACCESS_FINE_LOCATION};
    }
    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        return c.checkSelfPermission("android.permission.BLUETOOTH_CONNECT") == PackageManager.PERMISSION_GRANTED;
    }
    static boolean canScan(Context c) {
        if (Build.VERSION.SDK_INT >= 31) return c.checkSelfPermission("android.permission.BLUETOOTH_SCAN") == PackageManager.PERMISSION_GRANTED;
        return c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static void ctx(Context c) { if (app == null && c != null) app = c.getApplicationContext(); }

    static synchronized void start(Context c) {
        app = c.getApplicationContext();
        if (started || !allowed(app)) return;
        started = true;
        try {
            IntentFilter f = new IntentFilter();
            f.addAction(BluetoothAdapter.ACTION_STATE_CHANGED); f.addAction(BluetoothAdapter.ACTION_LOCAL_NAME_CHANGED);
            f.addAction(BluetoothAdapter.ACTION_DISCOVERY_STARTED); f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
            f.addAction(BluetoothDevice.ACTION_FOUND); f.addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED); f.addAction(BluetoothDevice.ACTION_NAME_CHANGED);
            f.addAction(BluetoothDevice.ACTION_ACL_CONNECTED); f.addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED);
            f.addAction(BATTERY_CHANGED); f.addAction(AG_CALL_CHANGED); f.addAction(HFC_CONN); f.addAction(HFC_AG_EVENT);
            f.addAction("android.bluetooth.a2dp-sink.profile.action.CONNECTION_STATE_CHANGED");
            f.addAction("android.bluetooth.a2dp.profile.action.CONNECTION_STATE_CHANGED");
            f.addAction("android.bluetooth.headset.profile.action.CONNECTION_STATE_CHANGED");
            BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { onEvent(i); } };
            if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(r, f, Context.RECEIVER_EXPORTED); else app.registerReceiver(r, f);
        } catch (Throwable ignored) { }
        BluetoothAdapter a = ad(app); if (a == null) return;
        BluetoothProfile.ServiceListener l = new BluetoothProfile.ServiceListener() {
            @Override public void onServiceConnected(int p, BluetoothProfile proxy) {
                if (p == HEADSET_CLIENT) hfc = proxy; else if (p == BluetoothProfile.A2DP) a2dp = proxy; else if (p == A2DP_SINK) sink = proxy; else if (p == BluetoothProfile.HEADSET) headset = proxy;
                push();
            }
            @Override public void onServiceDisconnected(int p) { if (p == HEADSET_CLIENT) hfc = null; else if (p == BluetoothProfile.A2DP) a2dp = null; else if (p == A2DP_SINK) sink = null; else if (p == BluetoothProfile.HEADSET) headset = null; }
        };
        for (int p : new int[]{HEADSET_CLIENT, A2DP_SINK, BluetoothProfile.A2DP, BluetoothProfile.HEADSET}) { try { a.getProfileProxy(app, l, p); } catch (Throwable ignored) { } }
    }

    private static void onEvent(Intent i) {
        String act = i.getAction(); if (act == null) return;
        BluetoothDevice d = null; try { d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE); } catch (Throwable ignored) { }
        try {
            switch (act) {
                case BluetoothAdapter.ACTION_DISCOVERY_STARTED: scanning = true; break;
                case BluetoothAdapter.ACTION_DISCOVERY_FINISHED: scanning = false; break;
                case BluetoothDevice.ACTION_FOUND:
                    if (d != null) { String n = d.getName(); if (n == null || n.isEmpty()) break; found.put(d.getAddress(), new JSONObject().put("n", n).put("a", d.getAddress()).put("k", kind(d))); }
                    break;
                case BluetoothDevice.ACTION_ACL_CONNECTED: if (d != null) conn.put(d.getAddress(), 1); break;
                case BluetoothDevice.ACTION_ACL_DISCONNECTED: if (d != null) { conn.remove(d.getAddress()); battery.remove(d.getAddress()); } break;
                case BATTERY_CHANGED: if (d != null) { int b = i.getIntExtra("android.bluetooth.device.extra.BATTERY_LEVEL", -1); if (b >= 0) battery.put(d.getAddress(), b); } break;
                case HFC_AG_EVENT: {
                    /* the phone reports its battery as 0..5 over hands-free */
                    Bundle e = i.getExtras();
                    if (d != null && e != null && e.containsKey("android.bluetooth.headsetclient.extra.BATTERY_LEVEL")) {
                        int b = e.getInt("android.bluetooth.headsetclient.extra.BATTERY_LEVEL", -1); if (b >= 0) battery.put(d.getAddress(), Math.min(100, b * 20));
                    }
                    break;
                }
                case AG_CALL_CHANGED: onCall(i.getParcelableExtra("android.bluetooth.headsetclient.extra.CALL"), d); break;
                default: break;
            }
        } catch (Throwable ignored) { }
        push();
    }

    /* BluetoothHeadsetClientCall (hidden): its state 0 active, 1 held, 2 dialing, 3 alerting, 4 incoming, 5 waiting, 6 held by response-and-hold, 7 terminated */
    private static void onCall(Object c, BluetoothDevice d) {
        if (c == null) return;
        int s = (Integer) call(c, "getState", 7);
        String no = String.valueOf(call(c, "getNumber", ""));
        boolean inc = Boolean.TRUE.equals(call(c, "isInbound", Boolean.FALSE)) || Boolean.TRUE.equals(call(c, "isIncoming", Boolean.FALSE));
        if (s == 7) { callObj = null; callState = ""; callNo = ""; callAt = 0; return; }
        callObj = c; callNo = no == null || "null".equals(no) ? "" : no; callIn = inc; callAddr = d != null ? d.getAddress() : callAddr;
        String prev = callState;
        callState = s == 0 ? "active" : s == 1 || s == 6 ? "held" : s == 2 || s == 3 ? "out" : "in";
        if ("active".equals(callState) && !"active".equals(prev)) callAt = System.currentTimeMillis();
        /* a call coming in brings the launcher to the front so the caller shows over whatever is open */
        if ("in".equals(callState) && !"in".equals(prev)) {
            try { Intent i = new Intent(app, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT); app.startActivity(i); } catch (Throwable ignored) { }
        }
    }

    private static Object call(Object o, String m, Object def) {
        try { Method x = o.getClass().getMethod(m); Object v = x.invoke(o); return v == null ? def : v; } catch (Throwable t) { return def; }
    }

    private static String kind(BluetoothDevice d) {
        try {
            int c = d.getBluetoothClass() == null ? 0 : d.getBluetoothClass().getMajorDeviceClass();
            return c == 0x0200 ? "phone" : c == 0x0400 ? "audio" : c == 0x0100 ? "pc" : "other";
        } catch (Throwable t) { return "other"; }
    }

    private static boolean connected(BluetoothDevice d) {
        try { Method m = BluetoothDevice.class.getMethod("isConnected"); return Boolean.TRUE.equals(m.invoke(d)); } catch (Throwable ignored) { }
        Integer c = conn.get(d.getAddress()); return c != null;
    }
    private static int batteryOf(BluetoothDevice d) {
        Integer b = battery.get(d.getAddress()); if (b != null) return b;
        try { Method m = BluetoothDevice.class.getMethod("getBatteryLevel"); Object v = m.invoke(d); if (v instanceof Integer && (Integer) v >= 0) return (Integer) v; } catch (Throwable ignored) { }
        return -1;
    }

    static String state(Context c) {
        JSONObject o = new JSONObject();
        try {
            app = c.getApplicationContext();
            BluetoothAdapter a = ad(c);
            if (a == null) return o.put("none", true).toString();
            if (!allowed(c)) return o.put("perm", false).toString();
            start(c);
            o.put("perm", true).put("scanPerm", canScan(c)).put("on", a.isEnabled()).put("name", nz(a.getName())).put("scan", scanning || a.isDiscovering());
            JSONArray l = new JSONArray(); Set<BluetoothDevice> bs = a.getBondedDevices();
            if (bs != null) for (BluetoothDevice d : bs) {
                l.put(new JSONObject().put("n", nz(d.getName())).put("a", d.getAddress()).put("k", kind(d)).put("c", connected(d)).put("b", batteryOf(d))
                        .put("p", d.getBondState() == BluetoothDevice.BOND_BONDING));
            }
            o.put("bonded", l);
            JSONArray fl = new JSONArray();
            for (JSONObject f : found.values()) {
                boolean known = false; if (bs != null) for (BluetoothDevice d : bs) if (d.getAddress().equals(f.optString("a"))) known = true;
                if (!known) fl.put(f);
            }
            o.put("found", fl);
            o.put("hfp", hfc != null);
            if (callObj != null) {
                o.put("call", new JSONObject().put("no", callNo).put("st", callState).put("in", callIn).put("at", callAt).put("src", "hfp"));
            } else {
                JSONObject nc = MediaListener.callInfo();
                if (nc != null) o.put("call", nc);
            }
        } catch (Throwable ignored) { }
        return o.toString();
    }

    /** the page is told about every change (a quarter of a second apart at most, so a burst of scan results is one redraw) */
    static void push() {
        if (pushQ != null) return;
        pushQ = () -> { pushQ = null; if (app != null) MainActivity.js("window.__btEv&&window.__btEv(" + state(app) + ")"); };
        H.postDelayed(pushQ, 250);
    }

    private static BluetoothDevice dev(BluetoothAdapter a, String addr) { try { return a.getRemoteDevice(addr); } catch (Throwable t) { return null; } }

    private static boolean hidden(Object target, String m, Class<?>[] types, Object... args) {
        if (target == null) return false;
        try { Method x = target.getClass().getMethod(m, types); Object v = x.invoke(target, args); return !(v instanceof Boolean) || (Boolean) v; } catch (Throwable t) { return false; }
    }

    /** on, off, name, scan, stop, pair, unpair, connect, disconnect, answer, reject, hangup, dial */
    static String cmd(Activity act, String c, String arg) {
        BluetoothAdapter a = ad(act);
        if (a == null) return "none";
        if (!allowed(act) || ("scan".equals(c) && !canScan(act))) {
            try { act.requestPermissions(perms(), 41); } catch (Throwable ignored) { }
            return "perm";
        }
        start(act);
        try {
            switch (c) {
                case "on": if (!a.isEnabled()) { if (Build.VERSION.SDK_INT >= 33 || !a.enable()) act.startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)); } break;
                case "off": if (Build.VERSION.SDK_INT >= 33 || !a.disable()) act.startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS)); break;
                case "name": if (arg == null || arg.trim().isEmpty() || !a.setName(arg.trim())) return "fail"; break;
                case "scan":
                    if (!a.isEnabled()) return "off";
                    found.clear(); if (a.isDiscovering()) a.cancelDiscovery();
                    if (!a.startDiscovery()) return "fail";
                    scanning = true;
                    /* the unit must be visible too, so a phone that searches finds it */
                    try { Intent v = new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE).putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 120); if ("visible".equals(arg)) act.startActivity(v); } catch (Throwable ignored) { }
                    break;
                case "stop": a.cancelDiscovery(); scanning = false; break;
                case "pair": { a.cancelDiscovery(); BluetoothDevice d = dev(a, arg); if (d == null || !d.createBond()) return "fail"; break; }
                case "unpair": { BluetoothDevice d = dev(a, arg); if (d == null || !hidden(d, "removeBond", new Class<?>[0])) return "fail"; break; }
                case "connect": {
                    BluetoothDevice d = dev(a, arg); if (d == null) return "fail";
                    boolean ok = false;
                    /* the car side of each link: hands-free (calls) and A2DP sink (music); a phone-like unit uses the other side */
                    for (BluetoothProfile p : new BluetoothProfile[]{hfc, sink, a2dp, headset}) ok |= hidden(p, "connect", new Class<?>[]{BluetoothDevice.class}, d);
                    if (!ok) return "fail";
                    break;
                }
                case "disconnect": {
                    BluetoothDevice d = dev(a, arg); if (d == null) return "fail";
                    boolean ok = false;
                    for (BluetoothProfile p : new BluetoothProfile[]{hfc, sink, a2dp, headset}) ok |= hidden(p, "disconnect", new Class<?>[]{BluetoothDevice.class}, d);
                    if (!ok) return "fail";
                    break;
                }
                case "answer": case "reject": case "hangup": return callCmd(a, c);
                case "dial": {
                    BluetoothDevice d = hfcDevice(); if (hfc == null || d == null) return "fail";
                    try { Method m = hfc.getClass().getMethod("dial", BluetoothDevice.class, String.class); Object r = m.invoke(hfc, d, arg); return r == null ? "fail" : "ok"; } catch (Throwable t) { return "fail"; }
                }
                default: return "unknown";
            }
        } catch (Throwable t) { return "fail"; }
        push();
        return "ok";
    }

    private static BluetoothDevice hfcDevice() {
        if (hfc == null) return null;
        try { List<BluetoothDevice> l = hfc.getConnectedDevices(); if (l != null && !l.isEmpty()) { if (!callAddr.isEmpty()) for (BluetoothDevice d : l) if (d.getAddress().equals(callAddr)) return d; return l.get(0); } } catch (Throwable ignored) { }
        return null;
    }

    private static String callCmd(BluetoothAdapter a, String c) {
        BluetoothDevice d = hfcDevice();
        boolean ok = false;
        if (hfc != null && d != null && callObj != null) {
            if ("answer".equals(c)) ok = hidden(hfc, "acceptCall", new Class<?>[]{BluetoothDevice.class, int.class}, d, 0);
            else if ("reject".equals(c) && "in".equals(callState)) ok = hidden(hfc, "rejectCall", new Class<?>[]{BluetoothDevice.class}, d);
            if (!ok && !"answer".equals(c)) {
                try { Class<?> cc = Class.forName("android.bluetooth.BluetoothHeadsetClientCall"); ok = hidden(hfc, "terminateCall", new Class<?>[]{BluetoothDevice.class, cc}, d, callObj); } catch (Throwable ignored) { }
                if (!ok) ok = hidden(hfc, "terminateCall", new Class<?>[]{BluetoothDevice.class, int.class}, d, 0);
            }
        }
        /* the unit's own Bluetooth app holds the call: press the button of its call notification */
        if (!ok) ok = MediaListener.callAction(c);
        push();
        return ok ? "ok" : "fail";
    }

    private static String nz(String s) { return s == null ? "" : s; }
}
