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
await p.click('#addBtn');
await p.click('[data-tab=widgets]');
await p.locator('.widget-card').filter({hasText:/^To-do/}).click();
const widget = p.locator('.type-todo');
await widget.hover();
await p.click('.todo-fab');
await p.fill('.todo-add input','Read');
await p.press('.todo-add input','Enter');
await p.press('.todo-add input','Escape');
await p.click('.task-details');
await p.selectOption('[name=priority]','High');
await p.fill('[name=tag]','Study');
await p.fill('[name=due]','2024-01-31');
await p.selectOption('[name=repeat]','monthly');
await p.click('.step-add');
await p.fill('[aria-label=Subtask]','Chapter one');
await p.click('.task-sheet [value=save]');
await widget.screenshot({path:'/tmp/todo.png'});
await p.click('.todo-check');
await p.waitForTimeout(400);
assert.equal(await p.locator('.todo-item').count(),2);
await p.click('.task-tools button');
assert.equal(await p.locator('.todo-item').count(),1);
await p.selectOption('.task-tools select','Today');
await p.click('.task-details');
await p.click('.task-sheet [value=focus]');
await p.waitForSelector('.pm-go:text("Pause")');
assert.equal(await p.inputValue('.pm-task'),'Read');
await p.waitForTimeout(600);
await p.reload();
await p.waitForSelector('.task-tag');
assert.equal(await p.textContent('.task-tag'),'Study');
assert.deepEqual(errors,[]);
console.log('To-do passed');
}finally{await b.close()}
})()
