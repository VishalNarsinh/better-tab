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
      rect: w.getBoundingClientRect().toJSON(),
      size: w.classList.contains('size-4x6'),
      bottom: w.getBoundingClientRect().bottom,
      limit: Math.min(innerHeight, ...Array.from(document.querySelectorAll('#dockStack > *'))
        .map(el => el.getBoundingClientRect()).filter(r => r.width && r.height &&
          r.left < w.getBoundingClientRect().right + 14 && r.right > w.getBoundingClientRect().left - 14).map(r => r.top)) - 14,
      lyrics: w.querySelector('.sp-lyrics').offsetHeight,
      overflow: panel.scrollHeight - panel.clientHeight,
    };
  });
  assert.ok(result.size && Math.abs(result.bottom - result.limit) <= 1 && result.lyrics > 0 && result.overflow <= 1, JSON.stringify(result));
}
await resize('4×4');
const square = await widget.boundingBox();
await resize('6×4');
const tall = await widget.boundingBox();
assert.ok(Math.abs(square.width - tall.width) < 1 && Math.abs(square.x - tall.x) < 1 && tall.height > square.height, JSON.stringify({square,tall}));
await checkTall();
async function checkBottom() {
  const result = await widget.evaluate(el => ({
    mask: getComputedStyle(el).maskImage,
    bottom: el.getBoundingClientRect().bottom,
    lyricsBottom: el.querySelector('.sp-lyrics').getBoundingClientRect().bottom,
  }));
  assert.equal(result.mask, 'none', JSON.stringify(result));
  assert.ok(result.lyricsBottom <= result.bottom + 1);
}
await checkBottom();
await resize('5×4');
await checkBottom();
await resize('4×4');
const grip = await widget.locator('.sp-edge.s').boundingBox();
const step = (tall.height - square.height) / 2;
await p.mouse.move(grip.x + 60, grip.y + 3);
await p.mouse.down();
for (const row of [1, 2, 1, 2]) {
  await p.mouse.move(grip.x + 60, grip.y + 3 + row * step, {steps: 5});
  await p.waitForTimeout(260);
  const preview = await widget.boundingBox();
  assert.ok(Math.abs(preview.height - square.height - step * row) < 2, JSON.stringify({preview,square,step,row}));
}
await p.mouse.up();
await p.waitForTimeout(300);
await checkTall();
await resize('2×4');
const edge = await widget.locator('.sp-edge.s').boundingBox();
await p.mouse.move(edge.x + 60, edge.y + 3);
await p.mouse.down();
await p.mouse.move(edge.x + 60, 635, {steps:12});
await p.mouse.up();
await p.waitForTimeout(800);
await checkTall();
await p.reload();
await widget.locator('.sp-panel').waitFor();
for(const [width,height] of [[1920,900],[1440,900],[1366,768],[1280,720],[1366,650],[1536,620]]){
  await p.setViewportSize({width,height});
  await p.waitForTimeout(500);
  await checkTall();
}
await p.setViewportSize({width:1920,height:900});
await p.waitForTimeout(600);
for (const side of ['right','left']) {
  const before = await widget.boundingBox();
  await p.mouse.move(before.x + 32, before.y + 26);
  await p.mouse.down();
  await p.mouse.move(side === 'right' ? 1880 : 32, before.y + 26, {steps:15});
  await p.mouse.up();
  await p.waitForTimeout(600);
  await checkTall();
  const box = await widget.boundingBox();
  await checkBottom();
  await resize('5×4');
  await checkBottom();
  await resize('6×4');
  await checkBottom();
  console.log(side, box);
  assert.ok((side === 'right' ? 1920 - box.x - box.width : box.x) < 70);
  assert.ok(Math.abs(box.y + box.height - 886) < 1);
}
await p.click('#addBtn');
await p.click('[data-tab=widgets]');
await p.locator('.widget-card').filter({hasText:/^To-do/}).click();
const todo = p.locator('.type-todo');
await todo.waitFor();
await p.waitForTimeout(800);
async function appearance(){
  await todo.locator('.w-name').click({button:'right'});
  await p.click('[data-act=settings]:visible');
}
await appearance();
await p.getByText('Spotify left · To-do right',{exact:true}).click();
await p.waitForSelector('.type-todo.size-4x6');
assert.ok((await todo.boundingBox()).x > 1400);
assert.ok((await widget.boundingBox()).x < 70);
await appearance();
await p.locator('.glass-control input').last().evaluate(el=>{el.value=13;el.dispatchEvent(new Event('input'))});
await p.getByText('Lock position',{exact:true}).click();
await p.keyboard.press('Escape');
await p.waitForTimeout(450);
await p.reload();
await p.waitForSelector('.type-todo.size-4x6');
assert.equal(await todo.locator('.sp-edge').count(),0);
assert.ok(await todo.evaluate(el=>el.style.backdropFilter.includes('13px')));
assert.deepEqual(errors,[]);
console.log('Spotify 6×4 menu, drag, reload and viewport checks passed.');
}finally{await b.close()}
})()
