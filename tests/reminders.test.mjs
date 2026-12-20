import assert from 'node:assert/strict';
import {nextTask,dayKey} from '../js/tasks.js';
const year = new Date().getFullYear()+1;
const next = nextTask({due:year+'-01-31',anchor:31,repeat:'monthly',steps:[{done:true}]},'b');
assert.equal(next.due,dayKey(new Date(year,2,0)));
assert.equal(nextTask(next,'c').due,year+'-03-31');
assert.equal(next.steps[0].done,false);

let update,fire;
const alarms = new Map(), sent = [];
const item = {id:'a',text:'Read',reminder:Date.now()+60000};
const state = {profiles:[{id:'p',widgets:[{id:'w',type:'todo',data:{items:[item]}}]}]};
const event = {addListener(){}};
globalThis.chrome = {
  storage:{local:{get:async()=>({state})},onChanged:{addListener:f=>update=f}},
  runtime:{onStartup:event,onInstalled:event},
  permissions:{contains:async()=>true},
  notifications:{create:(id,info)=>sent.push(info.message)},
  alarms:{getAll:async()=>[...alarms.values()],create:(name,opt)=>alarms.set(name,{name,...opt}),
    clear:name=>alarms.delete(name),onAlarm:{addListener:f=>fire=f}},
};
await import('../js/reminders.js');
async function sync() {
  update({state:true},'local');
  await new Promise(resolve=>setImmediate(resolve));
}
await sync();
const [alarm] = alarms.values();
assert.equal(alarm.when,item.reminder);
await fire(alarm);
item.done = true;
await sync();
assert.equal(alarms.size,0);
await fire(alarm);
item.done = false;
await sync();
state.profiles = [];
await sync();
await fire(alarm);
assert.equal(alarms.size,0);
assert.deepEqual(sent,['Read']);
