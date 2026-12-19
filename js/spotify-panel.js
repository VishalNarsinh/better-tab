import {api, session, authorize, disconnect, redirect} from './spotify-api.js';

const title = t => [t?.name, t?.artists?.map(a=>a.name).join(', ')].filter(Boolean).join(' · ');
export function openMusic(body, back, startView) {
  const panel = document.createElement('div');
  panel.className = 'sp-panel';
  panel.innerHTML = `
    <header><span class="sp-grip" title="Drag to move · Right-click for settings"></span><b>Spotify</b><nav hidden><button data-view="player">Player</button><button data-view="browse">Library</button><button data-view="options">Devices</button></nav><button id="exit">Back</button></header>
    <div role="status"></div>
    <section id="setup" hidden>
      <h2>Connect your Premium account</h2>
      <p>1. Create a Web API app in the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Spotify developer dashboard</a>.</p>
      <p>2. Save this exact redirect URI in your app settings.</p>
      <input type="text" readonly id="callback" aria-label="Redirect URI">
      <p>3. Enter your Client ID. Keep the client secret private.</p>
      <form id="login"><input type="text" placeholder="Client ID" required aria-label="Client ID"><button>Connect</button></form>
      <p>Allow access to your library, playlists, recent plays and playback controls. Sign-in lasts for this browser session.</p>
    </section>
    <section id="library" hidden>
      <div id="player">
        <div class="sp-track"><img alt="" draggable="false" hidden referrerpolicy="no-referrer"><div><strong id="playing"></strong><small id="artist"></small></div></div>
        <div class="sp-line sp-seek"><small id="elapsed"></small><input id="seek" type="range" min="0" aria-label="Seek"><small id="duration"></small></div>
        <div class="sp-line transport"><button id="shuffle">Shuffle</button><button id="previous" aria-label="Previous"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4h2v16H4z M20 4 7 12l13 8z"/></svg></button><button id="play">Play</button><button id="next" aria-label="Next"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18 4h2v16h-2z M4 4l13 8-13 8z"/></svg></button><button id="repeat">Repeat</button></div>
      </div>
      <div id="options" hidden>
        <div class="sp-line"><select aria-label="Playback device"></select><button id="devices">Refresh</button></div>
        <div class="sp-line">Volume <input id="volume" type="range" min="0" max="100" aria-label="Volume"></div>
        <button id="logout">Disconnect</button>
      </div>
      <div id="browse" hidden>
      <form id="search"><input type="text" required placeholder="Search songs" aria-label="Search songs"><button>Search</button></form>
      <nav><button id="liked">Liked songs</button><button id="playlists">Playlists</button><button id="recent">Recently played</button></nav>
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
  function view(id) {
    for (const button of panel.querySelectorAll('[data-view]')) {
      const selected = button.dataset.view === id;
      button.setAttribute('aria-pressed', String(selected));
      $('#' + button.dataset.view).hidden = !selected;
    }
    panel.scrollTop = 0;
  }
  for (const button of panel.querySelectorAll('[data-view]')) button.onclick = () => view(button.dataset.view);
  $('#exit').onclick = close;
  const clock = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  function fill(input) {
    input.style.setProperty('--fill', (100 * input.valueAsNumber / Number(input.max)) + '%');
  }
  for (const input of panel.querySelectorAll('input[type=range]')) input.oninput = () => fill(input);
  let positionAt = 0;
  function progress() {
    const total = playback?.item?.duration_ms || 0;
    const extra = playback?.is_playing ? Date.now() - positionAt : 0;
    const position = Math.min(total, (playback?.progress_ms || 0) + extra);
    if (!$('#seek').matches(':active,:focus')) $('#seek').value = position;
    fill($('#seek'));
    $('#elapsed').textContent = clock(position);
    $('#duration').textContent = clock(total);
  }
  $('#callback').value = redirect();
  $('#callback').onclick = e => e.target.select();
  async function devices() {
    const data = await api('me/player/devices');
    select.replaceChildren(new Option('Choose a Spotify device',''));
    for (const d of data.devices) {
      if (d.id && !d.is_restricted) select.add(new Option(d.name,d.id,false,d.is_active));
    }
    if (select.length === 1) info.textContent = 'Open Spotify on a device, then refresh Devices.';
  }
  async function state() {
    playback = await api('me/player');
    const p = playback;
    positionAt = Date.now();
    $('#playing').textContent = p?.item?.name || 'Nothing playing';
    $('#artist').textContent = p?.item?.artists?.map(a => a.name).join(', ') || 'Choose a song in Library';
    const art = $('.sp-track img');
    const src = p?.item?.album?.images?.[1]?.url || p?.item?.album?.images?.[0]?.url;
    art.hidden = !src?.startsWith('https://i.scdn.co/image/');
    if (!art.hidden && art.src !== src) art.src = src;
    $('#play').textContent = p?.is_playing ? 'Pause' : 'Play';
    $('#shuffle').ariaPressed = String(!!p?.shuffle_state);
    $('#repeat').textContent = 'Repeat · '+(p?.repeat_state || 'off');
    $('#seek').max = p?.item?.duration_ms || 1;
    $('#seek').disabled = !p?.item?.duration_ms || !!p.actions?.disallows?.seeking;
    $('#volume').disabled = p?.device?.volume_percent == null || p.device.supports_volume === false;
    progress();
    if (!$('#volume').matches(':active,:focus')) $('#volume').value = p?.device?.volume_percent || 0;
    fill($('#volume'));
    if (p?.device?.id && !select.matches(':focus')) select.value = p.device.id;
  }
  async function command(action, body, method='PUT') {
    const target = select.value ? (action.includes('?') ? '&' : '?')+'device_id='+encodeURIComponent(select.value) : '';
    await api('me/player/'+action+target,method,body);
    setTimeout(()=>{ if (panel.isConnected) run(state); },600);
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
  for (const [id,action] of [['#seek','seek?position_ms='],['#volume','volume?volume_percent=']]) {
    $(id).onchange = e => { e.target.blur(); run(()=>command(action+e.target.value)); };
  }
  function row(item) {
    const uri = item.uri;
    if (!/^spotify:(track|playlist):[a-zA-Z0-9]+$/.test(uri)) return;
    const [,kind,id] = uri.split(':');
    const el = document.createElement('div');
    el.className = 'sp-line';
    const name = document.createElement('a');
    name.textContent = title(item);
    name.href = 'https://open.spotify.com/'+kind+'/'+id;
    name.target = '_blank'; name.rel = 'noopener';
    const play = document.createElement('button');
    play.textContent = 'Play';
    play.onclick = () => run(()=>{
      $('#embed').replaceChildren();
      return command('play',kind==='playlist'?{context_uri:uri}:{uris:[uri]}).then(() => view('player'));
    });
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
    el.append(name,play,embed);
    $('#results').append(el);
  }
  async function load(path, more=false) {
    const n = ++sequence;
    $('#more').hidden = true;
    if (!more) { page = 0; $('#results').replaceChildren(); }
    const data = await api(path+(path.includes('?')?'&':'?')+'limit=10&offset='+page);
    if (n !== sequence) return;
    const list = data.tracks || data;
    for (const entry of list.items || []) if (entry) row(entry.track || entry);
    if (!$('#results').childElementCount) $('#results').textContent = 'No results';
    page += 10;
    $('#more').hidden = !list.next || path.endsWith('recently-played');
    click('#more',()=>load(path,true));
  }
  submit('#search',q=>load('search?type=track&q='+encodeURIComponent(q)));
  click('#liked',()=>load('me/tracks'));
  click('#recent',()=>load('me/player/recently-played'));
  click('#playlists',()=>load('me/playlists'));
  async function start() {
    const on = !!await session();
    $('#setup').hidden = on;
    $('#library').hidden = $('header nav').hidden = !on;
    $('#exit').hidden = on;
    view(['browse', 'options'].includes(startView) ? startView : 'player');
    if (!on) {
      $('#login input').value = (await chrome.storage.local.get('music:client'))['music:client'] || '';
      return;
    }
    clearInterval(timer);
    let ticks = 0;
    timer = setInterval(()=>{
      if (!panel.isConnected) return clearInterval(timer);
      if (document.hidden) return;
      progress();
      if (++ticks % 10) return;
      if (!document.hidden && panel.isConnected) state().catch(e=>{ clearInterval(timer); info.textContent=e.message; });
    },1000);
    await Promise.all([devices(),state()]);
  }
  submit('#login',async client=>{ await authorize(client); await start(); });
  click('#logout',async()=>{ clearInterval(timer); await disconnect(); close(); });
  run(start);
}
