// One lesson video for the app's web pane: /watch?v=<unit id>&sub=<si|en|ta>. The app only links videos the API
// returned for the signed-in user, so pupils reach approved videos only. Subtitles: all three, `sub` on by default.
const p = new URLSearchParams(location.search);
const id = p.get('v') || '';
const sub = ['si', 'en', 'ta'].includes(p.get('sub')) ? p.get('sub') : '';
const main = document.getElementById('main');
if (!/^[a-z0-9-]{3,120}$/.test(id)) {
  main.textContent = 'Video not found.';
} else {
  const base = `https://files.eschool.edu.lk/videos/${id}`;
  const names = { si: 'සිංහල', en: 'English', ta: 'தமிழ்' };
  const v = document.createElement('video');
  Object.assign(v, { controls: true, playsInline: true, preload: 'metadata', poster: `${base}/thumb.jpg` });
  v.crossOrigin = 'anonymous';
  v.style.cssText = 'width:100%;max-height:92vh;border-radius:12px;background:#000';
  const src = document.createElement('source');
  Object.assign(src, { src: `${base}/video.mp4`, type: 'video/mp4' });
  v.append(src);
  for (const l of ['si', 'en', 'ta']) {
    const t = document.createElement('track');
    Object.assign(t, { kind: 'subtitles', srclang: l, label: names[l], src: `${base}/${l}.vtt`, default: l === sub });
    v.append(t);
  }
  main.append(v);
}
