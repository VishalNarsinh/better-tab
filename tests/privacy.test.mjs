import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changeAccess, enabled, reconcileAccess, requestSite } from '../js/access.js';
import { currentPosition } from '../js/weather.js';

const saved = {}, registered = new Map();
let grant = false, requested;
globalThis.addEventListener = () => {};
globalThis.chrome = {
  storage: {
    local: {
      get: async () => saved,
      set: async obj => Object.assign(saved, obj),
      remove: async keys => [].concat(keys).forEach(k => delete saved[k]),
    },
    session: { get: async () => ({ 'pinterest:auth': { token: 'session' } }) },
  },
  permissions: {
    request: async p => { requested = p; return grant; },
    contains: async () => grant,
    remove: async () => true,
  },
  scripting: {
    getRegisteredContentScripts: async ({ ids }) => ids.filter(id => registered.has(id)),
    registerContentScripts: async scripts => scripts.forEach(s => registered.set(s.id, s)),
    unregisterContentScripts: async ({ ids }) => ids.forEach(id => registered.delete(id)),
  },
};

test('no automatic site grants, injection or upstream updater', () => {
  const m = JSON.parse(readFileSync('manifest.json'));
  assert.equal(m.host_permissions, undefined);
  assert.equal(m.content_scripts, undefined);
  assert.equal(m.update_url, undefined);
  assert.ok(!m.permissions.includes('geolocation'));
  assert.doesNotMatch(readFileSync('js/app.js','utf8'), /installUpdate|checkForUpdate/);
});
test('location and Gmail stay off on a fresh installation', async () => {
  await assert.rejects(currentPosition(), /disabled/);
  const { loadGoogleAccounts } = await import('../js/google-widget.js');
  assert.deepEqual(await loadGoogleAccounts(), []);
});
test('denial leaves no registration or consent', async () => {
  await changeAccess('netflix', true);
  assert.equal(enabled('netflix'), false);
  assert.equal(registered.size, 0);
  assert.deepEqual(saved, {});
});
test('each streaming grant registers only its adapter and revocation clears progress', async () => {
  grant = true;
  for (const id of ['netflix','hotstar','prime']) {
    await changeAccess(id, true);
    assert.equal(registered.size, 1);
    assert.ok(registered.get(id).js.includes('js/watch-' + id + '.js'));
    assert.ok(requested.origins.every(o => o.startsWith('https://') && o !== 'https://*/*'));
    saved['watch:' + id] = { position: 10 };
    await changeAccess(id, false);
    assert.equal(registered.size, 0);
    assert.deepEqual(saved, {});
  }
});
test('external revocation removes cached Gmail account data', async () => {
  grant = true;
  await changeAccess('gmail', true);
  saved['gacc:list'] = ['account'];
  grant = false;
  await reconcileAccess();
  assert.deepEqual(saved, {});
  assert.equal(enabled('gmail'), false);
});
test('request only a named HTTPS site and keep secrets out of permission patterns', async () => {
  grant = true;
  await assert.rejects(requestSite('http://example.org'));
  await assert.rejects(requestSite('https://*.example.org'));
  await requestSite('https://example.org/private/calendar.ics');
  assert.deepEqual(requested.origins,['https://example.org/*']);
});
test('Pinterest reads credentials from session storage', async () => {
  const { getAuth } = await import('../js/pinterest.js');
  assert.equal((await getAuth()).token,'session');
});

test('Spotify requires opt-in and disconnect clears local listening history', async () => {
  grant = false;
  await changeAccess('spotify', true);
  assert.equal(enabled('spotify'), false);
  assert.equal(registered.size, 0);
  grant = true;
  await changeAccess('spotify', true);
  assert.deepEqual(requested.origins, ['https://open.spotify.com/*']);
  assert.deepEqual(registered.get('spotify').js, ['js/spotify-player.js']);
  saved['music:recent'] = [{ title: 'Example' }];
  await changeAccess('spotify', false);
  assert.equal(enabled('spotify'), false);
  assert.equal(registered.size, 0);
  assert.equal(saved['music:recent'], undefined);
});
