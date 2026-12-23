#!/usr/bin/env bash
# Drives both apps on an emulator against a server on the same machine.
# run.sh <api> <image kind> <ar|en> <width>x<height>x<dpi> <folder with the apks> <folder for the results>
set -u
api=$1 kind=$2 lang=$3 size=$4 apks=$5 out=$6
here=$(cd "$(dirname "$0")" && pwd)
server=$here/../../server
mkdir -p "$out"
say() { echo "$(date +%T) $*"; }

# ---- the server: the real function, a database and a stand-in for the realtime service
if ! curl -s -o /dev/null http://127.0.0.1:8791/; then
  sudo systemctl start postgresql
  sudo -u postgres psql -qc "create role familya login superuser password 'local'"
  sudo -u postgres psql -qc "create database familya_test owner familya"
  sudo -u postgres psql -qc "create role anon" -c "create role authenticated"
  PGPASSWORD=local psql -qh 127.0.0.1 -U familya familya_test -f "$server/schema.sql"
  export SUPABASE_DB_URL=postgres://familya:local@127.0.0.1:5432/familya_test SUPABASE_URL=http://127.0.0.1:8792 SUPABASE_ANON_KEY=public-key PORT=8791
  (cd "$server" && deno run -A --no-lock tests/hub.ts > "$out/hub.txt" 2>&1 &)
  (cd "$server" && deno run -A --no-lock tests/serve.ts > "$out/server.txt" 2>&1 &)
  for _ in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:8791/ && break; sleep 1; done
fi
say "server: $(curl -s -X POST -d '{}' http://127.0.0.1:8791/familya/state)"

# ---- the phone
image="system-images;android-$api;$kind;x86_64"
yes | sdkmanager --install platform-tools emulator "$image" > "$out/sdk.txt" 2>&1 || { tail -5 "$out/sdk.txt"; exit 9; }
echo no | avdmanager create avd -f -n t -k "$image" -d pixel_5 > /dev/null 2>&1
IFS=x read -r w h dpi <<< "$size"
{ echo "hw.lcd.width=$w"; echo "hw.lcd.height=$h"; echo "hw.lcd.density=$dpi"; echo "hw.keyboard=yes"; echo "hw.gps=yes"; echo "disk.dataPartition.size=6G"; } >> ~/.android/avd/t.avd/config.ini
emulator -avd t -no-window -gpu swiftshader_indirect -noaudio -no-boot-anim -no-snapshot -no-metrics -camera-back none -camera-front none -memory 4096 -cores 4 > "$out/emulator.txt" 2>&1 &
booted() {
  adb wait-for-device
  for _ in $(seq 150); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && adb shell pm path android > /dev/null 2>&1 && return 0; sleep 2; done
  say "the phone does not start"; tail -20 "$out/emulator.txt"; exit 8
}
booted
say "started: $(adb shell getprop ro.build.fingerprint)"
adb root > /dev/null; sleep 2; adb wait-for-device
if [ "$lang" = ar ]; then
  adb shell setprop persist.sys.locale ar-IQ
  adb shell setprop sys.boot_completed 0
  adb shell "stop; sleep 2; start"
  sleep 5
  booted
  say "language: $(adb shell getprop persist.sys.locale)"
fi
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 0; done
adb shell settings put secure show_ime_with_hard_keyboard 0
adb shell svc power stayon true
adb shell settings put global hide_error_dialogs 1
adb logcat -G 16M
log() { (adb logcat -v time >> "$out/logcat.txt" 2>/dev/null &) ; }
log
lines() { adb reverse tcp:8791 tcp:8791 > /dev/null; adb reverse tcp:8792 tcp:8792 > /dev/null; }
lines
adb shell "mkdir -p /data/local/tmp/shots; chmod 777 /data/local/tmp/shots"
for a in child supervisor e2e; do adb install -r "$apks/$a-debug.apk" | tail -1; done
adb push "$apks/sample-debug.apk" /data/local/tmp/sample.apk > /dev/null
adb shell chmod 644 /data/local/tmp/sample.apk
adb shell wm dismiss-keyguard
sleep 8

# ---- the tests
bad=0
run() {
  say "$1"
  timeout "${3:-1500}" adb shell am instrument -w -r -e class "com.familya.e2e.$1" -e lang "$lang" -e from "$2" -e console "$(cat ~/.emulator_console_auth_token 2>/dev/null)" com.familya.e2e/androidx.test.runner.AndroidJUnitRunner > "$out/$1.txt"
  python3 "$here/read.py" "$out/$1.txt" | tee -a "$out/result.txt"
  bad=$((bad + $(python3 "$here/read.py" "$out/$1.txt" | grep -c '^FAIL')))
}
run KidTest 1
adb reboot
sleep 10
booted
adb root > /dev/null; sleep 2; adb wait-for-device
log
adb shell wm dismiss-keyguard
# at first the phone finds no server: the lock has to come out of its own memory
(sleep 25; lines) &
run RebootTest 6 600
run SupervisorTest 7 600

adb pull /data/local/tmp/shots "$out/shots" > /dev/null
adb pull /sdcard/Android/data/com.familya.e2e/files "$out/dumps" > /dev/null 2>&1
grep " e2e " "$out/logcat.txt" > "$out/notes.txt" || grep "/e2e" "$out/logcat.txt" > "$out/notes.txt"
grep -A25 "FATAL EXCEPTION\|ANR in com.familya" "$out/logcat.txt" | grep -v "e2e" | head -120 > "$out/crashes.txt"
say "failed: $bad"
exit $((bad > 0))
