// Reconcile alarms against saved tasks, including inactive profiles and deleted lists.
const prefix = 'todo:';
async function scheduled() {
  const {state} = await chrome.storage.local.get('state');
  const tasks = new Map();
  for (const profile of state?.profiles || []) for (const widget of profile.widgets || []) {
    if (widget.type !== 'todo') continue;
    for (const item of widget.data.items || []) {
      if (!item.done && item.reminder) tasks.set([prefix,profile.id,widget.id,item.id,item.reminder].join('/'), item);
    }
  }
  return tasks;
}
let pending = Promise.resolve();
function sync() {
  pending = pending.then(async () => {
    const tasks = await scheduled();
    for (const alarm of await chrome.alarms.getAll()) {
      if (!alarm.name.startsWith(prefix)) continue;
      if (!tasks.delete(alarm.name)) await chrome.alarms.clear(alarm.name);
    }
    for (const [name,item] of tasks) {
      if (item.reminder > Date.now()) chrome.alarms.create(name,{when:item.reminder});
    }
  }).catch(console.warn);
}
chrome.runtime.onStartup.addListener(sync);
chrome.runtime.onInstalled.addListener(sync);
chrome.storage.onChanged.addListener((changes,area) => {
  if (area === 'local' && changes.state) sync();
});
chrome.alarms.onAlarm.addListener(async ({name}) => {
  if (!name.startsWith(prefix)) return;
  const task = (await scheduled()).get(name);
  if (task && await chrome.permissions.contains({permissions:['notifications']}))
    await chrome.notifications.create(name,{type:'basic',iconUrl:'assets/icon128.png',title:'To-do reminder',message:task.text});
});
