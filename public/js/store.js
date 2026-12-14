/* Data layer: everything is kept in the browser first (so it works offline) and synced to the server. */
(function () {
  'use strict';
  var RB = window.RB = window.RB || {};
  var TYPES = ['sets', 'lists', 'custom', 'prefs'];
  var user = null, data = empty(), queue = {}, rev = 0, busy = false, timer = null, listeners = [], offline = false;

  function empty() { return { sets: {}, lists: {}, custom: {}, prefs: {} }; }
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); }
    catch (e) { if (RB.toast) RB.toast('Browser storage is full. Connect to the internet so changes can be saved.', 'bad'); }
  }
  function key() { return 'rb:data:' + user.id; }
  function load() {
    var s = lsGet(key());
    data = empty(); queue = {}; rev = 0;
    if (s) { TYPES.forEach(function (t) { data[t] = (s.data && s.data[t]) || {}; }); queue = s.queue || {}; rev = s.rev || 0; }
  }
  function save() { if (user) lsSet(key(), { data: data, queue: queue, rev: rev }); }
  function emit(what) { listeners.forEach(function (f) { f(what); }); }

  function api(action, body) {
    return fetch('api/index.php?a=' + action, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-RB': '1' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().catch(function () { throw { code: 'noapi', status: r.status, message: 'The server did not answer properly.' }; }).then(function (j) {
        if (!r.ok) throw { code: j.error, status: r.status, message: j.message };
        return j;
      });
    }, function () { throw { code: 'offline', message: 'No internet connection.' }; });
  }

  function setUser(u) {
    user = u;
    if (u) { lsSet('rb:user', u); load(); } else { try { localStorage.removeItem('rb:user'); } catch (e) {} data = empty(); queue = {}; rev = 0; }
  }

  function sync() {
    if (!user || busy) return Promise.resolve();
    busy = true;
    var sent = Object.keys(queue).slice(0, 500).map(function (k) { return { k: k, op: queue[k] }; });
    var uid = user.id;
    return api('sync', { uid: uid, since: rev, ops: sent.map(function (x) { return x.op; }) }).then(function (j) {
      busy = false;
      if (!user || user.id !== uid) return;
      offline = false;
      var changed = false;
      sent.forEach(function (x) { if (queue[x.k] === x.op) delete queue[x.k]; });
      j.changes.forEach(function (c) {
        if (!data[c.t] || queue[c.t + '|' + c.id]) return;   // a newer local edit is still waiting
        var before = JSON.stringify(data[c.t][c.id] || null);
        if (c.d === null) delete data[c.t][c.id]; else data[c.t][c.id] = c.d;
        if (before !== JSON.stringify(c.d) && !sameRecord(before, c.d)) changed = true;
      });
      rev = j.rev; save();
      if (changed) emit('remote');
      emit('sync');
      if (Object.keys(queue).length) schedule(200);
    }).catch(function (e) {
      busy = false;
      if (e.status === 401) { setUser(null); emit('logout'); return; }
      offline = e.code === 'offline';
      emit('sync');
    });
  }
  // the server returns every key of a record; compare by value, not by key order
  function sameRecord(beforeJson, after) {
    var b = JSON.parse(beforeJson);
    if (!b || !after) return !b && !after;
    return Object.keys(after).every(function (k) {
      var x = b[k], y = after[k];
      if ((x === undefined || x === null || x === '') && (y === null || y === '')) return true;
      return JSON.stringify(x) === JSON.stringify(y);
    });
  }
  function schedule(ms) { clearTimeout(timer); timer = setTimeout(sync, ms); }

  function change(t, id, d) {
    if (d === null) delete data[t][id]; else data[t][id] = d;
    queue[t + '|' + id] = { t: t, id: id, d: d, u: Date.now() };
    save(); schedule(400);
  }

  RB.store = {
    api: api,
    user: function () { return user; },
    all: function (t) { return data[t]; },
    get: function (t, id) { return data[t][id] || null; },
    put: function (t, id, d) { change(t, id, d); },
    del: function (t, id) { change(t, id, null); },
    pending: function () { return Object.keys(queue).length; },
    offline: function () { return offline; },
    sync: sync,
    on: function (f) { listeners.push(f); },
    newId: function (prefix) {
      var a = new Uint8Array(12); crypto.getRandomValues(a);
      return prefix + '_' + Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    },
    /* start: ask the server who we are; offline, continue with the saved account */
    init: function () {
      return api('me').then(function (j) { setUser(j.user); return sync(); }).catch(function (e) {
        var cached = lsGet('rb:user');
        if (e.status === 401) { setUser(null); return; }
        if (cached) { offline = true; setUser(cached); }
      });
    },
    login: function (action, email, password) {
      return api(action, { email: email, password: password }).then(function (j) { setUser(j.user); return sync(); });
    },
    logout: function (force) {
      return sync().then(function () {
        if (Object.keys(queue).length && !force) throw { code: 'unsynced', message: 'Some changes are not saved on the server yet.' };
        return api('logout');
      }).then(function () { try { localStorage.removeItem(key()); } catch (e) {} setUser(null); });
    },
    forget: function () { if (user) { try { localStorage.removeItem(key()); } catch (e) {} } setUser(null); }
  };
  window.addEventListener('online', function () { schedule(100); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) schedule(100); });
  window.addEventListener('storage', function (e) { if (user && e.key === key()) { load(); emit('remote'); } });
  setInterval(function () { if (user && !document.hidden) sync(); }, 60000);
})();
