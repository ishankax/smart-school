// Copy the beat: listen to (and watch) a pattern on the drum and the bell, then tap it back. Sounds are made in the
// browser (Web Audio); the pads also light up, so it works with the sound off.
import { goal } from './index.js';

export default function rhythm(el, { t }) {
  let ac = null, pattern = [], got = 0, wins = 0, busy = false;
  el.innerHTML = `<div class="lab-row" style="justify-content:center">
    <button class="btn ghost" data-s="drum" style="width:130px;height:110px;font-size:20px;border-radius:50%">${t('lab.rhythm.drum')}</button>
    <button class="btn ghost" data-s="bell" style="width:130px;height:110px;font-size:20px;border-radius:50%">${t('lab.rhythm.bell')}</button></div>
    <div class="lab-row" style="justify-content:center"><button class="btn" id="play">${t('lab.rhythm.listen')}</button></div>
    <p class="lab-big" id="say" aria-live="polite"></p><p class="lab-goal" id="goal"></p>`;
  const q = (s) => el.querySelector(s);
  const pad = (s) => el.querySelector(`[data-s="${s}"]`);
  const sound = (s) => {
    try {
      ac ??= new AudioContext();
      const o = ac.createOscillator(), g = ac.createGain(), now = ac.currentTime;
      o.type = s === 'drum' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(s === 'drum' ? 140 : 880, now);
      if (s === 'drum') o.frequency.exponentialRampToValueAtTime(60, now + 0.2);
      g.gain.setValueAtTime(0.6, now); g.gain.exponentialRampToValueAtTime(0.001, now + (s === 'drum' ? 0.25 : 0.6));
      o.connect(g).connect(ac.destination); o.start(now); o.stop(now + 0.7);
    } catch { /* no audio: the light still shows */ }
    const b = pad(s); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 250);
  };
  const play = async () => {
    if (busy) return;
    busy = true; got = 0; q('#say').textContent = t('lab.rhythm.watch');
    for (const s of pattern) { sound(s); await new Promise((r) => setTimeout(r, 550)); }
    busy = false; q('#say').textContent = t('lab.rhythm.your');
  };
  const fresh = () => { pattern = Array.from({ length: 3 + Math.min(wins, 3) }, () => (Math.random() < 0.5 ? 'drum' : 'bell')); play(); };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => {
    if (busy || !pattern.length) return;
    sound(b.dataset.s);
    if (b.dataset.s !== pattern[got]) { got = 0; q('#say').textContent = t('lab.rhythm.again'); return; }
    if (++got === pattern.length) { wins++; q('#say').textContent = t('lab.rhythm.yes'); goal(el, t, 'rhythm', wins >= 4); setTimeout(fresh, 1200); }
  }));
  q('#play').onclick = () => (pattern.length ? play() : fresh());
  goal(el, t, 'rhythm', false);
}
