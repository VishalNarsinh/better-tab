const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
const p=await b.newPage({viewport:{width:1366,height:650}});
const errors=[];
p.on('pageerror',e=>errors.push(e.stack));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))});
await p.route('**/*',r=>{
const u=new URL(r.request().url());
if(u.origin!=='http://localhost'){errors.push(u.origin);return r.abort()}
return r.fulfill({path:'.'+u.pathname})
});
await p.addInitScript(()=>{
const storage={get:async k=>JSON.parse(localStorage.data||'{}'),set:async v=>localStorage.data=JSON.stringify({...await storage.get(),...v}),remove:async()=>{}};
Object.assign(window.chrome,{storage:{local:storage,session:storage,onChanged:{addListener(){}}},permissions:{contains:async()=>true,request:async()=>true,remove:async()=>true}});
});
const assert=require('node:assert/strict');
p.setDefaultTimeout(5000);
await p.goto('http://localhost/newtab.html');
await p.waitForTimeout(1900);
await p.click('#settingsBtn');
await p.click('[data-id=wallpaper] .s-head');
for(const id of ['horn','moraine','aurora','falls']){
  await p.click('.wall-item:has(img[src*="-'+id+'-thumb"])');
  await p.waitForFunction(id=>document.querySelector('#wallBg.ready')?.src.endsWith('-'+id+'.jpg'),id);
  await p.waitForTimeout(1600);
  assert.ok(await p.evaluate(id=>document.querySelector('#wallFg').style.maskImage.includes(id+'-mask.svg') && document.querySelector('#wallBg').naturalWidth>=2400,id));
  await p.screenshot({path:'/tmp/'+id+'-tab.jpg'});
}
await p.reload();
await p.waitForSelector('#wallBg.ready[src*="wallpaper-falls"]');
assert.deepEqual(errors,[]);
console.log('Wallpaper selection and reload passed');
}finally{await b.close()}
})()
