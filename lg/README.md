# LG webOS tests

`probe/` is a tiny standalone webOS app (id `com.cleantv.probe`) that checks what an LG TV's browser can do:
Chrome version, storage, IndexedDB, HLS/MP3 support, internet + CORS (Quran text pack), reciter audio, remote key codes.
It is independent of the Android app.

Build: `npx @webos-tools/cli ares-package probe -o .` → `com.cleantv.probe_1.0.0_all.ipk`

Install on a TV in Developer Mode (Key Server on):
```
ares-setup-device --add tv1 --info "{'host':'<TV IP>','port':'9922','username':'prisoner'}"
ares-novacom --device tv1 --getkey      # asks for the passphrase shown in the Developer Mode app
ares-install --device tv1 com.cleantv.probe_1.0.0_all.ipk
ares-launch  --device tv1 com.cleantv.probe
```
