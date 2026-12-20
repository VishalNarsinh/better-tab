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
const clock = p.locator('#clock');
const before = await clock.boundingBox();
const move = async (x,y,dx,dy) => {
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x+dx,y+dy,{steps:12});
  await p.mouse.up();
  await p.waitForTimeout(450);
};
await move(before.x+before.width/2,before.y+before.height/2,-230,80);
const moved = await clock.boundingBox();
assert.ok(Math.abs(moved.x-before.x+230)<3 && Math.abs(moved.y-before.y-80)<3,JSON.stringify({before,moved}));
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
const edge = await widget.locator('.sp-edge.s').boundingBox();
await move(edge.x+40,edge.y+3,0,400);
await p.waitForSelector('.type-todo.size-4x6');
await widget.screenshot({path:'/tmp/todo.png'});
await p.click('.step-toggle');
await p.check('.inline-steps input');
assert.equal(await p.locator('.step-toggle progress').getAttribute('value'),'1');
assert.equal(await widget.locator('.task-tools nav').isVisible(),true);
const point = await p.locator('.todo-check').boundingBox();
await move(point.x+8,point.y+8,110,0);
await p.waitForTimeout(400);
assert.equal(await p.locator('.todo-item').count(),2);
await p.click('.task-undo');
assert.equal(await p.locator('.todo-item').count(),1);
await p.click('.task-tools button:text("Today")');
await p.click('.task-details');
await p.click('.task-sheet [value=focus]');
await p.waitForSelector('.pm-go:text("Pause")');
assert.equal(await p.inputValue('.pm-task'),'Read');
await p.waitForTimeout(600);
await p.reload();
await p.waitForSelector('.task-tag');
await p.waitForTimeout(1800);
await p.waitForSelector('.type-todo.size-4x6');
const restored = await clock.boundingBox();
assert.ok(Math.abs(restored.x-moved.x)<3 && Math.abs(restored.y-moved.y)<3);
await clock.dblclick();
assert.ok(Math.abs((await clock.boundingBox()).x-before.x)<3);
const corner = await widget.locator('.sp-edge.sw').boundingBox();
await move(corner.x+10,corner.y+8,95,-370);
await p.waitForSelector('.type-todo.size-3x2');
assert.equal(await p.textContent('.task-tag'),'Study');
await widget.hover();
await p.click('.todo-fab');
for(const task of ['Gym tomorrow at 6pm','Pick up groceries','Plan weekend trip']){
  await p.fill('.todo-add input',task);
  await p.press('.todo-add input','Enter');
}
await p.press('.todo-add input','Escape');
assert.ok(await p.locator('.task-meta').filter({hasText:'18:00'}).count());
await p.mouse.move(4,4);
for (const [width,height] of [[175,175],[364,174],[380,530]]) {
  await widget.evaluate((el,[w,h])=>{
    el.style.width=w+'px'; el.style.height=h+'px'; el.style.left='20px';
    el.querySelector('.todo-scroll').scrollTop=0;
  },[width,height]);
  await p.waitForTimeout(250);
  await widget.screenshot({path:'/tmp/list'+width+'.png'});
  assert.equal(await widget.locator('.task-tools select').isVisible(),width<320);
  assert.ok(await widget.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
}
assert.deepEqual(errors,[]);
console.log('To-do passed');
}finally{await b.close()}
})()
