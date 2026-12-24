{
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  // Dates are local calendar days, written as 2026-12-25.
  const pad = n => String(n).padStart(2, '0');
  const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const nice = (s, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
    const [y, m, d] = String(s).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', opts);
  };
  const thisMonday = () => { const d = new Date(); return key(plus(d, -((d.getDay() + 6) % 7))); };

  const PRAYERS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  // full: the amount that counts as a complete day in the four-week view. done: what fills the ring.
  const HABITS = [
    { id: 'prayers', name: 'Prayers on time', full: 5, done: v => v >= 5 },
    { id: 'german', name: 'German', full: 150, done: v => v > 0 },
    { id: 'apply', name: 'Applications', full: 1, done: v => v > 0 },
    { id: 'move', name: 'Moved my body', full: 1, done: v => v > 0 },
    { id: 'food', name: 'Ate well', full: 1, done: v => v > 0 },
  ];
  const STAGES = [['daily', 'Every day', 'Small habits that never finish.'], ['now', 'Now', 'Four at most, so each gets real attention.'], ['next', 'Next', 'Move one up when something in Now is done.'], ['later', 'Later', 'Safe here. No need to plan them yet.']];

  const icon = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    prayers: '<path d="M19 14.5A7.5 7.5 0 1 1 10.5 5a6 6 0 0 0 8.500 9.500z"/>',
    german: '<path d="M4 5h16v11H11l-4 4v-4H4zM8 9h8M8 12h5"/>',
    apply: '<path d="M21 3 3 10l7 3 3 7zM10 13l5-5"/>',
    move: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    food: '<path d="M5 19C4 10 9 4 20 4c0 11-6 16-14 15zM5 20c2-6 5-9 9-11"/>',
  };

  let db, assets, goals = [], days = {}, reviews = {}, loaded = {};
  let day = new Date(), editing = null, editDirty = false, reviewDirty = false, reviewWeek = '', naming = null, timer;

  const say = text => { $('msg').textContent = text; $('msg').hidden = false; clearTimeout(timer); timer = setTimeout(() => { $('msg').hidden = true; }, 4000); };
  const save = async (work, ok) => {
    try { await work(); if (ok) say(ok); return true; }
    catch { say('That did not save. Storage in this browser may be full or blocked.'); return false; }
  };
  const sorted = () => [...goals].sort((a, b) => (a.n || 99) - (b.n || 99));
  const percent = g => Math.max(0, Math.min(100, +g.progress || 0));
  const picture = g => { const src = g.img && board.image(g.img); return src ? `<img src="${src}" alt="">` : ''; };

  // ---- Today ----
  // German is stored in hours, shown in minutes.
  const value = (k, id) => { const v = +(days[k] || {})[id] || 0; return id === 'german' ? Math.round(v * 60) : v; };
  const prayed = k => { const d = days[k] || {}; return Array.isArray(d.prayed) ? d.prayed : PRAYERS.slice(0, +d.prayers || 0); };
  const time = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  const total = id => Object.keys(days).reduce((s, k) => s + value(k, id), 0);

  // Built once, then only its state changes, so keyboard focus stays on the button that was pressed.
  $('habits').innerHTML = HABITS.map(h => {
    const b = (act, text, label) => `<button data-h="${h.id}" data-a="${act}"${label ? ` aria-label="${label}"` : ''}>${text}</button>`;
    const controls = h.id === 'prayers' ? PRAYERS.map(p => b(p, p)).join('')
      : h.id === 'german' ? b(-15, '−15', 'Remove 15 minutes of German') + [15, 30, 60].map(m => b(m, `+${m === 60 ? '1 h' : m}`, `Add ${m} minutes of German`)).join('')
      : h.id === 'apply' ? b(-1, '−', 'One application fewer') + '<output id="applied"></output>' + b(1, '+ Sent one')
      : b('toggle', 'Done');
    return `<div class="habit ${h.id}" style="--c:var(--${h.id})"><span class="badge">${icon(ICONS[h.id])}</span><div><h3>${h.name}</h3><small id="s-${h.id}"></small></div><div class="row">${controls}</div></div>`;
  }).join('');

  function drawToday() {
    const k = key(day), now = key(new Date());
    $('dayname').textContent = nice(k, { weekday: 'long', day: 'numeric', month: 'long' });
    const hour = new Date().getHours();
    $('hello').textContent = k !== now ? 'Looking back' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    $('next').disabled = k >= now;
    const done = HABITS.filter(h => h.done(value(k, h.id))).length;
    $('count').textContent = `${done}/${HABITS.length}`;
    $('arc').style.strokeDashoffset = 326.7 * (1 - done / HABITS.length);
    $('arc').style.opacity = done ? 1 : 0;

    const active = d => HABITS.some(h => value(key(d), h.id) > 0);
    let d = new Date(), streak = 0;
    if (!active(d)) d = plus(d, -1);
    while (active(d)) { streak++; d = plus(d, -1); }
    $('streak').textContent = streak;
    $('streakword').textContent = streak === 1 ? 'day in a row' : 'days in a row';
    $('hours').textContent = `${Math.round(total('german') / 6) / 10} h`;

    const german = value(k, 'german'), applied = value(k, 'apply'), said = prayed(k);
    $('s-prayers').textContent = `${said.length} of 5`;
    $('s-german').textContent = german ? time(german) : 'Not started yet';
    $('s-apply').textContent = `${total('apply')} sent in total`;
    $('applied').textContent = applied;
    $('s-move').textContent = value(k, 'move') ? '' : 'Even 5 minutes counts';
    $('s-food').textContent = value(k, 'food') ? '' : 'One proper meal counts';
    for (const b of $('habits').querySelectorAll('button')) {
      const { h, a } = b.dataset;
      if (h === 'prayers') b.setAttribute('aria-pressed', said.includes(a));
      if (a === 'toggle') b.setAttribute('aria-pressed', value(k, h) > 0);
      b.disabled = !loaded.days || (+a < 0 && value(k, h) <= 0);
    }
    drawHeat();
  }

  function drawHeat() {
    const list = Array.from({ length: 28 }, (_, i) => plus(new Date(), i - 27));
    $('heat').innerHTML = HABITS.map(h => `<b>${h.name.split(' ')[0]}</b>` + list.map((d, i) => {
      const v = value(key(d), h.id), share = Math.min(1, v / h.full);
      const text = `${nice(key(d), { day: 'numeric', month: 'short' })}: ${h.id === 'german' ? time(v) : v}`;
      return `<i class="${i < 14 ? 'old' : ''}" title="${text}" style="--c:var(--${h.id});--o:${v ? .3 + .7 * share : 0}"></i>`;
    }).join('')).join('') + '<span></span>' + list.map((d, i) => `<span class="d ${i < 14 ? 'old' : ''}">${i % 7 === 0 ? nice(key(d), { day: 'numeric', month: 'short' }) : ''}</span>`).join('');
  }

  $('habits').onclick = e => {
    const b = e.target.closest('button');
    if (!b || !loaded.days) return;
    const { h, a } = b.dataset, k = key(day), entry = { ...days[k] };
    if (h === 'prayers') {
      const had = prayed(k);
      entry.prayed = PRAYERS.filter(p => p === a ? !had.includes(p) : had.includes(p));
      entry.prayers = entry.prayed.length;
    } else if (a === 'toggle') entry[h] = value(k, h) ? 0 : 1;
    else if (h === 'german') entry.german = Math.max(0, Math.min(1440, value(k, h) + +a)) / 60;
    else entry[h] = Math.max(0, value(k, h) + +a);
    save(() => db.doc('days/' + k).set(entry));
  };
  $('prev').onclick = () => { day = plus(day, -1); drawToday(); };
  $('next').onclick = () => { day = plus(day, 1); drawToday(); };

  // ---- Goals ----
  function drawGoals() {
    const all = sorted(), open = all.filter(g => !g.done), done = all.filter(g => g.done), focus = open.filter(g => g.stage === 'now');
    const typed = $('ns')?.value, hadFocus = document.activeElement === $('ns');
    const bar = g => `<span class="bar" role="img" aria-label="${percent(g)}% done"><i style="width:${percent(g)}%"></i></span>`;
    const due = g => {
      if (!g.target) return '';
      const [y, m, d] = g.target.split('-').map(Number), n = new Date();
      const left = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
      return left > 1 ? `${left} days left` : left === 1 ? '1 day left' : left === 0 ? 'Due today' : `Was due ${nice(g.target)}`;
    };
    const pic = g => picture(g) ? `<button class="pic" data-edit="${esc(g.id)}" aria-label="Edit: ${esc(g.title)}">${picture(g)}</button>` : '';
    const title = g => `<h3><button class="name" data-edit="${esc(g.id)}">${esc(g.title)}</button></h3>`;
    const tints = ['apply', 'german', 'prayers', 'move', 'food'];

    $('focus').innerHTML = focus.map((g, i) => `<article class="goal" style="--c:var(--${tints[i % tints.length]})">${pic(g)}<div>
      <div class="top2">${title(g)}<b class="num">${percent(g)}%</b></div>${bar(g)}
      ${naming === g.id
        ? `<form class="nextform" data-next="${esc(g.id)}"><input id="ns" aria-label="Next small step" placeholder="Done! What's the next small step?" maxlength="200"><button class="main">Set</button></form>`
        : g.next ? `<div class="step"><button class="tick" data-tick="${esc(g.id)}" aria-label="Mark as done: ${esc(g.next)}"></button><span>${esc(g.next)}</span></div>`
        : `<button data-name="${esc(g.id)}">Set the next step</button>`}
      <small>${[due(g), (g.steps || []).length ? `${g.steps.length} ${g.steps.length === 1 ? 'step' : 'steps'} done` : ''].filter(Boolean).join(' · ')}</small></div></article>`).join('')
      || `<div class="empty"><h3>${goals.length ? 'Nothing in Now' : 'Start with your goals'}</h3><p class="soft" style="margin:6px 0 14px">${goals.length ? 'Move up to four goals to Now.' : 'Restore a backup file, or add your first goal.'}</p><a class="button main" href="#goals">Open goals</a></div>`;
    if (naming && $('ns')) { if (typed) $('ns').value = typed; if (hadFocus) $('ns').focus(); }

    const tile = g => `<article class="tile"${g.done ? '' : ` draggable="true" data-id="${esc(g.id)}"`}>${pic(g)}<div>${title(g)}${g.stage === 'daily' || g.done ? '' : bar(g)}${g.next && !g.done ? `<small>${esc(g.next)}</small>` : ''}${g.done ? '' : `<select data-move="${esc(g.id)}" aria-label="Stage for ${esc(g.title)}">${STAGES.map(([id, name]) => `<option value="${id}"${id === g.stage ? ' selected' : ''}>${name}</option>`).join('')}</select>`}</div></article>`;
    $('stages').innerHTML = '<div class="board">' + STAGES.map(([id, name, hint]) => {
      const list = open.filter(g => g.stage === id);
      const note = id === 'now' && list.length > 4 ? `You have ${list.length} here. Consider moving some to Next.` : hint;
      return `<div class="col" data-col="${id}" style="--c:var(--${id})"><div class="colhead"><h2>${name}</h2><small>${list.length}</small></div><p class="soft">${note}</p>${list.map(tile).join('')}</div>`;
    }).join('') + '</div>' + (done.length ? `<div class="head"><h2>Achieved</h2><span class="soft">Look how far you've come.</span></div><div class="tiles">${done.map(tile).join('')}</div>` : '');
    if (!reviewDirty) drawReviewForm();
  }

  document.querySelector('main').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.edit) openGoal(b.dataset.edit);
    if (b.dataset.name) { naming = b.dataset.name; drawGoals(); $('ns')?.focus(); }
    if (b.dataset.tick) {
      const g = goals.find(x => x.id === b.dataset.tick);
      naming = g.id;
      if (await save(() => db.doc('goals/' + g.id).update({ next: '', steps: [...(g.steps || []), { text: g.next, date: key(new Date()) }] }))) { drawGoals(); $('ns')?.focus(); }
      else { naming = null; drawGoals(); }
    }
  });
  $('focus').onsubmit = async e => {
    e.preventDefault();
    const id = e.target.dataset.next, next = $('ns').value.trim();
    if (await save(() => db.doc('goals/' + id).update({ next }), next && 'Next step set')) { naming = null; drawGoals(); }
  };
  $('stages').onchange = e => {
    const id = e.target.dataset.move, stage = e.target.value;
    if (id) save(() => db.doc('goals/' + id).update({ stage }), 'Moved to ' + STAGES.find(s => s[0] === stage)[1]).then(ok => { if (!ok) drawGoals(); });
  };

  // Drag cards between columns. The menu on each card does the same for touch and keyboard.
  let dragged = null;
  const column = e => e.target.closest('.col');
  $('stages').ondragstart = e => {
    const card = e.target.closest?.('.tile[data-id]');
    if (!card) return;
    dragged = card.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragged); card.classList.add('drag');
  };
  $('stages').ondragover = e => {
    if (!dragged || !column(e)) return;
    e.preventDefault();
    for (const c of $('stages').querySelectorAll('.col')) c.classList.toggle('over', c === column(e));
  };
  $('stages').ondragend = () => { dragged = null; for (const c of $('stages').querySelectorAll('.over, .drag')) c.classList.remove('over', 'drag'); };
  $('stages').ondrop = e => {
    const col = column(e), g = goals.find(x => x.id === dragged);
    if (!col || !g) return;
    e.preventDefault();
    const stage = col.dataset.col;
    $('stages').ondragend();
    if (g.stage !== stage) save(() => db.doc('goals/' + g.id).update({ stage }), 'Moved to ' + STAGES.find(s => s[0] === stage)[1]);
  };

  // ---- Goal editor ----
  const FIELDS = ['title', 'stage', 'n', 'target', 'next', 'measure', 'why', 'obstacle', 'plan', 'progress'];
  function openGoal(id) {
    editing = id; editDirty = false;
    const g = goals.find(x => x.id === id) || { stage: 'next', n: goals.length + 1 };
    $('dh').textContent = id === 'new' ? 'Add a goal' : 'Edit goal';
    for (const f of FIELDS) $('g-' + f).value = g[f] ?? (f === 'progress' ? 0 : '');
    $('g-done').checked = !!g.done;
    $('pv').textContent = $('g-progress').value + '%';
    $('steplog').innerHTML = (g.steps || []).length ? `<label>Steps done</label>${[...g.steps].reverse().map(s => `<div class="soft">${esc(nice(s.date))}: ${esc(s.text)}</div>`).join('')}` : '';
    $('g-img').value = ''; $('pic').hidden = id === 'new'; $('noimg').hidden = !g.img;
    $('del').hidden = id === 'new'; $('del').textContent = 'Delete goal';
    $('dlg').showModal();
  }
  $('dlg').onclose = () => { editing = null; editDirty = false; };
  $('add').onclick = () => openGoal('new');
  $('cancel').onclick = () => $('dlg').close();
  $('gf').oninput = () => { editDirty = true; $('pv').textContent = $('g-progress').value + '%'; };
  $('gf').onsubmit = async e => {
    e.preventDefault();
    const id = editing, v = Object.fromEntries(FIELDS.map(f => [f, $('g-' + f).value]));
    v.title = v.title.trim();
    if (!v.title) return;
    v.done = $('g-done').checked;
    v.progress = v.done ? 100 : +v.progress;
    const others = sorted().filter(g => g.id !== id);
    v.n = Math.max(1, Math.min(others.length + 1, Math.round(+v.n) || others.length + 1));
    others.splice(v.n - 1, 0, null);
    const ok = await save(async () => {
      if (id === 'new') await db.doc('goals/g' + Date.now().toString(36)).set({ ...v, scene: 'star' });
      else await db.doc('goals/' + id).update(v);
      for (const [i, g] of others.entries()) if (g && g.n !== i + 1) await db.doc('goals/' + g.id).update({ n: i + 1 });
    }, v.done ? 'Achieved. Well done!' : 'Saved');
    if (ok) $('dlg').close();
  };
  $('del').onclick = async () => {
    if ($('del').textContent !== 'Tap again to delete') { $('del').textContent = 'Tap again to delete'; return; }
    if (await save(() => db.doc('goals/' + editing).delete(), 'Goal deleted')) $('dlg').close();
  };
  $('g-img').onchange = async e => {
    const file = e.target.files[0], id = editing;
    if (!file) return;
    try { const { id: img } = await assets.upload(file); await db.doc('goals/' + id).update({ img }); $('noimg').hidden = false; say('Picture added'); }
    catch (err) { say(err.message || 'That picture could not be added.'); }
  };
  $('noimg').onclick = async () => { if (await save(() => db.doc('goals/' + editing).update({ img: '' }), 'Picture removed')) $('noimg').hidden = true; };

  // ---- Weekly review ----
  function drawReviewForm() {
    reviewWeek = thisMonday();
    const v = reviews[reviewWeek] || {};
    $('rh').textContent = 'Week of ' + nice(reviewWeek, { day: 'numeric', month: 'long' });
    $('rg').innerHTML = sorted().filter(g => g.stage === 'now' && !g.done).map(g => `<div class="item" data-r="${esc(g.id)}"><h3>${esc(g.title)}</h3><label for="rp-${esc(g.id)}">Progress: <output>${percent(g)}%</output></label><input type="range" id="rp-${esc(g.id)}" min="0" max="100" step="5" value="${percent(g)}"><label for="rn-${esc(g.id)}">Next small step</label><input id="rn-${esc(g.id)}" value="${esc(g.next)}"></div>`).join('');
    $('r-win').value = v.win || ''; $('r-block').value = v.block || ''; $('r-change').value = v.change || '';
  }
  function drawHistory() {
    $('hist').innerHTML = Object.keys(reviews).sort().reverse().map(w => {
      const v = reviews[w];
      return `<div class="item"><h3>Week of ${esc(nice(w))}</h3>${[['Moved forward', v.win], ['In the way', v.block], ['Change', v.change]].filter(x => x[1]).map(([a, b]) => `<p><b>${a}:</b> ${esc(b)}</p>`).join('')}${(v.goals || []).map(g => `<p class="soft">${esc(g.title)}: ${percent(g)}%</p>`).join('')}</div>`;
    }).join('') || '<p class="soft">Your first review will show up here.</p>';
    if (!reviewDirty) drawReviewForm();
  }
  $('rf').oninput = e => { reviewDirty = true; if (e.target.type === 'range') e.target.previousElementSibling.querySelector('output').textContent = e.target.value + '%'; };
  $('rf').onsubmit = async e => {
    e.preventDefault();
    const list = [...$('rg').children].map(el => el.dataset.r).filter(id => goals.some(g => g.id === id))
      .map(id => ({ id, title: goals.find(g => g.id === id).title, progress: +$('rp-' + id).value, next: $('rn-' + id).value }));
    const review = { win: $('r-win').value, block: $('r-block').value, change: $('r-change').value, goals: list.map(({ title, progress }) => ({ title, progress })) };
    if (await save(async () => {
      for (const g of list) await db.doc('goals/' + g.id).update({ progress: g.progress, next: g.next });
      await db.doc('reviews/' + reviewWeek).set(review);
    }, 'Review saved')) reviewDirty = false;
  };

  // ---- Backup and restore ----
  $('bk').onclick = () => {
    const url = URL.createObjectURL(new Blob([board.backup()], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = `vision-board-backup-${key(new Date())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('Backup downloaded. Keep it somewhere private.');
  };
  let pending = '';
  const restore = () => {
    try { board.restore(pending); reviewDirty = false; naming = null; drawGoals(); drawHistory(); say('Your board is restored'); }
    catch { say('That file is not a vision board backup, or it does not fit in this browser.'); }
    pending = ''; $('ask').hidden = true;
  };
  $('rs').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    pending = await file.text(); e.target.value = '';
    if (goals.length || Object.keys(days).length || Object.keys(reviews).length) $('ask').hidden = false; else restore();
  };
  $('yes').onclick = restore;
  $('no').onclick = () => { pending = ''; $('ask').hidden = true; };

  // ---- Pages ----
  const PAGES = ['today', 'goals', 'review', 'why'], TITLES = { goals: 'Goals', review: 'Weekly review', why: 'Why this works' };
  const route = () => {
    const page = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
    for (const p of PAGES) $('v-' + p).hidden = p !== page;
    $('ptitle').hidden = page === 'today'; $('ptitle').textContent = TITLES[page] || '';
    $('cover').innerHTML = cover(new Date().getHours());
    for (const a of document.querySelectorAll('nav a')) a.hash === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    scrollTo(0, 0);
  };
  addEventListener('hashchange', route);
  addEventListener('beforeunload', e => { if (editDirty || reviewDirty) e.preventDefault(); });
  // If the page was left open overnight, move on to the new day.
  let seen = key(new Date());
  document.addEventListener('visibilitychange', () => {
    const now = key(new Date());
    if (!document.hidden && now !== seen) { if (key(day) === seen) day = new Date(); seen = now; drawToday(); }
  });

  (async () => {
    db = await board.use('db'); assets = await board.use('assets');
    const rows = s => s.docs.map(d => [d.id, d.data()]);
    db.collection('goals').onSnapshot(s => { goals = rows(s).map(([id, d]) => ({ ...d, id })); drawGoals(); });
    db.collection('days').onSnapshot(s => { days = Object.fromEntries(rows(s)); loaded.days = true; drawToday(); });
    db.collection('reviews').onSnapshot(s => { reviews = Object.fromEntries(rows(s)); drawHistory(); });
  })();
  route(); drawToday();
}
