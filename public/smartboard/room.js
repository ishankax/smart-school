// A smart board room connection: a WebSocket when the network allows it, polling every 2 s when it does not.
// Messages carry a rising seq; anything already seen is dropped, so a reconnect never replays old commands.
import { api } from '../api.js';

export function joinRoom(code, role, onMsg, onLink = () => {}) {
  let ws = null, seq = -1, timer = 0, closed = false, polling = false, fails = 0;
  const path = (p) => `/api/rooms/${code}/${p}?role=${role}`;
  const got = (m) => {
    if (m.t === 'hello') {
      seq = Math.max(seq, m.seq);
      if (m.state) onMsg(m.state);
      return;
    }
    if (m.seq <= seq) return;
    seq = m.seq;
    onMsg(m);
  };
  async function poll() {
    polling = true;
    onLink('poll');
    try {
      if (seq < 0) got(await api('GET', path('poll')));
      else (await api('GET', `${path('poll')}&since=${seq}`)).items.forEach(got);
    } catch (e) {
      if (e?.status === 403 || e?.status === 404) return onLink('gone', e);
    }
    if (!closed) timer = setTimeout(poll, 2000);
  }
  function open() {
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path('ws')}`);
    } catch {
      return poll();
    }
    let opened = false;
    ws.onopen = () => { opened = true; fails = 0; onLink('live'); };
    ws.onmessage = (e) => { try { got(JSON.parse(e.data)); } catch { /* not ours */ } };
    ws.onclose = () => {
      if (closed) return;
      // Two failed opens in a row: this network blocks WebSockets, so poll instead.
      if (!opened && ++fails >= 2) return poll();
      onLink('retry');
      timer = setTimeout(open, 1500);
    };
  }
  open();
  return {
    send(msg) {
      if (!polling && ws?.readyState === 1) ws.send(JSON.stringify(msg));
      else api('POST', path('send'), msg).catch(() => {});
    },
    close() { closed = true; clearTimeout(timer); ws?.close(); },
  };
}
