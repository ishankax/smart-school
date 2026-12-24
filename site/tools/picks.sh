#!/bin/bash
# The photos chosen for the site (each one checked at full size first). Re-runs tools/photos.mjs pick from the saved
# search lists in work/photos/. Run on claude-ct in site-build/.
export PATH=$HOME/node/bin:$PATH
cd "$(dirname "$0")/.."
p() { timeout 180 node tools/photos.mjs pick "$@" || echo "FAIL $*"; }
p hero 17 hero 0,0.14,0.86,0.86
p hero 4 labs
p teachers 0 teachers
p parents 7 parents
p library 0 library
p mobile 9 phone-home
p hero 26 students
p hero 0 schools
p hero 23 lessons 0.02,0.02,0.96,0.86
p hero 31 papers
p mobile 4 games
p parents 0 practice
p hero 7 explore
p parents 8 safety
p hero 6 languages
p hero 22 features 0,0,0.9,0.88
p mobile 6 mobile
# App screenshots: PNG -> WebP (Astro makes AVIF/WebP sizes from these).
for f in src/assets/screens/*.png; do [ -e "$f" ] || continue; node -e "require('sharp')(process.argv[1]).webp({quality:82}).toFile(process.argv[1].replace(/\.png$/,'.webp')).then(()=>require('fs').unlinkSync(process.argv[1]))" "$f"; done
echo picks-done
