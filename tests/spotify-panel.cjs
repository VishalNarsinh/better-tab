const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
const p=await b.newPage();
p.setDefaultTimeout(3500);
const errors=[],calls=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{
const u=new URL(r.request().url());
if(u.pathname==='/test.html')return r.fulfill({contentType:'text/html',body:'<link rel=stylesheet href=styles.css><body></body>'});
if(u.origin==='http://localhost')return r.fulfill({path:'.'+u.pathname});
if(u.hostname==='lrclib.net'){
  assert.equal(r.request().headers().authorization,undefined);
  calls.push([u.pathname,u.search]);
  return r.fulfill({json:{syncedLyrics:'[00:01.00]First line\n[00:12.00]Current line\n[00:50.50]Later line'}});
}
if(u.hostname==='accounts.spotify.com')return r.fulfill({json:{access_token:'fake',expires_in:3600,refresh_token:'test'}});
if(u.hostname==='open.spotify.com')return r.fulfill({body:'Mock embed'});
if(u.hostname!=='api.spotify.com')return r.abort();
calls.push([u.pathname,u.search,r.request().postData()]);
if(u.pathname.endsWith('/library/contains'))return r.fulfill({json:[false]});
if(u.pathname.endsWith('/me/library'))calls.at(-1)[3]=r.request().method();
if(r.request().method()!=='GET')return r.fulfill({status:204});
const track={uri:'spotify:track:abc123',name:'Lakeside',artists:[{name:'River'}],duration_ms:200000};
if (u.pathname.endsWith('/me/playlists')) return r.fulfill({json:{items:[
  {name:'Road trip',uri:'spotify:playlist:road'},
  {name:'Private mix',uri:'spotify:playlist:denied'}
]}});
if (u.pathname.endsWith('/denied/items')) return r.fulfill({status:403});
if (u.pathname.endsWith('/road/items')) {
  const offset = Number(u.searchParams.get('offset'));
  return r.fulfill({json:offset ? {offset,items:[{item:track}]} :
    {offset,items:[{item:track},{item:null},{item:{...track,is_playable:false}},{item:{...track,name:'Summer'}}],next:'more'}});
}
const json=u.pathname.endsWith('/queue')?{queue:[track]}:u.pathname.endsWith('/devices')?{devices:[{id:'phone',name:'Mobile',is_active:true},{id:'desk',name:'PC'}]}:u.pathname.endsWith('/player')?{item:track,device:{id:'phone',volume_percent:60},progress_ms:15000,is_playing:true}:u.pathname.endsWith('/search')?{tracks:{items:[track]}}:{items:[{track}]};
return r.fulfill({json});
});
await p.goto('http://localhost/test.html');
await p.evaluate(async()=>{
const session={};
Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}});
Object.assign(chrome,{permissions:{request:async()=>true,contains:async()=>true,remove:async()=>true},
storage:{session:{get:async()=>session,set:async o=>Object.assign(session,o),remove:async k=>delete session[k]},local:{get:async()=>({}),set:async()=>{}}},
identity:{getRedirectURL:()=> 'https://example.chromiumapp.org/spotify', launchWebAuthFlow:async ({url})=>{
const q=new URL(url).searchParams;
if(!q.get('code_challenge')||q.get('code_challenge_method')!=='S256')throw Error('PKCE');
return q.get('redirect_uri')+'?code=fake&state='+q.get('state');
}}});
document.body.innerHTML='<section class="widget type-spotify no-name" style="width:380px;height:180px"><div class="w-body"></div></section>';
window.mount = (await import('./js/spotify.js')).spotify.mount;
mount(document.querySelector('.w-body'));
});
await p.waitForSelector('#login');
assert.equal(await p.locator('dialog').count(),0);
await p.fill('#login input','a'.repeat(32));
await p.click('#login button');
await p.waitForSelector('#playing:text("Lakeside")');
await p.evaluate(()=>{const body=document.querySelector('.w-body');body.replaceChildren();mount(body)});
await p.waitForSelector('#playing:text("Lakeside")');
await p.locator('.widget').evaluate(el=>el.style.height='560px');
await p.waitForSelector('.ly-switch');
await p.waitForTimeout(600);
assert.ok(!calls.some(c=>c[0]==='/api/get'));
await p.click('.ly-switch');
await p.waitForSelector('.ly-lines .current');
assert.equal(await p.textContent('.ly-lines .current'),'Current line');
await p.click('.sp-like');
await p.waitForSelector('.sp-like[aria-pressed=true]');
await p.click('.sp-like');
await p.waitForSelector('.sp-like[aria-pressed=false]');
assert.deepEqual(calls.filter(c=>c[0].endsWith('/me/library')).map(c=>c[3]),['PUT','DELETE']);
await p.click('.sp-mute');
await p.click('.sp-mute');
await p.waitForTimeout(150);
assert.ok(calls.some(c=>c[1].includes('volume_percent=0')));
assert.ok(calls.some(c=>c[1].includes('volume_percent=60')));
await p.click('[aria-label="Larger lyrics"]');
await p.click('[aria-label="Center lyrics"]');
assert.equal(await p.locator('.lyrics-large.lyrics-center').count(),1);
await p.click('.sp-copy');
assert.equal(await p.evaluate(()=>window.copied),'https://open.spotify.com/track/abc123');
await p.click('.sp-expand');
assert.equal(await p.locator('.sp-panel.reading').count(),1);
await p.click('.sp-expand');
await p.click('.ly-lines button:text("Later line")');
await p.waitForTimeout(150);
assert.ok(calls.some(c=>c[1].includes('position_ms=50500')));
await p.click('.ly-switch');
await p.waitForSelector('.ly-switch:text("Enable")');
await p.click('[data-view=browse]');
await p.fill('.sp-panel #search input','Lake');
await p.click('.sp-panel #search button');
await p.click('#results .sp-add');
await p.waitForSelector('[role=status]:text("Added to queue")');
assert.ok(calls.some(c=>c[0].endsWith('/queue') && c[1].includes('spotify%3Atrack%3Aabc123')));
await p.click('#queue');
await p.click('.queue-refresh');
await p.click('.queue-skip');
await p.waitForTimeout(700);
await p.waitForSelector('#results strong:text("Lakeside")');
await p.click('#results button:text("Play")');
await p.click('[data-view=browse]');
await p.click('#results button:text("In tab")');
await p.waitForSelector('#embed iframe');
await p.click('#liked');
await p.click('#playlists');
await p.click('.sp-name:has-text("Road trip")');
await p.waitForSelector('.sp-name:has-text("4. Summer")');
await p.fill('.list-filter input','Summer');
await p.waitForSelector('.sp-name:has-text("5. Lakeside")',{state:'attached'});
assert.equal(await p.locator('#results .sp-line:visible').count(),1);
await p.fill('.list-filter input','Lake');
await p.click('.sp-name:has-text("5. Lakeside")');
await p.waitForSelector('#player:visible');
assert.ok(calls.some(([path,,body]) => path.endsWith('/play') && body &&
  JSON.parse(body).context_uri === 'spotify:playlist:road' && JSON.parse(body).offset.position === 4));
await p.click('[data-view=browse]');
await p.click('#back-lists');
await p.click('.sp-name:has-text("Private mix")');
await p.waitForSelector('#results:text("Spotify did not share")');
await p.click('#back-lists');
await p.click('#recent');
await p.click('[data-view=player]');
for(const id of ['play','previous','next','shuffle','repeat'])await p.click('.sp-panel #'+id);
for(const id of ['seek','volume'])await p.locator('.sp-panel #'+id).evaluate(e=>{e.value=42;e.dispatchEvent(new Event('change'))});
await p.click('[data-view=options]');
await p.selectOption('.sp-panel select','desk');
await p.waitForTimeout(200);
await p.click('.sp-panel #logout');
await p.waitForSelector('.sp-panel',{state:'detached'});
console.log(calls.map(x=>x[0]+x[1]),errors);
assert.ok(calls.some(x=>x[2]?.includes('spotify:track:abc123')));
assert.ok(calls.some(x=>x[2]?.includes('desk')));
assert.equal(await p.evaluate(async()=>!!await (await import('./js/spotify-api.js')).session()),false);
assert.deepEqual(errors,[]);
}finally{await b.close()}
})()
