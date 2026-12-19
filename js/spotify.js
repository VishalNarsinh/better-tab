import { session } from './spotify-api.js';
import { openMusic } from './spotify-panel.js';
import { changeAccess, enabled } from './access.js';

const home = 'https://open.spotify.com/';
const matches = home + '*';
const time = n => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
const safe = t => /^https:\/\/open\.spotify\.com\/(track|episode)\/[a-zA-Z0-9]+$/.test(t?.url);
const send = (id, action, url) => chrome.tabs.sendMessage(id, { type: 'music', action, url }, { frameId: 0 });
async function player(tab) {
  try {
    return await send(tab.id, 'read');
  } catch {
    // Dynamic registration covers future visits. Attach once to an already open player.
    if (!enabled('spotify') || !tab.url?.startsWith(home) || tab.discarded) return null;
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['js/spotify-player.js'] });
      return await send(tab.id, 'read');
    } catch { return null; }
  }
}

export const spotify = {
  name: 'Spotify', description: 'Search your library and control Spotify directly in this widget.',
  icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 4v13a4 4 0 1 1-2-3.46V3l14-2v14a4 4 0 1 1-2-3.46V5L9 6.5z"/></svg>',
  size: '4x2', sizes: ['2x2','2x4','4x2','4x4','4x5','4x6'], hideName: true, theme: {},
  create: () => ({}),
  settings: ({data}) => [
    { label: 'Artwork', choice: [['auto','Auto'],['left','Left'],['right','Right'],['none','Off']],
      get: () => data.art || 'auto', set: v => { data.art = v; } },
    { label: 'Open Premium on', choice: [['player','Player'],['browse','Library'],['options','Devices']],
      get: () => data.start || 'player', set: v => { data.start = v; } },
    { label: 'Show progress', get: () => data.progress !== false, set: v => { data.progress = v; } },
    { label: 'Shuffle and repeat', get: () => data.extras !== false, set: v => { data.extras = v; } },
    { label: 'Show artist', get: () => data.artist !== false, set: v => { data.artist = v; } },
    { note: 'Drag an edge or corner to resize. Drag the header to move.' },
  ],
  mount(body, {data = {}} = {}) {
    body.dataset.art = data.art || 'auto';
    body.classList.toggle('no-progress', data.progress === false);
    body.classList.toggle('no-extras', data.extras === false);
    body.classList.toggle('no-artist', data.artist === false);
    body.innerHTML = `<div class="music">
      <div class="mu-back"></div>
      <div class="mu-top"><b>Spotify</b><button class="mu-library">Library</button><span role="status"></span><button class="mu-history">Recent</button></div>
      <div class="mu-main">
        <div class="mu-art">♫<img alt="" referrerpolicy="no-referrer" hidden></div>
        <div class="mu-info"><strong></strong><div class="mu-artist"></div>
          <div class="mu-progress"><small></small><progress value="0" max="1"></progress><small></small></div>
          <div class="mu-controls">
            <button data-action="prev" aria-label="Previous track"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h2v16H4z M20 4 7 12l13 8z"/></svg></button>
            <button data-action="toggle" aria-label="Play">▶</button>
            <button data-action="next" aria-label="Next track"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 4h2v16h-2z M4 4l13 8-13 8z"/></svg></button>
            <button class="mu-open" aria-label="Open Spotify" title="Open Spotify">↗</button>
          </div>
          <button class="mu-connect"></button>
        </div>
      </div>
      <div class="mu-list" hidden></div>
    </div>`;
    const $ = selector => body.querySelector(selector);
    const art = $('img'), list = $('.mu-list'), status = $('[role=status]');
    const connect = $('.mu-connect'), history = $('.mu-history');
    let current, tab, live, message = '', until = 0, rendered, busy = false;
    function notice(text) { message = text; until = Date.now() + 3000; status.textContent = text; }
    function openPlayer() {
      if (tab && (live || !current)) {
        chrome.tabs.update(tab.id, { active: true }).then(t => chrome.windows.update(t.windowId, { focused: true }))
          .catch(() => chrome.tabs.create({ url: home }));
      } else chrome.tabs.create({ url: current?.url || home });
    }
    function draw(recent) {
      const on = enabled('spotify');
      const t = current;
      status.textContent = Date.now() < until ? message : !on ? 'Private' : live ? t.playing ? 'Now playing' : 'Paused' : t ? 'Last played' : 'Web Player';
      $('strong').textContent = t?.title || (on ? 'Start listening' : 'Connect Spotify');
      $('.mu-artist').textContent = t?.artist || (on ? 'Play a track in Spotify' : 'Save eight recent tracks locally');
      const src = /^https:\/\/i\.scdn\.co\/image\/[a-z0-9]+$/i.test(t?.image) ? t.image : '';
      if (art.getAttribute('src') !== src) {
        art.hidden = !src;
        if (src) art.src = src;
        else art.removeAttribute('src');
        $('.mu-back').style.backgroundImage = src ? 'url("' + src + '")' : '';
      }
      $('.mu-progress').hidden = !t?.duration;
      $('progress').max = t?.duration || 1;
      $('progress').value = t?.position || 0;
      $('.mu-progress small:first-child').textContent = time(t?.position || 0);
      $('.mu-progress small:last-child').textContent = time(t?.duration || 0);
      $('.mu-controls').hidden = !live;
      connect.hidden = live;
      connect.textContent = !on ? 'Allow Spotify' : t ? 'Reopen track' : 'Open Spotify';
      for (const b of body.querySelectorAll('[data-action]')) {
        b.disabled = !live || !t.actions.includes(b.dataset.action);
        if (b.dataset.action === 'toggle') {
          b.textContent = t?.playing ? 'Ⅱ' : '▶';
          b.ariaLabel = t?.playing ? 'Pause' : 'Play';
        }
      }
      history.hidden = !recent.length;
      if (!recent.length) showList(false);
      const signature = JSON.stringify(recent.map(r => [r.url,r.title,r.artist]));
      if (signature !== rendered) {
        rendered = signature;
        list.replaceChildren(...recent.map(r => {
          const a = document.createElement('a');
          a.href = r.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.textContent = [r.title,r.artist].filter(Boolean).join(' · ');
          return a;
        }));
      }
    }
    function showList(show) {
      list.hidden = !show;
      $('.mu-main').hidden = show;
      history.textContent = show ? 'Back' : 'Recent';
    }
    async function refresh() {
      if (web.hidden || busy || document.hidden) return;
      busy = true;
      try {
        let recent = [];
        if (enabled('spotify')) {
          const tabs = await chrome.tabs.query({ url: matches });
          const tracks = await Promise.all(tabs.map(player));
          if (!enabled('spotify')) return;
          const i = tracks.findIndex(t => safe(t) && t.playing);
          const index = i < 0 ? tracks.findIndex(safe) : i;
          recent = ((await chrome.storage.local.get('music:recent'))['music:recent'] || []).filter(safe);
          if (!enabled('spotify')) return;
          tab = tabs[index] || tabs[0];
          current = tracks[index] || recent[0];
          live = index >= 0;
        } else {
          tab = current = null;
          live = false;
        }
        draw(recent);
      } catch { notice('Reconnect Spotify'); }
      finally { busy = false; }
    }
    art.onerror = () => { art.hidden = true; };
    const web = $('.music');
    const showPremium = () => {
      if (web.hidden) return;
      web.hidden = true;
      openMusic(body, () => { web.hidden = false; refresh(); }, data.start);
    };
    $('.mu-library').onclick = showPremium;
    Promise.all([session(), chrome.storage.local.get('music:client')]).then(([auth, saved]) => {
      if (auth || saved['music:client'] || !enabled('spotify')) showPremium();
    }).catch(() => {});
    history.onclick = () => showList(list.hidden);
    $('.mu-open').onclick = openPlayer;
    connect.onclick = async () => {
      if (enabled('spotify')) return openPlayer();
      try {
        await changeAccess('spotify', true);
        if (!enabled('spotify')) notice('Access declined');
        await refresh();
      } catch { notice('Permission unavailable'); }
    };
    for (const b of body.querySelectorAll('[data-action]')) b.onclick = async () => {
      if (!live || !enabled('spotify') || !tab || !current) return;
      try {
        if (!await send(tab.id, b.dataset.action, current.url)) notice('Check Web Player');
      } catch { notice('Player disconnected'); }
      setTimeout(refresh, 300);
    };
    draw([]);
    refresh();
    const timer = setInterval(() => {
      if (!body.isConnected) return clearInterval(timer);
      refresh();
    }, 1500);
  },
};
