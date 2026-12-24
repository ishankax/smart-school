#!/usr/bin/env bash
# Phase gate (app-plan §16). Run on the build container:  bash mobile/scripts/sync.sh 'bash scripts/check.sh'
# Screenshots: CHECK_RECORD=1 re-records the golden images instead of comparing against them.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== i18n: ported strings complete and up to date"
node scripts/i18n-port.mjs >/dev/null

echo "== error codes: the app knows every code in ../public/openapi.yaml"
node -e '
const fs = require("fs");
const y = fs.readFileSync("../public/openapi.yaml", "utf8");
const srv = y.match(/error:\n\s+type: "string"\n\s+enum:((?:\n\s+- "[a-z_]+")+)/)[1].match(/[a-z_]+/g);
const app = fs.readFileSync("core/src/commonMain/kotlin/lk/eudora/lms/core/net/Errors.kt", "utf8");
const miss = srv.filter((c) => !app.includes(`"${c}"`));
if (miss.length) { console.error("missing in KNOWN_ERROR_CODES: " + miss.join(" ")); process.exit(1); }
console.log(`ok (${srv.length} codes)`);'

echo "== WebView: only the labs container and the YouTube player may use it"
ALLOWED='androidApp/src/main/kotlin/lk/eudora/lms/app/(labs|video)/'
hits=$(grep -rlE 'WebView|webkit' --include='*.kt' --include='*.kts' --include='*.xml' core ui androidApp | grep -vE "$ALLOWED|/build/" || true)
if [ -n "$hits" ]; then echo "WebView outside the allowed places:"; echo "$hits"; exit 1; fi
echo "ok ($(grep -rlE 'WebView' --include='*.kt' androidApp/src/main 2>/dev/null | wc -l) allowed file(s))"

shots=verifyRoborazziPlayDebug
[ "${CHECK_RECORD:-0}" = 1 ] && shots=recordRoborazziPlayDebug
./gradlew --console=plain -q \
  :core:jvmTest \
  :androidApp:assemblePlayDebug :androidApp:assembleDirectDebug \
  :androidApp:testDirectDebugUnitTest :androidApp:$shots \
  :androidApp:lintPlayDebug :androidApp:lintDirectDebug
echo "== all checks passed"
