const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
const p=await b.newPage({viewport:{width:1366,height:650}});
const errors=[];
p.on('pageerror',e=>errors.push(e.stack));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
await p.route('**/*',r=>{
const u=new URL(r.request().url()); if(u.hostname==='i.scdn.co')return r.fulfill({path:'./assets/icon128.png'});
if(u.origin!=='http://localhost'){errors.push(u.origin);return r.abort()}
return r.fulfill({path:'.'+u.pathname})
});
await p.addInitScript(()=>{
const storage={get:async k=>JSON.parse(localStorage.data||'{}'),set:async v=>localStorage.data=JSON.stringify({...await storage.get(),...v}),remove:async()=>{}};
Object.assign(window.chrome,{storage:{local:storage,session:storage,onChanged:{addListener(){}}},permissions:{contains:async()=>true,request:async()=>true,remove:async()=>true},identity:{getRedirectURL:()=> 'https://example.chromiumapp.org/spotify'},runtime:{getURL:s=>'http://localhost/'+s},scripting:{getRegisteredContentScripts:async()=>[],registerContentScripts:async s=>window.scripts=s}});
});
await p.addInitScript(()=>{chrome.storage.session={get:async()=>({'music:oauth':{token:'fake',expires:Date.now()+600000}})}; window.fetch=async u=>String(u).includes('lrclib.net')?new Response(JSON.stringify({syncedLyrics:'[00:01.00]City lights\n[00:54.00]A silver sky\n[01:20.00]On the road'})):new Response(JSON.stringify(String(u).endsWith('/devices')?{devices:[{id:'pc',name:'Laptop',is_active:true}]}:{item:{album:{images:[{url:'https://i.scdn.co/image/test'}]},name:'Midnight City',artists:[{name:'M83'}],duration_ms:234000},is_playing:true,progress_ms:55000,device:{id:'pc',volume_percent:50}}))});
await p.goto('http://localhost/newtab.html');
await p.waitForTimeout(2300);
p.setDefaultTimeout(4500);
await p.locator('#addBtn').click();
await p.locator('[data-tab="widgets"]').click();
await p.locator('.widget-card').filter({hasText:'Spotify'}).click();
const widget=p.locator('.type-spotify');
const assert=require('node:assert/strict');
await widget.waitFor(); await p.waitForTimeout(700);
async function resize(label){
await widget.locator('.sp-track strong').click({button:'right'});
await p.locator('[data-act=settings]:visible').click();
await p.locator('.w-menu:visible').getByText(label,{exact:true}).click();
await p.keyboard.press('Escape');
await p.waitForTimeout(400);
}
async function checkTall() {
  const result = await widget.evaluate(w => {
    const panel = w.querySelector('.sp-panel');
    return {
      ratio: w.offsetHeight / w.offsetWidth,
      size: w.classList.contains('size-4x6'),
      bottom: w.getBoundingClientRect().bottom,
      limit: document.querySelector('#dockStack').getBoundingClientRect().top - 14,
      lyrics: w.querySelector('.sp-lyrics').offsetHeight,
      overflow: panel.scrollHeight - panel.clientHeight,
    };
  });
  assert.ok(result.ratio > 1.45 && result.ratio < 1.6 && result.size && result.bottom <= result.limit + 1 && result.lyrics > 0 && result.overflow <= 1, JSON.stringify(result));
}
await resize('6×4');
await checkTall();
await resize('2×4');
const edge = await widget.locator('.sp-edge.s').boundingBox();
await p.mouse.move(edge.x + 60, edge.y + 3);
await p.mouse.down();
await p.mouse.move(edge.x + 60, 450, {steps:12});
await p.mouse.up();
await p.waitForTimeout(800);
await checkTall();
await p.reload();
await widget.locator('.sp-panel').waitFor();
for(const [width,height] of [[1440,900],[1366,768],[1280,720],[1366,650],[1536,620]]){
  await p.setViewportSize({width,height});
  await p.waitForTimeout(500);
  await checkTall();
}
assert.deepEqual(errors,[]);
console.log('Spotify 6×4 menu, drag, reload and viewport checks passed.');
}finally{await b.close()}
})()
