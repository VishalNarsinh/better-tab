export function dayKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function nextTask(task, id) {
  const date = new Date((task.due || dayKey()) + 'T12:00');
  const offset = task.reminder ? new Date(task.reminder) - date : 0;
  do {
    if (task.repeat === 'monthly') {
      const anchor = task.anchor || date.getDate();
      date.setMonth(date.getMonth()+2, 0);
      date.setDate(Math.min(anchor, date.getDate()));
    } else date.setDate(date.getDate() + (task.repeat === 'weekly' ? 7 : 1));
  } while (dayKey(date) <= dayKey());
  return {...task, id, due:dayKey(date), done:false, finished:null,
    reminder:task.reminder ? date.getTime()+offset : null,
    steps:task.steps?.map(step => ({...step,done:false}))};
}

export function details(task, save, focus) {
  const dialog = document.createElement('dialog');
  dialog.className = 'sheet task-sheet';
  dialog.innerHTML = `<form>
    <h2>Task details</h2>
    <label>Task<input type="text" name="task" required maxlength="120"></label>
    <div class="task-fields">
      <label>Priority<select name="priority"><option value="">None</option><option>High</option><option>Medium</option><option>Low</option></select></label>
      <label>Category<input type="text" name="tag" maxlength="24" placeholder="Work, home…"></label>
      <label>Due date<input name="due" type="date" max="9999-12-31"></label>
      <label>Repeat<select name="repeat"><option value="">Never</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label>
    </div>
    <label>Notify me<input name="alarm" type="datetime-local" max="9999-12-31T23:59"></label>
    <div class="task-steps"></div>
    <button type="button" class="step-add">+ Subtask</button>
    <p role="alert"></p>
    <footer><button type="submit" value="focus">Start Pomodoro</button><button type="button" class="cancel">Cancel</button><button type="submit" value="save">Save</button></footer>
  </form>`;
  document.body.append(dialog);
  const form = dialog.firstElementChild, fields = form.elements;
  fields.task.value = task.text;
  for (const key of ['priority','tag','due','repeat']) fields[key].value = task[key] || '';
  if (task.reminder) {
    const date = new Date(task.reminder);
    fields.alarm.value = dayKey(date) + 'T' + date.toTimeString().slice(0,5);
  }
  const priorAlarm = fields.alarm.value;
  const steps = form.querySelector('.task-steps');
  function add(step = {}) {
    const row = document.createElement('div');
    row.innerHTML = '<input type="checkbox" aria-label="Subtask done"><input type="text" placeholder="Subtask" aria-label="Subtask" maxlength="120"><button type="button" aria-label="Remove subtask">×</button>';
    row.children[0].checked = !!step.done;
    row.children[1].value = step.text || '';
    row.lastElementChild.onclick = () => row.remove();
    steps.append(row);
    if (!step.text) row.children[1].focus();
  }
  task.steps?.forEach(add);
  form.querySelector('.step-add').onclick = () => add();
  form.querySelector('.cancel').onclick = () => dialog.close();
  form.querySelector('[value=focus]').hidden = !!task.done;
  dialog.onclose = () => dialog.remove();
  form.onsubmit = async e => {
    e.preventDefault();
    const error = form.querySelector('[role=alert]');
    const values = Object.fromEntries(new FormData(form));
    const text = values.task.trim();
    if (!text) return fields.task.focus();
    const reminder = values.alarm ? new Date(values.alarm).getTime() : null;
    if (values.repeat && !values.due) return error.textContent = 'Choose a due date for repeating tasks.';
    if (reminder && values.alarm !== priorAlarm) {
      if (reminder <= Date.now()) return error.textContent = 'Choose a future reminder.';
      if (!await chrome.permissions.request({permissions:['notifications']}).catch(()=>false))
        return error.textContent = 'Allow notifications or clear the reminder to save.';
    }
    if (!dialog.open) return;
    const subtasks = [...steps.children].map(row => ({text:row.children[1].value.trim(), done:row.children[0].checked})).filter(s => s.text);
    Object.assign(task, {text, reminder, steps:subtasks, tag:values.tag.trim(), priority:values.priority,
      anchor:values.due === task.due && task.anchor || Number(values.due.slice(-2)), due:values.due, repeat:values.repeat});
    save();
    dialog.close();
    if (e.submitter?.value === 'focus') focus(text);
  };
  form.onkeydown = e => {
    if (e.key === 'Enter' && e.target.matches('input')) {
      e.preventDefault();
      form.requestSubmit(form.querySelector('[value=save]'));
    }
  };
  dialog.showModal();
}

export function decorate(row, task, open) {
  const button = document.createElement('button');
  button.className = 'task-details';
  button.title = button.ariaLabel = 'Task details';
  button.textContent = '•••';
  button.onclick = open;
  row.append(button);
  row.dataset.priority = task.priority || '';
  const text = row.querySelector('.todo-text');
  const meta = document.createElement('span');
  meta.className = 'task-meta';
  text.append(meta);
  const add = (value, cls) => {
    const badge = document.createElement('small');
    badge.className = cls;
    badge.textContent = value;
    meta.append(badge);
    return badge;
  };
  if (task.due) {
    const overdue = !task.done && task.due < dayKey();
    const date = new Date(task.due+'T12:00');
    const short = date.toLocaleDateString(undefined,{month:'short',day:'numeric',
      year:date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'});
    const due = add((task.due === dayKey() ? 'Today' : short) + (task.repeat ? ' ↻' : ''), overdue ? 'late' : '');
    if (overdue) due.title = 'Overdue';
  }
  if (task.tag) {
    const hue = [...task.tag].reduce((h,c) => (h*31+c.charCodeAt(0))%360,0);
    add(task.tag,'task-tag').style.background = 'hsl('+hue+' 82% 58% / .24)';
  }
  if (task.steps?.length) {
    const done = task.steps.filter(s=>s.done).length;
    const meter = document.createElement('progress');
    meter.max = task.steps.length;
    meter.value = done;
    add(done + '/' + meter.max,'').append(meter);
  }
  if (task.reminder && !task.done) {
    const time = new Date(task.reminder);
    add(time.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}),'').title = time.toLocaleString();
  }
}
