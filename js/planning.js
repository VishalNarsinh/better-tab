// A local calendar day is independent of daylight-saving changes.
const day = 86400000;
function today() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / day;
}
const label = (n, options) => new Date(n * day).toLocaleDateString(undefined, {timeZone:'UTC', ...options});
const icon = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';

function watchDay(body, draw) {
  let last = today();
  draw(last);
  const timer = setInterval(() => {
    if (!body.isConnected) return clearInterval(timer);
    if (today() !== last) draw(last = today());
  }, 15000);
}

export const habit = {
  name:'Habit Tracker', description:'Track a daily habit, fill the week and build a streak.',
  size:'4x2', sizes:['4x2','4x4'], showName:true, theme:{},
  icon:icon('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'),
  create:() => ({habit:'', days:[]}),
  mount(body, {data}, api) {
    body.innerHTML = '<input class="plan-name" aria-label="Habit name" placeholder="Name a habit" maxlength="60"><div class="habit-days"></div>';
    const input = body.querySelector('input'), week = body.lastElementChild;
    input.value = data.habit;
    input.oninput = () => { data.habit = input.value; api.save(); };
    input.onkeydown = e => { if (e.key === 'Enter') input.blur(); };
    function update(now) {
      let end = data.days.includes(now) ? now : now - 1;
      let streak = 0;
      const done = new Set(data.days);
      while (done.has(end--)) streak++;
      api.setCount(streak + (streak === 1 ? ' day' : ' days') + ' in a row');
      for (const button of week.children) {
        const n = Number(button.dataset.day);
        button.ariaPressed = String(done.has(n));
        button.lastElementChild.textContent = done.has(n) ? '✓' : new Date(n * day).getUTCDate();
      }
    }
    watchDay(body, now => {
      week.replaceChildren();
      for (let n = now - 6; n <= now; n++) {
        const button = document.createElement('button');
        button.dataset.day = n;
        button.title = button.ariaLabel = n === now ? 'Today' : label(n, {dateStyle:'full'});
        button.append(n === now ? 'Today' : label(n, {weekday:'short'}), document.createElement('span'));
        button.onclick = () => {
          if (data.days.includes(n)) data.days = data.days.filter(d => d !== n);
          else data.days.push(n);
          update(now);
          api.save();
        };
        week.append(button);
      }
      update(now);
    });
  },
};

export const countdown = {
  name:'Countdown', description:'Count down to a trip, birthday or deadline.',
  size:'4x2', sizes:['4x2','4x4'], showName:true, theme:{},
  icon:icon('<path d="M5 3h14M5 21h14M7 3v4l5 5-5 5v4M17 3v4l-5 5 5 5v4"/>'),
  create:() => ({event:'', date:''}),
  mount(body, {data}, api) {
    function draw(now) {
      if (!data.date || body.querySelector('form')) return;
      const target = Date.parse(data.date + 'T00:00:00Z') / day;
      const remaining = target - now;
      const unit = Math.abs(remaining) === 1 ? 'day' : 'days';
      body.innerHTML = '<div class="count-summary"><section><strong></strong><small></small></section><div><b></b><small></small></div></div>';
      body.querySelector('strong').textContent = remaining ? Math.abs(remaining) : 'Today';
      body.querySelector('b').textContent = data.event;
      body.querySelector('.count-summary div small').textContent = label(target, {dateStyle:'medium'});
      body.querySelector('section small').textContent = remaining ? unit + (remaining > 0 ? ' left' : ' ago') : '';
      const edit = document.createElement('button');
      edit.textContent = 'Edit';
      edit.onclick = form;
      body.lastElementChild.append(edit);
    }
    function form() {
      api.setCount('');
      body.innerHTML = '<form class="count-form"><input class="plan-name" aria-label="Event name" placeholder="Event name" required maxlength="60"><input aria-label="Event date" type="date" required max="9999-12-31"><button>Save</button></form>';
      const editor = body.firstElementChild;
      const [name, date] = editor.querySelectorAll('input');
      name.value = data.event;
      date.value = data.date;
      editor.onsubmit = e => {
        e.preventDefault();
        if (!name.value.trim()) return name.focus();
        data.event = name.value.trim();
        data.date = date.value;
        api.save();
        editor.remove();
        draw(today());
      };
      if (data.date) {
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = 'Cancel';
        cancel.onclick = () => { editor.remove(); draw(today()); };
        editor.append(cancel);
      }
    }
    if (!data.date) form();
    watchDay(body, draw);
  },
};
