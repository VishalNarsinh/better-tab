import { scripts } from './services.js';

const flags = new Set();
export const enabled = id => flags.has(id);
const key = id => 'access:' + id;
const options = {
  gmail: { origins: ['https://mail.google.com/*'] },
  location: { permissions: ['geolocation'] },
  icons: { origins: ['https://www.google.com/*', 'https://itunes.apple.com/*', 'https://cdn.brandfetch.io/*'] },
};
for (const [id, script] of Object.entries(scripts)) {
  options[id] = { origins: script.matches.map(match => match.split('/').slice(0, 3).join('/') + '/*') };
}

export async function requestSite(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || u.username || u.password || u.hostname.includes('*')) throw Error('Use an HTTPS site.');
  if (!await chrome.permissions.request({ origins: ['https://' + u.hostname + '/*'] })) throw Error('Site access declined.');
}

export async function loadAccess() {
  if (!globalThis.chrome?.permissions) return;
  const saved = await chrome.storage.local.get(Object.keys(options).map(key));
  for (const [id, permission] of Object.entries(options)) {
    if (saved[key(id)] && await chrome.permissions.contains(permission)) flags.add(id);
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const id of Object.keys(options)) {
      if (changes[key(id)]) {
        if (changes[key(id)].newValue) flags.add(id);
        else flags.delete(id);
      }
    }
  });
}

export async function reconcileAccess() {
  const saved = await chrome.storage.local.get(Object.keys(options).map(key));
  for (const [id, permission] of Object.entries(options)) {
    if (saved[key(id)] && !await chrome.permissions.contains(permission)) await disable(id, false);
  }
}

async function disable(id, revoke = true) {
  flags.delete(id);
  const remove = [key(id)];
  if (id === 'spotify') remove.push('music:recent');
  if (id === 'gmail') remove.push('gacc:list', 'gacc:at');
  if (id === 'location') remove.push('wx:coords', 'wx:cache');
  if (scripts[id]) remove.push('watch:' + id, 'watch:' + id + '-cards', 'watch:' + id + '-art');
  await chrome.storage.local.remove(remove);
  if (scripts[id] && (await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length) {
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
  }
  if (revoke) await chrome.permissions.remove(options[id]);
}

export async function changeAccess(id, on) {
  if (!on) return disable(id);
  if (!await chrome.permissions.request(options[id])) return;
  try {
    if (scripts[id] && !(await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length) {
      await chrome.scripting.registerContentScripts([scripts[id]]);
    }
    await chrome.storage.local.set({ [key(id)]: true });
    flags.add(id);
  } catch (err) {
    await disable(id);
    throw err;
  }
}

export function accessItems(items, refresh) {
  return items.map(({ id, name, hint }) => ({
    type: 'toggle', label: name,
    hint: hint || 'Save playback progress locally. Reload the streaming site after changing access.',
    get: () => enabled(id),
    set: async on => {
      try { await changeAccess(id, on); }
      catch (err) { alert(err.message); }
      refresh();
    },
  }));
}

export async function resetAccess() {
  await chrome.storage.session.clear();
  await chrome.scripting.unregisterContentScripts();
  const { origins } = await chrome.permissions.getAll();
  await chrome.permissions.remove({ origins, permissions: ['geolocation'] });
}
