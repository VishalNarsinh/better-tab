import { lyricCard } from './lyrics.js';
import {api, session, authorize, disconnect, redirect} from './spotify-api.js';

const title = t => [t?.name, t?.artists?.map(a=>a.name).join(', ')].filter(Boolean).join(' · ');
const icons = {
  heart: 'M12 21 3.5 12.5C-2 6 6 0 12 6c6-6 14 0 8.5 6.5Z',
  muted: 'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
  link: 'M10 13a5 5 0 0 0 7 .3l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 11a5 5 0 0 0-7-.3l-3 3a5 5 0 0 0 7 7l1.5-1.5',
  add: 'M3 5h13M3 11h10M3 17h7M18 13v8m-4-4h8',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink: 'M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6',
  speaker: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  device: 'M15 16H4V4h16v4M8 20h5m3-9h6v10h-6z',
  check: 'M4 12l5 5L20 6',
};
const icon = key => `<svg class="sp-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
export function openMusic(body, back, startView) {
  const panel = document.createElement('div');
  panel.className = 'sp-panel';
  panel.innerHTML = `
    <div class="sp-tint"></div><div class="sp-tint"></div>
    <header><b><i class="sp-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></i>Spotify</b><nav hidden><button data-view="player">Player</button><button data-view="browse">Library</button><button data-view="options">Devices</button></nav><button id="exit">Web Player</button></header>
    <div role="status" aria-live="polite"></div>
    <section id="setup" hidden>
      <h2>Spotify Connect</h2>
      <p>Use the Spotify desktop or phone app for playback. You can close the Spotify website.</p>
      <details open><summary>Developer app setup</summary>
      <p>1. Create a Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Spotify developer dashboard</a>.</p>
      <p>2. Save this exact redirect URI in your app settings.</p>
      <input type="text" readonly id="callback" aria-label="Redirect URI">
      <p>3. Enter your Client ID. Keep the client secret private.</p>
      </details><form id="login"><input type="text" placeholder="Client ID" required aria-label="Client ID"><button>Connect</button></form>
      <p>Allow saving and removing songs in your library and access to playlists, recent plays and playback controls. Sign-in lasts for this browser session.</p>
    </section>
    <section id="library" hidden>
      <div id="player">
        <div class="sp-track"><img alt="" draggable="false" hidden referrerpolicy="no-referrer"><div><strong id="playing"></strong><small id="artist"></small></div><span class="sp-actions"><button class="sp-like" hidden aria-label="Save to Liked Songs">${icon('heart')}</button><button class="sp-copy" title="Copy track link" aria-label="Copy track link" hidden>${icon('link')}</button></span></div>
        <div class="sp-line sp-seek"><small id="elapsed"></small><input id="seek" type="range" min="0" aria-label="Seek"><small id="duration"></small></div>
        <div class="sp-line transport"><button id="shuffle" aria-label="Shuffle" title="Shuffle"><svg viewBox="0 0 24 24"><path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 4-3m6-6c1-2 2-3 4-3h2m-3-3 3 3-3 3"/></svg></button><button id="previous" aria-label="Previous"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h2v16H4z M20 4 7 12l13 8z"/></svg></button><button id="play" aria-label="Play"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg></button><button id="next" aria-label="Next"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 4h2v16h-2z M4 4l13 8-13 8z"/></svg></button><button id="repeat" aria-label="Repeat"><svg viewBox="0 0 24 24"><path d="M4 11V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3M20 13v2a3 3 0 0 1-3 3H4m3 3-3-3 3-3"/></svg></button></div>
        <div class="sp-line sp-volume"><button class="sp-mute" aria-label="Mute">${icon('speaker')}</button><input class="sp-level" type="range" min="0" max="100" aria-label="Player volume"><small></small></div>
        <aside class="sp-lyrics"></aside>
      </div>
      <div id="options" hidden>
        <div class="sp-device">${icon('device')}<div><small>Listening on</small><strong>Choose a device</strong></div></div>
        <div class="sp-line"><select aria-label="Playback device"></select><button id="devices">Refresh</button></div>
        <div class="sp-line">${icon('speaker')}<input id="volume" type="range" min="0" max="100" aria-label="Volume"><output></output></div>
        <button id="logout">Disconnect</button>
      </div>
      <div id="browse" hidden>
      <form id="search"><input type="text" required placeholder="Search songs or artists" aria-label="Search songs"><button title="Search" aria-label="Search">${icon('search')}</button></form>
      <nav><button id="liked">Liked</button><button id="playlists">Playlists</button><button id="recent">Recent</button><button id="queue">Queue</button></nav>
      <div class="sp-line sp-collection" hidden><button id="back-lists">‹ Playlists</button><a target="_blank" rel="noopener"></a></div>
      <div class="sp-line list-filter" hidden><input type="text" aria-label="Filter tracks" placeholder="Search this playlist"><small aria-live="polite"></small></div>
      <div class="sp-line queue-tools" hidden><strong></strong><button class="queue-refresh">Refresh</button><button class="queue-skip">Skip</button></div>
      <div id="embed"></div><div id="results"></div><button id="more" hidden>Load more</button></div>
    </section>`;
  body.append(panel);
  const $ = s => panel.querySelector(s);
  const info = $('[role=status]');
  const select = $('select');
  let playback, timer, page = 0, sequence = 0;
  const run = async fn => {
    info.textContent = '';
    try { await fn(); }
    catch (e) { info.textContent = e.message; }
  };
  const click = (id, fn) => { $(id).onclick = () => run(fn); };
  const submit = (id, fn) => {
    $(id).onsubmit = e => { e.preventDefault(); run(() => fn(e.target.querySelector('input').value.trim())); };
  };
  function close() {
    clearInterval(timer);
    panel.remove();
    back();
  }
  let noticeTimer;
  function notice(message) {
    clearTimeout(noticeTimer);
    info.textContent = message;
    noticeTimer = setTimeout(() => { if (info.textContent === message) info.textContent = ''; }, 2400);
  }
  function view(id) {
    if (id === 'browse' && !$('#results').childElementCount && !sequence) run(() => load('me/player/recently-played'));
    for (const button of panel.querySelectorAll('[data-view]')) {
      const selected = button.dataset.view === id;
      button.setAttribute('aria-pressed', String(selected));
      $('#' + button.dataset.view).hidden = !selected;
    }
    $('header nav').style.setProperty('--tab', ['player','browse','options'].indexOf(id));
    panel.scrollTop = 0;
  }
  for (const button of panel.querySelectorAll('[data-view]')) button.onclick = () => view(button.dataset.view);
  $('#exit').onclick = close;
  const clock = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  function fill(input) {
    input.style.setProperty('--fill', (100 * input.valueAsNumber / Number(input.max)) + '%');
  }
  for (const input of panel.querySelectorAll('input[type=range]')) input.oninput = () => fill(input);
  const lyrics = lyricCard($('.sp-lyrics'), ms => run(() => command('seek?position_ms='+ms)));
  const expand = document.createElement('button');
  expand.className = 'sp-expand';
  expand.title = expand.ariaLabel = 'Expand lyrics';
  expand.innerHTML = icon('expand');
  const size = document.createElement('button'), align = document.createElement('button');
  size.textContent = 'Aa';
  size.title = size.ariaLabel = 'Larger lyrics';
  align.innerHTML = '<svg class="sp-icon" viewBox="0 0 24 24"><path d="M3 5h18M7 12h10M3 19h18"/></svg>';
  align.title = align.ariaLabel = 'Center lyrics';
  for (const [button, name] of [[size,'large'],[align,'center']]) {
    button.className = 'ly-style';
    button.ariaPressed = 'false';
    button.onclick = () => {
      button.ariaPressed = String(panel.classList.toggle('lyrics-' + name));
      $('.ly-lines .current')?.scrollIntoView({block:'center'});
    };
  }
  $('.sp-lyrics > div').append(size, align, expand);
  expand.onclick = () => {
    const full = panel.classList.toggle('reading');
    expand.title = expand.ariaLabel = full ? 'Collapse lyrics' : 'Expand lyrics';
    expand.innerHTML = icon(full ? 'shrink' : 'expand');
    $('.ly-lines .current')?.scrollIntoView({block:'nearest'});
  };
  $('.sp-copy').onclick = () => run(async () => {
    await navigator.clipboard.writeText('https://open.spotify.com/' + playback.item.uri.split(':').slice(1).join('/'));
    notice('Track link copied');
  });
  const level = $('.sp-level'), volume = $('#volume'), mute = $('.sp-mute');
  let restore = 50;
  function showVolume(value) {
    for (const input of [level,volume]) {
      input.value = value;
      fill(input);
    }
    $('output').value = $('.sp-volume small').textContent = value + '%';
    mute.title = mute.ariaLabel = value ? 'Mute' : 'Unmute';
    mute.innerHTML = icon(value ? 'speaker' : 'muted');
  }
  async function changeVolume(value) {
    const previous = playback?.device?.volume_percent ?? 0;
    showVolume(value);
    try {
      await command('volume?volume_percent=' + value);
    } catch (error) {
      showVolume(previous);
      throw error;
    }
  }
  for (const input of [level,volume]) {
    input.oninput = () => showVolume(input.valueAsNumber);
    input.onchange = () => { input.blur(); run(() => changeVolume(input.valueAsNumber)); };
  }
  click('.sp-mute', () => {
    if (level.valueAsNumber) restore = level.valueAsNumber;
    return changeVolume(level.valueAsNumber ? 0 : restore);
  });

  const like = $('.sp-like');
  let currentUri, libraryRequest = 0;
  function liked(saved) {
    like.ariaPressed = String(saved);
    like.title = like.ariaLabel = saved ? 'Remove from Liked Songs' : 'Save to Liked Songs';
    like.disabled = false;
  }
  async function checkLibrary(uri) {
    if (currentUri === uri) return;
    currentUri = uri;
    const request = ++libraryRequest;
    like.hidden = !/^spotify:track:[a-zA-Z0-9]+$/.test(uri);
    if (like.hidden) return;
    like.disabled = true;
    try {
      const [saved] = await api('me/library/contains?uris=' + encodeURIComponent(uri));
      if (request === libraryRequest) liked(saved);
    } catch (error) {
      if (request !== libraryRequest) return;
      like.hidden = true;
      currentUri = undefined;
      throw error;
    }
  }
  click('.sp-like', async () => {
    const request = libraryRequest;
    const save = like.ariaPressed !== 'true';
    like.disabled = true;
    try {
      await api('me/library?uris=' + encodeURIComponent(currentUri), save ? 'PUT' : 'DELETE');
      if (request === libraryRequest) liked(save);
    } finally {
      if (request === libraryRequest) like.disabled = false;
    }
  });
  let positionAt = 0;
  function progress() {
    const total = playback?.item?.duration_ms || 0;
    const extra = playback?.is_playing ? Date.now() - positionAt : 0;
    const position = Math.min(total, (playback?.progress_ms || 0) + extra);
    if (!$('#seek').matches(':active,:focus')) $('#seek').value = position;
    fill($('#seek'));
    $('#elapsed').textContent = clock(position);
    $('#duration').textContent = clock(total);
    lyrics(playback?.item,position);
  }
  $('#callback').value = redirect();
  $('#callback').onclick = e => e.target.select();
  async function devices() {
    const data = await api('me/player/devices');
    select.replaceChildren(new Option('Choose a Spotify device',''));
    for (const d of data.devices) {
      if (d.id && !d.is_restricted) select.add(new Option(d.name,d.id,false,d.is_active));
    }
    if (select.length === 1) info.textContent = 'Start Spotify on your computer or phone, then refresh Devices.';
  }
  let revision = 0, syncTimer;
  function controls(playing, shuffle, repeat = 'off') {
    panel.classList.toggle('is-playing', !!playing);
    const play = $('#play');
    play.title = play.ariaLabel = playing ? 'Pause' : 'Play';
    play.querySelector('path').setAttribute('d', playing ? 'M6 4h4v16H6z M14 4h4v16h-4z' : 'M7 4v16l13-8z');
    $('#shuffle').ariaPressed = String(!!shuffle);
    $('#repeat').ariaPressed = String(repeat !== 'off');
    $('#repeat').dataset.mode = repeat;
    $('#repeat').title = $('#repeat').ariaLabel = 'Repeat · ' + repeat;
  }
  async function state() {
    const request = ++revision;
    const result = await api('me/player');
    if (request !== revision || !panel.isConnected) return;
    playback = result;
    const p = playback;
    positionAt = Date.now();
    $('#playing').textContent = p?.item?.name || 'Nothing playing';
    $('#artist').textContent = p?.item?.artists?.map(a => a.name).join(', ') || 'Choose a song in Library';
    $('.sp-device strong').textContent = p?.device?.name || 'Choose a device';
    $('.sp-copy').hidden = !/^spotify:(track|episode):[a-zA-Z0-9]+$/.test(p?.item?.uri);
    $('#playing').title = title(p?.item);
    if (playback?.item?.uri !== currentUri && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('.sp-track div').animate([{opacity:.35,transform:'translateY(5px)'},{}],{duration:260});
    checkLibrary(p?.item?.uri).catch(e => notice(e.message));
    const art = $('.sp-track img');
    const src = p?.item?.album?.images?.[1]?.url || p?.item?.album?.images?.[0]?.url;
    art.hidden = !src?.startsWith('https://i.scdn.co/image/');
    const clearArt = () => {
      art.hidden = true;
      art.removeAttribute('src');
      panel.querySelector('.sp-tint.active')?.classList.remove('active');
    };
    if (art.hidden) clearArt();
    if (!art.hidden && art.src !== src) {
      art.onerror = clearArt;
      art.onload = () => {
        const next = $('.sp-tint:not(.active)');
        next.style.backgroundImage = 'url(' + JSON.stringify(art.src) + ')';
        $('.sp-tint.active')?.classList.remove('active');
        next.classList.add('active');
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          art.animate([{opacity:.2, transform:'translateY(6px) scale(.97)'}, {opacity:1, transform:'none'}], {duration:420,easing:'cubic-bezier(.2,.75,.25,1)'});
      };
      art.src = src;
    }
    controls(p?.is_playing, p?.shuffle_state, p?.repeat_state);
    $('#seek').max = p?.item?.duration_ms || 1;
    $('#seek').disabled = !p?.item?.duration_ms || !!p.actions?.disallows?.seeking;
    volume.disabled = level.disabled = mute.disabled = p?.device?.volume_percent == null || p.device.supports_volume === false;
    progress();
    if (![volume,level].some(input => input.matches(':active,:focus'))) showVolume(p?.device?.volume_percent || 0);
    if (p?.device?.id && !select.matches(':focus')) select.value = p.device.id;
  }
  async function command(action, body, method='PUT') {
    const target = select.value ? (action.includes('?') ? '&' : '?')+'device_id='+encodeURIComponent(select.value) : '';
    const before = playback;
    const request = ++revision;
    clearTimeout(syncTimer);
    if (before) {
      const params = new URLSearchParams(action.split('?')[1]);
      playback = {...before};
      if (action === 'play' || action === 'pause') {
        playback.progress_ms = Number($('#seek').value);
        positionAt = Date.now();
        playback.is_playing = action === 'play';
      }
      if (action.startsWith('shuffle?')) playback.shuffle_state = params.get('state') === 'true';
      if (action.startsWith('repeat?')) playback.repeat_state = params.get('state');
      if (action.startsWith('seek?')) {
        playback.progress_ms = Number(params.get('position_ms'));
        positionAt = Date.now();
      }
      controls(playback.is_playing, playback.shuffle_state, playback.repeat_state);
    }
    try {
      await api('me/player/'+action+target,method,body);
    } catch (error) {
      if (request === revision) {
        playback = before;
        controls(before?.is_playing, before?.shuffle_state, before?.repeat_state);
      }
      throw error;
    } finally {
      if (request === revision) syncTimer = setTimeout(() => {
        if (panel.isConnected) state().catch(e => { info.textContent = e.message; });
      }, 500);
    }
  }
  select.onchange = () => run(async()=>{
    if (!select.value) return;
    await api('me/player','PUT',{device_ids:[select.value],play:!!playback?.is_playing});
    select.blur();
    setTimeout(()=>{ if (panel.isConnected) run(state); },800);
  });
  click('#devices',devices);
  click('#previous',()=>command('previous',undefined,'POST'));
  click('#next',()=>command('next',undefined,'POST'));
  click('#play',()=>command(playback?.is_playing?'pause':'play'));
  click('#shuffle',()=>command('shuffle?state='+!playback?.shuffle_state));
  click('#repeat',()=>command('repeat?state='+({off:'context',context:'track',track:'off'}[playback?.repeat_state] || 'context')));
  $('#seek').onchange = e => { e.target.blur(); run(()=>command('seek?position_ms='+e.target.value)); };
  function row(item, playlist=null, position=0) {
    const uri = item.uri;
    if (!/^spotify:(track|playlist):[a-zA-Z0-9]+$/.test(uri)) return;
    const [,kind,id] = uri.split(':');
    const el = document.createElement('div');
    el.className = 'sp-line';
    el.dataset.search = title(item).toLocaleLowerCase();
    const inline = kind === 'playlist' || !!playlist;
    const name = document.createElement(inline ? 'button' : 'a');
    name.className = 'sp-name';
    name.title = title(item);
    const heading = document.createElement('strong'), subtitle = document.createElement('small');
    heading.textContent = playlist ? (position+1) + '. ' + item.name : item.name;
    subtitle.textContent = item.artists?.map(a=>a.name).join(', ') || item.owner?.display_name || 'Playlist';
    name.append(heading,subtitle);
    if (kind === 'playlist') {
      name.title = 'Choose a song from ' + item.name;
      name.onclick = () => run(() => load('playlists/'+id+'/items',false,item));
      subtitle.textContent = 'Choose a song ›';
    } else if (!playlist) {
      name.href = 'https://open.spotify.com/'+kind+'/'+id;
      name.target = '_blank'; name.rel = 'noopener';
    }
    const play = document.createElement('button');
    play.textContent = 'Play';
    play.title = 'Play on connected device';
    const startPlayback = () => run(()=>{
      $('#embed').replaceChildren();
      const body = playlist ? {context_uri:playlist.uri,offset:{position}}
        : kind === 'playlist' ? {context_uri:uri} : {uris:[uri]};
      return command('play',body).then(() => view('player'));
    });
    play.onclick = startPlayback;
    if (playlist) name.onclick = startPlayback;
    const embed = document.createElement('button');
    embed.textContent = 'In tab';
    embed.onclick = () => {
      const frame = document.createElement('iframe');
      frame.title = title(item);
      frame.src = 'https://open.spotify.com/embed/'+kind+'/'+id;
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      $('#embed').replaceChildren(frame);
      frame.scrollIntoView({block:'nearest'});
    };
    const image = item.album?.images?.at(-1)?.url || item.images?.at(-1)?.url;
    if (image?.startsWith('https://i.scdn.co/image/')) {
      const cover = new Image();
      cover.alt = ''; cover.referrerPolicy = 'no-referrer'; cover.loading = 'lazy';
      cover.src = image;
      el.append(cover);
    } else {
      const tile = document.createElement('span');
      tile.className = 'sp-tile';
      tile.textContent = '♫';
      el.append(tile);
    }
    el.append(name,play);
    if (kind === 'track' && $('.queue-tools').hidden) {
      const add = document.createElement('button');
      add.className = 'sp-add';
      add.title = add.ariaLabel = 'Add to queue';
      add.innerHTML = icon('add');
      add.onclick = () => run(async () => {
        add.disabled = true;
        try {
          await command('queue?uri=' + encodeURIComponent(uri), undefined, 'POST');
          add.innerHTML = icon('check');
          notice('Added to queue');
          setTimeout(() => { add.innerHTML = icon('add'); }, 1500);
        } finally { add.disabled = false; }
      });
      el.append(add);
    }
    el.append(embed);
    $('#results').append(el);
  }
  const filter = $('.list-filter input');
  let moreTracks, searchTimer;
  function filterTracks() {
    const query = filter.value.trim().toLocaleLowerCase();
    let matches = 0;
    for (const row of panel.querySelectorAll('#results .sp-line')) {
      row.hidden = !row.dataset.search.includes(query);
      if (!row.hidden) matches++;
    }
    $('.list-filter small').textContent = matches + (moreTracks ? '+' : '') + ' found';
    clearTimeout(searchTimer);
    if (query && moreTracks) searchTimer = setTimeout(() => {
      if (panel.isConnected && !$('#browse').hidden && moreTracks) run(moreTracks);
    }, 320);
  }
  filter.oninput = () => { $('#results').scrollTop = 0; filterTracks(); };
  click('.queue-refresh',()=>load('me/player/queue'));
  click('.queue-skip',async () => {
    await command('next',undefined,'POST');
    await new Promise(resolve=>setTimeout(resolve,500));
    if (!$('.queue-tools').hidden) await load('me/player/queue');
  });
  let previousList;
  click('#back-lists', () => {
    if (!previousList) return load('me/playlists');
    ++sequence;
    const results = $('#results');
    results.replaceChildren(...previousList.nodes);
    results.scrollTop = previousList.scroll;
    page = previousList.page;
    $('#more').hidden = previousList.hidden;
    $('#more').onclick = previousList.more;
    previousList = null;
    showCollection(null);
  });
  function showCollection(playlist) {
    clearTimeout(searchTimer);
    moreTracks = null;
    filter.value = '';
    $('.list-filter').hidden = !playlist;
    $('.list-filter small').textContent = '';
    $('.queue-tools').hidden = true;
    $('.sp-collection').hidden = !playlist;
    $('#search').hidden = $('#browse nav').hidden = !!playlist;
    $('#embed').replaceChildren();
    if (playlist) {
      const link = $('.sp-collection a');
      link.textContent = playlist.name + ' ↗';
      link.title = 'Open in Spotify';
      link.href = 'https://open.spotify.com/playlist/' + playlist.uri.split(':')[2];
    }
  }
  async function load(path, more=false, playlist=null) {
    if (!more) {
      const results = $('#results');
      previousList = playlist ? {nodes:[...results.children],scroll:results.scrollTop,page,
        hidden:$('#more').hidden,more:$('#more').onclick} : null;
      showCollection(playlist);
    }
    clearTimeout(searchTimer);
    moreTracks = null;
    const n = ++sequence;
    $('#more').hidden = true;
    if (!more) { page = 0; $('#results').replaceChildren(); }
    const isQueue = path === 'me/player/queue';
    const filters = { liked:'me/tracks', playlists:'me/playlists', recent:'me/player/recently-played', queue:'me/player/queue' };
    for (const b of panel.querySelectorAll('#browse nav button')) b.ariaPressed = String(filters[b.id] === path);
    const results = $('#results');
    if (!more) results.textContent = 'Loading…';
    let data;
    const limit = playlist && filter.value.trim() ? 50 : 10;
    const query = (path.includes('?')?'&':'?')+'limit='+limit+'&offset='+page;
    try {
      try { data = await api(isQueue ? path : path+query); }
      catch (error) {
        // Older Spotify apps use the tracks endpoint and wrap each song in track.
        if (!playlist || error.status !== 404 || !path.endsWith('/items')) throw error;
        path = path.replace(/items$/, 'tracks');
        data = await api(path+query);
      }
    } catch (e) {
      if (n !== sequence) return;
      if (more) $('#more').hidden = false;
      if (playlist && [403,404].includes(e.status)) {
        if (!more) results.textContent = 'Spotify did not share these tracks. Open the playlist above to choose a song in Spotify.';
        return;
      }
      if (!more) results.textContent = 'Could not load this list.';
      throw e;
    }
    if (n !== sequence) return;
    if (!more) { results.replaceChildren(); results.scrollTop = 0; }
    const list = isQueue ? {items:data?.queue || []} : data?.tracks || data || {};
    const entries = list.items || [];
    if (isQueue) {
      $('.list-filter').hidden = $('.queue-tools').hidden = false;
      filter.placeholder = 'Find in queue';
      $('.queue-tools strong').textContent = 'Up next · ' + entries.length;
      $('.queue-skip').disabled = !entries.length;
    } else if (playlist) filter.placeholder = 'Search this playlist';
    entries.forEach((entry,i) => {
      const track = entry?.item ?? entry?.track ?? entry;
      if (!track || (playlist && (track.is_local || entry.is_local || track.is_playable === false))) return;
      // Keep Spotify's absolute index even when songs are unavailable or repeated.
      row(track, playlist, (list.offset ?? page) + i);
    });
    if (!$('#results').childElementCount) $('#results').textContent = 'No results';
    const oldPage = page;
    page = (list.offset ?? page) + entries.length;
    $('#more').hidden = !list.next || path.endsWith('recently-played');
    const fetchMore = () => load(path,true,playlist);
    click('#more',fetchMore);
    if (playlist || isQueue) {
      if (playlist && list.next && entries.length && page > oldPage) moreTracks = fetchMore;
      filterTracks();
    }
  }
  submit('#search',q=>load('search?type=track&q='+encodeURIComponent(q)));
  click('#queue',()=>load('me/player/queue'));
  click('#liked',()=>load('me/tracks'));
  click('#recent',()=>load('me/player/recently-played'));
  click('#playlists',()=>load('me/playlists'));
  async function start() {
    const on = !!await session();
    $('#setup').hidden = on;
    $('#library').hidden = $('header nav').hidden = !on;
    $('#exit').hidden = on;
    view(on && ['browse', 'options'].includes(startView) ? startView : 'player');
    if (!on) {
      $('#login input').value = (await chrome.storage.local.get('music:client'))['music:client'] || '';
      $('details').open = !$('#login input').value;
      return;
    }
    clearInterval(timer);
    let ticks = 0;
    timer = setInterval(()=>{
      if (!panel.isConnected) return clearInterval(timer);
      if (document.hidden) return;
      progress();
      if (++ticks % 40) return;
      if (!document.hidden && panel.isConnected) state().catch(e=>{ clearInterval(timer); info.textContent=e.message; });
    },250);
    await Promise.all([devices(),state()]);
  }
  submit('#login',async client=>{ await authorize(client); await start(); });
  click('#logout',async()=>{ clearInterval(timer); await disconnect(); close(); });
  run(start);
}
