import { t } from './i18n.js';

// JSON API client. Throws {status, error, message} on any non-2xx answer.
export async function api(method, path, body) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) {
    opts.headers['content-type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, opts);
  } catch {
    throw { status: 0, error: 'offline', message: '' };
  }
  const data = await res.json().catch(() => ({}));
  if (res.status >= 500 && data.error !== 'ai_busy') backupHint();
  if (!res.ok) throw { status: res.status, error: data.error || 'error', message: data.message || '' };
  return data;
}

// When the server itself fails, point people once to the read-only backup copy on the other host.
let hinted = false;
function backupHint() {
  if (hinted || typeof document === 'undefined') return;
  hinted = true;
  const p = document.createElement('p');
  p.className = 'backup-hint';
  p.setAttribute('role', 'status');
  const a = document.createElement('a');
  a.href = 'https://backup.eschool.edu.lk';
  a.textContent = 'backup.eschool.edu.lk';
  p.append(t('backup.hint') + ' ', a);
  document.body.prepend(p);
}
