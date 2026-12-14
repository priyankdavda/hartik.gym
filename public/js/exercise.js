/* One exercise: history, graph, 1RM, records, how-to. The set entry sheet, plates, rest timer and supersets. */
(function () {
  'use strict';
  var RB = window.RB, S = RB.store, B = RB.body, ACT = RB.act, SCREENS = RB.screens;
  var $ = RB.$, $all = RB.$all, esc = RB.esc, num = RB.num;
  var TABS = [['sets', 'Sets'], ['graph', 'Graph'], ['1rm', '1RM'], ['records', 'Records'], ['how', 'How to']];
  var LABELS = ['Warm-up', 'PR', 'AMRAP', 'Failure', 'Drop'];
  var filters = {}, graph = { metric: 'top', range: '6m' }, historyLimit = 20;

  function exId() { return RB.route()[1]; }
  function tracked(id) { var t = RB.prefs(id).track; return t || { reps: true, weight: true, time: false }; }
  function filtered(id) {
    var f = filters[id], all = RB.setsOf(id);
    if (!f) return all;
    return all.filter(function (x) {
      var w = RB.toUnit(x.w || 0), r = x.r || 0;
      return (f.r1 == null || r >= f.r1) && (f.r2 == null || r <= f.r2) && (f.w1 == null || w >= f.w1) && (f.w2 == null || w <= f.w2) && (!f.label || (f.label === 'none' ? !x.label : x.label === f.label));
    });
  }

  /* ---------- screen ---------- */
  SCREENS.ex = function (main, p) {
    var id = p[0], tab = p[1] || 'sets', e = RB.exercise(id);
    if (e.missing) { RB.header('Exercise', true, ''); main.innerHTML = '<p class="empty">This exercise no longer exists.</p>'; return; }
    RB.header(e.n, true, '<button class="icon' + (filters[id] ? ' active' : '') + '" data-act="filter" aria-label="Filter">≡</button><button class="icon" data-act="ex-menu" aria-label="More">⋮</button>');
    var h = '<div class="tabs">' + TABS.map(function (t) { return '<a href="#/ex/' + id + '/' + t[0] + '" data-act="tab" data-to="#/ex/' + id + '/' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') + '</div>';
    var pref = RB.prefs(id);
    if (pref.note) h += '<div class="note">' + esc(pref.note) + '</div>';
    if (filters[id] && (tab === 'sets' || tab === 'graph')) h += '<div class="note">Filter is on. <button class="link" data-act="filter-clear">Show everything</button></div>';
    h += tab === 'graph' ? graphTab(id) : tab === '1rm' ? rmTab(id) : tab === 'records' ? recordsTab(id) : tab === 'how' ? howTab(e) : setsTab(id);
    h += '<button class="fab" data-act="set-new" aria-label="Log a set">+</button>';
    main.innerHTML = h;
  };
  // tabs replace the history entry, so Back leaves the exercise
  ACT.tab = function (el) { history.replaceState(history.state, '', el.getAttribute('data-to')); RB.render(true); };

  function diff(now, before, fmt) {
    var d = now - before, pct = before ? Math.round(d / before * 1000) / 10 : 0;
    var cls = d > 1e-9 ? 'up' : d < -1e-9 ? 'down' : 'same';
    return '<span class="' + cls + '">' + (d < -1e-9 ? '▼' : '▲') + ' ' + fmt(Math.abs(d)) + ' (' + Math.abs(pct) + '%)</span>';
  }
  function compare(days, keys) {
    if (keys.length < 2) return '';
    var a = RB.totals(days[keys[keys.length - 1]]), b = RB.totals(days[keys[keys.length - 2]]), u = RB.unit();
    function cell(name, now, before, show, fmt) { return '<div><small>' + name + '</small><b>' + show + '</b>' + diff(now, before, fmt) + '</div>'; }
    var whole = function (v) { return num(v, 0); }, w = function (v) { return num(RB.toUnit(v), 1); };
    return '<div class="card compare"><p class="muted">' + RB.niceDay(keys[keys.length - 1]) + ' compared with ' + RB.niceDay(keys[keys.length - 2]) + '</p><div class="grid2">' +
      cell('Sets', a.sets, b.sets, a.sets, whole) + cell('Reps', a.reps, b.reps, a.reps, whole) +
      cell('Volume (' + u + ')', a.volume, b.volume, num(RB.toUnit(a.volume), 0), w) + cell(u + ' per rep', a.perRep, b.perRep, num(RB.toUnit(a.perRep), 1), w) + '</div></div>';
  }
  function setRow(x, pr) {
    return '<button class="setrow swipe" data-act="set-edit" data-swipe="repeat" data-id="' + x.id + '"><span class="when">' + RB.time(x.at) + '</span><span class="tags">' +
      (x.label ? '<em class="lab ' + x.label.toLowerCase().replace(/[^a-z]/g, '') + '">' + esc(x.label) + '</em>' : '') + (pr ? '<em class="lab record">🏆 record</em>' : '') + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</span>' +
      (x.r != null ? '<span class="reps"><b>' + x.r + '</b> reps</span>' : '') + (x.w != null && x.w > 0 ? '<span class="wt"><b>' + num(RB.toUnit(x.w)) + '</b> ' + RB.unit() + '</span>' : '') + (x.s ? '<span class="wt"><b>' + RB.clock(x.s) + '</b></span>' : '') + '</button>';
  }
  function setsTab(id) {
    var sets = filtered(id);
    if (!sets.length) return '<p class="empty">' + (filters[id] ? 'No set matches the filter.' : 'No sets yet. Press + to log your first one.') + '</p>';
    var days = RB.byDay(sets), keys = Object.keys(days).sort(), pr = RB.records(RB.setsOf(id));
    var h = '<p class="hint">Swipe a set right to repeat it. Tap it to edit.</p>' + compare(days, keys);
    keys.slice().reverse().slice(0, historyLimit).forEach(function (d) {
      var t = RB.totals(days[d]);
      h += '<div class="dayhead"><button class="link" data-act="go" data-to="#/day/' + d + '">' + RB.niceDay(d) + ' ›</button><span class="muted">' + RB.count(t.sets, 'set') + ' · ' + num(RB.toUnit(t.volume), 0) + ' ' + RB.unit() + '</span></div><div class="card list">' +
        days[d].slice().reverse().map(function (x) { return setRow(x, pr[x.id]); }).join('') + '</div>';
    });
    if (keys.length > historyLimit) h += '<button class="btn wide" data-act="older">Show older days</button>';
    return h;
  }
  ACT.older = function () { historyLimit += 20; RB.render(true); };

  var METRICS = [['top', 'Top weight'], ['volume', 'Volume'], ['reps', 'Reps'], ['sets', 'Sets'], ['rm', 'Est. 1RM'], ['time', 'Time']];
  var RANGES = [['1m', '1M', 31], ['6m', '6M', 186], ['1y', '1Y', 366], ['all', 'All', 100000]];
  function graphTab(id) {
    var span = RANGES.filter(function (r) { return r[0] === graph.range; })[0][2], from = RB.addDays(RB.today(), -Math.min(span, 36500));
    var days = RB.byDay(filtered(id).filter(function (x) { return x.day >= from; })), formula = RB.settings().formula;
    var pts = Object.keys(days).sort().map(function (d) {
      var t = RB.totals(days[d]), v;
      if (graph.metric === 'top') v = RB.toUnit(t.top);
      else if (graph.metric === 'volume') v = RB.toUnit(t.volume);
      else if (graph.metric === 'reps') v = t.reps;
      else if (graph.metric === 'sets') v = t.sets;
      else if (graph.metric === 'time') v = t.secs;
      else v = RB.toUnit(days[d].reduce(function (m, x) { return Math.max(m, RB.e1rm(x.w, x.r, formula)); }, 0));
      return { day: d, v: Math.round(v * 10) / 10 };
    });
    var unit = graph.metric === 'reps' || graph.metric === 'sets' ? '' : graph.metric === 'time' ? 's' : RB.unit();
    var metrics = METRICS.filter(function (m) { return m[0] !== 'time' || tracked(id).time; });
    return '<div class="chips">' + metrics.map(function (m) { return '<button class="chip' + (m[0] === graph.metric ? ' on' : '') + '" data-act="metric" data-v="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card pad">' + RB.chart(pts, { unit: unit, bars: graph.metric === 'volume' || graph.metric === 'sets', label: 'Progress' }) + '</div>' +
      '<div class="seg">' + RANGES.map(function (r) { return '<button data-act="range" data-v="' + r[0] + '" class="' + (r[0] === graph.range ? 'on' : '') + '">' + r[1] + '</button>'; }).join('') + '</div>';
  }
  ACT.metric = function (el) { graph.metric = el.getAttribute('data-v'); RB.render(true); };
  ACT.range = function (el) { graph.range = el.getAttribute('data-v'); RB.render(true); };
  ACT['chart-point'] = function (el) { var out = $('.chart-read'); if (out) out.innerHTML = '<b>' + esc(el.getAttribute('data-t')) + '</b> · <button class="link" data-act="go" data-to="#/day/' + el.getAttribute('data-day') + '">open day</button>'; };

  function rmTab(id) {
    var formula = RB.prefs(id).formula || RB.settings().formula, manual = RB.prefs(id).orm || 0;
    var best = null;
    RB.setsOf(id).forEach(function (x) { if (x.label === 'Warm-up') return; var e = RB.e1rm(x.w, x.r, formula); if (e && (!best || e > best.e)) best = { e: e, x: x }; });
    var rm = manual || (best ? best.e : 0);
    var h = '<div class="card pad"><div class="row"><div class="grow"><small class="muted">Your 1 rep max</small><div class="big">' + (rm ? num(RB.toUnit(rm), 1) + ' ' + RB.unit() : '–') + '</div><small class="muted">' +
      (manual ? 'Typed by you' : best ? 'Estimated from ' + best.x.r + ' × ' + RB.weight(best.x.w) + ' (' + RB.niceDay(best.x.day) + ')' : 'Log a set with weight and reps') + '</small></div><button class="btn" data-act="rm-set">Change</button></div>' +
      '<label class="row">Formula<select class="field grow" id="rm-f">' + Object.keys(RB.formulas).map(function (f) { return '<option value="' + f + '"' + (f === formula ? ' selected' : '') + '>' + RB.formulas[f] + '</option>'; }).join('') + '</select></label></div>';
    if (rm) {
      h += '<h3>Percent of 1RM</h3><div class="card table">';
      for (var pc = 100; pc >= 50; pc -= 5) h += '<div><span>' + pc + '%</span><b>' + num(RB.toUnit(rm * pc / 100), 1) + ' ' + RB.unit() + '</b></div>';
      h += '</div><h3>Weight you can lift for…</h3><div class="card table">';
      var per = RB.e1rm(100, 1, formula);
      for (var r = 1; r <= 12; r++) h += '<div><span>' + r + ' reps</span><b>' + num(RB.toUnit(rm * per / RB.e1rm(100, r, formula)), 1) + ' ' + RB.unit() + '</b></div>';
      h += '</div><p class="hint">These are estimates. Do not test a new max without a spotter.</p>';
    }
    setTimeout(function () { var f = $('#rm-f'); if (f) f.onchange = function () { RB.savePref(id, { formula: f.value }); RB.render(true); }; }, 0);
    return h;
  }
  ACT['rm-set'] = function () {
    var id = exId(), cur = RB.prefs(id).orm;
    RB.ask('1RM in ' + RB.unit() + ' (leave empty to estimate)', cur ? num(RB.toUnit(cur), 1) : '', 'e.g. 80', function (v) {
      var n = parseFloat(v.replace(',', '.'));
      RB.savePref(id, { orm: n > 0 && n < 2000 ? RB.toKg(n) : 0 }); RB.render(true);
    });
  };

  function recordsTab(id) {
    var sets = RB.setsOf(id).filter(function (x) { return x.label !== 'Warm-up'; });
    if (!sets.length) return '<p class="empty">Records appear after you log sets.</p>';
    var days = RB.byDay(sets), formula = RB.prefs(id).formula || RB.settings().formula;
    function top(fn) { return sets.reduce(function (b, x) { var v = fn(x); return v > (b ? b.v : 0) ? { v: v, day: x.day } : b; }, null); }
    var sess = Object.keys(days).reduce(function (b, d) { var v = RB.totals(days[d]).volume; return v > (b ? b.v : 0) ? { v: v, day: d } : b; }, null);
    function row(name, rec, text) { return rec ? '<button class="item" data-act="go" data-to="#/day/' + rec.day + '"><span class="grow">' + name + '<small>' + RB.niceDay(rec.day) + '</small></span><b>' + text + '</b><span class="muted">›</span></button>' : ''; }
    var w = top(function (x) { return x.w || 0; }), rm = top(function (x) { return RB.e1rm(x.w, x.r, formula); }), vol = top(function (x) { return (x.w || 0) * (x.r || 0); }), reps = top(function (x) { return x.r || 0; }), time = top(function (x) { return x.s || 0; });
    var h = '<h3>Best efforts</h3><div class="card list">' + row('Heaviest weight', w, w && RB.weight(w.v)) + row('Best estimated 1RM', rm, rm && num(RB.toUnit(rm.v), 1) + ' ' + RB.unit()) +
      row('Most volume in one set', vol, vol && num(RB.toUnit(vol.v), 0) + ' ' + RB.unit()) + row('Most volume in one day', sess, sess && num(RB.toUnit(sess.v), 0) + ' ' + RB.unit()) + row('Most reps', reps, reps && reps.v) + row('Longest time', time, time && RB.clock(time.v)) + '</div>';
    var maxes = {};
    sets.forEach(function (x) { if (x.r && x.w && (!maxes[x.r] || x.w > maxes[x.r].w)) maxes[x.r] = x; });
    var keys = Object.keys(maxes).map(Number).sort(function (a, b) { return a - b; });
    if (keys.length) h += '<h3>Rep maxes</h3><div class="card list">' + keys.map(function (r) { return row(r + ' reps', { day: maxes[r].day }, RB.weight(maxes[r].w)); }).join('') + '</div>';
    return h;
  }

  function howTab(e) {
    var h = '';
    if (e.img) h += '<div class="pics">' + (e.img > 1 ? [0, 1] : [0]).map(function (i) { return '<img alt="' + esc(e.n) + ', position ' + (i + 1) + '" loading="lazy" src="img/ex/' + e.id + '-' + i + '.jpg">'; }).join('') + '</div>';
    var names = function (a) { return a.map(function (m) { return B.names[m] || m; }).join(', '); };
    h += '<div class="card pad"><p><b>Main:</b> ' + (names(e.m) || '–') + '</p>' + (e.m2.length ? '<p><b>Also works:</b> ' + names(e.m2) + '</p>' : '') + '<p><b>Equipment:</b> ' + esc(e.eq) + (e.lv ? ' · ' + esc(e.lv) : '') + '</p></div>';
    var heat = {}; e.m2.forEach(function (m) { heat[m] = 1; }); e.m.forEach(function (m) { heat[m] = 4; });
    h += B.html({ heat: heat, small: true });
    if (e.i.length) h += '<div class="card pad"><ol>' + e.i.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>';
    else h += '<p class="hint">You made this exercise, so it has no instructions.</p>';
    return h;
  }

  /* ---------- menu and filter ---------- */
  ACT['ex-menu'] = function () {
    var id = exId(), e = RB.exercise(id), p = RB.prefs(id), t = tracked(id), set = RB.settings();
    var rest = p.rest == null ? 'default' : String(p.rest);
    RB.sheet('<h2>' + esc(e.n) + '</h2><label>Note for this exercise<textarea class="field" id="em-note" maxlength="500" rows="2" placeholder="Seat height, grip, goal…">' + esc(p.note || '') + '</textarea></label>' +
      '<label>Rest after a set<select class="field" id="em-rest">' + [['default', 'Default (' + RB.clock(set.rest) + ')'], ['0', 'Off'], ['30', '0:30'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00'], ['240', '4:00'], ['300', '5:00']].map(function (o) { return '<option value="' + o[0] + '"' + (rest === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<fieldset><legend>Track</legend>' + [['reps', 'Reps'], ['weight', 'Weight'], ['time', 'Time']].map(function (k) { return '<label class="row"><input type="checkbox" data-track="' + k[0] + '"' + (t[k[0]] ? ' checked' : '') + '> ' + k[1] + '</label>'; }).join('') + '</fieldset>' +
      '<button class="btn primary wide" id="em-save">Save</button><div class="card list"><button class="item" data-act="add-to" data-ex="' + id + '">Add to a workout</button>' +
      (e.custom ? '<button class="item" id="em-edit">Edit name and muscle</button>' : '') + '<button class="item danger" id="em-del">' + (e.custom ? 'Delete exercise and its sets' : 'Delete all sets of this exercise') + '</button></div>', function (b) {
        $('#em-save', b).onclick = function () {
          var tr = {}; $all('[data-track]', b).forEach(function (c) { tr[c.getAttribute('data-track')] = c.checked; });
          if (!tr.reps && !tr.weight && !tr.time) tr.reps = true;
          var r = $('#em-rest', b).value;
          RB.savePref(id, { note: $('#em-note', b).value.trim(), rest: r === 'default' ? null : +r, track: tr });
          RB.closeSheet(function () { RB.render(true); });
        };
        var edit = $('#em-edit', b); if (edit) edit.onclick = function () { RB.customForm('', id, function () { RB.render(true); }); };
        $('#em-del', b).onclick = function () {
          RB.confirm('Delete for good?', 'This removes every logged set of ' + e.n + '.', 'Delete', function () {
            RB.setsOf(id).forEach(function (x) { S.del('sets', x.id); });
            if (e.custom) { S.del('custom', id); S.del('prefs', id); ['mine'].concat(RB.lists().map(function (l) { return l.id; })).forEach(function (l) { RB.removeFromList(l, id); }); history.back(); }
            else RB.render(true);
          });
        };
      });
  };
  ACT.filter = function () {
    var id = exId(), f = filters[id] || {}, u = RB.unit();
    function inp(k, ph) { return '<input class="field grow" inputmode="decimal" data-f="' + k + '" placeholder="' + ph + '" value="' + (f[k] == null ? '' : f[k]) + '">'; }
    RB.sheet('<h2>Filter sets</h2><label>Reps<div class="row">' + inp('r1', 'from') + inp('r2', 'to') + '</div></label><label>Weight (' + u + ')<div class="row">' + inp('w1', 'from') + inp('w2', 'to') + '</div></label>' +
      '<label>Label<select class="field" id="f-l"><option value="">Any</option><option value="none"' + (f.label === 'none' ? ' selected' : '') + '>No label</option>' + LABELS.map(function (l) { return '<option' + (f.label === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></label>' +
      '<div class="row end"><button class="btn" id="f-clear">Clear</button><button class="btn primary" id="f-ok">Apply</button></div>', function (b) {
        $('#f-clear', b).onclick = function () { delete filters[id]; RB.closeSheet(function () { RB.render(true); }); };
        $('#f-ok', b).onclick = function () {
          var n = {}, any = false;
          $all('[data-f]', b).forEach(function (i) { var v = parseFloat(i.value.replace(',', '.')); if (isFinite(v)) { n[i.getAttribute('data-f')] = v; any = true; } });
          if ($('#f-l', b).value) { n.label = $('#f-l', b).value; any = true; }
          if (any) filters[id] = n; else delete filters[id];
          RB.closeSheet(function () { RB.render(true); });
        };
      });
  };
  ACT['filter-clear'] = function () { delete filters[exId()]; RB.render(true); };

  /* ---------- set entry sheet ---------- */
  function localInput(ms) { var d = new Date(ms); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
  /* o: {ex, edit: set id, day: 'YYYY-MM-DD', grp, after: fn(set)} */
  RB.logSheet = function (o) {
    var id = o.ex, t = tracked(id), old = o.edit ? S.get('sets', o.edit) : null, hist = RB.setsOf(id), prev = old || hist[hist.length - 1] || {};
    var st = {
      r: prev.r != null ? String(prev.r) : '', w: prev.w != null ? num(RB.toUnit(prev.w)) : '', s: prev.s ? String(prev.s) : '',
      label: old ? old.label || '' : '', note: old ? old.note || '' : '', field: t.reps ? 'r' : t.weight ? 'w' : 's', fresh: true, plates: false,
      when: old ? localInput(old.at) : o.day && o.day !== RB.today() ? o.day + 'T18:00' : ''
    };
    var e = RB.exercise(id), u = RB.unit();
    var STEPS = { r: [1], w: u === 'kg' ? [2.5, 10] : [5, 10], s: [5, 30] }, NAME = { r: 'Reps', w: 'Weight (' + u + ')', s: 'Seconds' };
    var fields = ['r', 'w', 's'].filter(function (k) { return t[{ r: 'reps', w: 'weight', s: 'time' }[k]]; });
    function platesHtml() {
      var set = RB.settings(), bar = set.bar, total = parseFloat(st.w) || 0, side = Math.max(0, (total - bar) / 2), used = [];
      set.plates.slice().sort(function (a, b) { return b - a; }).forEach(function (p) { while (side >= p - 1e-9) { used.push(p); side -= p; } });
      return '<div class="plates"><p class="muted">Bar ' + bar + ' ' + u + ' · each side: <b>' + (used.join(' + ') || 'nothing') + '</b>' + (side > 0.01 && total > bar ? ' · ' + num(side) + ' left over' : '') + '</p><div class="chips">' +
        set.plates.map(function (p) { return '<button type="button" class="chip" data-plate="' + p + '">+' + p + '</button>'; }).join('') + '<button type="button" class="chip" data-plate="bar">Bar only</button></div></div>';
    }
    function draw() {
      var b = $('#sheet-body');
      $('.boxes', b).innerHTML = fields.map(function (k) {
        return '<div class="box' + (st.field === k ? ' on' : '') + '"><button type="button" class="val" data-field="' + k + '"><small>' + NAME[k] + '</small><b>' + (st[k] === '' ? '0' : esc(st[k])) + '</b></button><div class="steps">' +
          STEPS[k].map(function (n) { return '<div><button type="button" data-step="' + k + '" data-n="-' + n + '">−</button><span>' + n + '</span><button type="button" data-step="' + k + '" data-n="' + n + '">+</button></div>'; }).join('') + '</div></div>';
      }).join('');
      $('.platebox', b).innerHTML = st.plates ? platesHtml() : '';
      $all('[data-label]', b).forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-label') === st.label); });
    }
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];
    RB.sheet('<div class="sheet-head"><h2>' + esc(e.n) + '</h2><button class="icon" data-act="close" aria-label="Close">✕</button></div><div class="boxes"></div>' +
      '<div class="chips scroll"><button type="button" class="chip' + (st.when ? ' on' : '') + '" id="s-date">🕒 ' + (st.when ? 'Date' : 'Now') + '</button>' + LABELS.map(function (l) { return '<button type="button" class="chip" data-label="' + l + '">' + l + '</button>'; }).join('') + (t.weight ? '<button type="button" class="chip" id="s-plates">Plates</button>' : '') + '</div><div class="platebox"></div>' +
      '<div class="row"><input class="field grow" id="s-note" maxlength="500" placeholder="Add note" value="' + esc(st.note) + '"></div><input class="field" type="datetime-local" id="s-when" aria-label="Date and time" max="' + localInput(Date.now() + 60000) + '" value="' + st.when + '"' + (st.when ? '' : ' hidden') + '>' +
      '<div class="keypad">' + keys.map(function (k) { return '<button type="button" data-key="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
      (old ? '<div class="row"><button class="btn danger" id="s-del">Delete</button><button class="btn" id="s-again">Repeat now</button><button class="btn primary grow" id="s-save">Save changes</button></div>' : '<button class="btn primary wide" id="s-save">✓ Save set</button>'),
      function (b) {
        draw();
        b.onclick = function (ev) {
          var x = ev.target.closest('button'); if (!x) return;
          if (x.hasAttribute('data-field')) { st.field = x.getAttribute('data-field'); st.fresh = true; }
          else if (x.hasAttribute('data-key')) {
            var k = x.getAttribute('data-key'), v = st.fresh && k !== '⌫' ? '' : st[st.field];
            if (k === '⌫') v = v.slice(0, -1); else if (k !== '.' || (st.field === 'w' && v.indexOf('.') < 0)) v += k;
            st[st.field] = v.slice(0, 7); st.fresh = false;
          } else if (x.hasAttribute('data-step')) {
            var f = x.getAttribute('data-step'), nv = Math.max(0, (parseFloat(st[f]) || 0) + parseFloat(x.getAttribute('data-n')));
            st[f] = num(nv); st.field = f; st.fresh = true;
          } else if (x.hasAttribute('data-label')) { var l = x.getAttribute('data-label'); st.label = st.label === l ? '' : l; }
          else if (x.hasAttribute('data-plate')) {
            var p = x.getAttribute('data-plate'), bar = RB.settings().bar;
            st.w = p === 'bar' ? String(bar) : num(Math.max(parseFloat(st.w) || 0, bar) + 2 * parseFloat(p)); st.field = 'w'; st.fresh = true;
          } else if (x.id === 's-plates') st.plates = !st.plates;
          else if (x.id === 's-date') { var inp = $('#s-when', b); inp.hidden = false; if (!inp.value) inp.value = localInput(Date.now()); x.textContent = '🕒 Date'; x.classList.add('on'); try { inp.showPicker(); } catch (err) { inp.focus(); } return; }
          else return;
          draw();
        };
        $('#s-save', b).onclick = function () { commit(false); };
        if (old) {
          $('#s-again', b).onclick = function () { commit(true); };
          $('#s-del', b).onclick = function () { S.del('sets', o.edit); RB.closeSheet(function () { RB.toast('Set deleted'); RB.render(true); }); };
        }
        function commit(again) {
          var r = parseFloat(st.r), w = parseFloat(st.w), s = parseFloat(st.s);
          if ((t.reps && !(r > 0 && r <= 10000)) || (!t.reps && t.time && !(s > 0))) { RB.toast(t.reps ? 'Enter the reps.' : 'Enter the time.', 'bad'); return; }
          var whenV = $('#s-when', b).value, at = again || !whenV ? Date.now() : new Date(whenV).getTime();
          if (old && !again && whenV === st.when) at = old.at;
          if (!isFinite(at) || at > Date.now() + 120000) { RB.toast('The date cannot be in the future.', 'bad'); return; }
          var rec = {
            ex: id, r: t.reps ? Math.round(r) : null, w: t.weight && w >= 0 ? RB.toKg(w) : null, s: t.time && s > 0 ? Math.round(s) : null,
            label: st.label, note: $('#s-note', b).value.trim(), at: at, day: RB.dayStr(new Date(at)), grp: o.grp || (old && !again ? old.grp : '') || ''
          };
          // unchanged weight keeps its exact stored value (no unit rounding drift)
          if (old && rec.w != null && old.w != null && st.w === num(RB.toUnit(old.w))) rec.w = old.w;
          var sid = old && !again ? o.edit : S.newId('s');
          save(sid, rec, !(old && !again), o);
        }
      });
  };
  function save(sid, rec, isNew, o) {
    var hadBefore = RB.setsOf(rec.ex).length > 0;
    S.put('sets', sid, rec);
    var record = isNew && hadBefore && RB.records(RB.setsOf(rec.ex))[sid];
    var live = isNew && rec.day === RB.today() && Math.abs(Date.now() - rec.at) < 120000;
    RB.closeSheet(function () {
      RB.toast(record ? '🏆 New record! ' + RB.setText(rec) : isNew ? 'Saved: ' + RB.setText(rec) : 'Changes saved', record ? 'good' : '');
      if (live && !(o && o.noRest)) { var p = RB.prefs(rec.ex), sec = p.rest == null ? RB.settings().rest : p.rest; if (sec > 0) RB.timer.start(sec, rec.ex); }
      if (o && o.after) o.after(rec);
      RB.render(true);
    });
  }
  /* log a copy of an earlier set, now */
  RB.repeat = function (setId, opts) {
    var x = S.get('sets', setId); if (!x) return;
    save(S.newId('s'), { ex: x.ex, r: x.r, w: x.w, s: x.s, label: x.label === 'PR' ? '' : x.label, note: '', at: Date.now(), day: RB.today(), grp: (opts && opts.grp) || '' }, true, opts);
  };
  ACT['set-new'] = function () { RB.timer.unlock(); RB.logSheet({ ex: exId() }); };
  ACT['set-edit'] = function (el) { var x = S.get('sets', el.getAttribute('data-id')); if (x) RB.logSheet({ ex: x.ex, edit: el.getAttribute('data-id') }); };
  ACT['swipe-repeat'] = function (el) { RB.timer.unlock(); RB.repeat(el.getAttribute('data-id')); };
  ACT['swipe-log'] = function (el) { RB.timer.unlock(); RB.logSheet({ ex: el.getAttribute('data-ex') }); };

  /* ---------- rest timer ---------- */
  var tmr = null, audio = null, tick = null;
  function store() { try { if (tmr) localStorage.setItem('rb:timer', JSON.stringify(tmr)); else localStorage.removeItem('rb:timer'); } catch (e) {} }
  function paint() {
    var bar = $('#timer');
    if (!tmr) { bar.hidden = true; document.body.classList.remove('timing'); return; }
    var left = (tmr.end - Date.now()) / 1000;
    bar.hidden = false; document.body.classList.add('timing');
    $('#timer-left').textContent = left > 0 ? RB.clock(Math.ceil(left)) : 'Go!';
    $('#timer-fill').style.width = Math.max(0, Math.min(100, left / tmr.total * 100)) + '%';
    if (left <= 0 && !tmr.done) { tmr.done = true; store(); finish(); }
    if (left < -20) RB.timer.stop();
  }
  function finish() {
    var set = RB.settings(), e = RB.exercise(tmr.ex);
    if (set.sound && audio) {
      [0, 0.25, 0.5].forEach(function (d) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audio.destination);
        g.gain.setValueAtTime(0.0001, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(0.3, audio.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d + 0.18);
        o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.2);
      });
    }
    if (set.vibrate && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (set.notify && document.hidden && window.Notification && Notification.permission === 'granted' && navigator.serviceWorker) {
      navigator.serviceWorker.ready.then(function (reg) { reg.showNotification('Next set due', { body: e.n, icon: 'icon-192.png', tag: 'rest', data: { ex: tmr ? tmr.ex : '' }, actions: [{ action: 'repeat', title: 'Repeat set' }] }); });
    }
  }
  RB.timer = {
    start: function (sec, ex) { tmr = { end: Date.now() + sec * 1000, total: sec, ex: ex, done: false }; store(); clearInterval(tick); tick = setInterval(paint, 250); paint(); },
    stop: function () { tmr = null; store(); clearInterval(tick); paint(); },
    // browsers only allow sound after a touch, so prepare it on the first one
    unlock: function () { try { var C = window.AudioContext || window.webkitAudioContext; if (C) { audio = audio || new C(); if (audio.state === 'suspended') audio.resume(); } } catch (e) {} },
    restore: function () { try { var t = JSON.parse(localStorage.getItem('rb:timer')); if (t && t.end > Date.now()) { tmr = t; tick = setInterval(paint, 250); paint(); } } catch (e) {} }
  };
  ACT['timer-add'] = function () { if (!tmr) return; var left = Math.max(0, tmr.end - Date.now()); tmr.end = Date.now() + left + 15000; tmr.total = Math.max(tmr.total, (left + 15000) / 1000); tmr.done = false; store(); paint(); };
  ACT['timer-stop'] = function () { RB.timer.stop(); };
  ACT['timer-open'] = function () { if (tmr) RB.go('#/ex/' + tmr.ex); };
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
    if (!e.data || e.data.type !== 'repeat' || !S.user()) return;
    var h = RB.setsOf(e.data.ex); if (h.length) RB.repeat(h[h.length - 1].id);
  });

  /* ---------- superset: log the exercises one after the other, rest after each round ---------- */
  var sup = { key: '', i: 0, grp: '' };
  SCREENS['super'] = function (main, p) {
    var ids = (p[0] || '').split(',').filter(function (x) { return !RB.exercise(x).missing; });
    if (sup.key !== p[0]) sup = { key: p[0], i: 0, grp: S.newId('g') };
    RB.header('Superset', true, '');
    var mine = RB.sets().filter(function (x) { return x.grp === sup.grp; });
    var rounds = ids.length ? Math.min.apply(null, ids.map(function (id) { return mine.filter(function (x) { return x.ex === id; }).length; })) : 0;
    main.innerHTML = '<p class="hint">Round ' + (rounds + 1) + '. Rest starts after the last exercise of each round.</p>' + ids.map(function (id, i) {
      var e = RB.exercise(id), h = RB.setsOf(id), last = h[h.length - 1];
      return '<div class="card pad super' + (i === sup.i ? ' next' : '') + '"><div class="row">' + RB.thumb(e) + '<a class="grow" href="#/ex/' + id + '"><b>' + esc(e.n) + '</b><small>' + (last ? 'Last: ' + RB.setText(last) : 'No sets yet') + '</small></a></div>' +
        '<p class="muted">' + mine.filter(function (x) { return x.ex === id; }).map(function (x) { return RB.setText(x); }).join(' | ') + '</p><div class="row">' + (last ? '<button class="btn" data-act="super-repeat" data-i="' + i + '" data-id="' + last.id + '">Same again</button>' : '') + '<button class="btn primary grow" data-act="super-log" data-i="' + i + '" data-ex="' + id + '">Log set</button></div></div>';
    }).join('');
  };
  function supOptions(i) {
    var n = sup.key.split(',').length;
    return { grp: sup.grp, noRest: i < n - 1, after: function () { sup.i = (i + 1) % n; } };
  }
  ACT['super-log'] = function (el) { RB.timer.unlock(); var o = supOptions(+el.getAttribute('data-i')); o.ex = el.getAttribute('data-ex'); RB.logSheet(o); };
  ACT['super-repeat'] = function (el) { RB.timer.unlock(); RB.repeat(el.getAttribute('data-id'), supOptions(+el.getAttribute('data-i'))); };
})();
