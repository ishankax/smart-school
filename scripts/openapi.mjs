#!/usr/bin/env node
// OpenAPI 3.1 for the Smart School API (backend-changes B10), generated from the route registrations in
// api/worker/src/*.rs so it cannot drift: every route is listed; the app-facing ones carry full shapes (DETAIL).
//   node scripts/openapi.mjs          write docs/openapi.yaml and public/openapi.yaml
//   node scripts/openapi.mjs --check  exit 1 if either file is out of date
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const src = new URL('api/worker/src/', root);
const routes = [];
for (const f of readdirSync(src).filter((f) => f.endsWith('.rs')).sort()) {
  const text = readFileSync(new URL(f, src), 'utf8');
  for (const m of text.matchAll(/\.(get|post|put|patch|delete)(?:_async)?\("(\/api\/[^"*]+)"/g)) {
    routes.push({ method: m[1], path: m[2].replace(/:(\w+)/g, '{$1}'), tag: f.replace('.rs', '') });
  }
}

// Every stable error code the API can return (`fail(status, "code", ...)`), for the app's code -> text map.
const codes = new Set(['upgrade_required']);
for (const f of readdirSync(src).filter((f) => f.endsWith('.rs'))) {
  for (const m of readFileSync(new URL(f, src), 'utf8').matchAll(/fail\(\s*\d{3},\s*"([a-z_]+)"/g)) codes.add(m[1]);
}

const json = (schema) => ({ content: { 'application/json': { schema } } });
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const DETAIL = {
  'post /api/auth/register': { body: ref('Register'), ok: ref('SignedIn') },
  'post /api/auth/login': { body: ref('Login'), ok: ref('SignedIn') },
  'post /api/auth/refresh': { ok: ref('SignedIn'), note: 'Rotates the token: the old one stops working. At most 20 a day.' },
  'post /api/device/switch': { body: ref('Switch'), ok: ref('SignedIn') },
  'get /api/me': { ok: ref('Me') },
  'get /api/me/sessions': { ok: ref('Sessions') },
  'post /api/me/sessions/{id}/revoke': { ok: ref('Revoked') },
  'post /api/me/sessions/revoke-others': { ok: ref('Revoked') },
  'get /api/app/config': { ok: ref('AppConfig'), query: [{ name: 'platform', in: 'query', schema: { type: 'string', enum: ['android'] } }] },
};

const paths = {};
for (const r of routes) {
  const d = DETAIL[`${r.method} ${r.path}`] || {};
  const params = [...r.path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
  const op = {
    tags: [r.tag],
    operationId: `${r.method}_${r.path.replace(/^\/api\//, '').replace(/[{}]/g, '').replace(/[^A-Za-z0-9]+/g, '_')}`,
    ...(d.note ? { description: d.note } : {}),
    ...(params.length || d.query ? { parameters: [...params, ...(d.query || [])] } : {}),
    ...(d.body ? { requestBody: { required: true, ...json(d.body) } } : {}),
    responses: {
      200: { description: 'OK', ...(d.ok ? json(d.ok) : {}) },
      ...(r.method === 'get' ? { 304: { description: 'Not modified (If-None-Match matched the ETag)' } } : {}),
      default: { description: 'Error', ...json(ref('Error')) },
    },
  };
  (paths[r.path] ||= {})[r.method] = op;
}

const str = { type: 'string' };
const int = { type: 'integer' };
const nstr = { type: ['string', 'null'] };
const nint = { type: ['integer', 'null'] };
const doc = {
  openapi: '3.1.0',
  info: {
    title: 'Smart School API',
    version: '1',
    description: [
      'Apps call /api/v1/<path>; the website calls /api/<path>. Same routes; v1 answers carry `api-version: 1`.',
      'Headers from apps: `Authorization: Bearer <token>`, `X-Device-Id` (32 lowercase hex, required for apps),',
      '`X-Client: android/<version> (<code>)`, `X-Device-Name`. Apps must not send `Origin`.',
      'Writes may send `Idempotency-Key` (8-64 visible characters): a repeat returns the first answer with',
      '`idempotent-replay: true`; the same key on another route is 422 key_reused.',
      'JSON GETs return a weak `ETag`; send it back as `If-None-Match` for 304.',
      'An app older than setting app.android.minVersionCode gets 426 upgrade_required on every route but app/config.',
      'Errors are `{error, message}`: `error` is a stable code, `message` is English for logs only.',
    ].join('\n'),
  },
  servers: [{ url: 'https://eschool.edu.lk' }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    schemas: {
      Error: { type: 'object', required: ['error', 'message'], properties: { error: { type: 'string', enum: [...codes].sort() }, message: str } },
      User: { type: 'object', properties: { id: int, name: str, username: nstr, email: nstr, phone: nstr, lang: str, grade: nint, secret_kind: { type: 'string', enum: ['password', 'pin'] }, is_platform_admin: int, avatar: nstr, theme: nstr } },
      SignedIn: { type: 'object', required: ['user', 'token', 'expiresAt'], properties: { user: ref('User'), token: { type: 'string', pattern: '^[0-9a-f]{64}$' }, expiresAt: { ...int, description: 'Unix seconds' } } },
      Register: { type: 'object', required: ['name', 'password', 'lang', 'intent'], properties: { name: str, email: str, phone: str, password: { type: 'string', minLength: 8, maxLength: 64 }, lang: { type: 'string', enum: ['si', 'en', 'ta'] }, intent: { type: 'string', enum: ['parent', 'teacher'] } } },
      Login: { type: 'object', required: ['identifier', 'secret'], properties: { identifier: str, secret: str } },
      Switch: { type: 'object', required: ['userId'], properties: { userId: int, secret: str } },
      Membership: { type: 'object', properties: { id: int, orgId: int, role: str, scope: str, status: str, orgName: nstr, orgType: nstr } },
      Me: { type: 'object', properties: { user: ref('User'), memberships: { type: 'array', items: ref('Membership') }, children: { type: 'array', items: ref('User') } } },
      Sessions: { type: 'object', properties: { sessions: { type: 'array', items: { type: 'object', properties: { id: int, deviceName: nstr, client: nstr, createdAt: int, lastSeenAt: nint, expiresAt: int, current: { type: 'boolean' } } } } } },
      Revoked: { type: 'object', properties: { revoked: int } },
      AppConfig: { type: 'object', properties: { platform: str, minVersionCode: int, latestVersionCode: int, updateUrl: str, serverTime: int } },
    },
  },
  security: [{ bearer: [] }, {}],
  paths: Object.fromEntries(Object.entries(paths).sort(([a], [b]) => a.localeCompare(b))),
};

// Minimal YAML writer: JSON-compatible values only, strings quoted.
const y = (v, ind = '') => {
  if (Array.isArray(v)) return v.length ? v.map((x) => `\n${ind}- ${y(x, ind + '  ').replace(/^\n\s*/, '')}`).join('') : ' []';
  if (v && typeof v === 'object') {
    const e = Object.entries(v);
    return e.length ? e.map(([k, x]) => `\n${ind}${/^[A-Za-z0-9_]+$/.test(k) ? k : JSON.stringify(k)}:${typeof x === 'object' && x !== null ? y(x, ind + '  ') : ' ' + y(x)}`).join('') : ' {}';
  }
  return JSON.stringify(v);
};
const out = `# Generated by scripts/openapi.mjs from api/worker/src. Do not edit by hand.${y(doc)}\n`;
const files = ['docs/openapi.yaml', 'public/openapi.yaml'].map((p) => new URL(p, root));
if (process.argv.includes('--check')) {
  const stale = files.filter((f) => !existsSync(f) || readFileSync(f, 'utf8') !== out);
  if (stale.length) { console.error(`openapi.yaml out of date (${routes.length} routes): run node scripts/openapi.mjs`); process.exit(1); }
  console.log(`openapi.yaml up to date: ${routes.length} routes`);
} else {
  files.forEach((f) => writeFileSync(f, out));
  console.log(`wrote openapi.yaml: ${routes.length} routes, ${Object.keys(DETAIL).length} detailed, ${codes.size} error codes`);
}
