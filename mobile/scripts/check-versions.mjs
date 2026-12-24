#!/usr/bin/env node
// Latest stable versions from Maven Central / Google Maven metadata.
//   node scripts/check-versions.mjs          print latest stable for every coordinate below
//   node scripts/check-versions.mjs --check  compare with gradle/libs.versions.toml, exit 1 if pinned != latest
import { readFileSync } from 'node:fs';

const G = 'https://dl.google.com/android/maven2/';
const C = 'https://repo1.maven.org/maven2/';
// catalog version key -> [repo, group, artifact]
export const COORDS = {
  kotlin: [C, 'org.jetbrains.kotlin', 'kotlin-gradle-plugin'],
  agp: [G, 'com.android.tools.build', 'gradle'],
  compose: [C, 'org.jetbrains.compose', 'compose-gradle-plugin'],
  composeMaterial3: [C, 'org.jetbrains.compose.material3', 'material3'],
  composeAdaptive: [C, 'org.jetbrains.compose.material3.adaptive', 'adaptive'],
  navigation3: [C, 'org.jetbrains.androidx.navigation3', 'navigation3-ui'],
  lifecycle: [C, 'org.jetbrains.androidx.lifecycle', 'lifecycle-viewmodel-compose'],
  ktor: [C, 'io.ktor', 'ktor-client-core'],
  serialization: [C, 'org.jetbrains.kotlinx', 'kotlinx-serialization-json'],
  coroutines: [C, 'org.jetbrains.kotlinx', 'kotlinx-coroutines-core'],
  sqldelight: [C, 'app.cash.sqldelight', 'runtime'],
  sqlcipher: [C, 'net.zetetic', 'sqlcipher-android'],
  androidxSqlite: [G, 'androidx.sqlite', 'sqlite'],
  koin: [C, 'io.insert-koin', 'koin-core'],
  coil: [C, 'io.coil-kt.coil3', 'coil-compose'],
  datastore: [G, 'androidx.datastore', 'datastore-preferences'],
  materialKolor: [C, 'com.materialkolor', 'material-kolor'],
  activity: [G, 'androidx.activity', 'activity-compose'],
  coreKtx: [G, 'androidx.core', 'core-ktx'],
  work: [G, 'androidx.work', 'work-runtime'],
  biometric: [G, 'androidx.biometric', 'biometric'],
  glance: [G, 'androidx.glance', 'glance-appwidget'],
  webkit: [G, 'androidx.webkit', 'webkit'],
  media3: [G, 'androidx.media3', 'media3-exoplayer'],
  firebaseBom: [G, 'com.google.firebase', 'firebase-bom'],
  googleServices: [G, 'com.google.gms', 'google-services'],
  youtubePlayer: [C, 'com.pierfrancescosoffritti.androidyoutubeplayer', 'core'],
  roborazzi: [C, 'io.github.takahirom.roborazzi', 'roborazzi'],
  robolectric: [C, 'org.robolectric', 'robolectric'],
  composeUiTest: [G, 'androidx.compose.ui', 'ui-test-junit4'],
  turbine: [C, 'app.cash.turbine', 'turbine'],
  junit: [C, 'junit', 'junit'],
  androidxTest: [G, 'androidx.test', 'core'],
  androidxTestJunit: [G, 'androidx.test.ext', 'junit'],
};

const UNSTABLE = /(alpha|beta|rc|dev|eap|snapshot|-m\d|milestone|preview)/i;
const cmp = (a, b) => {
  const pa = a.split(/[.-]/).map((x) => (isNaN(x) ? x : Number(x)));
  const pb = b.split(/[.-]/).map((x) => (isNaN(x) ? x : Number(x)));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0, y = pb[i] ?? 0;
    if (x !== y) return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
  }
  return 0;
};

export async function latest([repo, group, artifact]) {
  const url = `${repo}${group.replaceAll('.', '/')}/${artifact}/maven-metadata.xml`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const xml = await res.text();
  const versions = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map((m) => m[1]).filter((v) => !UNSTABLE.test(v));
  return versions.sort(cmp).at(-1);
}

const check = process.argv.includes('--check');
const pinned = check
  ? Object.fromEntries([...readFileSync(new URL('../gradle/libs.versions.toml', import.meta.url), 'utf8')
      .split('[libraries]')[0].matchAll(/^(\w+)\s*=\s*"([^"]+)"/gm)].map((m) => [m[1], m[2]]))
  : {};
let behind = 0;
const rows = await Promise.all(Object.entries(COORDS).map(async ([k, c]) => [k, await latest(c).catch((e) => `ERROR ${e.message}`)]));
for (const [k, v] of rows) {
  if (!check) { console.log(`${k} = "${v}"`); continue; }
  if (!(k in pinned)) continue;
  const mark = pinned[k] === v ? 'ok' : (behind++, `pinned ${pinned[k]}`);
  console.log(`${k.padEnd(18)} ${v.padEnd(14)} ${mark}`);
}
if (check && behind) { console.log(`${behind} behind latest stable (update or note why)`); process.exit(1); }
