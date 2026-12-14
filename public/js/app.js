/* Core: helpers, training data, router, bottom sheets, login, workout lists, exercise picker, body map screen. */
(function () {
  'use strict';
  var RB = window.RB, S = RB.store, B = RB.body;
  var ACT = RB.act = {}, SCREENS = RB.screens = {};
  var $ = RB.$ = function (s, c) { return (c || document).querySelector(s); };
  var $all = RB.$all = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var esc = RB.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MON = RB.MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = RB.WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var KG_PER_LB = 0.45359237;

  /* ---------- dates, numbers, units ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  RB.dayStr = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  RB.parseDay = function (s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); };
  RB.today = function () { return RB.dayStr(new Date()); };
  RB.addDays = function (day, n) { var d = RB.parseDay(day); d.setDate(d.getDate() + n); return RB.dayStr(d); };
  RB.daysAgo = function (day) { return Math.round((RB.parseDay(RB.today()) - RB.parseDay(day)) / 864e5); };
  RB.niceDay = function (day, long) {
    var ago = RB.daysAgo(day), d = RB.parseDay(day);
    if (!long && ago === 0) return 'Today';
    if (!long && ago === 1) return 'Yesterday';
    return WD[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() || long ? ' ' + d.getFullYear() : '');
  };
  RB.time = function (ms) { var d = new Date(ms), h = d.getHours(); return ((h % 12) || 12) + ':' + pad(d.getMinutes()) + (h < 12 ? ' AM' : ' PM'); };
  var num = RB.num = function (v, dp) { var k = Math.pow(10, dp == null ? 2 : dp); return String(Math.round(v * k) / k); };

  RB.count = function (n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); };

  RB.settings = function () {
    var d = { unit: 'kg', rest: 120, sound: true, vibrate: true, notify: false, remind: 3, theme: 'auto', formula: 'average', bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };
    var s = S.get('prefs', '_settings') || {};
    Object.keys(s).forEach(function (k) { d[k] = s[k]; });
    return d;
  };
  RB.saveSettings = function (patch) {
    var s = S.get('prefs', '_settings') || {}, n = {};
    Object.keys(s).forEach(function (k) { n[k] = s[k]; });
    Object.keys(patch).forEach(function (k) { n[k] = patch[k]; });
    S.put('prefs', '_settings', n);
  };
  RB.unit = function () { return RB.settings().unit === 'lb' ? 'lb' : 'kg'; };
  RB.toUnit = function (kg) { return RB.unit() === 'lb' ? Math.round(kg / KG_PER_LB * 10) / 10 : Math.round(kg * 100) / 100; };
  RB.toKg = function (v) { return RB.unit() === 'lb' ? Math.round(v * KG_PER_LB * 1000) / 1000 : v; };
  RB.weight = function (kg) { return num(RB.toUnit(kg)) + ' ' + RB.unit(); };
  RB.clock = function (sec) { sec = Math.max(0, Math.round(sec)); var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return (h ? h + ':' + pad(m) : m) + ':' + pad(sec % 60); };

  /* ---------- exercises ---------- */
  var LIB = [], LIBMAP = {};
  RB.library = function () { return LIB; };
  RB.exercise = function (id) {
    if (LIBMAP[id]) return LIBMAP[id];
    var c = S.get('custom', id);
    if (c) return { id: id, n: c.name, m: c.muscle ? [c.muscle] : [], m2: [], eq: c.equipment || 'other', i: [], img: 0, custom: true };
    return { id: id, n: 'Deleted exercise', m: [], m2: [], eq: '', i: [], img: 0, missing: true };
  };
  RB.thumb = function (e) { return e.img ? '<img class="thumb" loading="lazy" alt="" src="img/ex/' + e.id + '-0.jpg">' : '<span class="thumb letter">' + esc(e.n.charAt(0).toUpperCase()) + '</span>'; };
  RB.prefs = function (exId) { return S.get('prefs', exId) || {}; };
  RB.savePref = function (exId, patch) {
    var p = RB.prefs(exId), n = {};
    Object.keys(p).forEach(function (k) { n[k] = p[k]; });
    Object.keys(patch).forEach(function (k) { n[k] = patch[k]; });
    S.put('prefs', exId, n);
  };

  /* ---------- sets ---------- */
  RB.sets = function () {
    var all = S.all('sets');
    return Object.keys(all).map(function (id) { var r = all[id]; return { id: id, ex: r.ex, r: r.r, w: r.w, s: r.s, label: r.label || '', note: r.note || '', at: r.at, day: r.day, grp: r.grp || '' }; })
      .sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at; });
  };
  RB.setsOf = function (exId) { return RB.sets().filter(function (x) { return x.ex === exId; }); };
  RB.byDay = function (sets) { var m = {}; sets.forEach(function (x) { (m[x.day] = m[x.day] || []).push(x); }); return m; };
  RB.totals = function (sets) {
    var t = { sets: sets.length, reps: 0, volume: 0, top: 0, secs: 0 };
    sets.forEach(function (x) { t.reps += x.r || 0; t.volume += (x.r || 0) * (x.w || 0); t.top = Math.max(t.top, x.w || 0); t.secs += x.s || 0; });
    t.perRep = t.reps ? t.volume / t.reps : 0;
    return t;
  };
  RB.formulas = { epley: 'Epley', brzycki: 'Brzycki', lander: 'Lander', oconner: "O'Conner", average: 'Average' };
  RB.e1rm = function (w, r, formula) {
    if (!w || !r || r > 20) return 0;
    if (r === 1) return w;
    var f = { epley: w * (1 + r / 30), brzycki: w * 36 / (37 - r), lander: 100 * w / (101.3 - 2.67123 * r), oconner: w * (1 + 0.025 * r) };
    return f[formula] || (f.epley + f.brzycki + f.lander + f.oconner) / 4;
  };
  /* Sets that beat every earlier one of the same exercise (heavier, or a higher estimated max). Warm-ups never count. */
  RB.records = function (sets) {
    var out = {}, maxW = 0, maxE = 0, seen = false;
    sets.forEach(function (x) {
      if (x.label === 'Warm-up' || !x.r) return;
      var w = x.w || 0, e = RB.e1rm(w, x.r, 'epley');
      if (seen && (w > maxW + 1e-6 || e > maxE + 1e-6)) out[x.id] = true;
      maxW = Math.max(maxW, w); maxE = Math.max(maxE, e); seen = true;
    });
    return out;
  };
  RB.setText = function (x) {
    var p = [];
    if (x.r != null) p.push(x.r + ' reps');
    if (x.w) p.push(RB.weight(x.w));
    if (x.s) p.push(RB.clock(x.s));
    return p.join(' · ') || 'done';
  };

  /* ---------- lists ---------- */
  RB.lists = function () {
    var all = S.all('lists');
    return Object.keys(all).filter(function (id) { return id !== 'mine'; }).map(function (id) { var l = all[id]; return { id: id, name: l.name, color: l.color, ex: l.ex || [], pos: l.pos || 0 }; })
      .sort(function (a, b) { return a.pos - b.pos || a.name.localeCompare(b.name); });
  };
  RB.myExercises = function () {
    var seen = {};
    var mine = S.get('lists', 'mine'); ((mine && mine.ex) || []).forEach(function (id) { seen[id] = 1; });
    RB.lists().forEach(function (l) { l.ex.forEach(function (id) { seen[id] = 1; }); });
    RB.sets().forEach(function (x) { seen[x.ex] = 1; });
    Object.keys(S.all('custom')).forEach(function (id) { seen[id] = 1; });
    return Object.keys(seen).filter(function (id) { return !RB.exercise(id).missing; });
  };
  RB.listName = function (id) { if (id === 'mine') return 'My exercises'; var l = S.get('lists', id); return l ? l.name : 'Workout'; };
  RB.listIds = function (id) { if (id === 'mine') return RB.myExercises(); var l = S.get('lists', id); return l ? (l.ex || []).filter(function (x) { return !RB.exercise(x).missing; }) : []; };
  RB.addToList = function (listId, exId) {
    var l = S.get('lists', listId) || { name: 'My exercises', color: '', ex: [], pos: 0 };
    var ids = (l.ex || []).slice();
    if (ids.indexOf(exId) < 0) ids.push(exId);
    S.put('lists', listId, { name: l.name, color: l.color, ex: ids, pos: l.pos });
  };
  RB.removeFromList = function (listId, exId) {
    var l = S.get('lists', listId); if (!l) return;
    S.put('lists', listId, { name: l.name, color: l.color, ex: (l.ex || []).filter(function (x) { return x !== exId; }), pos: l.pos });
  };

  /* ---------- toast, sheet, navigation ---------- */
  var toastT;
  RB.toast = function (text, kind) {
    var t = $('#toast'); t.textContent = text; t.className = 'show ' + (kind || '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = ''; }, 2600);
  };
  var sheetOpen = false, afterClose = null, onSheetClose = null;
  RB.sheet = function (html, mount, closed) {
    var w = $('#sheet');
    $('#sheet-body').innerHTML = html;
    w.hidden = false; document.body.classList.add('locked');
    onSheetClose = closed || null;
    if (!sheetOpen) { sheetOpen = true; history.pushState({ sheet: 1 }, ''); }
    if (mount) mount($('#sheet-body'));
  };
  function hideSheet() {
    sheetOpen = false; $('#sheet').hidden = true; document.body.classList.remove('locked');
    var c = onSheetClose; onSheetClose = null; if (c) c();
    var f = afterClose; afterClose = null; if (f) f();
  }
  RB.closeSheet = function (then) {
    if (!sheetOpen) { if (then) then(); return; }
    afterClose = then || null;
    if (history.state && history.state.sheet) history.back(); else hideSheet();
  };
  window.addEventListener('popstate', function () { if (sheetOpen) hideSheet(); });
  RB.go = function (hash) { RB.closeSheet(function () { if (location.hash === hash) RB.render(); else location.hash = hash; }); };
  ACT.back = function () { if (history.length > 1) history.back(); else location.hash = '#/'; };
  ACT.go = function (el) { RB.go(el.getAttribute('data-to')); };
  ACT.close = function () { RB.closeSheet(); };

  /* Simple question sheets */
  RB.confirm = function (title, text, yes, fn) {
    RB.sheet('<h2>' + esc(title) + '</h2><p class="muted">' + esc(text) + '</p><div class="row end"><button class="btn" data-act="close">Cancel</button><button class="btn danger" id="c-yes">' + esc(yes) + '</button></div>',
      function (b) { $('#c-yes', b).onclick = function () { RB.closeSheet(fn); }; });
  };
  RB.ask = function (title, value, placeholder, fn) {
    RB.sheet('<h2>' + esc(title) + '</h2><form id="ask"><input class="field" id="ask-v" maxlength="200" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '"><div class="row end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div></form>',
      function (b) {
        setTimeout(function () { $('#ask-v', b).focus(); }, 60);
        $('#ask', b).onsubmit = function (e) { e.preventDefault(); var v = $('#ask-v', b).value.trim(); RB.closeSheet(function () { fn(v); }); };
      });
  };

  /* ---------- router ---------- */
  var current = [];
  RB.route = function () { return current; };
  RB.header = function (title, back, right) {
    $('#title').textContent = title;
    $('#back').hidden = !back;
    $('#actions').innerHTML = right || '';
  };
  RB.render = function (keepScroll) {
    if (!S.user()) { authScreen(); return; }
    var parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    var name = parts[0] || 'home', moved = current.join('/') !== parts.join('/');
    current = parts;
    var fn = SCREENS[name] || SCREENS.home;
    document.body.classList.remove('gate');
    $all('#nav a').forEach(function (a) {
      var tab = a.getAttribute('data-tab');
      a.classList.toggle('on', tab === name || (tab === 'home' && ['list', 'add', 'ex', 'super'].indexOf(name) >= 0) || (tab === 'body' && name === 'muscle'));
    });
    var y = window.scrollY;
    fn($('#main'), parts.slice(1));
    window.scrollTo(0, moved && !keepScroll ? 0 : y);
  };
  window.addEventListener('hashchange', function () { if (sheetOpen) hideSheet(); RB.render(); });

  /* ---------- login / new account ---------- */
  var authMode = 'login';
  function authScreen() {
    document.body.classList.add('gate');
    RB.header('RepBook', false);
    $('#main').innerHTML = '<div class="auth"><img src="icon.svg" alt="" width="72" height="72"><h1>RepBook</h1><p class="muted">Log every set. See yourself get stronger. Free.</p>' +
      '<div class="seg"><button data-act="auth-mode" data-mode="login" class="' + (authMode === 'login' ? 'on' : '') + '">Log in</button><button data-act="auth-mode" data-mode="register" class="' + (authMode === 'register' ? 'on' : '') + '">New account</button></div>' +
      '<form id="auth-form"><input class="field" type="email" id="a-email" autocomplete="username" placeholder="Email" required><input class="field" type="password" id="a-pass" autocomplete="' + (authMode === 'login' ? 'current-password' : 'new-password') + '" placeholder="Password (8 or more)" minlength="8" maxlength="72" required>' +
      '<button class="btn primary wide">' + (authMode === 'login' ? 'Log in' : 'Create account') + '</button><p class="error" id="a-msg" role="alert"></p></form></div>';
    $('#auth-form').onsubmit = function (e) {
      e.preventDefault();
      var btn = $('#auth-form button'); btn.disabled = true; $('#a-msg').textContent = '';
      S.login(authMode, $('#a-email').value, $('#a-pass').value).then(function () { location.hash = '#/'; RB.applyTheme(); RB.render(); })
        .catch(function (err) { btn.disabled = false; $('#a-msg').textContent = err.message || 'Could not log in.'; });
    };
  }
  ACT['auth-mode'] = function (el) { authMode = el.getAttribute('data-mode'); authScreen(); };

  /* ---------- home: workouts ---------- */
  var COLORS = ['#5b5bd6', '#e5484d', '#f76b15', '#f5b700', '#30a46c', '#0090ff', '#8e4ec6', '#8b8d98'];
  SCREENS.home = function (main) {
    var set = RB.settings(), sets = RB.sets(), last = sets.length ? sets[sets.length - 1].day : null, lists = RB.lists();
    RB.header('Workouts', false, '');
    var h = '';
    if (last && set.remind && RB.daysAgo(last) >= set.remind) h += '<div class="note">It has been ' + RB.daysAgo(last) + ' days since your last workout.</div>';
    if (!sets.length) h += '<div class="note">Start here: open <b>Body</b> to pick a muscle, or make a workout below.</div>';
    h += '<div class="card list"><button class="item accent" data-act="list-new"><span class="ic">+</span><span class="grow">New workout</span></button>' +
      '<a class="item" href="#/list/mine"><span class="ic">★</span><span class="grow">My exercises</span><span class="muted">' + RB.myExercises().length + '</span></a></div>';
    if (lists.length) {
      h += '<h3>Your workouts</h3><div class="card list">' + lists.map(function (l) {
        return '<div class="item"><a class="grow row" href="#/list/' + l.id + '"><span class="ic" style="background:' + (l.color || COLORS[0]) + '">▤</span><span class="grow">' + esc(l.name) + '</span><span class="muted">' + l.ex.length + '</span></a><button class="icon" data-act="list-menu" data-id="' + l.id + '" aria-label="Options for ' + esc(l.name) + '">⋯</button></div>';
      }).join('') + '</div>';
    }
    h += '<button class="btn wide" data-act="go" data-to="#/add/mine">Browse all ' + RB.library().length + ' exercises</button>';
    main.innerHTML = h;
  };
  function listForm(id) {
    var l = id ? S.get('lists', id) : { name: '', color: COLORS[0], ex: [], pos: RB.lists().length };
    var color = l.color || COLORS[0];
    RB.sheet('<h2>' + (id ? 'Edit workout' : 'New workout') + '</h2><form id="lf"><input class="field" id="lf-name" maxlength="60" placeholder="Push day, Monday, Chest…" value="' + esc(l.name) + '" required>' +
      '<div class="colors">' + COLORS.map(function (c) { return '<button type="button" style="background:' + c + '" data-c="' + c + '" class="' + (c === color ? 'on' : '') + '" aria-label="Colour"></button>'; }).join('') + '</div>' +
      '<div class="row end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div></form>', function (b) {
        $all('.colors button', b).forEach(function (x) { x.onclick = function () { color = x.getAttribute('data-c'); $all('.colors button', b).forEach(function (y) { y.classList.toggle('on', y === x); }); }; });
        $('#lf', b).onsubmit = function (e) {
          e.preventDefault();
          var name = $('#lf-name', b).value.trim(); if (!name) return;
          var nid = id || S.newId('l');
          S.put('lists', nid, { name: name, color: color, ex: l.ex || [], pos: l.pos || 0 });
          RB.closeSheet(function () { if (id) RB.render(); else RB.go('#/add/' + nid); });
        };
      });
  }
  ACT['list-new'] = function () { listForm(null); };
  ACT['list-menu'] = function (el) {
    var id = el.getAttribute('data-id');
    RB.sheet('<h2>' + esc(RB.listName(id)) + '</h2><div class="card list"><button class="item" id="m-edit">Rename or change colour</button><button class="item" id="m-up">Move up</button><button class="item" id="m-copy">Make a copy</button><button class="item danger" id="m-del">Delete workout</button></div>', function (b) {
      $('#m-edit', b).onclick = function () { listForm(id); };
      $('#m-up', b).onclick = function () {
        var all = RB.lists(), i = all.map(function (l) { return l.id; }).indexOf(id);
        if (i > 0) { var t = all[i - 1]; all[i - 1] = all[i]; all[i] = t; all.forEach(function (l, n) { S.put('lists', l.id, { name: l.name, color: l.color, ex: l.ex, pos: n }); }); }
        RB.closeSheet(RB.render);
      };
      $('#m-copy', b).onclick = function () { var l = S.get('lists', id); S.put('lists', S.newId('l'), { name: (l.name + ' copy').slice(0, 60), color: l.color, ex: (l.ex || []).slice(), pos: RB.lists().length }); RB.closeSheet(RB.render); };
      $('#m-del', b).onclick = function () { RB.confirm('Delete workout?', 'Your logged sets stay. Only the list is removed.', 'Delete', function () { S.del('lists', id); RB.render(); }); };
    });
  };

  /* ---------- one workout list ---------- */
  var listSort = 'recent', listEdit = false, superPick = null;
  function lastDays() { var m = {}; RB.sets().forEach(function (x) { m[x.ex] = x.day; }); return m; }
  SCREENS.list = function (main, p) {
    var id = p[0] || 'mine', ids = RB.listIds(id), last = lastDays();
    if (superPick && superPick.list !== id) superPick = null;
    if (id === 'mine' || listSort === 'az') {
      ids.sort(function (a, b) {
        if (listSort === 'recent' && (last[a] || '') !== (last[b] || '')) return (last[a] || '') < (last[b] || '') ? 1 : -1;
        return RB.exercise(a).n.localeCompare(RB.exercise(b).n);
      });
    }
    RB.header(RB.listName(id), true, '<button class="icon" data-act="list-sort" aria-label="Sort">' + (listSort === 'az' ? 'A-Z' : '⇅') + '</button>' + (id === 'mine' ? '' : '<button class="icon" data-act="list-edit" aria-label="Edit list">' + (listEdit ? '✓' : '✎') + '</button>'));
    var h = '<input class="field search" id="flt" placeholder="Search in this list" autocomplete="off">';
    if (!ids.length) h += '<p class="empty">No exercises yet. Press + to add some.</p>';
    else {
      h += '<p class="hint">' + (superPick ? 'Tap 2 or more exercises to do them as a superset.' : 'Swipe an exercise right to log a set.') + '</p><div class="card list">' + ids.map(function (x) {
        var e = RB.exercise(x), sel = superPick && superPick.ids.indexOf(x) >= 0;
        return '<div class="item swipe' + (sel ? ' picked' : '') + '" data-swipe="log" data-ex="' + x + '" data-name="' + esc(e.n.toLowerCase()) + '"><a class="grow row" data-act="' + (superPick ? 'super-toggle' : 'go') + '" data-ex="' + x + '" data-to="#/ex/' + x + '">' + RB.thumb(e) + '<span class="grow"><b>' + esc(e.n) + '</b><small>' + esc(e.m.map(function (m) { return B.names[m] || m; }).join(', ')) + '</small></span><span class="muted">' + (last[x] ? RB.niceDay(last[x]) : '') + '</span></a>' +
          (listEdit && id !== 'mine' ? '<button class="icon" data-act="list-move" data-ex="' + x + '" aria-label="Move up">↑</button><button class="icon danger" data-act="list-remove" data-ex="' + x + '" aria-label="Remove">✕</button>' : '') + '</div>';
      }).join('') + '</div>';
      if (ids.length > 1) h += superPick ? '<div class="row"><button class="btn grow" data-act="super-cancel">Cancel</button><button class="btn primary grow" data-act="super-start">Start superset (' + superPick.ids.length + ')</button></div>' : '<button class="btn wide" data-act="super-new">Superset</button>';
    }
    h += '<a class="fab" href="#/add/' + id + '" aria-label="Add exercise">+</a>';
    main.innerHTML = h;
    $('#flt').oninput = function () { var q = this.value.trim().toLowerCase(); $all('.item[data-name]', main).forEach(function (r) { r.hidden = r.getAttribute('data-name').indexOf(q) < 0; }); };
  };
  ACT['list-sort'] = function () { listSort = listSort === 'az' ? 'recent' : 'az'; RB.toast(listSort === 'az' ? 'Sorted A to Z' : RB.route()[1] === 'mine' ? 'Sorted by last done' : 'Your own order'); RB.render(); };
  ACT['list-edit'] = function () { listEdit = !listEdit; if (listEdit) listSort = 'recent'; RB.render(); };
  ACT['list-remove'] = function (el) { RB.removeFromList(RB.route()[1], el.getAttribute('data-ex')); RB.render(); };
  ACT['list-move'] = function (el) {
    var id = RB.route()[1], ex = el.getAttribute('data-ex'), l = S.get('lists', id), ids = l.ex.slice(), i = ids.indexOf(ex);
    if (i > 0) { ids[i] = ids[i - 1]; ids[i - 1] = ex; S.put('lists', id, { name: l.name, color: l.color, ex: ids, pos: l.pos }); }
    RB.render();
  };
  ACT['super-new'] = function () { superPick = { list: RB.route()[1], ids: [] }; RB.render(); };
  ACT['super-cancel'] = function () { superPick = null; RB.render(); };
  ACT['super-toggle'] = function (el) { var x = el.getAttribute('data-ex'), i = superPick.ids.indexOf(x); if (i >= 0) superPick.ids.splice(i, 1); else superPick.ids.push(x); RB.render(); };
  ACT['super-start'] = function () {
    if (superPick.ids.length < 2) { RB.toast('Pick at least 2 exercises.', 'bad'); return; }
    var ids = superPick.ids.join(','); superPick = null; RB.go('#/super/' + ids);
  };

  /* ---------- exercise picker ---------- */
  var pick = { q: '', muscle: '', eq: '', limit: 60 };
  var EQUIP = ['body only', 'dumbbell', 'barbell', 'cable', 'machine', 'kettlebells', 'bands', 'e-z curl bar', 'exercise ball', 'medicine ball', 'foam roll', 'other'];
  RB.equipment = EQUIP;
  function matches() {
    var words = pick.q.toLowerCase().split(/\s+/).filter(Boolean);
    var all = LIB.concat(Object.keys(S.all('custom')).map(RB.exercise));
    return all.filter(function (e) {
      if (pick.eq && e.eq !== pick.eq) return false;
      if (pick.muscle && e.m.indexOf(pick.muscle) < 0) return false;
      var n = e.n.toLowerCase();
      return words.every(function (w) { return n.indexOf(w) >= 0; });
    });
  }
  SCREENS.add = function (main, p) {
    var listId = p[0] || 'mine';
    RB.header('Add to ' + RB.listName(listId), true, '<button class="btn small primary" data-act="back">Done</button>');
    main.innerHTML = '<input class="field search" id="q" placeholder="Search or type a new name" autocomplete="off" value="' + esc(pick.q) + '">' +
      '<div class="row"><select class="field" id="pm"><option value="">All muscles</option>' + Object.keys(B.names).map(function (m) { return '<option value="' + m + '"' + (pick.muscle === m ? ' selected' : '') + '>' + B.names[m] + '</option>'; }).join('') + '</select>' +
      '<select class="field" id="pe"><option value="">All equipment</option>' + EQUIP.map(function (e) { return '<option' + (pick.eq === e ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select></div><div id="res"></div>';
    function draw() {
      var l = S.get('lists', listId), have = (l && l.ex) || [], res = matches();
      var h = '';
      if (pick.q.trim()) h += '<button class="btn wide" data-act="custom-new">+ Create "' + esc(pick.q.trim()) + '"</button>';
      h += '<p class="hint">' + res.length + ' exercises</p><div class="card list">' + res.slice(0, pick.limit).map(function (e) {
        var on = have.indexOf(e.id) >= 0;
        return '<div class="item"><a href="#/ex/' + e.id + '/how" aria-label="How to do it">' + RB.thumb(e) + '</a><button class="grow row plain" data-act="pick" data-ex="' + e.id + '" aria-pressed="' + on + '"><span class="grow"><b>' + esc(e.n) + '</b><small>' + esc(e.m.map(function (m) { return B.names[m] || m; }).join(', ') + ' · ' + e.eq) + '</small></span><span class="check' + (on ? ' on' : '') + '">' + (on ? '✓' : '+') + '</span></button></div>';
      }).join('') + '</div>';
      if (res.length > pick.limit) h += '<button class="btn wide" data-act="more">Show more</button>';
      $('#res').innerHTML = h;
    }
    $('#q').oninput = function () { pick.q = this.value; pick.limit = 60; draw(); };
    $('#pm').onchange = function () { pick.muscle = this.value; pick.limit = 60; draw(); };
    $('#pe').onchange = function () { pick.eq = this.value; pick.limit = 60; draw(); };
    ACT.more = function () { pick.limit += 60; draw(); };
    ACT.pick = function (el) {
      var x = el.getAttribute('data-ex'), l = S.get('lists', listId);
      if (l && l.ex.indexOf(x) >= 0) RB.removeFromList(listId, x); else RB.addToList(listId, x);
      draw();
    };
    draw();
  };
  RB.customForm = function (name, id, done) {
    var c = id ? S.get('custom', id) : { name: name, muscle: pick.muscle, equipment: 'other' };
    RB.sheet('<h2>' + (id ? 'Edit exercise' : 'New exercise') + '</h2><form id="cf"><input class="field" id="cf-n" maxlength="80" required value="' + esc(c.name) + '" placeholder="Name">' +
      '<label>Main muscle<select class="field" id="cf-m"><option value="">None</option>' + Object.keys(B.names).map(function (m) { return '<option value="' + m + '"' + (c.muscle === m ? ' selected' : '') + '>' + B.names[m] + '</option>'; }).join('') + '</select></label>' +
      '<label>Equipment<select class="field" id="cf-e">' + EQUIP.map(function (e) { return '<option' + (c.equipment === e ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select></label>' +
      '<div class="row end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Save</button></div></form>', function (b) {
        $('#cf', b).onsubmit = function (e) {
          e.preventDefault();
          var n = $('#cf-n', b).value.trim(); if (!n) return;
          var nid = id || S.newId('c');
          S.put('custom', nid, { name: n, muscle: $('#cf-m', b).value, equipment: $('#cf-e', b).value });
          RB.closeSheet(function () { done(nid); });
        };
      });
  };
  ACT['custom-new'] = function () {
    var listId = RB.route()[1] || 'mine';
    RB.customForm(pick.q.trim(), null, function (id) { RB.addToList(listId, id); pick.q = ''; RB.render(); RB.toast('Exercise created'); });
  };

  /* ---------- body map: pick muscles ---------- */
  var body = { mode: 'pick', selected: [], eq: '', limit: 40 };
  function weekLoad() {
    var from = RB.addDays(RB.today(), -6), load = {};
    RB.sets().forEach(function (x) {
      if (x.day < from || x.label === 'Warm-up') return;
      var e = RB.exercise(x.ex);
      e.m.forEach(function (m) { load[m] = (load[m] || 0) + 1; });
      e.m2.forEach(function (m) { load[m] = (load[m] || 0) + 0.5; });
    });
    return load;
  }
  RB.heat = function (load) { var h = {}; Object.keys(load).forEach(function (m) { var v = load[m]; h[m] = v >= 12 ? 4 : v >= 8 ? 3 : v >= 4 ? 2 : 1; }); return h; };
  SCREENS.body = function (main) {
    RB.header('Body', false, '');
    var h = '<div class="seg"><button data-act="body-mode" data-mode="pick" class="' + (body.mode === 'pick' ? 'on' : '') + '">Choose muscle</button><button data-act="body-mode" data-mode="week" class="' + (body.mode === 'week' ? 'on' : '') + '">Last 7 days</button></div>';
    if (body.mode === 'week') {
      var load = weekLoad();
      h += B.html({ heat: RB.heat(load) }) + '<p class="legend"><i class="h1"></i>1–3 sets <i class="h2"></i>4–7 <i class="h3"></i>8–11 <i class="h4"></i>12 or more</p><div class="card list">' +
        Object.keys(B.names).sort(function (a, b) { return (load[b] || 0) - (load[a] || 0); }).map(function (m) {
          var v = load[m] || 0;
          return '<button class="item" data-act="body-jump" data-m="' + m + '"><span class="grow">' + B.names[m] + '</span><span class="meter"><i style="width:' + Math.min(100, v / 12 * 100) + '%"></i></span><span class="muted w3">' + num(v, 1) + '</span></button>';
        }).join('') + '</div><p class="hint">A set counts 1 for the main muscle and ½ for helping muscles.</p>';
      main.innerHTML = h; return;
    }
    h += B.html({ selected: body.selected, tap: true });
    h += '<div class="chips">' + Object.keys(B.names).map(function (m) { return '<button class="chip' + (body.selected.indexOf(m) >= 0 ? ' on' : '') + '" data-act="muscle" data-m="' + m + '">' + B.names[m] + '</button>'; }).join('') + '</div>';
    if (!body.selected.length) h += '<p class="empty">Tap a muscle on the body to see its exercises.</p>';
    else {
      var res = LIB.concat(Object.keys(S.all('custom')).map(RB.exercise)).filter(function (e) {
        return (!body.eq || e.eq === body.eq) && e.c !== 'stretching' && e.m.some(function (m) { return body.selected.indexOf(m) >= 0; });
      });
      var mine = {}; RB.myExercises().forEach(function (x) { mine[x] = 1; });
      var COMMON = { barbell: 1, dumbbell: 1, cable: 1, machine: 1, 'body only': 1 };
      // your own first, then strength exercises with common equipment
      res.sort(function (a, b) { return (mine[b.id] || 0) - (mine[a.id] || 0) || ((b.c === 'strength') - (a.c === 'strength')) || ((COMMON[b.eq] || 0) - (COMMON[a.eq] || 0)) || a.n.localeCompare(b.n); });
      h += '<div class="row"><select class="field grow" id="be"><option value="">All equipment</option>' + EQUIP.map(function (e) { return '<option' + (body.eq === e ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select><button class="btn primary" data-act="body-make">Make workout</button></div>' +
        '<p class="hint">' + res.length + ' exercises for ' + body.selected.map(function (m) { return B.names[m]; }).join(', ') + '</p><div class="card list">' + res.slice(0, body.limit).map(function (e) {
          return '<div class="item"><a class="grow row" href="#/ex/' + e.id + '">' + RB.thumb(e) + '<span class="grow"><b>' + esc(e.n) + '</b><small>' + esc(e.eq) + (mine[e.id] ? ' · yours' : '') + '</small></span></a><button class="icon" data-act="add-to" data-ex="' + e.id + '" aria-label="Add to a workout">+</button></div>';
        }).join('') + '</div>' + (res.length > body.limit ? '<button class="btn wide" data-act="body-more">Show more</button>' : '');
    }
    main.innerHTML = h;
    var be = $('#be'); if (be) be.onchange = function () { body.eq = this.value; body.limit = 40; RB.render(true); };
  };
  ACT['body-mode'] = function (el) { body.mode = el.getAttribute('data-mode'); RB.render(true); };
  ACT['body-more'] = function () { body.limit += 40; RB.render(true); };
  ACT.muscle = function (el) {
    var m = el.getAttribute('data-m'), i = body.selected.indexOf(m);
    if (i >= 0) body.selected.splice(i, 1); else body.selected.push(m);
    body.limit = 40; RB.render(true);
  };
  ACT['body-jump'] = function (el) { body.selected = [el.getAttribute('data-m')]; body.mode = 'pick'; RB.render(); };
  ACT['add-to'] = function (el) {
    var ex = el.getAttribute('data-ex'), lists = [{ id: 'mine', name: 'My exercises' }].concat(RB.lists());
    RB.sheet('<h2>Add to</h2><div class="card list">' + lists.map(function (l) { return '<button class="item" data-l="' + l.id + '"><span class="grow">' + esc(l.name) + '</span></button>'; }).join('') + '</div>', function (b) {
      $all('[data-l]', b).forEach(function (x) { x.onclick = function () { RB.addToList(x.getAttribute('data-l'), ex); RB.closeSheet(function () { RB.toast('Added'); RB.render(true); }); }; });
    });
  };
  /* A ready workout from the chosen muscles: up to 3 well known exercises for each, which you can change. */
  ACT['body-make'] = function () {
    var FAV = /^(barbell bench press|dumbbell bench press|incline dumbbell press|pushups|dumbbell flyes|cable crossover|barbell deadlift|barbell squat|leg press|leg extensions|seated leg curl|lying leg curls|romanian deadlift|dumbbell lunges|wide-grip lat pulldown|pullups|seated cable rows|bent over barbell row|one-arm dumbbell row|barbell shoulder press|dumbbell shoulder press|side lateral raise|face pull|barbell curl|dumbbell bicep curl|hammer curls|triceps pushdown|dips - triceps version|lying triceps press|plank|crunches|hanging leg raise|standing calf raises|seated calf raise|barbell shrug|barbell hip thrust|thigh adductor|thigh abductor|palms-up barbell wrist curl over a bench|hyperextensions \(back extensions\))/i;
    var chosen = [];
    body.selected.forEach(function (m) {
      var pool = LIB.filter(function (e) { return e.m.indexOf(m) >= 0 && e.c === 'strength' && (!body.eq || e.eq === body.eq); });
      pool.sort(function (a, b) { return FAV.test(b.n) - FAV.test(a.n) || a.n.length - b.n.length; });
      pool.slice(0, 3).forEach(function (e) { if (chosen.indexOf(e.id) < 0) chosen.push(e.id); });
    });
    if (!chosen.length) { RB.toast('No strength exercise found for this choice.', 'bad'); return; }
    var name = body.selected.map(function (m) { return B.names[m]; }).join(' + ').slice(0, 60);
    var id = S.newId('l');
    S.put('lists', id, { name: name, color: COLORS[RB.lists().length % COLORS.length], ex: chosen, pos: RB.lists().length });
    RB.toast('Workout "' + name + '" made'); RB.go('#/list/' + id);
  };

  /* ---------- clicks and swipes ---------- */
  var swiped = false;
  document.addEventListener('click', function (e) {
    if (swiped) { swiped = false; e.preventDefault(); return; }
    var el = e.target.closest('[data-act]'); if (!el) return;
    var fn = ACT[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  var sw = null;
  document.addEventListener('pointerdown', function (e) {
    swiped = false;
    var el = e.target.closest('[data-swipe]');
    sw = el && e.button === 0 ? { el: el, x: e.clientX, y: e.clientY, dx: 0 } : null;
  });
  document.addEventListener('pointermove', function (e) {
    if (!sw) return;
    var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dy) > 30 && Math.abs(dx) < 30) { sw.el.style.transform = ''; sw = null; return; }
    sw.dx = Math.max(0, Math.min(120, dx));
    if (sw.dx > 10) { sw.el.style.transform = 'translateX(' + sw.dx + 'px)'; sw.el.classList.add('swiping'); }
  });
  function endSwipe() {
    if (!sw) return;
    var el = sw.el, go = sw.dx > 70;
    if (sw.dx > 10) swiped = true;
    el.style.transform = ''; el.classList.remove('swiping'); sw = null;
    if (go) { var fn = ACT['swipe-' + el.getAttribute('data-swipe')]; if (fn) fn(el); }
    setTimeout(function () { swiped = false; }, 50);
  }
  document.addEventListener('pointerup', endSwipe);
  document.addEventListener('pointercancel', function () { if (sw) { sw.el.style.transform = ''; sw = null; } });

  /* ---------- theme and start ---------- */
  RB.applyTheme = function () {
    var t = S.user() ? RB.settings().theme : 'auto';
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme');
    var dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0f1020' : '#f4f4fb');
  };
  RB.start = function () {
    fetch('data/exercises.json').then(function (r) { return r.json(); }).then(function (list) {
      LIB = list; list.forEach(function (e) { LIBMAP[e.id] = e; });
      return S.init();
    }).then(function () {
      S.on(function (what) {
        if (what === 'logout') { RB.closeSheet(); RB.render(); return; }
        if (what === 'remote') { RB.applyTheme(); if ($('#sheet').hidden && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) RB.render(true); }
        $('#offline').hidden = !(S.offline() && S.pending());
      });
      RB.applyTheme(); RB.render();
      if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
    }).catch(function () { $('#main').innerHTML = '<p class="empty">The app could not load. Check your connection and reload.</p>'; });
  };
})();
