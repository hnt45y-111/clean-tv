#!/bin/bash
cd "$(dirname "$0")/server"
command -v node >/dev/null || { echo "ثبّت Node.js أولا من https://nodejs.org"; exit 1; }
[ -d node_modules ] || npm install --omit=dev
echo; echo "===== اكتب هذا العنوان في تطبيق Hopo على الموبايل والشاشة ====="
for ip in $( (ipconfig getifaddr en0 en1; hostname -I) 2>/dev/null ); do echo "   http://$ip:8080"; done
echo "(لا تغلق هذه النافذة أثناء الاستخدام)"
exec node server.js
