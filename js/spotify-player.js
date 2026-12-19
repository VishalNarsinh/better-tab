// Isolated world on open.spotify.com. Only the visible player bar is read.
(() => {
  if (window.__betterTabMusic) return;
  window.__betterTabMusic = true;
  const key = 'access:spotify';
  const recent = 'music:recent';
  const controls = { toggle: 'playpause', prev: 'skip-back', next: 'skip-forward' };
  const find = id => document.querySelector('[data-testid="' + id + '"]');
  const button = action => find('control-button-' + controls[action]);
  const seconds = node => {
    const parts = node?.textContent.trim().split(':');
    return parts?.every(p => /^\d+$/.test(p)) ? parts.reduce((n,p) => n * 60 + Number(p), 0) : 0;
  };
  function read() {
    const box = find('now-playing-widget') || find('now-playing-bar') || document.querySelector('footer');
    if (!box) return null;
    const link = box.querySelector('a[href*="/track/"],a[href*="/episode/"]');
    const path = link?.pathname.match(/\/(track|episode)\/[a-zA-Z0-9]+/)?.[0];
    const title = (box.querySelector('[data-testid="context-item-link"],[data-testid="now-playing-title"]') || link)?.textContent.trim();
    if (!title || !path || link.origin !== location.origin) return null;
    const artists = [...box.querySelectorAll('a[href*="/artist/"],a[href*="/show/"]')].map(a => a.textContent.trim());
    const image = box.querySelector('img[src*="scdn.co"]')?.src || '';
    const toggle = button('toggle');
    const label = toggle?.getAttribute('aria-label') || '';
    const playing = /pause/i.test(label) || (!/^play$/i.test(label) && navigator.mediaSession?.playbackState === 'playing');
    return {
      title, artist: [...new Set(artists)].join(', ') || box.querySelector('[data-testid="context-item-info-subtitles"]')?.textContent.trim() || '',
      image: /^https:\/\/i\.scdn\.co\/image\/[a-z0-9]+$/i.test(image) ? image : '',
      url: location.origin + path, playing,
      position: seconds(find('playback-position')), duration: seconds(find('playback-duration')),
      actions: Object.keys(controls).filter(k => {
        const el = button(k);
        return el && !el.disabled && el.getAttribute('aria-disabled') !== 'true';
      }),
    };
  }

  let active = false, last = '';
  async function sample() {
    if (!active || !chrome.runtime?.id) return;
    const track = read();
    if (!track) return;
    const marker = [track.url, track.playing, Math.floor(track.position / 10), track.image].join('|');
    if (marker === last) return;
    const data = await chrome.storage.local.get([key, recent]);
    if (!active || !data[key]) return;
    const list = data[recent] || [];
    if (!track.playing && list.length && list[0].url !== track.url) return;
    await chrome.storage.local.set({ [recent]: [track, ...list.filter(t => t.url !== track.url)].slice(0, 8) });
    if (!active) await chrome.storage.local.remove(recent);
    last = marker;
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) {
      active = changes[key].newValue === true;
      last = '';
    }
  });
  chrome.storage.local.get(key).then(data => { active = data[key] === true; return sample(); }).catch(() => {});
  setInterval(() => sample().catch(() => {}), 2000);
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg?.type !== 'music' || sender.id !== chrome.runtime.id ||
        !sender.url?.startsWith(chrome.runtime.getURL('newtab.html')) || !active) return;
    const track = read();
    if (msg.action === 'read') return void reply(track);
    if (!track || track.url !== msg.url || !track.actions.includes(msg.action)) return void reply(false);
    button(msg.action).click();
    reply(true);
  });
})();
