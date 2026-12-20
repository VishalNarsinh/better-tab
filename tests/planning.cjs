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
for(const name of ['Habit Tracker','Countdown']){
  await p.locator('#addBtn').click();
  await p.locator('[data-tab=widgets]').click();
  await p.locator('.widget-card').filter({hasText:name}).click();
  await p.waitForTimeout(750);
}
await p.getByLabel('Habit name').fill('Read');
await p.locator('.habit-days button').nth(5).click();
await p.locator('.habit-days button').last().click();
assert.equal(await p.textContent('.type-habit .w-count'),'2 days in a row');
await p.getByLabel('Event name').fill('Trip');
await p.getByLabel('Event date').fill('2035-01-01');
await p.click('.count-form button');
await p.click('.count-summary button');
await p.click('.count-form button:text("Cancel")');
await p.waitForTimeout(900);
await p.reload();
await p.waitForSelector('.count-summary');
assert.equal(await p.textContent('.count-summary b'),'Trip');
assert.equal(await p.getByLabel('Habit name').inputValue(),'Read');
assert.equal(await p.locator('.habit-days [aria-pressed=true]').count(),2);
for(const type of ['habit','countdown']){
  const card=p.locator('.type-'+type);
  await card.screenshot({path:'/tmp/'+type+'.png'});
  assert.ok(await card.locator('.w-body').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
}
assert.deepEqual(errors,[]);
console.log('Planning widgets passed');
}finally{await b.close()}
})()
