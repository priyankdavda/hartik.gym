/* Day view (everything done on one date), calendar, and settings. */
(function () {
  'use strict';
  var RB = window.RB, S = RB.store, B = RB.body, ACT = RB.act, SCREENS = RB.screens;
  var $ = RB.$, $all = RB.$all, esc = RB.esc, num = RB.num;
  var metric = 'volume';

  function dayNow() { return RB.route()[1] || RB.today(); }
  function goDay(d) { history.replaceState(history.state, '', '#/day/' + d); RB.render(true); }

  function summary(sets) {
    var t = RB.totals(sets), ex = {}, gaps = [];
    sets.forEach(function (x) { ex[x.ex] = 1; });
    var times = sets.map(function (x) { return x.at; }).sort(function (a, b) { return a - b; });
    for (var i = 1; i < times.length; i++) { var g = (times[i] - times[i - 1]) / 1000; if (g >= 5 && g <= 900) gaps.push(g); }
    var span = times.length > 1 ? (times[times.length - 1] - times[0]) / 1000 : 0;
    return { sets: t.sets, reps: t.reps, exercises: Object.keys(ex).length, volume: t.volume, duration: span >= 60 && span <= 6 * 3600 ? span : 0, rest: gaps.length ? gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length : 0 };
  }

  SCREENS.day = function (main) {
    var day = dayNow(), today = RB.today(), all = RB.sets(), byDay = RB.byDay(all), sets = byDay[day] || [];
    var d = RB.parseDay(day), monday = RB.addDays(day, -((d.getDay() + 6) % 7));
    RB.header(day === today ? 'Today' : RB.niceDay(day, true), false, '<button class="icon" data-act="calendar" aria-label="Calendar">▦</button>');
    var h = '<div class="week"><button class="icon" data-act="week" data-n="-7" aria-label="Previous week">‹</button>';
    for (var i = 0; i < 7; i++) {
      var w = RB.addDays(monday, i), wd = RB.parseDay(w);
      h += '<button class="wd' + (w === day ? ' on' : '') + (byDay[w] ? ' done' : '') + (w === today ? ' today' : '') + '" data-act="pick-day" data-day="' + w + '"' + (w > today ? ' disabled' : '') + '><small>' + RB.WD[wd.getDay()].charAt(0) + '</small><b>' + wd.getDate() + '</b></button>';
    }
    h += '<button class="icon" data-act="week" data-n="7" aria-label="Next week">›</button></div>';

    var month = day.slice(0, 7), monthDays = Object.keys(byDay).filter(function (k) { return k.slice(0, 7) === month; }).length;
    var streak = 0, wk = RB.addDays(today, -((RB.parseDay(today).getDay() + 6) % 7));
    var hasWeek = function (start) { for (var n = 0; n < 7; n++) if (byDay[RB.addDays(start, n)]) return true; return false; };
    if (!hasWeek(wk)) wk = RB.addDays(wk, -7);
    while (streak < 520 && hasWeek(wk)) { streak++; wk = RB.addDays(wk, -7); }
    h += '<p class="hint">' + RB.count(monthDays, 'workout day') + ' in ' + RB.MON[d.getMonth()] + ' · ' + streak + ' week streak</p>';

    if (!sets.length) {
      h += '<p class="empty">No sets on this day.</p>';
    } else {
      var s = summary(sets);
      h += '<div class="card stats">' + [['Sets', s.sets, 'sets'], ['Reps', s.reps, 'reps'], ['Exercises', s.exercises, 'exercises'], ['Volume', num(RB.toUnit(s.volume), 0) + ' ' + RB.unit(), 'volume'], ['Duration', s.duration ? RB.clock(s.duration) : '–', 'duration'], ['Avg rest', s.rest ? RB.clock(s.rest) : '–', 'rest']]
        .map(function (c) { return '<button data-act="day-metric" data-v="' + c[2] + '"><small>' + c[0] + '</small><b>' + c[1] + '</b></button>'; }).join('') + '</div>';
      var order = [], per = {}, pr = {};
      sets.forEach(function (x) { if (!per[x.ex]) { per[x.ex] = []; order.push(x.ex); } per[x.ex].push(x); });
      order.forEach(function (id) { var r = RB.records(all.filter(function (x) { return x.ex === id; })); Object.keys(r).forEach(function (k) { pr[k] = 1; }); });
      h += order.map(function (id) {
        var e = RB.exercise(id), list = per[id], t = RB.totals(list);
        return '<div class="card pad"><a class="row" href="#/ex/' + id + '">' + RB.thumb(e) + '<span class="grow"><b>' + esc(e.n) + '</b><small>' + RB.count(list.length, 'set') + ' · ' + num(RB.toUnit(t.volume), 0) + ' ' + RB.unit() + '</small></span><span class="muted">›</span></a><ol class="daysets">' +
          list.map(function (x) { return '<li><button data-act="set-edit" data-id="' + x.id + '"><span>' + esc(RB.setText(x)) + (x.label ? ' <em class="lab">' + esc(x.label) + '</em>' : '') + (pr[x.id] ? ' 🏆' : '') + '</span><small class="muted">' + RB.time(x.at) + '</small></button></li>'; }).join('') + '</ol></div>';
      }).join('');
      var load = {};
      sets.forEach(function (x) { var e = RB.exercise(x.ex); e.m.forEach(function (m) { load[m] = (load[m] || 0) + 2; }); e.m2.forEach(function (m) { load[m] = (load[m] || 0) + 1; }); });
      h += '<h3>Muscles worked</h3>' + B.html({ heat: RB.heat(load), small: true });
      h += '<button class="btn wide" data-act="day-save">Save this day as a workout</button>';
    }
    h += '<button class="btn wide" data-act="day-add">+ Log a set on ' + (day === today ? 'today' : 'this day') + '</button>';

    var keys = Object.keys(byDay).sort().slice(-14);
    if (keys.length > 1) {
      var pts = keys.map(function (k) { var x = summary(byDay[k]); var v = metric === 'volume' ? RB.toUnit(x.volume) : metric === 'duration' ? x.duration / 60 : metric === 'rest' ? x.rest : x[metric]; return { day: k, v: Math.round(v * 10) / 10 }; });
      var names = { sets: 'Sets', reps: 'Reps', exercises: 'Exercises', volume: 'Volume', duration: 'Minutes', rest: 'Rest (seconds)' };
      h += '<h3 id="daygraph">' + names[metric] + ', last ' + keys.length + ' workout days</h3><div class="card pad">' + RB.chart(pts, { bars: true, unit: metric === 'volume' ? RB.unit() : '' }) + '</div>';
    }
    main.innerHTML = h;
  };
  ACT['pick-day'] = function (el) { goDay(el.getAttribute('data-day')); };
  ACT.week = function (el) { var d = RB.addDays(dayNow(), +el.getAttribute('data-n')); goDay(d > RB.today() ? RB.today() : d); };
  ACT['day-metric'] = function (el) { metric = el.getAttribute('data-v'); RB.render(true); var g = $('#daygraph'); if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  ACT['day-add'] = function () {
    var day = dayNow(), mine = RB.myExercises().sort(function (a, b) { return RB.exercise(a).n.localeCompare(RB.exercise(b).n); });
    if (!mine.length) { RB.toast('First add an exercise from Body or Workouts.'); RB.go('#/body'); return; }
    RB.timer.unlock();
    RB.sheet('<h2>Which exercise?</h2><input class="field search" id="da-q" placeholder="Search"><div class="card list">' + mine.map(function (id) { var e = RB.exercise(id); return '<button class="item" data-x="' + id + '" data-name="' + esc(e.n.toLowerCase()) + '">' + RB.thumb(e) + '<span class="grow">' + esc(e.n) + '</span></button>'; }).join('') + '</div>', function (b) {
      $('#da-q', b).oninput = function () { var q = this.value.trim().toLowerCase(); $all('[data-x]', b).forEach(function (r) { r.hidden = r.getAttribute('data-name').indexOf(q) < 0; }); };
      $all('[data-x]', b).forEach(function (x) { x.onclick = function () { b.onclick = null; RB.logSheet({ ex: x.getAttribute('data-x'), day: day }); }; });
    });
  };
  ACT['day-save'] = function () {
    var ids = [];
    (RB.byDay(RB.sets())[dayNow()] || []).forEach(function (x) { if (ids.indexOf(x.ex) < 0) ids.push(x.ex); });
    RB.ask('Name this workout', RB.WD[RB.parseDay(dayNow()).getDay()] + ' workout', 'Name', function (name) {
      if (!name) return;
      var id = S.newId('l');
      S.put('lists', id, { name: name.slice(0, 60), color: '#5b5bd6', ex: ids, pos: RB.lists().length });
      RB.toast('Workout saved'); RB.go('#/list/' + id);
    });
  };

  /* ---------- calendar ---------- */
  var calMonth = '';
  function calendar() {
    var byDay = RB.byDay(RB.sets()), first = RB.parseDay(calMonth + '-01'), lead = (first.getDay() + 6) % 7, today = RB.today();
    var len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    var h = '<div class="sheet-head"><button class="icon" data-cal="-1" aria-label="Previous month">‹</button><h2>' + RB.MON[first.getMonth()] + ' ' + first.getFullYear() + '</h2><button class="icon" data-cal="1" aria-label="Next month">›</button></div><div class="cal">' +
      ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (x) { return '<span class="muted">' + x + '</span>'; }).join('');
    for (var i = 0; i < lead; i++) h += '<span></span>';
    for (var n = 1; n <= len; n++) {
      var d = calMonth + '-' + (n < 10 ? '0' : '') + n;
      h += '<button class="' + (byDay[d] ? 'done ' : '') + (d === today ? 'today ' : '') + (d === dayNow() ? 'on' : '') + '" data-cday="' + d + '"' + (d > today ? ' disabled' : '') + '>' + n + '</button>';
    }
    var count = Object.keys(byDay).filter(function (k) { return k.slice(0, 7) === calMonth; }).length;
    return h + '</div><p class="hint">' + RB.count(count, 'workout day') + ' this month</p><div class="row end"><button class="btn" data-cday="' + today + '">Today</button><button class="btn" data-act="close">Close</button></div>';
  }
  ACT.calendar = function () {
    calMonth = dayNow().slice(0, 7);
    RB.sheet(calendar(), function (b) {
      b.onclick = function (ev) {
        var x = ev.target.closest('button'); if (!x) return;
        if (x.hasAttribute('data-cal')) { var d = RB.parseDay(calMonth + '-15'); d.setMonth(d.getMonth() + +x.getAttribute('data-cal')); calMonth = RB.dayStr(d).slice(0, 7); b.innerHTML = calendar(); }
        else if (x.hasAttribute('data-cday')) { var day = x.getAttribute('data-cday'); RB.closeSheet(function () { goDay(day); }); }
      };
    }, function () { $('#sheet-body').onclick = null; });
  };

  /* ---------- settings ---------- */
  function select(key, value, options) {
    return '<select class="field" data-set="' + key + '">' + options.map(function (o) { return '<option value="' + o[0] + '"' + (String(value) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
  }
  function check(key, on, text) { return '<label class="item"><span class="grow">' + text + '</span><input type="checkbox" data-set="' + key + '"' + (on ? ' checked' : '') + '></label>'; }
  var PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };

  SCREENS.settings = function (main) {
    var s = RB.settings(), user = S.user();
    RB.header('Settings', false, '');
    var allPlates = PLATES[RB.unit()];
    main.innerHTML = '<div class="note">RepBook is free. No limits, no subscription, no ads.</div>' +
      '<h3>Training</h3><div class="card list">' +
      '<label class="item"><span class="grow">Unit</span>' + select('unit', s.unit, [['kg', 'Kilograms (kg)'], ['lb', 'Pounds (lb)']]) + '</label>' +
      '<label class="item"><span class="grow">Rest after a set</span>' + select('rest', s.rest, [[0, 'Off'], [30, '0:30'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00'], [240, '4:00'], [300, '5:00']]) + '</label>' +
      '<label class="item"><span class="grow">1RM formula</span>' + select('formula', s.formula, Object.keys(RB.formulas).map(function (k) { return [k, RB.formulas[k]]; })) + '</label>' +
      '<label class="item"><span class="grow">Remind me after</span>' + select('remind', s.remind, [[0, 'Never'], [2, '2 days off'], [3, '3 days off'], [5, '5 days off'], [7, '7 days off']]) + '</label></div>' +
      '<h3>Plates</h3><div class="card pad"><label class="row"><span class="grow">Bar weight</span>' + select('bar', s.bar, RB.unit() === 'kg' ? [[20, '20 kg'], [15, '15 kg'], [10, '10 kg'], [0, 'No bar']] : [[45, '45 lb'], [35, '35 lb'], [15, '15 lb'], [0, 'No bar']]) + '</label>' +
      '<div class="chips">' + allPlates.map(function (p) { return '<button class="chip' + (s.plates.indexOf(p) >= 0 ? ' on' : '') + '" data-act="plate-toggle" data-p="' + p + '">' + p + ' ' + RB.unit() + '</button>'; }).join('') + '</div></div>' +
      '<h3>Rest timer alerts</h3><div class="card list">' + check('sound', s.sound, 'Sound') + check('vibrate', s.vibrate, 'Vibration') + check('notify', s.notify, 'Notification when the app is in the background') + '</div>' +
      '<h3>Look</h3><div class="card list"><label class="item"><span class="grow">Theme</span>' + select('theme', s.theme, [['auto', 'Match device'], ['light', 'Light'], ['dark', 'Dark']]) + '</label></div>' +
      '<h3>Your data</h3><div class="card list"><button class="item" data-act="export-csv">Download all sets (CSV for Excel)</button><button class="item" data-act="export-json">Download backup</button><label class="item">Restore from backup<input type="file" id="imp" accept="application/json,.json" hidden></label></div>' +
      '<h3>Account</h3><div class="card list"><div class="item"><span class="grow">' + esc(user.email) + '<small>' + (S.pending() ? S.pending() + ' changes waiting to be saved' : 'All changes saved') + '</small></span></div>' +
      '<button class="item" data-act="password">Change password</button><button class="item" data-act="logout">Log out</button><button class="item danger" data-act="delete-account">Delete account</button></div>' +
      '<p class="hint">Exercise photos and instructions: free-exercise-db (public domain).</p>';
    $all('[data-set]', main).forEach(function (el) {
      el.onchange = function () {
        var k = el.getAttribute('data-set'), v = el.type === 'checkbox' ? el.checked : el.value, patch = {};
        if (k === 'rest' || k === 'remind' || k === 'bar') v = +v;
        patch[k] = v;
        if (k === 'unit') { patch.plates = PLATES[v].slice(); patch.bar = v === 'kg' ? 20 : 45; }
        if (k === 'notify' && v) {
          if (!window.Notification) { el.checked = false; RB.toast('This browser has no notifications.', 'bad'); return; }
          Notification.requestPermission().then(function (p) { if (p !== 'granted') { el.checked = false; RB.saveSettings({ notify: false }); RB.toast('Notifications are blocked in the browser.', 'bad'); } });
        }
        RB.saveSettings(patch); RB.applyTheme(); RB.render(true);
      };
    });
    $('#imp').onchange = function () { if (this.files[0]) restore(this.files[0]); };
  };
  ACT['plate-toggle'] = function (el) {
    var p = +el.getAttribute('data-p'), list = RB.settings().plates.slice(), i = list.indexOf(p);
    if (i >= 0) list.splice(i, 1); else list.push(p);
    RB.saveSettings({ plates: list }); RB.render(true);
  };

  function download(name, type, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }
  ACT['export-csv'] = function () {
    var cell = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var rows = [['date', 'time', 'exercise', 'reps', 'weight_' + RB.unit(), 'seconds', 'label', 'note']].concat(RB.sets().map(function (x) {
      return [x.day, RB.time(x.at), RB.exercise(x.ex).n, x.r, x.w == null ? '' : RB.toUnit(x.w), x.s, x.label, x.note];
    }));
    download('repbook-sets-' + RB.today() + '.csv', 'text/csv', '﻿' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n'));
  };
  ACT['export-json'] = function () {
    download('repbook-backup-' + RB.today() + '.json', 'application/json', JSON.stringify({ app: 'repbook', v: 1, sets: S.all('sets'), lists: S.all('lists'), custom: S.all('custom'), prefs: S.all('prefs') }));
  };
  function restore(file) {
    var r = new FileReader();
    r.onload = function () {
      var j;
      try { j = JSON.parse(r.result); } catch (e) { j = null; }
      if (!j || j.app !== 'repbook') { RB.toast('This is not a RepBook backup file.', 'bad'); return; }
      RB.confirm('Restore backup?', 'Entries in the file are added. Entries with the same id are replaced.', 'Restore', function () {
        var n = 0;
        ['custom', 'sets', 'lists', 'prefs'].forEach(function (t) {
          Object.keys(j[t] || {}).forEach(function (id) { if (/^[A-Za-z0-9_-]{1,80}$/.test(id) && j[t][id] && typeof j[t][id] === 'object') { S.put(t, id, j[t][id]); n++; } });
        });
        RB.applyTheme(); RB.render(); RB.toast(n + ' entries restored');
      });
    };
    r.readAsText(file);
  }

  ACT.password = function () {
    RB.sheet('<h2>Change password</h2><form id="pw"><input class="field" type="password" id="p-old" autocomplete="current-password" placeholder="Current password" required><input class="field" type="password" id="p-new" autocomplete="new-password" placeholder="New password (8 or more)" minlength="8" maxlength="72" required><p class="error" id="p-msg"></p><div class="row end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn primary">Change</button></div></form>', function (b) {
      $('#pw', b).onsubmit = function (e) {
        e.preventDefault();
        S.api('password', { password: $('#p-old', b).value, new_password: $('#p-new', b).value }).then(function () { RB.closeSheet(function () { RB.toast('Password changed. Other devices are logged out.'); }); })
          .catch(function (err) { $('#p-msg', b).textContent = err.message; });
      };
    });
  };
  ACT.logout = function () {
    S.logout(false).then(function () { RB.timer.stop(); location.hash = '#/'; RB.applyTheme(); RB.render(); }).catch(function (e) {
      if (e.code === 'unsynced') RB.confirm('Changes not saved yet', 'Some sets are only on this phone. Logging out now loses them.', 'Log out anyway', function () { S.logout(true).then(RB.render).catch(function () { RB.toast('No internet. Try again when you are online.', 'bad'); }); });
      else RB.toast(e.message || 'Could not log out.', 'bad');
    });
  };
  ACT['delete-account'] = function () {
    RB.sheet('<h2>Delete account</h2><p class="muted">Your account and every set, workout and note are removed for good.</p><form id="del"><input class="field" type="password" id="d-pw" autocomplete="current-password" placeholder="Your password" required><p class="error" id="d-msg"></p><div class="row end"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn danger">Delete everything</button></div></form>', function (b) {
      $('#del', b).onsubmit = function (e) {
        e.preventDefault();
        S.api('delete_account', { password: $('#d-pw', b).value }).then(function () { RB.closeSheet(function () { RB.timer.stop(); S.forget(); location.hash = '#/'; RB.applyTheme(); RB.render(); RB.toast('Account deleted'); }); })
          .catch(function (err) { $('#d-msg', b).textContent = err.message; });
      };
    });
  };

  RB.timer.restore();
  RB.start();
})();
