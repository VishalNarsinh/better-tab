const authKey = 'music:oauth';
const origins = ['https://accounts.spotify.com/*', 'https://api.spotify.com/*'];
const scopes = 'user-read-playback-state user-modify-playback-state user-read-recently-played user-library-read user-library-modify playlist-read-private playlist-read-collaborative';
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
const random = () => encode(crypto.getRandomValues(new Uint8Array(48)));
export const redirect = () => chrome.identity.getRedirectURL('spotify');
export const session = async () => (await chrome.storage.session.get(authKey))[authKey];
const locked = fn => navigator.locks.request(authKey, fn);

async function exchange(client, params) {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST', credentials: 'omit', redirect: 'error',
    body: new URLSearchParams({client_id: client, ...params}),
  });
  if (!res.ok) throw Error('Spotify authorization failed. Check your app ID and redirect URI, then reconnect.');
  const data = await res.json();
  if (!data.access_token) throw Error('Spotify did not return a token.');
  const auth = {client, token:data.access_token, refresh:data.refresh_token || params.refresh_token,
    expires:Date.now() + data.expires_in * 1000};
  await chrome.storage.session.set({[authKey]:auth});
  return auth;
}

export async function authorize(client) {
  if (!/^[a-f0-9]{32}$/i.test(client)) throw Error('Enter the 32-character Client ID from your Spotify app.');
  if (!await chrome.permissions.request({origins})) throw Error('Spotify access declined.');
  const verifier = random(), state = random();
  const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const query = new URLSearchParams({client_id:client, response_type:'code', redirect_uri:redirect(), scope:scopes,
    state, code_challenge_method:'S256', code_challenge:challenge});
  const back = new URL(await chrome.identity.launchWebAuthFlow({url:'https://accounts.spotify.com/authorize?' + query, interactive:true}));
  const code = back.searchParams.get('code');
  if (back.origin + back.pathname !== redirect() || back.searchParams.get('state') !== state || !code) throw Error('Spotify sign-in cancelled or invalid.');
  await locked(() => exchange(client,{grant_type:'authorization_code',code,redirect_uri:redirect(),code_verifier:verifier}));
  await chrome.storage.local.set({'music:client':client});
}

export async function disconnect() {
  await locked(() => chrome.storage.session.remove(authKey));
  await chrome.permissions.remove({origins});
}

export async function api(path, method='GET', body, retry=true) {
  const auth = await locked(async () => {
    const a = await session();
    if (!a || !await chrome.permissions.contains({origins})) throw Error('Reconnect your Spotify account.');
    if (a.expires > Date.now()+30000 && retry) return a;
    return exchange(a.client,{grant_type:'refresh_token',refresh_token:a.refresh});
  });
  const res = await fetch('https://api.spotify.com/v1/' + path, {
    method, credentials:'omit', redirect:'error', headers:{Authorization:'Bearer '+auth.token, 'Content-Type':'application/json'},
    body: JSON.stringify(body),
  });
  if (res.status === 401 && retry) return api(path,method,body,false);
  if (res.status === 403 && path.startsWith('me/library?')) throw Error('Disconnect and reconnect Spotify to allow changes to Liked Songs.');
  if (res.status === 429) throw Error('Spotify rate limit. Retry in '+(res.headers.get('Retry-After') || 30)+' seconds.');
  if (path.startsWith('playlists/') && [403,404].includes(res.status)) throw Object.assign(Error('Playlist unavailable'), {status:res.status});
  if (res.status === 404) throw Error('Open Spotify on a device and refresh devices.');
  if (!res.ok) throw Error((await res.json().catch(()=>null))?.error?.message || 'Spotify request failed ('+res.status+').');
  return res.status === 204 || method !== 'GET' ? null : res.json();
}
