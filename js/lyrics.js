// Song metadata only. Never forward Spotify authorization to the lyrics service.
const permission = { origins: ['https://lrclib.net/*'] };
export function parseLyrics(text) {
  const lines = [];
  for (const row of (text || '').split('\n')) {
    const stamps = /\[(\d+):(\d{2}(?:\.\d+)?)\]/g;
    const words = row.replace(stamps, '').trim();
    for (const [,m,s] of row.matchAll(stamps)) {
      lines.push({at:(Number(m)*60 + Number(s))*1000, words:words || '♪'});
    }
  }
  return lines.sort((a,b)=>a.at-b.at);
}

export function lyricCard(root, seek) {
  root.innerHTML = `<div><b>Lyrics</b><button class="ly-switch">Enable</button></div>
    <div class="ly-lines" tabindex="0" aria-label="Lyrics"></div>`;
  const button = root.querySelector('button'), box = root.querySelector('.ly-lines');
  let key, controller, lines = [], active = -1, allowed = false, initialized = false;
  let manualUntil = 0;
  const prompt = 'Enable to send song title, artist, album and duration to LRCLIB for lyrics.';
  box.textContent = prompt;
  const manual = () => { manualUntil = Date.now() + 4500; };
  box.onwheel = box.ontouchstart = manual;
  function reset() {
    controller?.abort();
    lines = [];
    active = -1;
    key = null;
    button.textContent = allowed ? 'Turn off' : 'Enable';
    box.textContent = allowed ? 'Play a song to see lyrics.' : prompt;
  }
  button.onclick = async () => {
    try {
      if (allowed) {
        allowed = false;
        reset();
        await chrome.storage.local.set({'music:lyrics':false});
        await chrome.permissions.remove(permission);
      } else {
        allowed = await chrome.permissions.request(permission);
        if (allowed) await chrome.storage.local.set({'music:lyrics':true});
      }
      initialized = true;
      reset();
    } catch { box.textContent = 'Check your LRCLIB site permission.'; }
  };
  async function load(track, id) {
    reset();
    key = id;
    if (!track?.name || !track.artists?.length || track.type === 'episode') return;
    controller = new AbortController();
    const {signal} = controller;
    const url = new URL('https://lrclib.net/api/get');
    url.searchParams.set('track_name',track.name);
    url.searchParams.set('artist_name',track.artists[0].name);
    if (track.album?.name) url.searchParams.set('album_name',track.album.name);
    if (track.duration_ms) url.searchParams.set('duration',Math.round(track.duration_ms/1000));
    box.textContent = 'Looking up lyrics…';
    try {
      if (!await chrome.permissions.contains(permission)) { allowed = false; reset(); return; }
      const res = await fetch(url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
      if (signal.aborted) return;
      if (res.status === 404) { box.textContent = 'No lyrics available for this song.'; return; }
      if (!res.ok) throw Error();
      const data = await res.json();
      if (signal.aborted) return;
      lines = parseLyrics(data.syncedLyrics);
      if (!lines.length) {
        box.textContent = data.plainLyrics || (data.instrumental ? 'Instrumental' : 'Lyrics unavailable');
        box.scrollTop = 0;
        return;
      }
      manualUntil = 0;
      box.replaceChildren(...lines.map(line => {
        const b = document.createElement('button');
        b.textContent = line.words;
        b.onclick = () => { manualUntil = 0; seek(Math.round(line.at)); };
        return b;
      }));
    } catch { if (!signal.aborted) box.textContent = 'Couldn’t reach LRCLIB.'; }
  }
  return (track, position) => {
    if (!root.isConnected || !root.offsetHeight || document.hidden) return;
    if (!initialized) {
      initialized = true;
      Promise.all([chrome.permissions.contains(permission),chrome.storage.local.get('music:lyrics')])
        .then(([grant,saved])=>{ allowed = grant && saved['music:lyrics'] === true; reset(); }).catch(()=>{});
      return;
    }
    if (!allowed) return;
    const id = track?.uri || track?.id || track?.name;
    if (id !== key) { load(track,id); return; }
    if (!lines.length) return;
    const index = lines.findLastIndex(l => l.at <= position);
    if (index === active) return;
    box.children[active]?.classList.remove('current');
    active = index;
    const line = box.children[index];
    if (!line) return;
    line.classList.add('current');
    if (Date.now() >= manualUntil) box.scrollTo({
      top:line.offsetTop - (box.clientHeight-line.offsetHeight)/2,
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  };
}
