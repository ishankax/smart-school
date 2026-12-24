#!/usr/bin/env bash
# Copy the mobile project (and the web files it bundles) to the build container, then run a command there.
# Usage: bash mobile/scripts/sync.sh [command run in /root/eschool/mobile]
set -euo pipefail
cd "$(dirname "$0")/../.."
rsync -rlt --delete --exclude .gradle --exclude build --exclude .kotlin --exclude 'androidApp/src/main/assets/web' mobile/ android-build:/root/eschool/mobile/
rsync -rlt --delete public/ android-build:/root/eschool/public/
if [ $# -gt 0 ]; then ssh android-build "source /etc/profile.d/android.sh; cd /root/eschool/mobile && $*"; fi
