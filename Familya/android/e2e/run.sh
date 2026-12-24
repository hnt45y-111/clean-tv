#!/usr/bin/env bash
# Drives both apps on an emulator against a server on the same machine, one part after the other:
#   run.sh tools | server | phone | kid | restart | supervisor | renew | show, and for the finished apps: tools | phone | release | show
# Settings come from the environment: API KIND LNG (ar or en) SIZE (<width>x<height>x<dpi>) APKS (folder with the apks) OUT (folder for the results)
set -u
here=$(cd "$(dirname "$0")" && pwd)
server=$here/../../server
new=$HOME/releases
export ANDROID_AVD_HOME=$HOME/avd PGPASSWORD=local
mkdir -p "$OUT" "$ANDROID_AVD_HOME"
say() { echo "$(date +%T) $*"; }

booted() {
  for _ in $(seq 120); do
    pgrep -f "qemu-system.*-avd t" > /dev/null || pgrep -f "emulator.*-avd t" > /dev/null || { say "the emulator has stopped"; tail -30 "$OUT/emulator.txt"; exit 8; }
    [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && timeout 20 adb shell pm path android > /dev/null 2>&1 && return 0
    sleep 2
  done
  say "the phone does not start"; tail -30 "$OUT/emulator.txt"; exit 8
}
# a system that has just started is busy with itself
calm() { for _ in $(seq 20); do [ "$(timeout 10 adb shell cat /proc/loadavg | cut -d. -f1)" -lt 4 ] 2> /dev/null && return 0; sleep 4; done; }
root() { timeout 30 adb root > /dev/null; sleep 2; timeout 60 adb wait-for-device; }
lines() { for p in 8791 8792; do timeout 20 adb reverse tcp:$p tcp:$p > /dev/null; done; }
log() { setsid nohup adb logcat -v time >> "$OUT/logcat.txt" 2> /dev/null < /dev/null & }
# the newest versions, written down the way the server keeps them
sql() { psql -qh 127.0.0.1 -U familya familya_test -c "$1"; }
entry() { printf '"%s":{"code":99,"name":"99","file":"%s-99.apk","size":%s,"sha":"%s"}' "$1" "$1" "$(stat -c %s "$new/$1-99.apk")" "$(sha256sum "$new/$1-99.apk" | cut -d' ' -f1)"; }
offer() { sql "insert into familya_settings values ('release', '{$(entry app),$(entry kids)}') on conflict (key) do update set value = excluded.value"; }
withdraw() { sql "delete from familya_settings where key = 'release'"; }
run() {
  say "$1"
  # the sensor for fingers is a part of Android that only tests may use
  timeout "$3" adb shell am instrument -w -r $([ "${API%%.*}" -ge 31 ] && echo --no-hidden-api-checks) -e class "com.familya.e2e.$1" -e lang "$LNG" -e from "$2" -e console "$(cat ~/.emulator_console_auth_token 2>/dev/null)" com.familya.e2e/androidx.test.runner.AndroidJUnitRunner > "$OUT/$1.txt"
  python3 -I "$here/read.py" "$OUT/$1.txt" | tee "$OUT/$1.result"
  cat "$OUT/$1.result" >> "$OUT/result.txt"
  ! grep -q '^FAIL' "$OUT/$1.result"
}
starts() { # <file> <package> <a word on its first page>
  timeout 120 adb install "$APKS/$1-release.apk" | tail -1
  adb shell monkey -p "$2" -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
  for _ in $(seq 15); do
    sleep 3
    timeout 20 adb shell uiautomator dump /data/local/tmp/page.xml > /dev/null 2>&1
    if adb shell cat /data/local/tmp/page.xml | grep -q "$3"; then
      say "ok   $2 starts" | tee -a "$OUT/result.txt"
      adb shell screencap -p "/data/local/tmp/shots/800-$1.png"
      return 0
    fi
  done
  say "FAIL $2 does not start" | tee -a "$OUT/result.txt"
  adb shell screencap -p "/data/local/tmp/shots/800-$1.png"
  bad=1
}

case $1 in
tools) # the emulator may use the processor directly, and its programs are found
  echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules > /dev/null
  sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
  npm install --silent --no-audit --no-fund --prefix ~/tools deno@2
  for p in "$HOME/tools/node_modules/.bin" "$ANDROID_HOME/cmdline-tools/latest/bin" "$ANDROID_HOME/platform-tools" "$ANDROID_HOME/emulator"; do echo "$p" >> "$GITHUB_PATH"; done
  ;;
server) # the real function, a database and a stand-in for the realtime service
  sudo systemctl start postgresql
  sudo -u postgres psql -qc "create role familya login superuser password 'local'" -c "create role anon" -c "create role authenticated"
  sudo -u postgres psql -qc "create database familya_test owner familya"
  psql -qh 127.0.0.1 -U familya familya_test -f "$server/schema.sql"
  mkdir -p "$new"
  cp "$APKS/child-new.apk" "$new/kids-99.apk"
  cp "$APKS/supervisor-new.apk" "$new/app-99.apk"
  export SUPABASE_DB_URL=postgres://familya:local@127.0.0.1:5432/familya_test SUPABASE_URL=http://127.0.0.1:8792 SUPABASE_ANON_KEY=public-key SUPABASE_SERVICE_ROLE_KEY=service-key PORT=8791 RELEASES=$new
  cd "$server"
  setsid nohup deno run -A --no-lock tests/hub.ts > "$OUT/hub.txt" 2>&1 < /dev/null &
  setsid nohup deno run -A --no-lock tests/serve.ts > "$OUT/server.txt" 2>&1 < /dev/null &
  for _ in $(seq 60); do curl -s -o /dev/null http://127.0.0.1:8791/ && break; sleep 1; done
  answer=$(curl -s -m 20 -X POST -d '{}' http://127.0.0.1:8791/familya/state)
  say "server: $answer"
  [ "$answer" = '{"error":"signin"}' ]
  ;;
phone)
  image="system-images;android-$API;$KIND;x86_64"
  (yes 2> /dev/null || true) | sdkmanager --install platform-tools emulator "$image" > "$OUT/sdk.txt" 2>&1 || { tail -5 "$OUT/sdk.txt"; exit 9; }
  echo no | avdmanager create avd -f -n t -k "$image" -d pixel_5 -p "$ANDROID_AVD_HOME/t.avd" > "$OUT/avd.txt" 2>&1
  [ -f "$ANDROID_AVD_HOME/t.avd/config.ini" ] || { cat "$OUT/avd.txt"; exit 9; }
  IFS=x read -r w h dpi <<< "$SIZE"
  sed -i '/^hw.lcd\.\|^hw.keyboard=\|^hw.gps=\|^disk.dataPartition.size=\|^skin\./d' "$ANDROID_AVD_HOME/t.avd/config.ini"
  { echo "hw.lcd.width=$w"; echo "hw.lcd.height=$h"; echo "hw.lcd.density=$dpi"; echo "hw.keyboard=yes"; echo "hw.gps=yes"; echo "disk.dataPartition.size=6G"; } >> "$ANDROID_AVD_HOME/t.avd/config.ini"
  setsid nohup emulator -avd t -no-window -gpu swiftshader_indirect -noaudio -no-boot-anim -no-snapshot -no-metrics -camera-back none -camera-front none -memory 4096 -cores 4 > "$OUT/emulator.txt" 2>&1 < /dev/null &
  sleep 5
  booted
  say "started: $(adb shell getprop ro.build.fingerprint)"
  root
  adb shell settings put global hide_error_dialogs 1
  if [ "$LNG" = ar ]; then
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
  adb shell setprop persist.log.tag.Familya DEBUG
  adb logcat -G 16M
  log
  lines
  adb shell "mkdir -p /data/local/tmp/shots; chmod 777 /data/local/tmp/shots"
  if [ -f "$APKS/e2e-debug.apk" ]; then
    for a in child supervisor e2e; do timeout 120 adb install -r "$APKS/$a-debug.apk" | tail -1; done
    adb push "$APKS/sample-game-debug.apk" /data/local/tmp/sample.apk > /dev/null
    for a in tube web home; do adb push "$APKS/sample-$a-debug.apk" "/data/local/tmp/$a.apk" > /dev/null; done
    adb shell "chmod 644 /data/local/tmp/*.apk"
    # Chrome opens without its first questions
    adb shell "echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line; am set-debug-app --persistent com.android.chrome" > /dev/null 2>&1
  fi
  adb shell wm dismiss-keyguard
  sleep 5
  calm
  say "ready: $(adb shell wm size | tail -1)"
  ;;
kid)
  offer
  run KidTest 1 1700
  ended=$?
  withdraw
  exit $ended
  ;;
restart)
  timeout 60 adb reboot
  sleep 12
  booted
  root
  log
  adb shell wm dismiss-keyguard
  # at first the phone finds no server: the lock has to come out of its own memory
  (sleep 25; lines) &
  run RebootTest 6 600
  ;;
supervisor)
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard
  lines
  run SupervisorTest 7 800
  ;;
renew)
  offer
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard
  lines
  run RenewTest 9 420
  ;;
release)
  bad=0
  if [ "$LNG" = ar ]; then starts child com.familya.kids "ربط الهاتف"; starts supervisor com.familya.app "حساب جديد"
  else starts child com.familya.kids "Connect the phone"; starts supervisor com.familya.app "New account"; fi
  exit $bad
  ;;
show) # everything needed to understand the run, in the log of the job
  timeout 120 adb pull /data/local/tmp/shots "$OUT/shots" > /dev/null
  timeout 60 adb pull /sdcard/Android/data/com.familya.e2e/files "$OUT/dumps" > /dev/null 2>&1
  grep "/e2e" "$OUT/logcat.txt" | sed 's/^[0-9-]* //; s/I\/e2e *([ 0-9]*): //' > "$OUT/notes.txt"
  grep -A25 "FATAL EXCEPTION\|ANR in com.familya" "$OUT/logcat.txt" | head -150 > "$OUT/crashes.txt"
  echo "::group::notes"; cut -c1-400 "$OUT/notes.txt"; echo "::endgroup::"
  echo "::group::phone"; grep "[A-Z]/Familya *(\|Going to sleep\|Waking up \|Boot completed\|Finished processing BOOT_COMPLETED" "$OUT/logcat.txt" | sed 's/^[0-9-]* //' | cut -c1-330 | tail -1500; echo "::endgroup::"
  echo "::group::crashes"; cut -c1-300 "$OUT/crashes.txt"; echo "::endgroup::"
  echo "::group::server"; [ -f "$OUT/server.txt" ] && tail -30 "$OUT/server.txt"; echo "::endgroup::"
  echo "::group::failures"; for t in KidTest RebootTest SupervisorTest RenewTest; do [ -f "$OUT/$t.txt" ] && grep -A25 "^INSTRUMENTATION_STATUS: stack=" "$OUT/$t.txt" | cut -c1-220 | head -200; done; echo "::endgroup::"
  python3 -m pip install --quiet --break-system-packages pillow 2> /dev/null
  python3 "$here/pack.py" "$OUT"
  ;;
esac
